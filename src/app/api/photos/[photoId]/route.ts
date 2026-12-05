import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { goalPhotos, goals } from "@/db/schema";
import { getCurrentSessionUser } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { photoId } = await context.params;
  const parsedId = Number(photoId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return NextResponse.json({ error: "Invalid photo id" }, { status: 400 });
  }

  const db = await getDb();
  const rows = await db
    .select({
      mimeType: goalPhotos.mimeType,
      data: goalPhotos.data,
    })
    .from(goalPhotos)
    .where(eq(goalPhotos.id, parsedId))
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
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { photoId } = await context.params;
  const parsedId = Number(photoId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return NextResponse.json({ error: "Invalid photo id" }, { status: 400 });
  }

  const db = await getDb();
  const deleted = await db
    .delete(goalPhotos)
    .where(eq(goalPhotos.id, parsedId))
    .returning({ id: goalPhotos.id, goalId: goalPhotos.goalId });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, deleted[0].goalId));

  return NextResponse.json({
    deletedPhotoId: parsedId,
    goalId: deleted[0].goalId,
  });
}
