import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { goals, goalSteps } from "@/db/schema";
import { getCurrentSessionUser } from "@/lib/session";
import { sanitizeText } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const goalId = Number(id);
  if (!Number.isInteger(goalId) || goalId <= 0) {
    return NextResponse.json({ error: "Invalid goal id" }, { status: 400 });
  }

  let body: { label?: unknown };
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
  const parent = await db
    .select({ id: goals.id })
    .from(goals)
    .where(eq(goals.id, goalId))
    .limit(1);

  if (!parent[0]) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  const existingSteps = await db
    .select({ id: goalSteps.id })
    .from(goalSteps)
    .where(eq(goalSteps.goalId, goalId));

  const [step] = await db
    .insert(goalSteps)
    .values({
      goalId,
      label,
      isDone: false,
      sortOrder: existingSteps.length,
    })
    .returning();

  await db
    .update(goals)
    .set({ updatedAt: new Date() })
    .where(eq(goals.id, goalId));

  return NextResponse.json({ step }, { status: 201 });
}
