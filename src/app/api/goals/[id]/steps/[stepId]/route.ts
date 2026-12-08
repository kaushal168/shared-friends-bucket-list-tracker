import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { touchSyncState } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { sanitizeText } from "@/lib/validation";

async function verifyGoalOwnership(
  goalId: number,
  roomId: number | null
): Promise<boolean> {
  const db = await getDb();
  const roomFilter =
    roomId === null ? isNull(goals.roomId) : eq(goals.roomId, roomId);
  const rows = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), roomFilter))
    .limit(1);
  return Boolean(rows[0]);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; stepId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, stepId } = await context.params;
  const goalId = Number(id);
  const parsedStepId = Number(stepId);
  if (
    !Number.isInteger(goalId) ||
    goalId <= 0 ||
    !Number.isInteger(parsedStepId) ||
    parsedStepId <= 0
  ) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  if (!(await verifyGoalOwnership(goalId, session.roomId))) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  let body: { isDone?: unknown; label?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const patch: Partial<typeof goalSteps.$inferInsert> = {};
  if (typeof body.isDone === "boolean") {
    patch.isDone = body.isDone;
  }
  if ("label" in body) {
    const label = sanitizeText(body.label, 140);
    if (!label) {
      return NextResponse.json(
        { error: "Step label cannot be empty" },
        { status: 400 }
      );
    }
    patch.label = label;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const db = await getDb();
  const updated = await db
    .update(goalSteps)
    .set(patch)
    .where(and(eq(goalSteps.id, parsedStepId), eq(goalSteps.goalId, goalId)))
    .returning();

  if (!updated[0]) {
    return NextResponse.json({ error: "Step not found" }, { status: 404 });
  }

  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, goalId));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json({ step: updated[0], syncVersion: sync.version });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; stepId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, stepId } = await context.params;
  const goalId = Number(id);
  const parsedStepId = Number(stepId);
  if (
    !Number.isInteger(goalId) ||
    goalId <= 0 ||
    !Number.isInteger(parsedStepId) ||
    parsedStepId <= 0
  ) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  if (!(await verifyGoalOwnership(goalId, session.roomId))) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  const db = await getDb();
  const deleted = await db
    .delete(goalSteps)
    .where(and(eq(goalSteps.id, parsedStepId), eq(goalSteps.goalId, goalId)))
    .returning({ id: goalSteps.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Step not found" }, { status: 404 });
  }

  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, goalId));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json({
    deletedStepId: parsedStepId,
    syncVersion: sync.version,
  });
}
