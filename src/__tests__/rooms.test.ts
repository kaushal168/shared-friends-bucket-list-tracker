import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import {
  getGoalWithSteps,
  getMultiPageViews,
  incrementMultiPageViews,
  listGoalsWithSteps,
} from "@/db/queries";
import { goals, goalSteps, rooms } from "@/db/schema";
import { seedStarterGoalsForRoom } from "@/db/seed";
import { hashPasscode } from "@/lib/auth-crypto";
import {
  checkRoomCreationLimit,
  generateRecoveryKey,
  isValidRoomSlug,
  normalizeRoomSlug,
  recordRoomCreation,
} from "@/lib/room-helpers";

async function setupMultiMemoryDb() {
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
    CREATE TABLE room_creations (
      ip_hash TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0,
      window_reset_at INTEGER NOT NULL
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

describe("multi-duo rooms helpers and data isolation", () => {
  it("normalizes and validates room slugs safely", () => {
    expect(normalizeRoomSlug("  Velvet-Comet-42 ")).toBe("velvet-comet-42");
    expect(isValidRoomSlug("velvet-comet-42")).toBe(true);
    expect(isValidRoomSlug("ab")).toBe(false);
    expect(isValidRoomSlug("velvet--comet")).toBe(false);
    expect(isValidRoomSlug("bad slug!")).toBe(false);
    expect(isValidRoomSlug("-leading-dash")).toBe(false);
  });

  it("generates recovery keys in ORBIT-XXXX-XXXX-XXXX format", () => {
    const key = generateRecoveryKey();
    expect(key).toMatch(/^ORBIT-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });

  it("enforces DB-backed room creation rate limits", async () => {
    const { db } = await setupMultiMemoryDb();
    const ipHash = "test-ip-hash";
    const now = new Date();

    for (let i = 0; i < 3; i += 1) {
      const check = await checkRoomCreationLimit(db, ipHash, now);
      expect(check.allowed).toBe(true);
      await recordRoomCreation(db, ipHash, now);
    }

    const blocked = await checkRoomCreationLimit(db, ipHash, now);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    }
  });

  it("strictly isolates goals between single mode, room 1, and room 2, and cascades on room delete", async () => {
    const { db } = await setupMultiMemoryDb();
    const now = new Date();
    const hashA = hashPasscode("pass-alpha-1");
    const hashB = hashPasscode("pass-beta-2");
    const recHash = hashPasscode("ORBIT-TEST-1234-5678");

    const [room1] = await db
      .insert(rooms)
      .values({
        slug: "harry-sally",
        user1Name: "Harry",
        user2Name: "Sally",
        user1PasscodeHash: hashA,
        user2PasscodeHash: hashB,
        recoveryKeyHash: recHash,
        createdAt: now,
        lastActiveAt: now,
      })
      .returning();

    const [room2] = await db
      .insert(rooms)
      .values({
        slug: "lunar-pine-99",
        user1Name: "Alex",
        user2Name: "Sam",
        user1PasscodeHash: hashA,
        user2PasscodeHash: hashB,
        recoveryKeyHash: recHash,
        createdAt: now,
        lastActiveAt: now,
      })
      .returning();

    await seedStarterGoalsForRoom(db, room1.id);

    const [singleGoal] = await db
      .insert(goals)
      .values({
        roomId: null,
        kind: "timeline",
        title: "Single Mode Private Goal",
        notes: "",
        category: "growth",
        horizon: "this_month",
        owner: "both",
        completionMode: "together",
        status: "dreaming",
        isArchived: false,
        createdBy: "user1",
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const [room2Goal] = await db
      .insert(goals)
      .values({
        roomId: room2.id,
        kind: "bucket",
        title: "Room 2 Secret Dream",
        notes: "",
        category: "travel",
        horizon: null,
        owner: "both",
        completionMode: "together",
        status: "dreaming",
        isArchived: false,
        createdBy: "user2",
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const room1Goals = await listGoalsWithSteps(db, false, room1.id);
    const room2Goals = await listGoalsWithSteps(db, false, room2.id);
    const singleGoals = await listGoalsWithSteps(db, false, null);

    expect(room1Goals.length).toBeGreaterThanOrEqual(10);
    expect(room1Goals.every((g) => !g.title.includes("Room 2"))).toBe(true);
    expect(room2Goals.map((g) => g.title)).toEqual(["Room 2 Secret Dream"]);
    expect(singleGoals.map((g) => g.title)).toEqual([
      "Single Mode Private Goal",
    ]);

    // Cross-room single-item fetch must return null
    expect(await getGoalWithSteps(db, room2Goal.id, room1.id)).toBeNull();
    expect(await getGoalWithSteps(db, singleGoal.id, room1.id)).toBeNull();
    expect(await getGoalWithSteps(db, room2Goal.id, null)).toBeNull();
    expect(await getGoalWithSteps(db, room2Goal.id, room2.id)).not.toBeNull();

    // Deleting room 1 cascades goals & steps without touching room 2 or single mode
    await db.delete(rooms).where(eq(rooms.id, room1.id));
    expect(await listGoalsWithSteps(db, false, room1.id)).toHaveLength(0);
    expect(await listGoalsWithSteps(db, false, room2.id)).toHaveLength(1);
    expect(await listGoalsWithSteps(db, false, null)).toHaveLength(1);
    expect(
      (await db.select().from(goalSteps)).length,
    ).toBe(0);
  });

  it("reads and atomically increments multi-mode page views in app_meta", async () => {
    const { db } = await setupMultiMemoryDb();
    expect(await getMultiPageViews(db)).toBe(0);
    expect(await incrementMultiPageViews(db)).toBe(1);
    expect(await incrementMultiPageViews(db)).toBe(2);
    expect(await getMultiPageViews(db)).toBe(2);
  });
});
