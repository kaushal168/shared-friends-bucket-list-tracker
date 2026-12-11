import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getGoalWithSteps, touchSyncState } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import {
  addDaysToDateStr,
  canDeleteGoal,
  canEditTargetDate,
  resolveClientDateNow,
  toLocalDateStr,
} from "@/lib/deadline-rules";
import { getCurrentSession } from "@/lib/session";
import {
  addDaysToDate,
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
  sanitizeRecurDays,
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
  const clientNow = resolveClientDateNow(
    request.headers.get("x-client-date"),
    now
  );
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

    const sync = await touchSyncState(db, session.roomId, session.user);
    const updatedGoal = await getGoalWithSteps(db, goalId, session.roomId);
    const splitCompletedGoal = splitCompletedRow
      ? await getGoalWithSteps(db, splitCompletedRow.id, session.roomId)
      : null;

    return NextResponse.json({
      goal: updatedGoal,
      splitCompletedGoal,
      syncVersion: sync.version,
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
    patch.notes = sanitizeText(body.notes, 1400);
  }

  if ("category" in body && isGoalCategory(body.category)) {
    patch.category = body.category;
  }

  const penaltyAction =
    typeof body.penaltyAction === "string" ? body.penaltyAction : null;

  if (penaltyAction === "request_pick") {
    if (
      existing.kind !== "timeline" ||
      existing.owner === "both" ||
      existing.status === "done"
    ) {
      return NextResponse.json(
        { error: "Partner picks apply to active solo timeline goals." },
        { status: 400 }
      );
    }
    patch.penaltyStatus = "pending";
    patch.penaltyText = null;
    patch.penaltyBy = null;
  } else if (penaltyAction === "assign_pick") {
    if (existing.owner === "both" || session.user === existing.owner) {
      return NextResponse.json(
        { error: "Only your partner can choose the no-veto pick." },
        { status: 403 }
      );
    }
    const text = sanitizeText(body.penaltyText, 200);
    if (!text) {
      return NextResponse.json(
        { error: "Please enter a no-veto pick." },
        { status: 400 }
      );
    }
    patch.penaltyStatus = "assigned";
    patch.penaltyText = text;
    patch.penaltyBy = session.user;
  } else if (penaltyAction === "settle") {
    patch.penaltyStatus = "none";
    patch.penaltyText = null;
    patch.penaltyBy = null;

    const todayStr = toLocalDateStr(clientNow);
    if (
      existing.kind === "timeline" &&
      (!existing.targetDate || existing.targetDate <= todayStr)
    ) {
      const bumpedDate = addDaysToDateStr(7, clientNow);
      patch.targetDate = bumpedDate;
      patch.horizon = computeHorizonFromDate(bumpedDate, clientNow);
    }
  } else if (penaltyAction === "extend") {
    const rawDays = Number(body.days);
    const nextDate =
      Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 365
        ? addDaysToDateStr(rawDays, clientNow)
        : sanitizeDate(body.targetDate);

    if (!nextDate) {
      return NextResponse.json(
        { error: "Valid extension days or date required." },
        { status: 400 }
      );
    }

    const editCheck = canEditTargetDate(
      existing,
      nextDate,
      session.user,
      clientNow
    );
    if (!editCheck.allowed) {
      return NextResponse.json({ error: editCheck.reason }, { status: 403 });
    }

    patch.targetDate = nextDate;
    if (existing.kind === "timeline") {
      patch.horizon = computeHorizonFromDate(nextDate, clientNow);
    }
  } else if ("targetDate" in body) {
    const nextDate = sanitizeDate(body.targetDate);
    const editCheck = canEditTargetDate(
      existing,
      nextDate,
      session.user,
      clientNow
    );
    if (!editCheck.allowed) {
      return NextResponse.json({ error: editCheck.reason }, { status: 403 });
    }
    patch.targetDate = nextDate;
    if (existing.kind === "timeline") {
      patch.horizon = nextDate
        ? computeHorizonFromDate(nextDate, clientNow)
        : null;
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

  if ("recurDays" in body && existing.kind === "timeline") {
    patch.recurDays = sanitizeRecurDays(body.recurDays);
  }

  if ("isArchived" in body && typeof body.isArchived === "boolean") {
    patch.isArchived = body.isArchived;
  }

  if ("memoryNote" in body) {
    const note = sanitizeText(body.memoryNote, 900);
    patch.memoryNote = note || null;
  }

  const effectiveRecurMonths =
    patch.recurMonths !== undefined ? patch.recurMonths : existing.recurMonths;
  const effectiveRecurDays =
    patch.recurDays !== undefined ? patch.recurDays : existing.recurDays;
  let nextRecurringGoal = null;

  if ("status" in body && isGoalStatus(body.status)) {
    patch.status = body.status;
    if (body.status === "done" && existing.status !== "done") {
      patch.completedBy = session.user;
      patch.completedAt = now;
      if (existing.penaltyStatus === "pending") {
        patch.penaltyStatus = "none";
      }

      if (
        existing.kind === "timeline" &&
        ((effectiveRecurDays && effectiveRecurDays > 0) ||
          (effectiveRecurMonths && effectiveRecurMonths > 0))
      ) {
        const baseDate =
          patch.targetDate !== undefined
            ? patch.targetDate
            : existing.targetDate;
        const nextTargetDate =
          effectiveRecurDays && effectiveRecurDays > 0
            ? addDaysToDate(baseDate, effectiveRecurDays, clientNow)
            : addMonthsToDate(baseDate, effectiveRecurMonths!, clientNow);
        const nextHorizon = computeHorizonFromDate(nextTargetDate, clientNow);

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
            recurDays: effectiveRecurDays,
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
  const sync = await touchSyncState(db, session.roomId, session.user);
  const updated = await getGoalWithSteps(db, goalId, session.roomId);

  return NextResponse.json({
    goal: updated,
    nextRecurringGoal,
    syncVersion: sync.version,
  });
}

export async function DELETE(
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

  const clientNow = resolveClientDateNow(
    request.headers.get("x-client-date")
  );
  const deleteCheck = canDeleteGoal(existing, session.user, clientNow);
  if (!deleteCheck.allowed) {
    return NextResponse.json({ error: deleteCheck.reason }, { status: 403 });
  }

  await db
    .delete(goals)
    .where(and(eq(goals.id, goalId), scopeRoom(session.roomId)));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json({ deletedId: goalId, syncVersion: sync.version });
}
