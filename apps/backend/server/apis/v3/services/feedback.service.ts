import log4js from "log4js";
import type { Feedback, Prisma } from "@prisma/client";

import prisma from "../../../common/prisma.ts";
import { HajkError } from "../../../common/classes.ts";
import HttpStatusCodes from "../../../common/http-status-codes.ts";
import HajkStatusCodes from "../../../common/hajk-status-codes.ts";
import {
  grabBoolean,
  grabPositiveInt,
} from "../../../common/utils/dot-env-helpers.ts";
import CaptchaService from "./captcha.service.ts";
import { mapHasClientTool } from "../utils/build-client-map-config.ts";

const logger = log4js.getLogger("service.feedback.v3");

const MAX_MAP_NAME_LENGTH = 256;
const MAX_ANCHOR_URL_LENGTH = 2048;
const MAX_CLIENT_VERSION_LENGTH = 64;
const MAX_USER_AGENT_LENGTH = 512;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// C0/C1 control characters (except tab and line feed), zero-width characters
// (except the joiner, used in emojis) and bidi overrides. Nothing a user needs
// in a short text, but useful for hiding or disguising content.
const UNWANTED_CHARS =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Thrown for invalid input, and when feedback can't be used. */
export class FeedbackError extends HajkError {
  public constructor(
    message: string,
    status: HttpStatusCodes = HttpStatusCodes.BAD_REQUEST,
    hajkCode: string = HajkStatusCodes.INVALID_REQUEST_BODY
  ) {
    super(status, message, hajkCode);
    this.name = "FeedbackError";
  }
}

/**
 * Removes unwanted characters from user supplied text.
 *
 * @returns Normalized (NFC) text with Unix line breaks and without control
 * characters, trimmed.
 */
export function cleanText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(UNWANTED_CHARS, "")
    .trim();
}

/** One piece of feedback, as the API returns it. */
export interface FeedbackEntry {
  id: string;
  timestamp: string;
  map: string;
  message: string;
  context: {
    anchorUrl: string | null;
    clientVersion: string | null;
    userAgent: string | null;
  };
  user: string | null;
  answered: boolean;
  answeredAt: string | null;
  answeredBy: string | null;
}

function toEntry(row: Feedback): FeedbackEntry {
  return {
    id: row.id,
    timestamp: row.createdAt.toISOString(),
    map: row.mapName,
    message: row.message,
    context: {
      anchorUrl: row.anchorUrl,
      clientVersion: row.clientVersion,
      userAgent: row.userAgent,
    },
    user: row.user,
    answered: row.answeredAt !== null,
    answeredAt: row.answeredAt?.toISOString() ?? null,
    answeredBy: row.answeredBy,
  };
}

/**
 * The part of Prisma's feedback delegate that the service uses. Tests pass
 * an in-memory implementation.
 */
export interface FeedbackStore {
  create(args: { data: Prisma.FeedbackCreateInput }): Promise<Feedback>;
  findMany(args: {
    where?: Prisma.FeedbackWhereInput;
    orderBy?: Prisma.FeedbackOrderByWithRelationInput;
  }): Promise<Feedback[]>;
  findUnique(args: { where: { id: string } }): Promise<Feedback | null>;
  update(args: {
    where: { id: string };
    data: Prisma.FeedbackUpdateInput;
  }): Promise<Feedback>;
  count(args?: { where?: Prisma.FeedbackWhereInput }): Promise<number>;
  deleteMany(): Promise<{ count: number }>;
}

export interface SubmitBody {
  map?: unknown;
  message?: unknown;
  captcha?: unknown;
  context?: unknown;
}

export interface FeedbackServiceOptions {
  active?: boolean;
  storeAuthUser?: boolean;
  maxMessageLength?: number;
  store?: FeedbackStore;
  captcha?: { verify(captcha: unknown): Promise<void> };
  mapHasFeedbackTool?: (
    map: string,
    adUser: string | undefined
  ) => Promise<boolean>;
}

/**
 * Receives feedback from users and stores it in the database. Also lets
 * admins read, mark as answered and remove the stored feedback.
 *
 * There's no retention: feedback is kept until an admin removes it.
 */
export class FeedbackService {
  readonly active: boolean;
  readonly storeAuthUser: boolean;
  readonly maxMessageLength: number;
  #store: FeedbackStore;
  #captcha: { verify(captcha: unknown): Promise<void> };
  #mapHasFeedbackTool: (
    map: string,
    adUser: string | undefined
  ) => Promise<boolean>;

  /** @param options Overrides for the settings in .env, mostly useful for testing */
  constructor(options: FeedbackServiceOptions = {}) {
    this.active = options.active ?? grabBoolean("FEEDBACK_ACTIVE", false);
    this.storeAuthUser =
      options.storeAuthUser ?? grabBoolean("FEEDBACK_STORE_AUTH_USER", false);
    this.maxMessageLength =
      options.maxMessageLength ??
      grabPositiveInt("FEEDBACK_MAX_MESSAGE_LENGTH", 2000);
    this.#store = options.store ?? prisma.feedback;
    this.#captcha = options.captcha ?? CaptchaService;
    this.#mapHasFeedbackTool =
      options.mapHasFeedbackTool ??
      ((map, adUser) => mapHasClientTool(map, adUser, "feedback"));

    if (this.active) {
      logger.info(
        `Feedback is active. Max message length is ${this.maxMessageLength} characters.`
      );
    }
  }

  #assertActive() {
    if (!this.active) {
      throw new FeedbackError(
        "Feedback is not enabled.",
        HttpStatusCodes.NOT_FOUND,
        HajkStatusCodes.FEEDBACK_NOT_ACTIVE
      );
    }
  }

  /**
   * Validates and cleans the request body, and builds the row that will be
   * stored.
   *
   * @throws {FeedbackError} If anything is invalid
   */
  #createData(
    body: unknown,
    user: string | undefined,
    userAgent: string | undefined
  ): Prisma.FeedbackCreateInput {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new FeedbackError("Request body must be a JSON object.");
    }
    const { map, message: rawMessage, context = {} } = body as SubmitBody;

    if (
      typeof map !== "string" ||
      map.trim().length === 0 ||
      map.length > MAX_MAP_NAME_LENGTH
    ) {
      throw new FeedbackError("Invalid map name.");
    }

    if (typeof rawMessage !== "string") {
      throw new FeedbackError("Message is required.");
    }
    const message = cleanText(rawMessage);
    if (message.length === 0) {
      throw new FeedbackError("Message is required.");
    }
    if (message.length > this.maxMessageLength) {
      throw new FeedbackError(
        `Message is too long, max ${this.maxMessageLength} characters.`
      );
    }

    if (
      context === null ||
      typeof context !== "object" ||
      Array.isArray(context)
    ) {
      throw new FeedbackError("Invalid context.");
    }
    const { anchorUrl: rawAnchorUrl, clientVersion: rawClientVersion } =
      context as Record<string, unknown>;

    let anchorUrl: string | null = null;
    if (rawAnchorUrl !== undefined && rawAnchorUrl !== null) {
      try {
        if (
          typeof rawAnchorUrl !== "string" ||
          rawAnchorUrl.length > MAX_ANCHOR_URL_LENGTH
        ) {
          throw new Error();
        }
        const url = new URL(rawAnchorUrl);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
        anchorUrl = url.href;
      } catch {
        throw new FeedbackError("Invalid anchor URL.");
      }
    }

    let clientVersion: string | null = null;
    if (rawClientVersion !== undefined && rawClientVersion !== null) {
      if (
        typeof rawClientVersion !== "string" ||
        rawClientVersion.length > MAX_CLIENT_VERSION_LENGTH ||
        !/^[\w.+-]*$/.test(rawClientVersion)
      ) {
        throw new FeedbackError("Invalid client version.");
      }
      clientVersion = rawClientVersion;
    }

    return {
      mapName: map.trim(),
      message,
      anchorUrl,
      clientVersion,
      userAgent:
        typeof userAgent === "string"
          ? cleanText(userAgent).slice(0, MAX_USER_AGENT_LENGTH)
          : null,
      user: this.storeAuthUser && user ? user : null,
    };
  }

  /**
   * Validates, verifies and stores one piece of feedback.
   *
   * @param body Request body: { map, message, captcha, context: { anchorUrl, clientVersion } }
   * @param user Authenticated user, if any
   * @param adUser The AD user that the map and tool visibility is checked for, if any
   * @param userAgent The User-Agent request header
   */
  async submit(
    body: unknown,
    user: string | undefined,
    adUser: string | undefined,
    userAgent: string | undefined
  ): Promise<{ id: string }> {
    this.#assertActive();
    const data = this.#createData(body, user, userAgent);
    await this.#captcha.verify((body as SubmitBody).captcha);

    let hasTool: boolean;
    try {
      hasTool = await this.#mapHasFeedbackTool(data.mapName, adUser);
    } catch (error) {
      // Don't tell (possibly anonymous) users more than necessary about why
      if (error instanceof HajkError) {
        throw new FeedbackError("Unknown map.");
      }
      throw error;
    }
    if (!hasTool) {
      throw new FeedbackError(
        "Feedback is not enabled for this map.",
        HttpStatusCodes.BAD_REQUEST,
        HajkStatusCodes.NO_FEEDBACK_TOOL
      );
    }

    const row = await this.#store.create({ data });
    logger.debug(`Saved feedback ${row.id} for map ${row.mapName}`);
    return { id: row.id };
  }

  /**
   * Gets all stored feedback, newest first.
   *
   * @param since Only return feedback newer than this (ISO 8601 date/time)
   */
  async getAll(since?: unknown): Promise<FeedbackEntry[]> {
    let sinceDate: Date | null = null;
    if (since !== undefined) {
      const time = typeof since === "string" ? Date.parse(since) : NaN;
      if (Number.isNaN(time)) {
        throw new FeedbackError("Invalid date in 'since'.");
      }
      sinceDate = new Date(time);
    }

    const rows = await this.#store.findMany({
      ...(sinceDate && { where: { createdAt: { gt: sinceDate } } }),
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toEntry);
  }

  /**
   * Marks one entry as answered, or as not answered. Marking an already
   * answered entry keeps the original answeredAt/answeredBy.
   *
   * @param user The admin doing it, if known
   */
  async setAnswered(
    id: unknown,
    answered: unknown,
    user: string | null
  ): Promise<FeedbackEntry> {
    if (typeof id !== "string" || !UUID_REGEX.test(id)) {
      throw new FeedbackError("Invalid id.");
    }
    if (typeof answered !== "boolean") {
      throw new FeedbackError("'answered' must be true or false.");
    }

    const current = await this.#store.findUnique({ where: { id } });
    if (current === null) {
      throw new FeedbackError(
        "Feedback not found.",
        HttpStatusCodes.NOT_FOUND,
        HajkStatusCodes.UNKNOWN_FEEDBACK_ID
      );
    }
    if (answered === (current.answeredAt !== null)) {
      return toEntry(current);
    }

    const row = await this.#store.update({
      where: { id },
      data: answered
        ? { answeredAt: new Date(), answeredBy: user || null }
        : { answeredAt: null, answeredBy: null },
    });
    return toEntry(row);
  }

  /** Gets some numbers about the stored feedback and the limits. */
  async getStats() {
    const [entryCount, answeredCount] = await Promise.all([
      this.#store.count(),
      this.#store.count({ where: { answeredAt: { not: null } } }),
    ]);
    return {
      active: this.active,
      entryCount,
      answeredCount,
      unansweredCount: entryCount - answeredCount,
      limits: {
        maxMessageLength: this.maxMessageLength,
      },
    };
  }

  /** Removes all stored feedback. */
  async deleteAll(): Promise<{ deletedCount: number }> {
    const { count } = await this.#store.deleteMany();
    return { deletedCount: count };
  }
}

export default new FeedbackService();
