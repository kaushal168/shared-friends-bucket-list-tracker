import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getGoalWithSteps } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import {
  addMonthsToDate,
  computeHorizonFromDate,
  getOtherUser,
} from "@/lib/types";
import {
  isCompletionMode,
  isGoalCategory,
  isGoalHorizon,
  isGoalOwner,
  isGoalStatus,
  sanitizeDate,
  sanitizeRecurMonths,
  sanitizeText,
} from "@/lib/validation";

function scopeRoom(roomId: number | null) {
  return roomId === null ? isNull(goals.roomId) : eq(goals.roomId, roomId);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const goalId = Number(id);
  if (!Number.isInteger(goalId) || goalId <= 0) {
    return NextResponse.json({ error: "Invalid goal id" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const db = await getDb();
  const existingRows = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), scopeRoom(session.roomId)))
    .limit(1);
  const existing = existingRows[0];
  if (!existing) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  const now = new Date();
  const existingSteps = await db
    .select()
    .from(goalSteps)
    .where(eq(goalSteps.goalId, goalId))
    .orderBy(asc(goalSteps.sortOrder), asc(goalSteps.id));

  const isSoloSplit =
    body.status === "done" &&
    existing.status !== "done" &&
    existing.owner === "both" &&
    (existing.completionMode === "each" || body.completeSolo === true);

  if (isSoloSplit) {
    const remainingOwner = getOtherUser(session.user);

    const [splitCompletedRow] = await db
      .insert(goals)
      .values({
        roomId: session.roomId,
        kind: existing.kind,
        title: existing.title,
        notes: existing.notes,
        category: existing.category,
        horizon: existing.horizon,
        targetDate: existing.targetDate,
        owner: session.user,
        completionMode: "together",
        recurMonths: null,
        status: "done",
        isArchived: false,
        createdBy: existing.createdBy,
        completedBy: session.user,
        completedAt: now,
        memoryNote: null,
        createdAt: existing.createdAt,
        updatedAt: now,
      })
      .returning();

    if (splitCompletedRow && existingSteps.length > 0) {
      await db.insert(goalSteps).values(
        existingSteps.map((s) => ({
          goalId: splitCompletedRow.id,
          label: s.label,
          isDone: true,
          sortOrder: s.sortOrder,
        }))
      );
    }

    await db
      .update(goals)
      .set({
        owner: remainingOwner,
        completionMode: "together",
        updatedAt: now,
      })
      .where(and(eq(goals.id, goalId), scopeRoom(session.roomId)));

    const updatedGoal = await getGoalWithSteps(db, goalId, session.roomId);
    const splitCompletedGoal = splitCompletedRow
      ? await getGoalWithSteps(db, splitCompletedRow.id, session.roomId)
      : null;

    return NextResponse.json({
      goal: updatedGoal,
      splitCompletedGoal,
    });
  }

  const patch: Partial<typeof goals.$inferInsert> = {
    updatedAt: now,
  };

  if ("title" in body) {
    const title = sanitizeText(body.title, 160);
    if (!title) {
      return NextResponse.json(
        { error: "Title cannot be empty" },
        { status: 400 }
      );
    }
    patch.title = title;
  }

  if ("notes" in body) {
    patch.notes = sanitizeText(body.notes, 1000);
  }

  if ("category" in body && isGoalCategory(body.category)) {
    patch.category = body.category;
  }

  if ("targetDate" in body) {
    const nextDate = sanitizeDate(body.targetDate);
    patch.targetDate = nextDate;
    if (existing.kind === "timeline") {
      patch.horizon = nextDate ? computeHorizonFromDate(nextDate, now) : null;
    }
  } else if ("horizon" in body) {
    patch.horizon =
      body.horizon === null
        ? null
        : isGoalHorizon(body.horizon)
          ? body.horizon
          : existing.horizon;
  }

  if ("owner" in body && isGoalOwner(body.owner)) {
    patch.owner = body.owner;
    if (body.owner !== "both") {
      patch.completionMode = "together";
    }
  }

  if ("completionMode" in body && isCompletionMode(body.completionMode)) {
    const effectiveOwner = patch.owner ?? existing.owner;
    patch.completionMode =
      effectiveOwner === "both" ? body.completionMode : "together";
  }

  if ("recurMonths" in body && existing.kind === "timeline") {
    patch.recurMonths = sanitizeRecurMonths(body.recurMonths);
  }

  if ("isArchived" in body && typeof body.isArchived === "boolean") {
    patch.isArchived = body.isArchived;
  }

  if ("memoryNote" in body) {
    const note = sanitizeText(body.memoryNote, 600);
    patch.memoryNote = note || null;
  }

  const effectiveRecurMonths =
    patch.recurMonths !== undefined ? patch.recurMonths : existing.recurMonths;
  let nextRecurringGoal = null;

  if ("status" in body && isGoalStatus(body.status)) {
    patch.status = body.status;
    if (body.status === "done" && existing.status !== "done") {
      patch.completedBy = session.user;
      patch.completedAt = now;

      if (
        existing.kind === "timeline" &&
        effectiveRecurMonths &&
        effectiveRecurMonths > 0
      ) {
        const baseDate =
          patch.targetDate !== undefined
            ? patch.targetDate
            : existing.targetDate;
        const nextTargetDate = addMonthsToDate(
          baseDate,
          effectiveRecurMonths,
          now
        );
        const nextHorizon = computeHorizonFromDate(nextTargetDate, now);

        const [spawned] = await db
          .insert(goals)
          .values({
            roomId: session.roomId,
            kind: "timeline",
            title: patch.title ?? existing.title,
            notes: patch.notes ?? existing.notes,
            category: patch.category ?? existing.category,
            horizon: nextHorizon,
            targetDate: nextTargetDate,
            owner: patch.owner ?? existing.owner,
            completionMode: patch.completionMode ?? existing.completionMode,
            recurMonths: effectiveRecurMonths,
            status: "dreaming",
            isArchived: false,
            createdBy: session.user,
            completedBy: null,
            completedAt: null,
            memoryNote: null,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        if (spawned && existingSteps.length > 0) {
          await db.insert(goalSteps).values(
            existingSteps.map((s) => ({
              goalId: spawned.id,
              label: s.label,
              isDone: false,
              sortOrder: s.sortOrder,
            }))
          );
        }

        if (spawned) {
          nextRecurringGoal = await getGoalWithSteps(
            db,
            spawned.id,
            session.roomId
          );
        }
      }
    } else if (body.status !== "done" && existing.status === "done") {
      patch.completedBy = null;
      patch.completedAt = null;
    }
  }

  await db
    .update(goals)
    .set(patch)
    .where(and(eq(goals.id, goalId), scopeRoom(session.roomId)));
  const updated = await getGoalWithSteps(db, goalId, session.roomId);

  return NextResponse.json({
    goal: updated,
    nextRecurringGoal,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const goalId = Number(id);
  if (!Number.isInteger(goalId) || goalId <= 0) {
    return NextResponse.json({ error: "Invalid goal id" }, { status: 400 });
  }

  const db = await getDb();
  const deleted = await db
    .delete(goals)
    .where(and(eq(goals.id, goalId), scopeRoom(session.roomId)))
    .returning({ id: goals.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: goalId });
}
