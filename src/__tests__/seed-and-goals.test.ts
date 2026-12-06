import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import { listGoalsWithSteps } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import {
  addMonthsToDate,
  computeHorizonFromDate,
  getCategoryMeta,
  getOwnerLabel,
  getOwnerShortTag,
  normalizeGoalCategory,
} from "@/lib/types";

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

describe("seed, cascade, and horizon date math", () => {
  it("seeds once via app_meta and does not resurrect deleted starter goals", async () => {
    const { client, db } = await setupMemoryDb();

    const first = await ensureSeeded(db);
    expect(first).toBe(true);

    const seededGoals = await listGoalsWithSteps(db);
    expect(seededGoals.length).toBeGreaterThanOrEqual(18);

    const titles = new Set(seededGoals.map((g) => g.title));
    expect(titles.has("Read Novels for Pure Joy")).toBe(true);
    expect(titles.has("Live Concert Front Rows")).toBe(true);
    expect(titles.has("Stand-Up Comedy Front Rows")).toBe(true);
    expect(titles.has("Learn to Roller Skate")).toBe(true);

    // Delete all goals
    await db.delete(goals);
    expect(await listGoalsWithSteps(db)).toHaveLength(0);

    // Calling ensureSeeded again must NOT resurrect deleted goals
    const second = await ensureSeeded(db);
    expect(second).toBe(false);
    expect(await listGoalsWithSteps(db)).toHaveLength(0);

    client.close();
  });

  it("cascades step deletion when parent goal is deleted", async () => {
    const { client, db } = await setupMemoryDb();
    await ensureSeeded(db);

    const allGoals = await listGoalsWithSteps(db);
    const goalWithSteps = allGoals.find((g) => g.steps.length > 0);
    expect(goalWithSteps).toBeDefined();

    await db.delete(goals).where(eq(goals.id, goalWithSteps!.id));

    const orphanSteps = await db
      .select()
      .from(goalSteps)
      .where(eq(goalSteps.goalId, goalWithSteps!.id));
    expect(orphanSteps).toHaveLength(0);

    client.close();
  });

  it("computes horizon automatically, clamps recurring dates, and formats env-driven owner labels", () => {
    const now = new Date("2026-12-05T12:00:00Z");

    expect(computeHorizonFromDate("2026-12-25", now)).toBe("this_month");
    expect(computeHorizonFromDate("2027-02-15", now)).toBe("3_months");
    expect(computeHorizonFromDate("2027-05-10", now)).toBe("6_months");
    expect(computeHorizonFromDate("2027-10-15", now)).toBe("this_year");

    expect(addMonthsToDate("2027-01-31", 1, now)).toBe("2027-02-28");
    expect(addMonthsToDate("2026-12-05", 3, now)).toBe("2027-03-05");

    const names = { user1: "Alex", user2: "Sam" };
    expect(getOwnerLabel("user1", names)).toBe("Alex");
    expect(getOwnerLabel("user2", names)).toBe("Sam");
    expect(getOwnerLabel("both", names)).toBe("Both of Us");
    expect(getOwnerShortTag("user1", names)).toBe("A");
    expect(getOwnerShortTag("user2", names)).toBe("S");
    expect(getOwnerShortTag("both", names)).toBe("A+S");

    expect(normalizeGoalCategory("food")).toBe("travel");
    expect(normalizeGoalCategory("chaos")).toBe("creative");
    expect(normalizeGoalCategory("unknown_old")).toBe("misc");
    expect(getCategoryMeta("productive").label).toBe("Professional & Productive");
    expect(getCategoryMeta("misc").label).toBe("Side Quests & Misc");
  });
});
