import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import {
  deleteRoomSyncState,
  getSyncState,
  parseSyncState,
  touchSyncState,
} from "@/db/queries";

async function setupSyncMemoryDb() {
  const { client, db } = createDatabase(":memory:");
  await client.execute(`
    CREATE TABLE app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return { client, db };
}

describe("two-user sync state helpers", () => {
  it("parses empty, malformed, and valid sync metadata safely", () => {
    expect(parseSyncState(undefined)).toEqual({ version: 0, updatedBy: null });
    expect(parseSyncState("invalid:unknown")).toEqual({
      version: 0,
      updatedBy: null,
    });
    expect(parseSyncState("7:user2")).toEqual({
      version: 7,
      updatedBy: "user2",
    });
  });

  it("increments version monotonically and tracks the last acting user", async () => {
    const { db } = await setupSyncMemoryDb();

    expect(await getSyncState(db, null)).toEqual({
      version: 0,
      updatedBy: null,
    });

    const v1 = await touchSyncState(db, null, "user1");
    expect(v1).toEqual({ version: 1, updatedBy: "user1" });

    const v2 = await touchSyncState(db, null, "user2");
    expect(v2).toEqual({ version: 2, updatedBy: "user2" });

    const v3 = await touchSyncState(db, null, "user1");
    expect(v3).toEqual({ version: 3, updatedBy: "user1" });

    expect(await getSyncState(db, null)).toEqual({
      version: 3,
      updatedBy: "user1",
    });
  });

  it("isolates sync versions across single mode and separate rooms and cleans up on room delete", async () => {
    const { db } = await setupSyncMemoryDb();

    await touchSyncState(db, null, "user1");
    await touchSyncState(db, 101, "user2");
    await touchSyncState(db, 101, "user1");
    await touchSyncState(db, 202, "user2");

    expect(await getSyncState(db, null)).toEqual({
      version: 1,
      updatedBy: "user1",
    });
    expect(await getSyncState(db, 101)).toEqual({
      version: 2,
      updatedBy: "user1",
    });
    expect(await getSyncState(db, 202)).toEqual({
      version: 1,
      updatedBy: "user2",
    });

    await deleteRoomSyncState(db, 101);
    expect(await getSyncState(db, 101)).toEqual({
      version: 0,
      updatedBy: null,
    });
    expect(await getSyncState(db, 202)).toEqual({
      version: 1,
      updatedBy: "user2",
    });
  });
});
