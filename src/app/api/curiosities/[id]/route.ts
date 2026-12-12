import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getCuriosityDto, touchSyncState } from "@/db/queries";
import { curiosities } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import { stripHighlightMarkers } from "@/lib/highlights";
import { validatePhotoPayload } from "@/lib/photo-validation";
import { getCurrentSession } from "@/lib/session";
import {
  isCuriosityTopic,
  sanitizeText,
  sanitizeUrl,
  stripEmdashes,
} from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const curiosityId = Number(id);
  if (!Number.isInteger(curiosityId) || curiosityId <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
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
    .from(curiosities)
    .where(eq(curiosities.id, curiosityId))
    .limit(1);
  const existing = rows[0];

  if (!existing) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  const wantsContentEdit =
    "title" in body ||
    "topic" in body ||
    "personalNote" in body ||
    "sourceUrl" in body ||
    "imageUrl" in body ||
    "imageData" in body ||
    "removeImage" in body;

  if (wantsContentEdit && session.user !== "user1") {
    return NextResponse.json(
      { error: "Only User 1 can edit Rabbit Hole details." },
      { status: 403 }
    );
  }

  const patch: Partial<typeof curiosities.$inferInsert> = {
    updatedAt: new Date(),
  };

  if ("isFavorite" in body && typeof body.isFavorite === "boolean") {
    patch.isFavorite = body.isFavorite;
  }
  if ("discussFlag" in body && typeof body.discussFlag === "boolean") {
    patch.discussFlag = body.discussFlag;
  }
  if ("isSeen" in body && typeof body.isSeen === "boolean") {
    if (session.user === "user2") {
      patch.isSeenUser2 = body.isSeen;
    } else {
      patch.isSeenUser1 = body.isSeen;
      patch.isSeen = body.isSeen;
    }
  }
  if ("addedToBucket" in body && typeof body.addedToBucket === "boolean") {
    patch.addedToBucket = body.addedToBucket;
  }

  if ("title" in body) {
    const title = stripEmdashes(sanitizeText(body.title, 180));
    if (!title) {
      return NextResponse.json(
        { error: "Title cannot be empty." },
        { status: 400 }
      );
    }
    patch.title = title;
  }

  if ("body" in body) {
    const nextBody = stripEmdashes(sanitizeText(body.body, 2000));
    if (!stripHighlightMarkers(nextBody).trim()) {
      return NextResponse.json(
        { error: "Story text cannot be empty." },
        { status: 400 }
      );
    }

    const onlyHighlightsChanged =
      stripHighlightMarkers(nextBody) === stripHighlightMarkers(existing.body);

    if (!onlyHighlightsChanged && session.user !== "user1") {
      return NextResponse.json(
        { error: "Only User 1 can rewrite story wording." },
        { status: 403 }
      );
    }
    patch.body = nextBody;
  }

  if ("topic" in body && isCuriosityTopic(body.topic)) {
    patch.topic = body.topic;
  }

  if ("personalNote" in body) {
    patch.personalNote = stripEmdashes(sanitizeText(body.personalNote, 240));
  }

  if ("sourceUrl" in body) {
    patch.sourceUrl = sanitizeUrl(body.sourceUrl);
  }

  if ("imageUrl" in body) {
    patch.imageUrl = sanitizeUrl(body.imageUrl);
  }

  if (body.removeImage === true) {
    patch.imageMimeType = null;
    patch.imageData = null;
    if (!("imageUrl" in body)) {
      patch.imageUrl = null;
    }
  } else if (body.imageData) {
    const validated = validatePhotoPayload({
      mimeType: body.imageMimeType,
      data: body.imageData,
      caption: "",
    });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    patch.imageMimeType = validated.mimeType;
    patch.imageData = validated.normalizedBase64;
  }

  await db
    .update(curiosities)
    .set(patch)
    .where(eq(curiosities.id, curiosityId));

  const [updated, sync] = await Promise.all([
    getCuriosityDto(db, curiosityId, session.user),
    touchSyncState(db, null, session.user),
  ]);

  return NextResponse.json({ curiosity: updated, syncVersion: sync.version });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user !== "user1") {
    return NextResponse.json(
      { error: "Only User 1 can delete Rabbit Hole cards." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const curiosityId = Number(id);
  if (!Number.isInteger(curiosityId) || curiosityId <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const db = await getDb();
  const deleted = await db
    .delete(curiosities)
    .where(eq(curiosities.id, curiosityId))
    .returning({ id: curiosities.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  const sync = await touchSyncState(db, null, session.user);
  return NextResponse.json({ deletedId: curiosityId, syncVersion: sync.version });
}
