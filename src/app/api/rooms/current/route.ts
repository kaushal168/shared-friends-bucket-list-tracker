import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  deleteRoomSyncState,
  listGoalsWithSteps,
  touchSyncState,
} from "@/db/queries";
import { rooms } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import { hashPasscode, verifyPasscodeHash } from "@/lib/auth-crypto";
import {
  getCurrentSession,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/session";
import { sanitizeText } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  if (getAppMode() !== "multi") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session || session.roomId === null) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const rows = await db
    .select({
      slug: rooms.slug,
      user1Name: rooms.user1Name,
      user2Name: rooms.user2Name,
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .where(eq(rooms.id, session.roomId))
    .limit(1);

  if (!rows[0]) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const items = await listGoalsWithSteps(db, true, session.roomId);
  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    room: rows[0],
    goals: items,
  });
}

export async function PATCH(request: Request) {
  if (getAppMode() !== "multi") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session || session.roomId === null) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const db = await getDb();
  const rows = await db
    .select()
    .from(rooms)
    .where(eq(rooms.id, session.roomId))
    .limit(1);
  const room = rows[0];
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const patch: Partial<typeof rooms.$inferInsert> = {
    lastActiveAt: new Date(),
  };

  if ("user1Name" in body) {
    const n1 = sanitizeText(body.user1Name, 32);
    if (!n1) {
      return NextResponse.json(
        { error: "Name cannot be empty" },
        { status: 400 }
      );
    }
    patch.user1Name = n1;
  }

  if ("user2Name" in body) {
    const n2 = sanitizeText(body.user2Name, 32);
    if (!n2) {
      return NextResponse.json(
        { error: "Name cannot be empty" },
        { status: 400 }
      );
    }
    patch.user2Name = n2;
  }

  if ("newPasscode" in body) {
    const currentPasscode =
      typeof body.currentPasscode === "string" ? body.currentPasscode.trim() : "";
    const newPasscode =
      typeof body.newPasscode === "string"
        ? body.newPasscode.trim().slice(0, 128)
        : "";

    if (newPasscode.length < 4) {
      return NextResponse.json(
        { error: "New passcode must be at least 4 characters." },
        { status: 400 }
      );
    }

    const activeHash =
      session.user === "user1" ? room.user1PasscodeHash : room.user2PasscodeHash;
    const otherHash =
      session.user === "user1" ? room.user2PasscodeHash : room.user1PasscodeHash;

    if (!verifyPasscodeHash(currentPasscode, activeHash)) {
      return NextResponse.json(
        { error: "Current passcode did not match." },
        { status: 401 }
      );
    }

    if (verifyPasscodeHash(newPasscode, otherHash)) {
      return NextResponse.json(
        { error: "Passcode cannot match your partner's passcode." },
        { status: 400 }
      );
    }

    if (session.user === "user1") {
      patch.user1PasscodeHash = hashPasscode(newPasscode);
    } else {
      patch.user2PasscodeHash = hashPasscode(newPasscode);
    }
  }

  await db.update(rooms).set(patch).where(eq(rooms.id, room.id));
  const sync = await touchSyncState(db, room.id, session.user);

  return NextResponse.json({
    user1Name: patch.user1Name ?? room.user1Name,
    user2Name: patch.user2Name ?? room.user2Name,
    syncVersion: sync.version,
  });
}

export async function DELETE(request: Request) {
  if (getAppMode() !== "multi") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session || session.roomId === null) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { confirmPasscode?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const confirmPasscode =
    typeof body.confirmPasscode === "string" ? body.confirmPasscode.trim() : "";

  const db = await getDb();
  const rows = await db
    .select()
    .from(rooms)
    .where(eq(rooms.id, session.roomId))
    .limit(1);
  const room = rows[0];
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const activeHash =
    session.user === "user1" ? room.user1PasscodeHash : room.user2PasscodeHash;
  if (!verifyPasscodeHash(confirmPasscode, activeHash)) {
    return NextResponse.json(
      { error: "Passcode confirmation failed." },
      { status: 401 }
    );
  }

  await db.delete(rooms).where(eq(rooms.id, room.id));
  await deleteRoomSyncState(db, room.id);
  const response = NextResponse.json({ deleted: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));
  return response;
}
