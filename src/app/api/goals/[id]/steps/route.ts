import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { touchSyncState } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { sanitizeText } from "@/lib/validation";

export async function POST(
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

  let body: {
    label?: unknown;
    afterStepId?: unknown;
    insertAt?: unknown;
    isDone?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const label = sanitizeText(body.label, 140);
  if (!label) {
    return NextResponse.json({ error: "Step label is required" }, { status: 400 });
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
    .select({ id: goalSteps.id, sortOrder: goalSteps.sortOrder })
    .from(goalSteps)
    .where(eq(goalSteps.goalId, goalId))
    .orderBy(asc(goalSteps.sortOrder), asc(goalSteps.id));

  let targetIdx = existingSteps.length;
  if (typeof body.afterStepId === "number") {
    const foundIdx = existingSteps.findIndex((s) => s.id === body.afterStepId);
    if (foundIdx >= 0) {
      targetIdx = foundIdx + 1;
    }
  } else if (
    typeof body.insertAt === "number" &&
    Number.isInteger(body.insertAt)
  ) {
    targetIdx = Math.max(0, Math.min(existingSteps.length, body.insertAt));
  }

  // Shift steps at or after targetIdx so the new step lands right at targetIdx cleanly
  for (let i = targetIdx; i < existingSteps.length; i++) {
    await db
      .update(goalSteps)
      .set({ sortOrder: i + 1 })
      .where(eq(goalSteps.id, existingSteps[i].id));
  }

  const [step] = await db
    .insert(goalSteps)
    .values({
      goalId,
      label,
      isDone: body.isDone === true,
      sortOrder: targetIdx,
    })
    .returning();

  // Ensure preceding steps stay contiguous
  for (let i = 0; i < targetIdx; i++) {
    if (existingSteps[i].sortOrder !== i) {
      await db
        .update(goalSteps)
        .set({ sortOrder: i })
        .where(eq(goalSteps.id, existingSteps[i].id));
    }
  }

  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, goalId));

  const sync = await touchSyncState(db, session.roomId, session.user);
  return NextResponse.json(
    { step, syncVersion: sync.version },
    { status: 201 }
  );
}
