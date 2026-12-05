import { asc, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "./index";
import { goalPhotos, goals, goalSteps } from "./schema";
import type { GoalDTO, GoalPhotoDTO, GoalStepDTO } from "@/lib/types";

export async function listGoalsWithSteps(
  db: AppDatabase,
  includeArchived = false
): Promise<GoalDTO[]> {
  const goalRows = includeArchived
    ? await db.select().from(goals).orderBy(desc(goals.updatedAt))
    : await db
        .select()
        .from(goals)
        .where(eq(goals.isArchived, false))
        .orderBy(desc(goals.updatedAt));

  if (goalRows.length === 0) {
    return [];
  }

  const stepRows = await db
    .select()
    .from(goalSteps)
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
    category: g.category,
    horizon: g.horizon,
    targetDate: g.targetDate,
    owner: g.owner,
    completionMode: g.completionMode,
    recurMonths: g.recurMonths,
    status: g.status,
    isArchived: g.isArchived,
    createdBy: g.createdBy,
    completedBy: g.completedBy,
    completedAt: g.completedAt ? g.completedAt.toISOString() : null,
    memoryNote: g.memoryNote,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
    steps: stepsByGoal.get(g.id) ?? [],
    photos: photosByGoal.get(g.id) ?? [],
  }));
}

export async function getGoalWithSteps(
  db: AppDatabase,
  goalId: number
): Promise<GoalDTO | null> {
  const rows = await db
    .select()
    .from(goals)
    .where(eq(goals.id, goalId))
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
    category: g.category,
    horizon: g.horizon,
    targetDate: g.targetDate,
    owner: g.owner,
    completionMode: g.completionMode,
    recurMonths: g.recurMonths,
    status: g.status,
    isArchived: g.isArchived,
    createdBy: g.createdBy,
    completedBy: g.completedBy,
    completedAt: g.completedAt ? g.completedAt.toISOString() : null,
    memoryNote: g.memoryNote,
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
