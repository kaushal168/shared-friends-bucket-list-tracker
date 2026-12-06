import { eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getGoalWithSteps, listGoalsWithSteps } from "@/db/queries";
import { goals, goalSteps } from "@/db/schema";
import { MULTI_MODE_LIMITS } from "@/lib/app-mode";
import { resolveClientDateNow } from "@/lib/deadline-rules";
import { getCurrentSession } from "@/lib/session";
import { computeHorizonFromDate } from "@/lib/types";
import {
  isCompletionMode,
  isGoalCategory,
  isGoalHorizon,
  isGoalKind,
  isGoalOwner,
  isGoalStatus,
  sanitizeDate,
  sanitizeRecurDays,
  sanitizeRecurMonths,
  sanitizeText,
} from "@/lib/validation";

export async function GET(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const includeArchived = searchParams.get("archived") === "true";

  const db = await getDb();
  const items = await listGoalsWithSteps(db, includeArchived, session.roomId);
  return NextResponse.json({ goals: items });
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const db = await getDb();

  if (session.mode === "multi" && session.roomId !== null) {
    const existingCount = await db
      .select({ id: goals.id })
      .from(goals)
      .where(eq(goals.roomId, session.roomId));

    if (existingCount.length >= MULTI_MODE_LIMITS.maxGoalsPerRoom) {
      return NextResponse.json(
        {
          error: `Room limit reached (${MULTI_MODE_LIMITS.maxGoalsPerRoom} goals). Archive or delete old goals first.`,
        },
        { status: 400 }
      );
    }
  }

  const kind = isGoalKind(body.kind) ? body.kind : "timeline";
  const title = sanitizeText(body.title, 160);
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const notes = sanitizeText(body.notes, 1000);
  const category = isGoalCategory(body.category) ? body.category : "chaos";
  const targetDate = kind === "timeline" ? sanitizeDate(body.targetDate) : null;
  const now = new Date();
  const clientNow = resolveClientDateNow(
    request.headers.get("x-client-date"),
    now
  );
  const horizon =
    kind === "timeline"
      ? targetDate
        ? computeHorizonFromDate(targetDate, clientNow)
        : isGoalHorizon(body.horizon)
          ? body.horizon
          : null
      : null;
  const owner = isGoalOwner(body.owner) ? body.owner : "both";
  const completionMode =
    owner === "both" && isCompletionMode(body.completionMode)
      ? body.completionMode
      : "together";
  const recurDays =
    kind === "timeline" ? sanitizeRecurDays(body.recurDays) : null;
  const recurMonths =
    kind === "timeline" && !recurDays
      ? sanitizeRecurMonths(body.recurMonths)
      : null;
  const status = isGoalStatus(body.status) ? body.status : "dreaming";

  const rawSteps = Array.isArray(body.steps) ? body.steps : [];
  const cleanSteps = rawSteps
    .map((s) => sanitizeText(s, 140))
    .filter((s) => s.length > 0)
    .slice(0, 15);

  const [created] = await db
    .insert(goals)
    .values({
      roomId: session.roomId,
      kind,
      title,
      notes,
      category,
      horizon,
      targetDate,
      owner,
      completionMode,
      recurMonths,
      recurDays,
      status,
      isArchived: false,
      createdBy: session.user,
      completedBy: status === "done" ? session.user : null,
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

  // Keep lint happy if isNull is imported for parity
  void isNull;

  const fullGoal = await getGoalWithSteps(db, created.id, session.roomId);
  return NextResponse.json({ goal: fullGoal }, { status: 201 });
}
