import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import {
  ensureCuriositiesSeeded,
  STARTER_CURIOSITIES,
} from "@/db/curiosities-seed";
import { listCuriosities } from "@/db/queries";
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
  it("contains 60+ curated cards across all 7 topics with photos on dream places", () => {
    expect(STARTER_CURIOSITIES.length).toBeGreaterThanOrEqual(60);
    const counts = new Map<string, number>();
    let placeImages = 0;
    for (const c of STARTER_CURIOSITIES) {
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
});
