import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { rooms } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAppMode } from "@/lib/app-mode";
import { hashClientIp, identifyUserByPasscode } from "@/lib/auth-crypto";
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
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  const mode = getAppMode();

  if (!sessionSecret || sessionSecret.length < 16) {
    return NextResponse.json(
      { error: "Server authentication secrets are not configured yet." },
      { status: 503 }
    );
  }

  let body: { passcode?: unknown; roomCode?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const passcode =
    typeof body.passcode === "string" ? body.passcode.trim().slice(0, 128) : "";
  if (!passcode) {
    return NextResponse.json(
      { error: "Passcode is required." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const rawIp = extractClientIp(request);

  if (mode === "multi") {
    const roomSlug = normalizeRoomSlug(body.roomCode);
    if (!isValidRoomSlug(roomSlug)) {
      return NextResponse.json(
        { error: "Enter a valid room code (letters, numbers, hyphens)." },
        { status: 400 }
      );
    }

    const ipHash = hashClientIp(`${rawIp}:${roomSlug}`, sessionSecret);
    const limitStatus = await checkRateLimit(db, ipHash);
    if (!limitStatus.allowed) {
      return NextResponse.json(
        {
          error: `Too many tries. Wait ${limitStatus.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: limitStatus.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limitStatus.retryAfterSeconds) },
        }
      );
    }

    const roomRows = await db
      .select()
      .from(rooms)
      .where(eq(rooms.slug, roomSlug))
      .limit(1);
    const room = roomRows[0];

    const user = room
      ? identifyUserByPasscode(passcode, {
          user1: room.user1PasscodeHash,
          user2: room.user2PasscodeHash,
        })
      : null;

    if (!room || !user) {
      const afterFailure = await recordFailedAttempt(db, ipHash);
      if (!afterFailure.allowed) {
        return NextResponse.json(
          {
            error: `Too many tries. Locked for ${afterFailure.retryAfterSeconds}s.`,
            retryAfterSeconds: afterFailure.retryAfterSeconds,
          },
          {
            status: 429,
            headers: { "Retry-After": String(afterFailure.retryAfterSeconds) },
          }
        );
      }

      return NextResponse.json(
        { error: "Invalid room code or passcode." },
        { status: 401 }
      );
    }

    await clearRateLimit(db, ipHash);
    await db
      .update(rooms)
      .set({ lastActiveAt: new Date() })
      .where(eq(rooms.id, room.id));

    const token = await createSessionToken(
      { user, mode: "multi", roomId: room.id, roomSlug: room.slug },
      sessionSecret
    );
    const response = NextResponse.json({ user, roomSlug: room.slug });
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  }

  // Single-duo mode (env-configured)
  const user1Hash = process.env.USER1_PASSCODE_HASH?.trim();
  const user2Hash = process.env.USER2_PASSCODE_HASH?.trim();

  if (!user1Hash && !user2Hash) {
    return NextResponse.json(
      { error: "Server authentication secrets are not configured yet." },
      { status: 503 }
    );
  }

  const ipHash = hashClientIp(rawIp, sessionSecret);

  const limitStatus = await checkRateLimit(db, ipHash);
  if (!limitStatus.allowed) {
    return NextResponse.json(
      {
        error: `Too many tries. Wait ${limitStatus.retryAfterSeconds}s and try again.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitStatus.retryAfterSeconds) },
      }
    );
  }

  const user = identifyUserByPasscode(passcode, {
    user1: user1Hash,
    user2: user2Hash,
  });

  if (!user) {
    const afterFailure = await recordFailedAttempt(db, ipHash);
    if (!afterFailure.allowed) {
      return NextResponse.json(
        {
          error: `Too many tries. Locked for ${afterFailure.retryAfterSeconds}s.`,
          retryAfterSeconds: afterFailure.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(afterFailure.retryAfterSeconds) },
        }
      );
    }

    return NextResponse.json(
      { error: "That passcode didn't match." },
      { status: 401 }
    );
  }

  await clearRateLimit(db, ipHash);
  await ensureSeeded(db);

  const token = await createSessionToken(
    { user, mode: "single", roomId: null },
    sessionSecret
  );
  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
