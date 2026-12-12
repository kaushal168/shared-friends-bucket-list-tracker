import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { touchSyncState } from "@/db/queries";
import { goalPhotos, goals } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { photoId } = await context.params;
  const parsedId = Number(photoId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return NextResponse.json({ error: "Invalid photo id" }, { status: 400 });
  }

  const etag = `"photo-${session.mode}-${session.roomId ?? "s"}-${parsedId}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  }

  const db = await getDb();
  const roomFilter =
    session.roomId === null
      ? isNull(goals.roomId)
      : eq(goals.roomId, session.roomId);

  const rows = await db
    .select({
      mimeType: goalPhotos.mimeType,
      data: goalPhotos.data,
    })
    .from(goalPhotos)
    .innerJoin(goals, eq(goalPhotos.goalId, goals.id))
    .where(and(eq(goalPhotos.id, parsedId), roomFilter))
    .limit(1);

  const photo = rows[0];
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  const buf = Buffer.from(photo.data, "base64");
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": photo.mimeType,
      "Content-Length": String(buf.length),
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { photoId } = await context.params;
  const parsedId = Number(photoId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return NextResponse.json({ error: "Invalid photo id" }, { status: 400 });
  }

  const db = await getDb();
  const roomFilter =
    session.roomId === null
      ? isNull(goals.roomId)
      : eq(goals.roomId, session.roomId);

  const owned = await db
    .select({ id: goalPhotos.id, goalId: goalPhotos.goalId })
    .from(goalPhotos)
    .innerJoin(goals, eq(goalPhotos.goalId, goals.id))
    .where(and(eq(goalPhotos.id, parsedId), roomFilter))
    .limit(1);

  if (!owned[0]) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  await db.delete(goalPhotos).where(eq(goalPhotos.id, parsedId));
  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, owned[0].goalId));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json({
    deletedPhotoId: parsedId,
    goalId: owned[0].goalId,
    syncVersion: sync.version,
  });
}
