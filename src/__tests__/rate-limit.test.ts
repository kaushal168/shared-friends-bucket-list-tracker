import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "@/lib/rate-limit";

async function setupMemoryDb() {
  const { client, db } = createDatabase(":memory:");
  await client.execute(`
    CREATE TABLE auth_attempts (
      ip_hash TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER,
      updated_at INTEGER NOT NULL
    );
  `);
  return { client, db };
}

describe("DB-backed rate limiter", () => {
  it("locks out after 5 failed attempts and clears on success", async () => {
    const { client, db } = await setupMemoryDb();
    const ipHash = "hashed-ip-1";
    const t0 = new Date("2026-12-05T10:00:00Z");

    expect(await checkRateLimit(db, ipHash, t0)).toEqual({ allowed: true });

    for (let i = 0; i < 4; i++) {
      const res = await recordFailedAttempt(db, ipHash, t0);
      expect(res).toEqual({ allowed: true });
    }

    const fifth = await recordFailedAttempt(db, ipHash, t0);
    expect(fifth.allowed).toBe(false);
    if (!fifth.allowed) {
      expect(fifth.retryAfterSeconds).toBe(300);
    }

    const blockedCheck = await checkRateLimit(
      db,
      ipHash,
      new Date(t0.getTime() + 60_000)
    );
    expect(blockedCheck.allowed).toBe(false);

    await clearRateLimit(db, ipHash);
    expect(await checkRateLimit(db, ipHash, t0)).toEqual({ allowed: true });

    client.close();
  });
});
