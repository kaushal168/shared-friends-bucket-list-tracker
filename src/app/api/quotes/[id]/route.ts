import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getQuoteDto, touchSyncState } from "@/db/queries";
import { quotes } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import { stripHighlightMarkers } from "@/lib/highlights";
import { validatePhotoPayload } from "@/lib/photo-validation";
import { getCurrentSession } from "@/lib/session";
import { isQuoteCategory, sanitizeText } from "@/lib/validation";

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
  const quoteId = Number(id);
  if (!Number.isInteger(quoteId) || quoteId <= 0) {
    return NextResponse.json({ error: "Invalid quote id" }, { status: 400 });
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
    .from(quotes)
    .where(eq(quotes.id, quoteId))
    .limit(1);
  const existing = rows[0];

  if (!existing) {
    return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  }

  const patch: Partial<typeof quotes.$inferInsert> = {
    updatedAt: new Date(),
  };

  if ("isFavorite" in body && typeof body.isFavorite === "boolean") {
    patch.isFavorite = body.isFavorite;
  }

  const wantsContentEdit =
    "category" in body ||
    "author" in body ||
    "imageData" in body ||
    "removeImage" in body;

  if (wantsContentEdit && session.user !== "user1") {
    return NextResponse.json(
      { error: "Only User 1 can edit quote details." },
      { status: 403 }
    );
  }

  if ("text" in body) {
    const nextText = sanitizeText(body.text, 1200);
    if (!stripHighlightMarkers(nextText).trim()) {
      return NextResponse.json(
        { error: "Quote text cannot be empty." },
        { status: 400 }
      );
    }

    const onlyHighlightsChanged =
      stripHighlightMarkers(nextText) === stripHighlightMarkers(existing.text);

    if (!onlyHighlightsChanged && session.user !== "user1") {
      return NextResponse.json(
        { error: "Only User 1 can change quote wording." },
        { status: 403 }
      );
    }

    patch.text = nextText;
  }

  if ("category" in body && isQuoteCategory(body.category)) {
    patch.category = body.category;
  }

  if ("author" in body) {
    patch.author = sanitizeText(body.author, 80);
  }

  if (body.removeImage === true) {
    patch.imageMimeType = null;
    patch.imageData = null;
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

  await db.update(quotes).set(patch).where(eq(quotes.id, quoteId));
  const [updated, sync] = await Promise.all([
    getQuoteDto(db, quoteId),
    touchSyncState(db, null, session.user),
  ]);

  return NextResponse.json({ quote: updated, syncVersion: sync.version });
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
      { error: "Only User 1 can delete quotes." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const quoteId = Number(id);
  if (!Number.isInteger(quoteId) || quoteId <= 0) {
    return NextResponse.json({ error: "Invalid quote id" }, { status: 400 });
  }

  const db = await getDb();
  const deleted = await db
    .delete(quotes)
    .where(eq(quotes.id, quoteId))
    .returning({ id: quotes.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  }

  const sync = await touchSyncState(db, null, session.user);
  return NextResponse.json({ deletedId: quoteId, syncVersion: sync.version });
}
