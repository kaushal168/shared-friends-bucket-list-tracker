import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { rooms } from "@/db/schema";
import { seedStarterGoalsForRoom } from "@/db/seed";
import { getAppMode } from "@/lib/app-mode";
import { hashClientIp, hashPasscode } from "@/lib/auth-crypto";
import {
  checkRoomCreationLimit,
  extractClientIp,
  generateRecoveryKey,
  isValidRoomSlug,
  normalizeRoomSlug,
  recordRoomCreation,
} from "@/lib/room-helpers";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/session";
import { sanitizeText } from "@/lib/validation";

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
  if (!isValidRoomSlug(slug)) {
    return NextResponse.json(
      {
        error:
          "Room code must be 3 to 32 characters (lowercase letters, numbers, single hyphens).",
      },
      { status: 400 }
    );
  }

  const user1Name = sanitizeText(body.user1Name, 32);
  const user2Name = sanitizeText(body.user2Name, 32);
  if (!user1Name || !user2Name) {
    return NextResponse.json(
      { error: "Both display names are required." },
      { status: 400 }
    );
  }

  const user1Passcode =
    typeof body.user1Passcode === "string"
      ? body.user1Passcode.trim().slice(0, 128)
      : "";
  const user2Passcode =
    typeof body.user2Passcode === "string"
      ? body.user2Passcode.trim().slice(0, 128)
      : "";

  if (user1Passcode.length < 4 || user2Passcode.length < 4) {
    return NextResponse.json(
      { error: "Each passcode must be at least 4 characters." },
      { status: 400 }
    );
  }

  if (user1Passcode === user2Passcode) {
    return NextResponse.json(
      { error: "Please pick two different passcodes so Orbit knows who signed in." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const ipHash = hashClientIp(extractClientIp(request), sessionSecret);
  const limit = await checkRoomCreationLimit(db, ipHash);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Room creation limit reached. Try again in ${limit.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const existing = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(eq(rooms.slug, slug))
    .limit(1);

  if (existing[0]) {
    return NextResponse.json(
      { error: "That room code is already taken. Try another!" },
      { status: 409 }
    );
  }

  const recoveryKey = generateRecoveryKey();
  const now = new Date();

  const [created] = await db
    .insert(rooms)
    .values({
      slug,
      user1Name,
      user2Name,
      user1PasscodeHash: hashPasscode(user1Passcode),
      user2PasscodeHash: hashPasscode(user2Passcode),
      recoveryKeyHash: hashPasscode(recoveryKey),
      createdAt: now,
      lastActiveAt: now,
    })
    .returning();

  await recordRoomCreation(db, ipHash, now);

  if (body.withStarterGoals !== false) {
    await seedStarterGoalsForRoom(db, created.id);
  }

  const token = await createSessionToken(
    { user: "user1", mode: "multi", roomId: created.id, roomSlug: created.slug },
    sessionSecret
  );

  const response = NextResponse.json(
    {
      roomSlug: created.slug,
      recoveryKey,
      user: "user1",
    },
    { status: 201 }
  );
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
