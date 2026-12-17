import type {
  AppUser,
  GoalKind,
  GoalOwner,
  GoalStatus,
  PenaltyStatus,
} from "./types";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface DeadlineRuleGoal {
  kind: GoalKind;
  owner: GoalOwner;
  targetDate: string | null;
  status: GoalStatus;
  penaltyStatus?: PenaltyStatus | null;
  createdAt: Date | string | number;
}

export function toLocalDateStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Resolves a client-supplied YYYY-MM-DD local date bounded to +/- 1 calendar day
 * around server UTC time (covers every Earth timezone without trusting arbitrary spoofed dates).
 */
export function resolveClientDateNow(
  rawClientDate: string | null | undefined,
  serverNow = new Date(),
): Date {
  const clean = rawClientDate?.trim();
  if (!clean || !/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return serverNow;
  }

  const [y, m, d] = clean.split("-").map(Number);
  const candidateUtcNoon = Date.UTC(y, m - 1, d, 12, 0, 0);
  const candidateCheck = new Date(candidateUtcNoon);
  if (
    candidateCheck.getUTCFullYear() !== y ||
    candidateCheck.getUTCMonth() !== m - 1 ||
    candidateCheck.getUTCDate() !== d
  ) {
    return serverNow;
  }

  const serverUtcNoon = Date.UTC(
    serverNow.getUTCFullYear(),
    serverNow.getUTCMonth(),
    serverNow.getUTCDate(),
    12,
    0,
    0,
  );

  if (Math.abs(candidateUtcNoon - serverUtcNoon) > 24 * 60 * 60 * 1000) {
    return serverNow;
  }

  return new Date(
    y,
    m - 1,
    d,
    serverNow.getHours(),
    serverNow.getMinutes(),
    serverNow.getSeconds(),
  );
}

export function addDaysToDateStr(days: number, now = new Date()): string {
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
    12,
    0,
    0,
  );
  return toLocalDateStr(target);
}

function getCreatedAtMs(createdAt: Date | string | number): number {
  if (createdAt instanceof Date) return createdAt.getTime();
  if (typeof createdAt === "number") return createdAt;
  const parsed = Date.parse(createdAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function isGoalOverdue(
  goal: Pick<DeadlineRuleGoal, "kind" | "targetDate" | "status">,
  now = new Date(),
): boolean {
  if (goal.kind !== "timeline" || !goal.targetDate || goal.status === "done") {
    return false;
  }
  return goal.targetDate < toLocalDateStr(now);
}

/**
 * Goals created 7+ days ago cannot have their target date pushed on the target day itself
 * by the solo owner; goals created within the last 7 days or shared "both" goals remain flexible.
 */
export function isSameDayTargetLocked(
  goal: DeadlineRuleGoal,
  currentUser: AppUser,
  now = new Date(),
): boolean {
  if (
    goal.kind !== "timeline" ||
    goal.owner === "both" ||
    goal.owner !== currentUser ||
    goal.status === "done" ||
    !goal.targetDate
  ) {
    return false;
  }

  if (goal.targetDate !== toLocalDateStr(now)) {
    return false;
  }

  const createdMs = getCreatedAtMs(goal.createdAt);
  return now.getTime() - createdMs >= SEVEN_DAYS_MS;
}

export function canEditTargetDate(
  goal: DeadlineRuleGoal,
  nextTargetDate: string | null,
  currentUser: AppUser,
  now = new Date(),
): { allowed: true } | { allowed: false; reason: string } {
  if (nextTargetDate === goal.targetDate) {
    return { allowed: true };
  }

  const penalty = goal.penaltyStatus ?? "none";
  if (penalty === "pending" || penalty === "assigned") {
    return {
      allowed: false,
      reason: "Settle the active no-veto pick before changing the target date.",
    };
  }

  if (isSameDayTargetLocked(goal, currentUser, now)) {
    return {
      allowed: false,
      reason:
        "Locked on target day (created 7+ days ago). Finish today or choose tomorrow.",
    };
  }

  return { allowed: true };
}

export function canDeleteGoal(
  goal: DeadlineRuleGoal,
  currentUser: AppUser,
  now = new Date(),
): { allowed: true } | { allowed: false; reason: string } {
  if (
    goal.kind !== "timeline" ||
    goal.owner === "both" ||
    goal.status === "done"
  ) {
    return { allowed: true };
  }

  // The other partner can always forgive/remove a solo goal.
  if (goal.owner !== currentUser) {
    return { allowed: true };
  }

  const penalty = goal.penaltyStatus ?? "none";
  if (penalty === "pending" || penalty === "assigned") {
    return {
      allowed: false,
      reason: "Locked while a no-veto pick is active.",
    };
  }

  if (isGoalOverdue(goal, now)) {
    return {
      allowed: false,
      reason:
        "Locked past deadline. Add days, take a pick, or ask your partner to delete.",
    };
  }

  return { allowed: true };
}

/**
 * Returns whole calendar-day delta between `targetDate` (YYYY-MM-DD) and `now`'s local calendar date:
 * 0 => today, positive => days remaining, negative => days overdue.
 */
export function getCountdownDiffDays(
  targetDate: string | null | undefined,
  now = new Date(),
): number | null {
  const clean = targetDate?.trim();
  if (!clean || !/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;

  const [y, m, d] = clean.split("-").map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  const check = new Date(targetUtc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }

  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetUtc - todayUtc) / ONE_DAY_MS);
}

export function formatCountdownLabel(
  targetDate: string | null | undefined,
  now = new Date(),
): string | null {
  const diffDays = getCountdownDiffDays(targetDate, now);
  if (diffDays === null) return null;
  if (diffDays === 0) return "Due today";
  if (diffDays > 0) return `${diffDays}d left`;
  return `${Math.abs(diffDays)}d past`;
}

/**
 * Timeline & Bucket List keep active goals and wins marked done within the last 14 days.
 * Older completed wins move exclusively to Wins & Memories.
 */
export function isGoalRecentlyDoneOrActive(
  goal: {
    status: GoalStatus;
    completedAt?: string | number | Date | null;
    updatedAt: string | number | Date;
  },
  now = new Date(),
): boolean {
  if (goal.status !== "done") return true;
  const rawTimestamp = goal.completedAt || goal.updatedAt;
  const doneMs = new Date(rawTimestamp).getTime();
  if (Number.isNaN(doneMs)) return false;
  return now.getTime() - doneMs < FOURTEEN_DAYS_MS;
}
