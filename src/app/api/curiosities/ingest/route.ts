import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { touchSyncState } from "@/db/queries";
import { ensureCuriositiesSeeded } from "@/db/curiosities-seed";
import { curiosities } from "@/db/schema";
import { getAppMode } from "@/lib/app-mode";
import { stripHighlightMarkers } from "@/lib/highlights";
import {
  isCuriositySourceType,
  isCuriosityTopic,
  sanitizeText,
  sanitizeUrl,
  stripEmdashes,
} from "@/lib/validation";

function isAuthorizedCronRequest(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;
  const provided = header.slice(prefix.length).trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (getAppMode() !== "single") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || cronSecret.length < 16) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 }
    );
  }

  if (!isAuthorizedCronRequest(request, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    items?: Array<{
      title?: unknown;
      body?: unknown;
      topic?: unknown;
      sourceUrl?: unknown;
      imageUrl?: unknown;
      personalNote?: unknown;
      sourceType?: unknown;
    }>;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 10) : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ insertedCount: 0, skippedCount: 0 });
  }

  const db = await getDb();
  await ensureCuriositiesSeeded(db);

  const existing = await db
    .select({ title: curiosities.title, sourceUrl: curiosities.sourceUrl })
    .from(curiosities);

  const seenTitles = new Set(
    existing.map((r) => r.title.trim().toLowerCase())
  );
  const seenUrls = new Set(
    existing.map((r) => r.sourceUrl).filter((u): u is string => Boolean(u))
  );

  const now = new Date();
  const toInsert: Array<typeof curiosities.$inferInsert> = [];
  let skippedCount = 0;

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const title = stripEmdashes(sanitizeText(item.title, 180));
    const storyBody = stripEmdashes(sanitizeText(item.body, 2000));
    if (!title || !stripHighlightMarkers(storyBody).trim()) {
      skippedCount += 1;
      continue;
    }

    const sourceUrl = sanitizeUrl(item.sourceUrl);
    const normTitle = title.toLowerCase();
    if (seenTitles.has(normTitle) || (sourceUrl && seenUrls.has(sourceUrl))) {
      skippedCount += 1;
      continue;
    }

    seenTitles.add(normTitle);
    if (sourceUrl) seenUrls.add(sourceUrl);

    toInsert.push({
      title,
      body: storyBody,
      topic: isCuriosityTopic(item.topic) ? item.topic : "mind_world",
      personalNote: stripEmdashes(sanitizeText(item.personalNote, 240)),
      sourceUrl,
      sourceType: isCuriositySourceType(item.sourceType)
        ? item.sourceType
        : "auto",
      imageUrl: sanitizeUrl(item.imageUrl),
      imageMimeType: null,
      imageData: null,
      isFavorite: false,
      discussFlag: false,
      isSeen: false,
      isSeenUser1: false,
      isSeenUser2: false,
      addedToBucket: false,
      createdBy: "user1",
      createdAt: new Date(now.getTime() + i),
      updatedAt: new Date(now.getTime() + i),
    });
  }

  if (toInsert.length > 0) {
    await db.insert(curiosities).values(toInsert);
    await touchSyncState(db, null, "user1");
  }

  return NextResponse.json(
    { insertedCount: toInsert.length, skippedCount },
    { status: toInsert.length > 0 ? 201 : 200 }
  );
}
