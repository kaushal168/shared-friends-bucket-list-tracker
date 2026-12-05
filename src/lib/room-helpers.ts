import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { roomCreations } from "@/db/schema";
import { MULTI_MODE_LIMITS } from "./app-mode";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function normalizeRoomSlug(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase();
}

export function isValidRoomSlug(slug: string): boolean {
  return SLUG_REGEX.test(slug) && !slug.includes("--");
}

export function generateRecoveryKey(): string {
  const bytes = randomBytes(12);
  let chars = "";
  for (let i = 0; i < 12; i++) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `ORBIT-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function extractClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

export async function checkRoomCreationLimit(
  db: AppDatabase,
  ipHash: string,
  now = new Date()
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const rows = await db
    .select()
    .from(roomCreations)
    .where(eq(roomCreations.ipHash, ipHash))
    .limit(1);

  const row = rows[0];
  if (!row) return { allowed: true };

  const remainingMs = row.windowResetAt.getTime() - now.getTime();
  if (remainingMs <= 0) {
    return { allowed: true };
  }

  if (row.count >= MULTI_MODE_LIMITS.maxRoomsPerIpPerHour) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(remainingMs / 1000),
    };
  }

  return { allowed: true };
}

export async function recordRoomCreation(
  db: AppDatabase,
  ipHash: string,
  now = new Date()
): Promise<void> {
  const rows = await db
    .select()
    .from(roomCreations)
    .where(eq(roomCreations.ipHash, ipHash))
    .limit(1);

  const existing = rows[0];
  const windowValid =
    existing && existing.windowResetAt.getTime() > now.getTime();
  const nextCount = windowValid ? existing.count + 1 : 1;
  const windowResetAt = windowValid
    ? existing.windowResetAt
    : new Date(now.getTime() + 60 * 60 * 1000);

  await db
    .insert(roomCreations)
    .values({
      ipHash,
      count: nextCount,
      windowResetAt,
    })
    .onConflictDoUpdate({
      target: roomCreations.ipHash,
      set: {
        count: nextCount,
        windowResetAt,
      },
    });
}
