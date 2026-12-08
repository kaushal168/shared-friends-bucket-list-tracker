import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { touchSyncState } from "@/db/queries";
import { goalPhotos, goals } from "@/db/schema";
import { MULTI_MODE_LIMITS, SINGLE_MODE_LIMITS } from "@/lib/app-mode";
import { validatePhotoPayload } from "@/lib/photo-validation";
import { getCurrentSession } from "@/lib/session";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const goalId = Number(id);
  if (!Number.isInteger(goalId) || goalId <= 0) {
    return NextResponse.json({ error: "Invalid goal id" }, { status: 400 });
  }

  let body: { mimeType?: unknown; data?: unknown; caption?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const validated = validatePhotoPayload(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const db = await getDb();
  const roomFilter =
    session.roomId === null
      ? isNull(goals.roomId)
      : eq(goals.roomId, session.roomId);

  const parent = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), roomFilter))
    .limit(1);

  if (!parent[0]) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  const maxPhotos =
    session.mode === "multi"
      ? MULTI_MODE_LIMITS.maxPhotosPerGoal
      : SINGLE_MODE_LIMITS.maxPhotosPerGoal;

  const existing = await db
    .select({ id: goalPhotos.id })
    .from(goalPhotos)
    .where(eq(goalPhotos.goalId, goalId));

  if (existing.length >= maxPhotos) {
    return NextResponse.json(
      {
        error: `Up to ${maxPhotos} photos are allowed per memory.`,
      },
      { status: 400 }
    );
  }

  const now = new Date();
  const [created] = await db
    .insert(goalPhotos)
    .values({
      goalId,
      mimeType: validated.mimeType,
      data: validated.normalizedBase64,
      caption: validated.caption,
      uploadedBy: session.user,
      createdAt: now,
    })
    .returning({
      id: goalPhotos.id,
      goalId: goalPhotos.goalId,
      mimeType: goalPhotos.mimeType,
      caption: goalPhotos.caption,
      uploadedBy: goalPhotos.uploadedBy,
      createdAt: goalPhotos.createdAt,
    });

  await db
    .update(goals)
    .set({ updatedAt: now })
    .where(eq(goals.id, goalId));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json(
    {
      photo: {
        ...created,
        createdAt: created.createdAt.toISOString(),
      },
      syncVersion: sync.version,
    },
    { status: 201 }
  );
}
