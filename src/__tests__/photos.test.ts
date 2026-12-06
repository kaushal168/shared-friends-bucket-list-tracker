import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import { listGoalsWithSteps } from "@/db/queries";
import { goalPhotos, goals } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import {
  matchesMagicBytes,
  validatePhotoPayload,
} from "@/lib/photo-validation";

// Minimal 1x1 valid PNG bytes
const VALID_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

async function setupMemoryDb() {
  const { client, db } = createDatabase(":memory:");
  await client.execute("PRAGMA foreign_keys = ON;");
  await client.execute(`
    CREATE TABLE rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      user1_name TEXT NOT NULL,
      user2_name TEXT NOT NULL,
      user1_passcode_hash TEXT NOT NULL,
      user2_passcode_hash TEXT NOT NULL,
      recovery_key_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_active_at INTEGER NOT NULL
    );
  `);
  await client.execute(`
    CREATE TABLE goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      horizon TEXT,
      target_date TEXT,
      owner TEXT NOT NULL DEFAULT 'both',
      completion_mode TEXT NOT NULL DEFAULT 'together',
      recur_months INTEGER,
      recur_days INTEGER,
      status TEXT NOT NULL DEFAULT 'dreaming',
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      completed_by TEXT,
      completed_at INTEGER,
      memory_note TEXT,
      penalty_status TEXT NOT NULL DEFAULT 'none',
      penalty_text TEXT,
      penalty_by TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  await client.execute(`
    CREATE TABLE goal_steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      is_done INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);
  await client.execute(`
    CREATE TABLE goal_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      mime_type TEXT NOT NULL,
      data TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      uploaded_by TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
  await client.execute(`
    CREATE TABLE app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return { client, db };
}

describe("photo validation and cascade deletion", () => {
  it("accepts valid PNG magic bytes and rejects SVG/spoofed payloads", () => {
    const valid = validatePhotoPayload({
      mimeType: "image/png",
      data: VALID_PNG_BASE64,
      caption: "Sunset view",
    });
    expect(valid.ok).toBe(true);

    const svgSpoof = validatePhotoPayload({
      mimeType: "image/png",
      data: Buffer.from("<svg><script>alert(1)</script></svg>").toString(
        "base64"
      ),
    });
    expect(svgSpoof.ok).toBe(false);

    const svgMime = validatePhotoPayload({
      mimeType: "image/svg+xml",
      data: VALID_PNG_BASE64,
    });
    expect(svgMime.ok).toBe(false);

    expect(
      matchesMagicBytes(
        "image/jpeg",
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])
      )
    ).toBe(true);
    expect(
      matchesMagicBytes(
        "image/webp",
        Buffer.from("RIFF\x00\x00\x00\x00WEBP", "ascii")
      )
    ).toBe(true);
  });

  it("cascades photo deletion when a goal is deleted and omits raw data from list queries", async () => {
    const { client, db } = await setupMemoryDb();
    await ensureSeeded(db);

    const list = await listGoalsWithSteps(db);
    const goalId = list[0].id;

    await db.insert(goalPhotos).values({
      goalId,
      mimeType: "image/png",
      data: VALID_PNG_BASE64,
      caption: "First snap",
      uploadedBy: "user1",
      createdAt: new Date(),
    });

    const refreshed = await listGoalsWithSteps(db);
    const target = refreshed.find((g) => g.id === goalId)!;
    expect(target.photos).toHaveLength(1);
    expect(target.photos[0].caption).toBe("First snap");
    expect("data" in target.photos[0]).toBe(false);

    await db.delete(goals).where(eq(goals.id, goalId));

    const remainingPhotos = await db
      .select()
      .from(goalPhotos)
      .where(eq(goalPhotos.goalId, goalId));
    expect(remainingPhotos).toHaveLength(0);

    client.close();
  });
});
