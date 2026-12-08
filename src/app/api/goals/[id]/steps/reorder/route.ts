import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { touchSyncState } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";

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

  let body: { stepIds?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!Array.isArray(body.stepIds) || body.stepIds.length === 0) {
    return NextResponse.json({ error: "stepIds array required" }, { status: 400 });
  }

  const requestedIds = body.stepIds.map((v) => Number(v));
  if (requestedIds.some((n) => !Number.isInteger(n) || n <= 0)) {
    return NextResponse.json({ error: "Invalid step id" }, { status: 400 });
  }

  const db = await getDb();
  const roomFilter =
    session.roomId === null
      ? isNull(goals.roomId)
      : eq(goals.roomId, session.roomId);

  const parent = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), roomFilter))
    .limit(1);

  if (!parent[0]) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  const existingSteps = await db
    .select({ id: goalSteps.id })
    .from(goalSteps)
    .where(eq(goalSteps.goalId, goalId));

  const validIds = new Set(existingSteps.map((s) => s.id));
  if (
    requestedIds.length !== validIds.size ||
    requestedIds.some((sid) => !validIds.has(sid))
  ) {
    return NextResponse.json(
      { error: "Step order does not match goal steps" },
      { status: 400 }
    );
  }

  for (let idx = 0; idx < requestedIds.length; idx++) {
    await db
      .update(goalSteps)
      .set({ sortOrder: idx })
      .where(and(eq(goalSteps.id, requestedIds[idx]), eq(goalSteps.goalId, goalId)));
  }

  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, goalId));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json({ ok: true, syncVersion: sync.version });
}
