import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getSyncState, listQuotes, touchSyncState } from "@/db/queries";
import { ensureQuotesSeeded } from "@/db/quotes-seed";
import { quotes } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import { stripHighlightMarkers } from "@/lib/highlights";
import { validatePhotoPayload } from "@/lib/photo-validation";
import { getCurrentSession } from "@/lib/session";
import { isQuoteCategory, sanitizeText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  await ensureQuotesSeeded(db);

  const [items, sync] = await Promise.all([
    listQuotes(db),
    getSyncState(db, null),
  ]);

  return NextResponse.json(
    { quotes: items, syncVersion: sync.version },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user !== "user1") {
    return NextResponse.json(
      { error: "Only User 1 can add new notes." },
      { status: 403 }
    );
  }

  let body: {
    text?: unknown;
    category?: unknown;
    author?: unknown;
    imageMimeType?: unknown;
    imageData?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text = sanitizeText(body.text, 1200);
  if (!stripHighlightMarkers(text).trim()) {
    return NextResponse.json(
      { error: "Quote text is required." },
      { status: 400 }
    );
  }

  const category = isQuoteCategory(body.category)
    ? body.category
    : "grounding";
  const author = sanitizeText(body.author, 80);

  let imageMimeType: string | null = null;
  let imageData: string | null = null;
  if (body.imageData) {
    const validated = validatePhotoPayload({
      mimeType: body.imageMimeType,
      data: body.imageData,
      caption: "",
    });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    imageMimeType = validated.mimeType;
    imageData = validated.normalizedBase64;
  }

  const db = await getDb();
  await ensureQuotesSeeded(db);

  const now = new Date();
  const [created] = await db
    .insert(quotes)
    .values({
      text,
      category,
      author,
      imageMimeType,
      imageData,
      isFavorite: false,
      createdBy: session.user,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const sync = await touchSyncState(db, null, session.user);

  return NextResponse.json(
    {
      quote: {
        id: created.id,
        text: created.text,
        category: created.category,
        author: created.author,
        hasImage: Boolean(created.imageMimeType),
        isFavorite: created.isFavorite,
        createdBy: created.createdBy,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      syncVersion: sync.version,
    },
    { status: 201 }
  );
}
