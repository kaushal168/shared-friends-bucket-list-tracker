import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import { listQuotes } from "@/db/queries";
import { ensureQuotesSeeded, STARTER_QUOTES } from "@/db/quotes-seed";

async function setupQuotesMemoryDb() {
  const { client, db } = createDatabase(":memory:");
  await client.execute(`
    CREATE TABLE app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return { client, db };
}

describe("single-mode quiet feed quotes", () => {
  it("contains all 50 curated starter quotes across 5 categories", () => {
    expect(STARTER_QUOTES).toHaveLength(50);
    const categories = new Set(STARTER_QUOTES.map((q) => q.category));
    expect(categories).toEqual(
      new Set(["ambition", "writing", "slowness", "consistency", "grounding"])
    );
  });

  it("creates quotes table, seeds idempotently, and omits base64 image blobs in listQuotes", async () => {
    const { db } = await setupQuotesMemoryDb();

    const first = await ensureQuotesSeeded(db);
    expect(first).toBe(true);

    const second = await ensureQuotesSeeded(db);
    expect(second).toBe(false);

    const items = await listQuotes(db);
    expect(items).toHaveLength(50);
    expect(items[0]?.hasImage).toBe(false);
    expect("imageData" in items[0]).toBe(false);
  });
});
