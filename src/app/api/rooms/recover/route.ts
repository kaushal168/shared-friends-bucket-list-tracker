import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { rooms } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import {
  hashClientIp,
  hashPasscode,
  verifyPasscodeHash,
} from "@/lib/auth-crypto";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "@/lib/rate-limit";
import {
  extractClientIp,
  isValidRoomSlug,
  normalizeRoomSlug,
} from "@/lib/room-helpers";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (getAppMode() !== "multi") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (!sessionSecret || sessionSecret.length < 16) {
    return NextResponse.json(
      { error: "Server session secret is not configured." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const slug = normalizeRoomSlug(body.roomCode);
  const recoveryKey =
    typeof body.recoveryKey === "string"
      ? body.recoveryKey.trim().toUpperCase()
      : "";
  const user1Passcode =
    typeof body.user1Passcode === "string"
      ? body.user1Passcode.trim().slice(0, 128)
      : "";
  const user2Passcode =
    typeof body.user2Passcode === "string"
      ? body.user2Passcode.trim().slice(0, 128)
      : "";

  if (!isValidRoomSlug(slug) || !recoveryKey) {
    return NextResponse.json(
      { error: "Room code and recovery key are required." },
      { status: 400 }
    );
  }

  if (!user1Passcode && !user2Passcode) {
    return NextResponse.json(
      { error: "Provide at least one new passcode to reset." },
      { status: 400 }
    );
  }

  if (
    (user1Passcode && user1Passcode.length < 4) ||
    (user2Passcode && user2Passcode.length < 4)
  ) {
    return NextResponse.json(
      { error: "New passcodes must be at least 4 characters." },
      { status: 400 }
    );
  }

  if (user1Passcode && user2Passcode && user1Passcode === user2Passcode) {
    return NextResponse.json(
      { error: "Both passcodes must be different." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const ipHash = hashClientIp(
    `${extractClientIp(request)}:recover:${slug}`,
    sessionSecret
  );
  const limitStatus = await checkRateLimit(db, ipHash);
  if (!limitStatus.allowed) {
    return NextResponse.json(
      {
        error: `Too many tries. Wait ${limitStatus.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitStatus.retryAfterSeconds) },
      }
    );
  }

  const rows = await db
    .select()
    .from(rooms)
    .where(eq(rooms.slug, slug))
    .limit(1);
  const room = rows[0];

  const validKey = room
    ? verifyPasscodeHash(recoveryKey, room.recoveryKeyHash)
    : false;

  if (!room || !validKey) {
    await recordFailedAttempt(db, ipHash);
    return NextResponse.json(
      { error: "Invalid room code or recovery key." },
      { status: 401 }
    );
  }

  await clearRateLimit(db, ipHash);

  const patch: Partial<typeof rooms.$inferInsert> = {
    lastActiveAt: new Date(),
  };
  if (user1Passcode) {
    patch.user1PasscodeHash = hashPasscode(user1Passcode);
  }
  if (user2Passcode) {
    patch.user2PasscodeHash = hashPasscode(user2Passcode);
  }

  await db.update(rooms).set(patch).where(eq(rooms.id, room.id));
  return NextResponse.json({ ok: true });
}
