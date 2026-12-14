import { Prisma } from "@prisma/client";

import prisma from "../../../common/prisma.ts";
import { HajkError } from "../../../common/classes.ts";
import HttpStatusCodes from "../../../common/http-status-codes.ts";
import HajkStatusCodes from "../../../common/hajk-status-codes.ts";

/**
 * Which admin tabs are editing which map's or group's layer tree, so that
 * others can be warned before they start. The tabs report it themselves, at
 * once when it changes and otherwise as a heartbeat. A tab not heard from
 * within the TTL is gone; it is longer than a minute since a hidden tab's
 * timers may only run once a minute. Kept in the database (PresenceTab), so
 * that every backend instance sees every tab. Only a warning: the last save
 * wins.
 */

const PRESENCE_TTL_MS = 150_000;

const RESOURCE_TYPES = ["map", "group"] as const;

export type PresenceResourceType = (typeof RESOURCE_TYPES)[number];

/** A tab and the map or group page it is on. */
export interface PresenceTab {
  clientId: string;
  type: PresenceResourceType;
  /** The map's name or the group's id. */
  id: string;
}

/** A tab's draft of the tree, passed on as it came for the others to show. */
type PresenceShadow = Record<string, unknown>;

export interface PresenceReport extends PresenceTab {
  /** Whether the tab has unsaved changes in the page's tree. */
  editing: boolean;
  /** Null when the tab isn't editing or its draft was too big to send. */
  shadow: PresenceShadow | null;
}

function badRequest(message: string): HajkError {
  return new HajkError(
    HttpStatusCodes.BAD_REQUEST,
    message,
    HajkStatusCodes.INVALID_REQUEST_BODY
  );
}

const isText = (value: unknown, maxLength: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= maxLength;

const isOneOf = <T extends string>(
  values: readonly T[],
  value: unknown
): value is T => values.includes(value as T);

const objectOrNull = (value: Prisma.JsonValue | null) =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value
    : null;

// A tab is on one page at a time: one row per tab.
class PresenceService {
  /** Reads which tab and page a request is about (a query or a body). */
  parseTab(value: unknown): PresenceTab {
    const raw = (value ?? {}) as Record<string, unknown>;
    if (!isText(raw.clientId, 100)) {
      throw badRequest("clientId must be a string of 1–100 characters.");
    }
    if (!isOneOf(RESOURCE_TYPES, raw.type)) {
      throw badRequest('type must be "map" or "group".');
    }
    if (!isText(raw.id, 255)) {
      throw badRequest("id must be a string of 1–255 characters.");
    }
    return { clientId: raw.clientId, type: raw.type, id: raw.id };
  }

  parseReport(body: unknown): PresenceReport {
    const tab = this.parseTab(body);
    const { editing, shadow = null } = (body ?? {}) as Record<string, unknown>;
    if (typeof editing !== "boolean") {
      throw badRequest("editing must be true or false.");
    }
    if (
      shadow !== null &&
      (typeof shadow !== "object" || Array.isArray(shadow))
    ) {
      throw badRequest("shadow must be an object or null.");
    }
    return { ...tab, editing, shadow: shadow as PresenceShadow | null };
  }

  async report(
    { editing, shadow, ...tab }: PresenceReport,
    userName: string | null
  ) {
    const now = new Date();
    await prisma.presenceTab.deleteMany({
      where: { seenAt: { lt: new Date(now.getTime() - PRESENCE_TTL_MS) } },
    });
    const previous = await prisma.presenceTab.findUnique({
      where: { clientId: tab.clientId },
      select: { type: true, resourceId: true, editingSince: true },
    });
    const since =
      previous?.type === tab.type && previous.resourceId === tab.id
        ? previous.editingSince
        : null;
    const row = {
      type: tab.type,
      resourceId: tab.id,
      userName,
      editingSince: editing ? (since ?? now) : null,
      shadow:
        editing && shadow !== null
          ? (shadow as Prisma.InputJsonValue)
          : Prisma.DbNull,
      seenAt: now,
    };
    await prisma.presenceTab.upsert({
      where: { clientId: tab.clientId },
      create: { clientId: tab.clientId, ...row },
      update: row,
    });
  }

  /** Removes the tab, unless it has already moved on to another page. */
  async leave({ clientId, type, id }: PresenceTab) {
    await prisma.presenceTab.deleteMany({
      where: { clientId, type, resourceId: id },
    });
  }

  /** The other tabs editing the map's or group's tree, with their drafts. */
  async getEditors({ clientId, type, id }: PresenceTab) {
    const rows = await prisma.presenceTab.findMany({
      where: {
        type,
        resourceId: id,
        clientId: { not: clientId },
        editingSince: { not: null },
        seenAt: { gte: new Date(Date.now() - PRESENCE_TTL_MS) },
      },
      select: { userName: true, editingSince: true, shadow: true },
      orderBy: { editingSince: "asc" },
    });
    return {
      editors: rows.flatMap(({ userName, editingSince, shadow }) =>
        editingSince
          ? [
              {
                userName,
                since: editingSince.toISOString(),
                shadow: objectOrNull(shadow),
              },
            ]
          : []
      ),
    };
  }
}

export default new PresenceService();
