export type AppUser = "user1" | "user2";
export type GoalKind = "timeline" | "bucket";
export type GoalCategory =
  | "travel"
  | "creative"
  | "productive"
  | "growth"
  | "health"
  | "misc";
export type GoalHorizon = "this_month" | "3_months" | "6_months" | "this_year";
export type GoalOwner = "both" | "user1" | "user2";
export type GoalStatus = "dreaming" | "in_progress" | "done";
export type CompletionMode = "together" | "each";
export type PenaltyStatus = "none" | "pending" | "assigned";
export type CuriosityTopic =
  | "ai_tech"
  | "healthcare"
  | "math_ideas"
  | "dream_places"
  | "origins"
  | "true_stories"
  | "mind_world";
export type CuriositySourceType = "curated" | "manual" | "auto";

export interface CuriosityDTO {
  id: number;
  title: string;
  body: string;
  topic: CuriosityTopic;
  personalNote: string;
  sourceUrl: string | null;
  sourceType: CuriositySourceType;
  imageUrl: string | null;
  hasImage: boolean;
  isFavorite: boolean;
  discussFlag: boolean;
  isSeen: boolean;
  addedToBucket: boolean;
  createdBy: AppUser;
  createdAt: string;
  updatedAt: string;
}

export const CURIOSITY_TOPIC_META: Record<
  CuriosityTopic,
  {
    label: string;
    emoji: string;
    badgeClass: string;
    cardTintClass: string;
    accentHex: string;
  }
> = {
  ai_tech: {
    label: "AI & Tech",
    emoji: "🤖",
    badgeClass:
      "bg-sky-500/15 text-sky-900 border-sky-400/40 dark:bg-sky-400/15 dark:text-sky-200 dark:border-sky-400/25",
    cardTintClass: "from-sky-500/10 via-cyan-500/5 to-indigo-500/5",
    accentHex: "#0EA5E9",
  },
  healthcare: {
    label: "Healthcare & Body",
    emoji: "🩺",
    badgeClass:
      "bg-emerald-500/15 text-emerald-900 border-emerald-400/40 dark:bg-emerald-400/15 dark:text-emerald-200 dark:border-emerald-400/25",
    cardTintClass: "from-emerald-500/10 via-teal-500/5 to-cyan-500/5",
    accentHex: "#10B981",
  },
  math_ideas: {
    label: "Math & Deep Ideas",
    emoji: "∞",
    badgeClass:
      "bg-violet-500/15 text-violet-900 border-violet-400/40 dark:bg-violet-400/15 dark:text-violet-200 dark:border-violet-400/25",
    cardTintClass: "from-violet-500/10 via-purple-500/5 to-fuchsia-500/5",
    accentHex: "#8B5CF6",
  },
  dream_places: {
    label: "Dream Places",
    emoji: "🗺️",
    badgeClass:
      "bg-orange-500/15 text-orange-900 border-orange-400/40 dark:bg-orange-400/15 dark:text-orange-200 dark:border-orange-400/25",
    cardTintClass: "from-orange-500/10 via-amber-500/5 to-rose-500/5",
    accentHex: "#FB923C",
  },
  origins: {
    label: "Food & Word Origins",
    emoji: "🥐",
    badgeClass:
      "bg-yellow-500/15 text-yellow-950 border-yellow-500/40 dark:bg-yellow-400/15 dark:text-yellow-200 dark:border-yellow-400/25",
    cardTintClass: "from-yellow-500/10 via-amber-500/5 to-orange-500/5",
    accentHex: "#EAB308",
  },
  true_stories: {
    label: "Wild True Stories",
    emoji: "⚡",
    badgeClass:
      "bg-rose-500/15 text-rose-900 border-rose-400/40 dark:bg-rose-400/15 dark:text-rose-200 dark:border-rose-400/25",
    cardTintClass: "from-rose-500/10 via-pink-500/5 to-amber-500/5",
    accentHex: "#F43F5E",
  },
  mind_world: {
    label: "Mind & World",
    emoji: "🧠",
    badgeClass:
      "bg-amber-500/15 text-amber-900 border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/25",
    cardTintClass: "from-amber-500/10 via-orange-500/5 to-yellow-500/5",
    accentHex: "#F59E0B",
  },
};

export interface UserNames {
  user1: string;
  user2: string;
}

export interface GoalStepDTO {
  id: number;
  goalId: number;
  label: string;
  isDone: boolean;
  sortOrder: number;
}

export interface GoalPhotoDTO {
  id: number;
  goalId: number;
  mimeType: string;
  caption: string;
  uploadedBy: AppUser;
  createdAt: string;
}

export interface GoalDTO {
  id: number;
  kind: GoalKind;
  title: string;
  notes: string;
  category: GoalCategory;
  horizon: GoalHorizon | null;
  targetDate: string | null;
  owner: GoalOwner;
  completionMode: CompletionMode;
  recurMonths: number | null;
  recurDays: number | null;
  status: GoalStatus;
  isArchived: boolean;
  createdBy: AppUser;
  completedBy: AppUser | null;
  completedAt: string | null;
  memoryNote: string | null;
  penaltyStatus: PenaltyStatus;
  penaltyText: string | null;
  penaltyBy: AppUser | null;
  createdAt: string;
  updatedAt: string;
  steps: GoalStepDTO[];
  photos: GoalPhotoDTO[];
}

export function getOwnerLabel(owner: GoalOwner, names: UserNames): string {
  if (owner === "user1") return names.user1;
  if (owner === "user2") return names.user2;
  return "Both of Us";
}

export function getOwnerShortTag(owner: GoalOwner, names: UserNames): string {
  const i1 = (names.user1.trim()[0] || "1").toUpperCase();
  const i2 = (names.user2.trim()[0] || "2").toUpperCase();
  if (owner === "user1") return i1;
  if (owner === "user2") return i2;
  return `${i1}+${i2}`;
}

export function getOtherUser(user: AppUser): AppUser {
  return user === "user1" ? "user2" : "user1";
}

export function computeHorizonFromDate(
  targetDate: string | null,
  now = new Date()
): GoalHorizon | null {
  if (!targetDate) return null;
  const target = new Date(`${targetDate}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;
  const diffDays = Math.ceil(
    (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays <= 31) return "this_month";
  if (diffDays <= 95) return "3_months";
  if (diffDays <= 190) return "6_months";
  return "this_year";
}

export function getEffectiveHorizon(
  goal: Pick<GoalDTO, "targetDate" | "horizon">,
  now = new Date()
): GoalHorizon | null {
  if (goal.targetDate) {
    return computeHorizonFromDate(goal.targetDate, now);
  }
  return goal.horizon;
}

export function addDaysToDate(
  baseDateStr: string | null,
  days: number,
  now = new Date()
): string {
  const base =
    baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)
      ? new Date(`${baseDateStr}T12:00:00`)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);

  const target = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + days,
    12,
    0,
    0
  );
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addMonthsToDate(
  baseDateStr: string | null,
  months: number,
  now = new Date()
): string {
  const base =
    baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)
      ? new Date(`${baseDateStr}T12:00:00`)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);

  const day = base.getDate();
  const target = new Date(base.getFullYear(), base.getMonth() + months, 1, 12);
  const lastDayOfTargetMonth = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0
  ).getDate();
  target.setDate(Math.min(day, lastDayOfTargetMonth));

  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const CATEGORY_META: Record<
  GoalCategory,
  {
    label: string;
    emoji: string;
    badgeClass: string;
    accentHex: string;
    softBgClass: string;
  }
> = {
  travel: {
    label: "Travel & Food",
    emoji: "🧭",
    badgeClass:
      "bg-cyan-500/15 text-cyan-800 border-cyan-400/35 dark:bg-cyan-400/15 dark:text-cyan-300 dark:border-cyan-400/25",
    accentHex: "#06B6D4",
    softBgClass: "from-cyan-500/10 to-sky-500/5",
  },
  creative: {
    label: "Creative & Fun",
    emoji: "✨",
    badgeClass:
      "bg-violet-500/15 text-violet-800 border-violet-400/35 dark:bg-violet-400/15 dark:text-violet-300 dark:border-violet-400/25",
    accentHex: "#8B5CF6",
    softBgClass: "from-violet-500/10 to-indigo-500/5",
  },
  productive: {
    label: "Professional & Productive",
    emoji: "💻",
    badgeClass:
      "bg-sky-500/15 text-sky-800 border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/25",
    accentHex: "#0EA5E9",
    softBgClass: "from-sky-500/10 to-blue-500/5",
  },
  growth: {
    label: "Big Wins",
    emoji: "🏆",
    badgeClass:
      "bg-amber-500/20 text-amber-900 border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25",
    accentHex: "#EAB308",
    softBgClass: "from-amber-500/10 to-yellow-500/5",
  },
  health: {
    label: "Health & Habits",
    emoji: "🌱",
    badgeClass:
      "bg-emerald-500/15 text-emerald-800 border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/25",
    accentHex: "#10B981",
    softBgClass: "from-emerald-500/10 to-teal-500/5",
  },
  misc: {
    label: "Side Quests & Misc",
    emoji: "🎲",
    badgeClass:
      "bg-rose-500/15 text-rose-800 border-rose-400/35 dark:bg-rose-400/15 dark:text-rose-300 dark:border-rose-400/25",
    accentHex: "#F43F5E",
    softBgClass: "from-rose-500/10 to-pink-500/5",
  },
};

export function normalizeGoalCategory(raw: string): GoalCategory {
  if (raw === "food") return "travel";
  if (raw === "chaos") return "creative";
  if (raw in CATEGORY_META) return raw as GoalCategory;
  return "misc";
}

export function getCategoryMeta(raw: string) {
  return CATEGORY_META[normalizeGoalCategory(raw)];
}

export const HORIZON_META: Record<
  GoalHorizon,
  { label: string; shortLabel: string; accentClass: string; badgeClass: string }
> = {
  this_month: {
    label: "This Month",
    shortLabel: "1M",
    accentClass: "text-rose-600 dark:text-rose-400",
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  },
  "3_months": {
    label: "3-Month Sprint",
    shortLabel: "3M",
    accentClass: "text-violet-600 dark:text-violet-400",
    badgeClass:
      "bg-violet-500/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  },
  "6_months": {
    label: "6-Month Horizon",
    shortLabel: "6M",
    accentClass: "text-teal-600 dark:text-teal-400",
    badgeClass:
      "bg-teal-500/12 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
  },
  this_year: {
    label: "Longer Horizon (6M+)",
    shortLabel: "6M+",
    accentClass: "text-amber-600 dark:text-amber-400",
    badgeClass:
      "bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  },
};

export const OWNER_STYLE: Record<GoalOwner, { pillClass: string }> = {
  both: {
    pillClass:
      "bg-gradient-to-r from-sky-500/15 via-violet-500/15 to-fuchsia-500/15 text-zinc-800 dark:text-zinc-100 border-violet-400/35",
  },
  user1: {
    pillClass:
      "bg-blue-500/15 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200 border-blue-400/35",
  },
  user2: {
    pillClass:
      "bg-fuchsia-500/15 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-200 border-fuchsia-400/35",
  },
};
