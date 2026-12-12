import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import {
  ensureCuriositiesSeeded,
  STARTER_CURIOSITIES,
} from "@/db/curiosities-seed";
import { listCuriosities } from "@/db/queries";
import { appMeta, curiosities } from "@/db/schema";
import { sanitizeUrl } from "@/lib/validation";

async function setupCuriositiesMemoryDb() {
  const { client, db } = createDatabase(":memory:");
  await client.execute(`
    CREATE TABLE app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return { client, db };
}

describe("single-mode rabbit hole curiosities", () => {
  it("contains 70+ unique curated cards across all 7 topics with photos on dream places", () => {
    expect(STARTER_CURIOSITIES.length).toBeGreaterThanOrEqual(70);
    const counts = new Map<string, number>();
    const seenTitles = new Set<string>();
    let placeImages = 0;
    for (const c of STARTER_CURIOSITIES) {
      const key = c.title.trim().toLowerCase();
      expect(seenTitles.has(key)).toBe(false);
      seenTitles.add(key);
      counts.set(c.topic, (counts.get(c.topic) ?? 0) + 1);
      if (c.topic === "dream_places" && c.imageUrl) {
        placeImages += 1;
      }
    }
    expect(Array.from(counts.keys()).sort()).toEqual([
      "ai_tech",
      "dream_places",
      "healthcare",
      "math_ideas",
      "mind_world",
      "origins",
      "true_stories",
    ]);
    expect(placeImages).toBe(counts.get("dream_places"));
  });

  it("creates curiosities table, seeds idempotently, and omits base64 image blobs in list queries", async () => {
    const { db } = await setupCuriositiesMemoryDb();

    const first = await ensureCuriositiesSeeded(db);
    expect(first).toBe(true);

    const second = await ensureCuriositiesSeeded(db);
    expect(second).toBe(false);

    const items = await listCuriosities(db);
    expect(items).toHaveLength(STARTER_CURIOSITIES.length);
    expect(items[0]?.hasImage).toBe(false);
    expect("imageData" in items[0]).toBe(false);
  });

  it("sanitizes source URLs strictly to http and https protocols", () => {
    expect(sanitizeUrl("https://en.wikipedia.org/wiki/Socotra")).toBe(
      "https://en.wikipedia.org/wiki/Socotra"
    );
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("not a url")).toBeNull();
    expect(sanitizeUrl("   ")).toBeNull();
  });

  it("deduplicates repeated curated rows and retires old football cards on v3 upgrade", async () => {
    const { client, db } = await setupCuriositiesMemoryDb();
    await client.execute(`
      CREATE TABLE curiosities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        topic TEXT NOT NULL DEFAULT 'mind_world',
        personal_note TEXT NOT NULL DEFAULT '',
        source_url TEXT,
        source_type TEXT NOT NULL DEFAULT 'curated',
        image_url TEXT,
        image_mime_type TEXT,
        image_data TEXT,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        discuss_flag INTEGER NOT NULL DEFAULT 0,
        is_seen INTEGER NOT NULL DEFAULT 0,
        added_to_bucket INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL DEFAULT 'user1',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
    await db.insert(appMeta).values({ key: "curiosities_deck_v2", value: "true" });

    const now = new Date();
    await db.insert(curiosities).values([
      {
        title: "Your Phone's GPS Needs Einstein's Relativity So You Don't Miss Turns",
        body: "Old GPS body",
        topic: "ai_tech",
        sourceType: "curated",
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        title: "Your Phone's GPS Needs Einstein's Relativity So You Don't Miss Turns",
        body: "Starred GPS body",
        topic: "ai_tech",
        sourceType: "curated",
        isFavorite: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        title: "Sócrates: The Brazilian Football Captain Who Was Also a Practicing Doctor and Led a Democracy",
        body: "Old football",
        topic: "true_stories",
        sourceType: "curated",
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await ensureCuriositiesSeeded(db);

    const items = await listCuriosities(db);
    const gpsMatches = items.filter((i) =>
      i.title.includes("Your Phone's GPS Needs Einstein's Relativity")
    );
    expect(gpsMatches).toHaveLength(1);
    expect(gpsMatches[0]?.isFavorite).toBe(true);
    expect(
      items.some((i) => i.title.includes("Sócrates"))
    ).toBe(false);
    expect(items).toHaveLength(STARTER_CURIOSITIES.length);
  });
});
