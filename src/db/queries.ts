import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AppDatabase } from "./index";
import { appMeta, curiosities, goalPhotos, goals, goalSteps } from "./schema";
import {
  normalizeGoalCategory,
  type AppUser,
  type CuriosityDTO,
  type GoalDTO,
  type GoalPhotoDTO,
  type GoalStepDTO,
} from "@/lib/types";

function scopeByRoom(roomId: number | null) {
  return roomId === null ? isNull(goals.roomId) : eq(goals.roomId, roomId);
}

export async function listGoalsWithSteps(
  db: AppDatabase,
  includeArchived = false,
  roomId: number | null = null
): Promise<GoalDTO[]> {
  const roomFilter = scopeByRoom(roomId);
  const whereClause = includeArchived
    ? roomFilter
    : and(roomFilter, eq(goals.isArchived, false));

  const goalRows = await db
    .select()
    .from(goals)
    .where(whereClause)
    .orderBy(desc(goals.updatedAt));

  if (goalRows.length === 0) {
    return [];
  }

  const goalIds = goalRows.map((g) => g.id);

  const stepRows = await db
    .select()
    .from(goalSteps)
    .where(inArray(goalSteps.goalId, goalIds))
    .orderBy(asc(goalSteps.sortOrder), asc(goalSteps.id));

  // Explicitly omit `data` so list endpoints never transfer base64 photo payloads
  const photoRows = await db
    .select({
      id: goalPhotos.id,
      goalId: goalPhotos.goalId,
      mimeType: goalPhotos.mimeType,
      caption: goalPhotos.caption,
      uploadedBy: goalPhotos.uploadedBy,
      createdAt: goalPhotos.createdAt,
    })
    .from(goalPhotos)
    .where(inArray(goalPhotos.goalId, goalIds))
    .orderBy(asc(goalPhotos.createdAt), asc(goalPhotos.id));

  const stepsByGoal = new Map<number, GoalStepDTO[]>();
  for (const s of stepRows) {
    const list = stepsByGoal.get(s.goalId) ?? [];
    list.push({
      id: s.id,
      goalId: s.goalId,
      label: s.label,
      isDone: s.isDone,
      sortOrder: s.sortOrder,
    });
    stepsByGoal.set(s.goalId, list);
  }

  const photosByGoal = new Map<number, GoalPhotoDTO[]>();
  for (const p of photoRows) {
    const list = photosByGoal.get(p.goalId) ?? [];
    list.push({
      id: p.id,
      goalId: p.goalId,
      mimeType: p.mimeType,
      caption: p.caption,
      uploadedBy: p.uploadedBy,
      createdAt: p.createdAt.toISOString(),
    });
    photosByGoal.set(p.goalId, list);
  }

  return goalRows.map((g) => ({
    id: g.id,
    kind: g.kind,
    title: g.title,
    notes: g.notes,
    category: normalizeGoalCategory(g.category),
    horizon: g.horizon,
    targetDate: g.targetDate,
    owner: g.owner,
    completionMode: g.completionMode,
    recurMonths: g.recurMonths,
    recurDays: g.recurDays ?? null,
    status: g.status,
    isArchived: g.isArchived,
    createdBy: g.createdBy,
    completedBy: g.completedBy,
    completedAt: g.completedAt ? g.completedAt.toISOString() : null,
    memoryNote: g.memoryNote,
    penaltyStatus: g.penaltyStatus ?? "none",
    penaltyText: g.penaltyText ?? null,
    penaltyBy: g.penaltyBy ?? null,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
    steps: stepsByGoal.get(g.id) ?? [],
    photos: photosByGoal.get(g.id) ?? [],
  }));
}

export async function getGoalWithSteps(
  db: AppDatabase,
  goalId: number,
  roomId: number | null = null
): Promise<GoalDTO | null> {
  const rows = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), scopeByRoom(roomId)))
    .limit(1);

  const g = rows[0];
  if (!g) return null;

  const stepRows = await db
    .select()
    .from(goalSteps)
    .where(eq(goalSteps.goalId, goalId))
    .orderBy(asc(goalSteps.sortOrder), asc(goalSteps.id));

  const photoRows = await db
    .select({
      id: goalPhotos.id,
      goalId: goalPhotos.goalId,
      mimeType: goalPhotos.mimeType,
      caption: goalPhotos.caption,
      uploadedBy: goalPhotos.uploadedBy,
      createdAt: goalPhotos.createdAt,
    })
    .from(goalPhotos)
    .where(eq(goalPhotos.goalId, goalId))
    .orderBy(asc(goalPhotos.createdAt), asc(goalPhotos.id));

  return {
    id: g.id,
    kind: g.kind,
    title: g.title,
    notes: g.notes,
    category: normalizeGoalCategory(g.category),
    horizon: g.horizon,
    targetDate: g.targetDate,
    owner: g.owner,
    completionMode: g.completionMode,
    recurMonths: g.recurMonths,
    recurDays: g.recurDays ?? null,
    status: g.status,
    isArchived: g.isArchived,
    createdBy: g.createdBy,
    completedBy: g.completedBy,
    completedAt: g.completedAt ? g.completedAt.toISOString() : null,
    memoryNote: g.memoryNote,
    penaltyStatus: g.penaltyStatus ?? "none",
    penaltyText: g.penaltyText ?? null,
    penaltyBy: g.penaltyBy ?? null,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
    steps: stepRows.map((s) => ({
      id: s.id,
      goalId: s.goalId,
      label: s.label,
      isDone: s.isDone,
      sortOrder: s.sortOrder,
    })),
    photos: photoRows.map((p) => ({
      id: p.id,
      goalId: p.goalId,
      mimeType: p.mimeType,
      caption: p.caption,
      uploadedBy: p.uploadedBy,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

const MULTI_VIEWS_META_KEY = "multi_page_views";

export async function getMultiPageViews(db: AppDatabase): Promise<number> {
  const rows = await db
    .select({ value: appMeta.value })
    .from(appMeta)
    .where(eq(appMeta.key, MULTI_VIEWS_META_KEY))
    .limit(1);

  const parsed = Number.parseInt(rows[0]?.value ?? "0", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export async function incrementMultiPageViews(
  db: AppDatabase
): Promise<number> {
  await db
    .insert(appMeta)
    .values({ key: MULTI_VIEWS_META_KEY, value: "1" })
    .onConflictDoUpdate({
      target: appMeta.key,
      set: {
        value: sql`CAST(CAST(COALESCE(NULLIF(${appMeta.value}, ''), '0') AS INTEGER) + 1 AS TEXT)`,
      },
    });

  return getMultiPageViews(db);
}

export interface SyncState {
  version: number;
  updatedBy: AppUser | null;
}

function syncMetaKey(roomId: number | null): string {
  return roomId === null ? "sync:single" : `sync:room:${roomId}`;
}

export function parseSyncState(raw: string | undefined): SyncState {
  if (!raw) return { version: 0, updatedBy: null };
  const [verPart, actorPart] = raw.split(":");
  const version = Number.parseInt(verPart ?? "0", 10);
  const updatedBy =
    actorPart === "user1" || actorPart === "user2" ? actorPart : null;
  return {
    version: Number.isFinite(version) && version > 0 ? version : 0,
    updatedBy,
  };
}

export async function getSyncState(
  db: AppDatabase,
  roomId: number | null
): Promise<SyncState> {
  const rows = await db
    .select({ value: appMeta.value })
    .from(appMeta)
    .where(eq(appMeta.key, syncMetaKey(roomId)))
    .limit(1);

  return parseSyncState(rows[0]?.value);
}

export async function touchSyncState(
  db: AppDatabase,
  roomId: number | null,
  actor: AppUser
): Promise<SyncState> {
  const key = syncMetaKey(roomId);
  await db
    .insert(appMeta)
    .values({ key, value: `1:${actor}` })
    .onConflictDoUpdate({
      target: appMeta.key,
      set: {
        value: sql`CAST(CAST(COALESCE(NULLIF(substr(${appMeta.value}, 1, CASE WHEN instr(${appMeta.value}, ':') > 0 THEN instr(${appMeta.value}, ':') - 1 ELSE length(${appMeta.value}) END), ''), '0') AS INTEGER) + 1 AS TEXT) || ':' || ${actor}`,
      },
    });

  return getSyncState(db, roomId);
}

export async function deleteRoomSyncState(
  db: AppDatabase,
  roomId: number
): Promise<void> {
  await db.delete(appMeta).where(eq(appMeta.key, syncMetaKey(roomId)));
}

interface CuriositySelectRow {
  id: number;
  title: string;
  body: string;
  topic: CuriosityDTO["topic"];
  personalNote: string;
  sourceUrl: string | null;
  sourceType: CuriosityDTO["sourceType"];
  imageUrl: string | null;
  imageMimeType: string | null;
  isFavorite: boolean;
  discussFlag: boolean;
  isSeen: boolean;
  isSeenUser1: boolean;
  isSeenUser2: boolean;
  addedToBucket: boolean;
  createdBy: CuriosityDTO["createdBy"];
  createdAt: Date;
  updatedAt: Date;
}

function mapCuriosityRow(
  c: CuriositySelectRow,
  viewerUser: AppUser = "user1"
): CuriosityDTO {
  const viewerSeen =
    viewerUser === "user2" ? c.isSeenUser2 : c.isSeenUser1 || c.isSeen;

  return {
    id: c.id,
    title: c.title,
    body: c.body,
    topic: c.topic,
    personalNote: c.personalNote,
    sourceUrl: c.sourceUrl,
    sourceType: c.sourceType,
    imageUrl: c.imageUrl,
    hasImage: Boolean(c.imageMimeType),
    isFavorite: c.isFavorite,
    discussFlag: c.discussFlag,
    isSeen: viewerSeen,
    addedToBucket: c.addedToBucket,
    createdBy: c.createdBy,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

const CURIOSITY_DTO_COLUMNS = {
  id: curiosities.id,
  title: curiosities.title,
  body: curiosities.body,
  topic: curiosities.topic,
  personalNote: curiosities.personalNote,
  sourceUrl: curiosities.sourceUrl,
  sourceType: curiosities.sourceType,
  imageUrl: curiosities.imageUrl,
  imageMimeType: curiosities.imageMimeType,
  isFavorite: curiosities.isFavorite,
  discussFlag: curiosities.discussFlag,
  isSeen: curiosities.isSeen,
  isSeenUser1: curiosities.isSeenUser1,
  isSeenUser2: curiosities.isSeenUser2,
  addedToBucket: curiosities.addedToBucket,
  createdBy: curiosities.createdBy,
  createdAt: curiosities.createdAt,
  updatedAt: curiosities.updatedAt,
};

export async function listCuriosities(
  db: AppDatabase,
  viewerUser: AppUser = "user1"
): Promise<CuriosityDTO[]> {
  const rows = await db
    .select(CURIOSITY_DTO_COLUMNS)
    .from(curiosities)
    .orderBy(desc(curiosities.createdAt), desc(curiosities.id));

  return rows.map((row) => mapCuriosityRow(row, viewerUser));
}

export async function getCuriosityDto(
  db: AppDatabase,
  curiosityId: number,
  viewerUser: AppUser = "user1"
): Promise<CuriosityDTO | null> {
  const rows = await db
    .select(CURIOSITY_DTO_COLUMNS)
    .from(curiosities)
    .where(eq(curiosities.id, curiosityId))
    .limit(1);

  const c = rows[0];
  return c ? mapCuriosityRow(c, viewerUser) : null;
}
