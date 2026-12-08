import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getSyncState } from "@/db/queries";
import { rooms } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const db = await getDb();

  if (session.mode === "multi" && session.roomId !== null) {
    const roomRows = await db
      .select({ id: rooms.id })
      .from(rooms)
      .where(eq(rooms.id, session.roomId))
      .limit(1);

    if (!roomRows[0]) {
      return NextResponse.json(
        { error: "Room not found" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  const sync = await getSyncState(db, session.roomId);
  return NextResponse.json(
    {
      version: sync.version,
      updatedBy: sync.updatedBy,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
