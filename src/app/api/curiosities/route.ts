import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  getSyncState,
  listCuriosities,
  touchSyncState,
} from "@/db/queries";
import { ensureCuriositiesSeeded } from "@/db/curiosities-seed";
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
  await ensureCuriositiesSeeded(db);

  const [items, sync] = await Promise.all([
    listCuriosities(db, session.user),
    getSyncState(db, null),
  ]);

  return NextResponse.json(
    {
      curiosities: items,
      syncVersion: sync.version,
      aiExpandAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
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
      { error: "Only User 1 can add new Rabbit Hole cards." },
      { status: 403 }
    );
  }

  let body: {
    title?: unknown;
    body?: unknown;
    topic?: unknown;
    personalNote?: unknown;
    sourceUrl?: unknown;
    imageUrl?: unknown;
    imageMimeType?: unknown;
    imageData?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const title = stripEmdashes(sanitizeText(body.title, 180));
  if (!title) {
    return NextResponse.json(
      { error: "A short hook title is required." },
      { status: 400 }
    );
  }

  const storyBody = stripEmdashes(sanitizeText(body.body, 2000));
  if (!stripHighlightMarkers(storyBody).trim()) {
    return NextResponse.json(
      { error: "Story text is required." },
      { status: 400 }
    );
  }

  const topic = isCuriosityTopic(body.topic) ? body.topic : "mind_world";
  const personalNote = stripEmdashes(sanitizeText(body.personalNote, 240));
  const sourceUrl = sanitizeUrl(body.sourceUrl);
  const imageUrl = sanitizeUrl(body.imageUrl);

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
  await ensureCuriositiesSeeded(db);

  const now = new Date();
  const [created] = await db
    .insert(curiosities)
    .values({
      title,
      body: storyBody,
      topic,
      personalNote,
      sourceUrl,
      sourceType: "manual",
      imageUrl,
      imageMimeType,
      imageData,
      isFavorite: false,
      discussFlag: false,
      isSeen: false,
      isSeenUser1: false,
      isSeenUser2: false,
      addedToBucket: false,
      createdBy: session.user,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const sync = await touchSyncState(db, null, session.user);

  return NextResponse.json(
    {
      curiosity: {
        id: created.id,
        title: created.title,
        body: created.body,
        topic: created.topic,
        personalNote: created.personalNote,
        sourceUrl: created.sourceUrl,
        sourceType: created.sourceType,
        imageUrl: created.imageUrl,
        hasImage: Boolean(created.imageMimeType),
        isFavorite: created.isFavorite,
        discussFlag: created.discussFlag,
        isSeen: created.isSeen,
        addedToBucket: created.addedToBucket,
        createdBy: created.createdBy,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      syncVersion: sync.version,
    },
    { status: 201 }
  );
}
