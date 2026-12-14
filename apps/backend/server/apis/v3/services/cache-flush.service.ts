import log4js from "log4js";

import prisma from "../../../common/prisma.ts";

const logger = log4js.getLogger("service.v3.cache-flush");

/** How often an instance asks the database whether another one flushed. */
const CHECK_INTERVAL_MS = 30_000;

export interface FlushRecord {
  at: Date;
  /** A name, as the user is known by AD; null without one. */
  by: string | null;
}

/**
 * A cache that each backend instance keeps in its own memory, emptied on all
 * of them when one is told to. A flush raises a version in the database
 * (CacheFlush); every instance compares it with the version it last saw, at
 * most every CHECK_INTERVAL_MS, and empties its copy when they differ. With a
 * maxAgeMs the copy is also emptied when it gets that old.
 */
export class SharedCache {
  readonly #name: string;
  readonly #empty: () => void;
  readonly #maxAgeMs: number;
  #seenVersion: number | null = null;
  #checkedAt = 0;
  #emptiedAt = Date.now();
  #checking: Promise<void> | null = null;

  constructor(name: string, empty: () => void, maxAgeMs = 0) {
    this.#name = name;
    this.#empty = empty;
    this.#maxAgeMs = maxAgeMs;
  }

  /** Call before reading the cache. */
  async sync(): Promise<void> {
    if (this.#maxAgeMs > 0 && Date.now() - this.#emptiedAt >= this.#maxAgeMs) {
      this.#emptyCopy();
    }
    if (Date.now() - this.#checkedAt < CHECK_INTERVAL_MS) return;
    this.#checking ??= this.#check().finally(() => {
      this.#checking = null;
    });
    await this.#checking;
  }

  /** Empties this instance's copy now, and the others' at their next check. */
  async flush(by: string | null): Promise<void> {
    this.#emptyCopy();
    const now = new Date();
    const row = await prisma.cacheFlush.upsert({
      where: { name: this.#name },
      create: { name: this.#name, version: 1, flushedAt: now, flushedBy: by },
      update: { version: { increment: 1 }, flushedAt: now, flushedBy: by },
    });
    this.#seenVersion = row.version;
    this.#checkedAt = Date.now();
  }

  /** The latest flush, made on any instance. */
  async lastFlush(): Promise<FlushRecord | null> {
    const row = await prisma.cacheFlush.findUnique({
      where: { name: this.#name },
    });
    return row ? { at: row.flushedAt, by: row.flushedBy } : null;
  }

  async #check() {
    this.#checkedAt = Date.now();
    try {
      const row = await prisma.cacheFlush.findUnique({
        where: { name: this.#name },
        select: { version: true },
      });
      const version = row?.version ?? 0;
      // Nothing is kept before the first check, so it only notes the version.
      if (this.#seenVersion !== null && version !== this.#seenVersion) {
        logger.debug(
          "%s was flushed on another instance, emptying this one's copy",
          this.#name
        );
        this.#emptyCopy();
      }
      this.#seenVersion = version;
    } catch (error) {
      logger.warn(
        "Could not read whether %s was flushed: %s",
        this.#name,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  #emptyCopy() {
    this.#empty();
    this.#emptiedAt = Date.now();
  }
}
