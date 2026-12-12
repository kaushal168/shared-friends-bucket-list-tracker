import type {
  CompletionMode,
  GoalCategory,
  GoalHorizon,
  GoalKind,
  CuriositySourceType,
  CuriosityTopic,
  GoalOwner,
  GoalStatus,
} from "./types";

const KINDS = new Set<GoalKind>(["timeline", "bucket"]);
const CATEGORIES = new Set<GoalCategory>([
  "travel",
  "creative",
  "productive",
  "growth",
  "health",
  "misc",
]);
const HORIZONS = new Set<GoalHorizon>([
  "this_month",
  "3_months",
  "6_months",
  "this_year",
]);
const OWNERS = new Set<GoalOwner>(["both", "user1", "user2"]);
const STATUSES = new Set<GoalStatus>(["dreaming", "in_progress", "done"]);
const COMPLETION_MODES = new Set<CompletionMode>(["together", "each"]);
const CURIOSITY_TOPICS = new Set<CuriosityTopic>([
  "ai_tech",
  "healthcare",
  "math_ideas",
  "dream_places",
  "origins",
  "true_stories",
  "mind_world",
]);
const CURIOSITY_SOURCE_TYPES = new Set<CuriositySourceType>([
  "curated",
  "manual",
  "auto",
]);

export function isGoalKind(v: unknown): v is GoalKind {
  return typeof v === "string" && KINDS.has(v as GoalKind);
}

export function isGoalCategory(v: unknown): v is GoalCategory {
  return typeof v === "string" && CATEGORIES.has(v as GoalCategory);
}

export function isGoalHorizon(v: unknown): v is GoalHorizon {
  return typeof v === "string" && HORIZONS.has(v as GoalHorizon);
}

export function isGoalOwner(v: unknown): v is GoalOwner {
  return typeof v === "string" && OWNERS.has(v as GoalOwner);
}

export function isGoalStatus(v: unknown): v is GoalStatus {
  return typeof v === "string" && STATUSES.has(v as GoalStatus);
}

export function isCompletionMode(v: unknown): v is CompletionMode {
  return typeof v === "string" && COMPLETION_MODES.has(v as CompletionMode);
}

export function isCuriosityTopic(v: unknown): v is CuriosityTopic {
  return typeof v === "string" && CURIOSITY_TOPICS.has(v as CuriosityTopic);
}

export function isCuriositySourceType(v: unknown): v is CuriositySourceType {
  return (
    typeof v === "string" &&
    CURIOSITY_SOURCE_TYPES.has(v as CuriositySourceType)
  );
}

export function sanitizeUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString().slice(0, 700);
  } catch {
    return null;
  }
}

export function sanitizeRecurMonths(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const num = Number(v);
  if (!Number.isInteger(num) || num < 1 || num > 36) return null;
  return num;
}

export function sanitizeRecurDays(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const num = Number(v);
  if (!Number.isInteger(num) || num < 1 || num > 365) return null;
  return num;
}

export function sanitizeText(v: unknown, maxLength: number): string {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, maxLength);
}

export function stripEmdashes(text: string): string {
  return text
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s*–\s*/g, " - ");
}

export function sanitizeDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}
