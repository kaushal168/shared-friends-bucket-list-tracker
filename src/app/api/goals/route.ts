import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getGoalWithSteps, listGoalsWithSteps } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { getCurrentSessionUser } from "@/lib/session";
import { computeHorizonFromDate } from "@/lib/types";
import {
  isCompletionMode,
  isGoalCategory,
  isGoalHorizon,
  isGoalKind,
  isGoalOwner,
  isGoalStatus,
  sanitizeDate,
  sanitizeRecurMonths,
  sanitizeText,
} from "@/lib/validation";

export async function GET(request: Request) {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const includeArchived = searchParams.get("archived") === "true";

  const db = await getDb();
  const items = await listGoalsWithSteps(db, includeArchived);
  return NextResponse.json({ goals: items });
}

export async function POST(request: Request) {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const kind = isGoalKind(body.kind) ? body.kind : "timeline";
  const title = sanitizeText(body.title, 160);
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const notes = sanitizeText(body.notes, 1000);
  const category = isGoalCategory(body.category) ? body.category : "chaos";
  const targetDate = kind === "timeline" ? sanitizeDate(body.targetDate) : null;
  const horizon =
    kind === "timeline"
      ? targetDate
        ? computeHorizonFromDate(targetDate)
        : isGoalHorizon(body.horizon)
          ? body.horizon
          : null
      : null;
  const owner = isGoalOwner(body.owner) ? body.owner : "both";
  const completionMode =
    owner === "both" && isCompletionMode(body.completionMode)
      ? body.completionMode
      : "together";
  const recurMonths =
    kind === "timeline" ? sanitizeRecurMonths(body.recurMonths) : null;
  const status = isGoalStatus(body.status) ? body.status : "dreaming";

  const rawSteps = Array.isArray(body.steps) ? body.steps : [];
  const cleanSteps = rawSteps
    .map((s) => sanitizeText(s, 140))
    .filter((s) => s.length > 0)
    .slice(0, 15);

  const now = new Date();
  const db = await getDb();

  const [created] = await db
    .insert(goals)
    .values({
      kind,
      title,
      notes,
      category,
      horizon,
      targetDate,
      owner,
      completionMode,
      recurMonths,
      status,
      isArchived: false,
      createdBy: user,
      completedBy: status === "done" ? user : null,
      completedAt: status === "done" ? now : null,
      memoryNote: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (created && cleanSteps.length > 0) {
    await db.insert(goalSteps).values(
      cleanSteps.map((label, idx) => ({
        goalId: created.id,
        label,
        isDone: false,
        sortOrder: idx,
      }))
    );
  }

  const fullGoal = await getGoalWithSteps(db, created.id);
  return NextResponse.json({ goal: fullGoal }, { status: 201 });
}
