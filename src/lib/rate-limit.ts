import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { authAttempts } from "@/db/schema";

const LOCKOUT_TIERS: Array<{ threshold: number; durationMs: number }> = [
  { threshold: 10, durationMs: 60 * 60 * 1000 }, // 60 minutes
  { threshold: 8, durationMs: 15 * 60 * 1000 }, // 15 minutes
  { threshold: 5, durationMs: 5 * 60 * 1000 }, // 5 minutes
];

export type RateLimitStatus =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

export async function checkRateLimit(
  db: AppDatabase,
  ipHash: string,
  now = new Date()
): Promise<RateLimitStatus> {
  const rows = await db
    .select()
    .from(authAttempts)
    .where(eq(authAttempts.ipHash, ipHash))
    .limit(1);

  const row = rows[0];
  if (!row || !row.lockedUntil) {
    return { allowed: true };
  }

  const remainingMs = row.lockedUntil.getTime() - now.getTime();
  if (remainingMs > 0) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(remainingMs / 1000),
    };
  }

  return { allowed: true };
}

export async function recordFailedAttempt(
  db: AppDatabase,
  ipHash: string,
  now = new Date()
): Promise<RateLimitStatus> {
  const rows = await db
    .select()
    .from(authAttempts)
    .where(eq(authAttempts.ipHash, ipHash))
    .limit(1);

  const nextAttempts = (rows[0]?.attempts ?? 0) + 1;
  const tier = LOCKOUT_TIERS.find((t) => nextAttempts >= t.threshold);
  const lockedUntil = tier ? new Date(now.getTime() + tier.durationMs) : null;

  await db
    .insert(authAttempts)
    .values({
      ipHash,
      attempts: nextAttempts,
      lockedUntil,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: authAttempts.ipHash,
      set: {
        attempts: nextAttempts,
        lockedUntil,
        updatedAt: now,
      },
    });

  if (lockedUntil) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(
        (lockedUntil.getTime() - now.getTime()) / 1000
      ),
    };
  }

  return { allowed: true };
}

export async function clearRateLimit(
  db: AppDatabase,
  ipHash: string
): Promise<void> {
  await db.delete(authAttempts).where(eq(authAttempts.ipHash, ipHash));
}
