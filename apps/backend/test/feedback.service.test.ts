import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { solveChallenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import type { Feedback, Prisma } from "@prisma/client";

import { CaptchaService } from "../server/apis/v3/services/captcha.service.ts";
import {
  FeedbackService,
  cleanText,
  type FeedbackServiceOptions,
  type FeedbackStore,
} from "../server/apis/v3/services/feedback.service.ts";
import { HajkError } from "../server/common/classes.ts";

// Run with: npm test (loads .env.example, so the logger has what it needs).
// The database is replaced by an in-memory store.

/** The part of Prisma's feedback delegate that the service uses, in memory. */
function createMemoryStore(): FeedbackStore & { rows: Feedback[] } {
  const rows: Feedback[] = [];
  let tick = 0;
  const matches = (row: Feedback, where?: Prisma.FeedbackWhereInput) => {
    const gt = (where?.createdAt as { gt?: Date } | undefined)?.gt;
    if (gt && !(row.createdAt > gt)) return false;
    const answeredAt = where?.answeredAt as { not?: null } | undefined;
    if (answeredAt && "not" in answeredAt && row.answeredAt === null) {
      return false;
    }
    return true;
  };
  return {
    rows,
    async create({ data }) {
      const row = {
        id: randomUUID(),
        // Distinct, increasing timestamps, so the order is predictable
        createdAt: new Date(Date.UTC(2026, 0, 1) + tick++ * 1000),
        anchorUrl: null,
        clientVersion: null,
        userAgent: null,
        user: null,
        answeredAt: null,
        answeredBy: null,
        ...data,
      } as Feedback;
      rows.push(row);
      return row;
    },
    async findMany({ where, orderBy } = {}) {
      const result = rows.filter((row) => matches(row, where));
      return orderBy?.createdAt === "desc"
        ? result.sort((a, b) => +b.createdAt - +a.createdAt)
        : result;
    },
    async findUnique({ where }) {
      return rows.find((row) => row.id === where.id) ?? null;
    },
    async update({ where, data }) {
      const row = rows.find((r) => r.id === where.id);
      if (!row) throw new Error("Not found");
      Object.assign(row, data);
      return row;
    },
    async count({ where } = {}) {
      return rows.filter((row) => matches(row, where)).length;
    },
    async deleteMany() {
      const count = rows.length;
      rows.length = 0;
      return { count };
    },
  };
}

const createService = (options: FeedbackServiceOptions = {}) => {
  const store = createMemoryStore();
  const captcha = new CaptchaService({ active: true, hmacKey: "test-key" });
  const service = new FeedbackService({
    active: true,
    store,
    captcha,
    mapHasFeedbackTool: async (map) => map === "demo",
    ...options,
  });
  return { service, store, captcha };
};

const solve = async (captcha: CaptchaService) => {
  const challenge = await captcha.getChallenge();
  const solution = await solveChallenge({ challenge, deriveKey });
  return Buffer.from(JSON.stringify({ challenge, solution })).toString(
    "base64"
  );
};

const rejectsWithStatus = (promise: Promise<unknown>, status: number) =>
  assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof HajkError, String(error));
    assert.equal(error.status, status, error.message);
    return true;
  });

describe("cleanText", () => {
  test("removes control and invisible characters but keeps line breaks", () => {
    const zeroWidthSpace = String.fromCharCode(0x200b);
    const rtlOverride = String.fromCharCode(0x202e);
    const nul = String.fromCharCode(0);
    assert.equal(
      cleanText(`  Hej\r\nvärlden${nul}${zeroWidthSpace}${rtlOverride}!  `),
      "Hej\nvärlden!"
    );
  });

  test("keeps the zero width joiner used in emojis", () => {
    const zwj = String.fromCharCode(0x200d);
    const family = ["\u{1F468}", "\u{1F469}", "\u{1F467}"].join(zwj);
    assert.equal(cleanText(family), family);
  });
});

describe("FeedbackService", () => {
  test("rejects everything when not active", async () => {
    const { service } = createService({ active: false });
    await rejectsWithStatus(
      service.submit({}, undefined, undefined, undefined),
      404
    );
  });

  test("saves valid feedback and returns it to admins", async () => {
    const { service, captcha } = createService({ storeAuthUser: false });
    const result = await service.submit(
      {
        map: "demo",
        message: "<script>alert(1)</script> Fel i kartan",
        captcha: await solve(captcha),
        context: {
          anchorUrl: "https://example.com/?m=demo#x=1",
          clientVersion: "abc123",
        },
        unknownField: "ignored",
      },
      "someuser",
      undefined,
      "Mozilla/5.0"
    );
    assert.ok(result.id);

    const entries = await service.getAll();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, result.id);
    assert.equal(entries[0].map, "demo");
    // Stored as plain text, escaping is up to whoever displays it
    assert.equal(entries[0].message, "<script>alert(1)</script> Fel i kartan");
    assert.equal(
      entries[0].context.anchorUrl,
      "https://example.com/?m=demo#x=1"
    );
    assert.equal(entries[0].context.clientVersion, "abc123");
    assert.equal(entries[0].context.userAgent, "Mozilla/5.0");
    assert.equal("unknownField" in entries[0], false);
    assert.equal(entries[0].user, null);
    assert.equal(entries[0].answered, false);

    const stats = await service.getStats();
    assert.equal(stats.entryCount, 1);
    assert.equal(stats.unansweredCount, 1);
  });

  test("stores the user only when configured to", async () => {
    const { service, captcha } = createService({ storeAuthUser: true });
    await service.submit(
      { map: "demo", message: "Hej", captcha: await solve(captcha) },
      "someuser",
      undefined,
      undefined
    );
    assert.equal((await service.getAll())[0].user, "someuser");
  });

  test("checks the map for the AD user", async () => {
    const seen: (string | undefined)[] = [];
    const { service, captcha } = createService({
      mapHasFeedbackTool: async (_map, adUser) => {
        seen.push(adUser);
        return true;
      },
    });
    await service.submit(
      { map: "demo", message: "Hej", captcha: await solve(captcha) },
      "someone@example.com",
      "aduser",
      undefined
    );
    assert.deepEqual(seen, ["aduser"]);
  });

  test("rejects missing, invalid and reused captchas", async () => {
    const { service, captcha } = createService();
    const body = { map: "demo", message: "Hej" };
    const submit = (b: object) =>
      service.submit(b, undefined, undefined, undefined);

    await rejectsWithStatus(submit(body), 403);
    await rejectsWithStatus(submit({ ...body, captcha: "bm9wZQ==" }), 403);

    // Solved by someone with another key
    const other = new CaptchaService({ active: true, hmacKey: "other-key" });
    await rejectsWithStatus(
      submit({ ...body, captcha: await solve(other) }),
      403
    );

    const solved = await solve(captcha);
    assert.ok((await submit({ ...body, captcha: solved })).id);
    await rejectsWithStatus(submit({ ...body, captcha: solved }), 403);
  });

  test("validates input before using up the captcha", async () => {
    const { service, captcha } = createService({ maxMessageLength: 10 });
    const solved = await solve(captcha);
    const cases = [
      { map: "", message: "Hej" },
      { map: "x".repeat(300), message: "Hej" },
      { map: "demo", message: "   " },
      { map: "demo", message: 42 },
      { map: "demo", message: "Alldeles för långt" },
      { map: "demo", message: "Hej", context: { anchorUrl: "javascript:1" } },
      { map: "demo", message: "Hej", context: { clientVersion: "<b>" } },
      { map: "demo", message: "Hej", context: [] },
    ];
    for (const body of cases) {
      await rejectsWithStatus(
        service.submit(
          { ...body, captcha: solved },
          undefined,
          undefined,
          undefined
        ),
        400
      );
    }
    // Still unused
    assert.ok(
      (
        await service.submit(
          { map: "demo", message: "Hej", captcha: solved },
          undefined,
          undefined,
          undefined
        )
      ).id
    );
  });

  test("rejects maps without the Feedback tool, and unknown maps", async () => {
    const { service, captcha } = createService({
      mapHasFeedbackTool: async (map) => {
        if (map === "hidden") {
          throw new HajkError(404, "not available", "DB020");
        }
        return map === "demo";
      },
    });
    for (const map of ["other", "hidden"]) {
      await rejectsWithStatus(
        service.submit(
          { map, message: "Hej", captcha: await solve(captcha) },
          undefined,
          undefined,
          undefined
        ),
        400
      );
    }
  });

  test("returns newest first and filters on 'since'", async () => {
    const { service, captcha } = createService();
    for (const message of ["first", "second", "third"]) {
      await service.submit(
        { map: "demo", message, captcha: await solve(captcha) },
        undefined,
        undefined,
        undefined
      );
    }
    const all = await service.getAll();
    assert.deepEqual(
      all.map((e) => e.message),
      ["third", "second", "first"]
    );
    const newer = await service.getAll(all[2].timestamp);
    assert.deepEqual(
      newer.map((e) => e.message),
      ["third", "second"]
    );
    await rejectsWithStatus(service.getAll("not a date"), 400);
  });

  test("marks feedback as answered and back again", async () => {
    const { service, captcha } = createService();
    const { id } = await service.submit(
      { map: "demo", message: "Hej", captcha: await solve(captcha) },
      undefined,
      undefined,
      undefined
    );

    const answered = await service.setAnswered(id, true, "Admin");
    assert.equal(answered.answered, true);
    assert.equal(answered.answeredBy, "Admin");
    assert.ok(answered.answeredAt);

    // Marking it again keeps who did it first, and when
    const again = await service.setAnswered(id, true, "Someone else");
    assert.equal(again.answeredBy, "Admin");
    assert.equal(again.answeredAt, answered.answeredAt);

    const stats = await service.getStats();
    assert.equal(stats.answeredCount, 1);
    assert.equal(stats.unansweredCount, 0);

    const unanswered = await service.setAnswered(id, false, "Admin");
    assert.equal(unanswered.answered, false);
    assert.equal(unanswered.answeredAt, null);
    assert.equal(unanswered.answeredBy, null);
  });

  test("rejects invalid input when marking as answered", async () => {
    const { service } = createService();
    await rejectsWithStatus(service.setAnswered("nope", true, null), 400);
    await rejectsWithStatus(
      service.setAnswered(randomUUID(), "yes", null),
      400
    );
    await rejectsWithStatus(service.setAnswered(randomUUID(), true, null), 404);
  });

  test("deletes all feedback", async () => {
    const { service, captcha, store } = createService();
    for (let i = 0; i < 2; i++) {
      await service.submit(
        { map: "demo", message: "Hej", captcha: await solve(captcha) },
        undefined,
        undefined,
        undefined
      );
    }
    assert.deepEqual(await service.deleteAll(), { deletedCount: 2 });
    assert.equal(store.rows.length, 0);
  });
});
