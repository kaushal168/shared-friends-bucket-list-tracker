"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Dices,
  Film,
  Lock,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  canDeleteGoal,
  formatCountdownLabel,
  isGoalOverdue,
  isGoalRecentlyDoneOrActive,
  isSameDayTargetLocked,
} from "@/lib/deadline-rules";
import { stripHighlightMarkers } from "@/lib/highlights";
import {
  CATEGORY_META,
  getCategoryMeta,
  getEffectiveHorizon,
  getOtherUser,
  getOwnerLabel,
  getOwnerShortTag,
  HORIZON_META,
  OWNER_STYLE,
  type AppUser,
  type GoalCategory,
  type GoalDTO,
  type GoalHorizon,
  type GoalOwner,
  type GoalStatus,
  type UserNames,
} from "@/lib/types";
import { HighlightedText } from "./HighlightedText";
import { HighlightInput } from "./HighlightInput";

type TimelineSort = "deadline" | "progress" | "updated" | "alpha";

interface TimelineViewProps {
  currentUser: AppUser;
  userNames: UserNames;
  goals: GoalDTO[];
  onEdit: (goal: GoalDTO) => void;
  onDelete: (goalId: number) => void;
  onArchive: (goalId: number, isArchived: boolean) => void;
  onStatusChange: (goal: GoalDTO, status: GoalStatus) => void;
  onToggleStep: (goalId: number, stepId: number, isDone: boolean) => void;
  onEditStep: (goalId: number, stepId: number, label: string) => void;
  onAddStep: (goalId: number, label: string) => void;
  onDeleteStep: (goalId: number, stepId: number) => void;
  onCopyStep: (goalId: number, stepId: number) => void;
  onReorderSteps: (goalId: number, orderedStepIds: number[]) => void;
  onStopRepeating: (goalId: number) => void;
  onDeadlineAction: (
    goalId: number,
    action:
      | { penaltyAction: "extend"; days: number }
      | { penaltyAction: "request_pick" }
      | { penaltyAction: "assign_pick"; penaltyText: string }
      | { penaltyAction: "settle" }
  ) => void;
  onUpdateNotes: (goalId: number, notes: string) => void;
}

function getGoalProgress(goal: GoalDTO): number {
  if (goal.status === "done") return 100;
  if (goal.steps.length > 0) {
    const done = goal.steps.filter((s) => s.isDone).length;
    return Math.round((done / goal.steps.length) * 100);
  }
  return goal.status === "in_progress" ? 35 : 0;
}

export function TimelineView({
  currentUser,
  userNames,
  goals,
  onEdit,
  onDelete,
  onArchive,
  onStatusChange,
  onToggleStep,
  onEditStep,
  onAddStep,
  onDeleteStep,
  onCopyStep,
  onReorderSteps,
  onStopRepeating,
  onDeadlineAction,
  onUpdateNotes,
}: TimelineViewProps) {
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | "all">(
    "all"
  );
  const [catFilter, setCatFilter] = useState<GoalCategory | "all">("all");
  const [ownerFilter, setOwnerFilter] = useState<GoalOwner | "all">("all");
  const [sortBy, setSortBy] = useState<TimelineSort>("deadline");
  const [stepInputs, setStepInputs] = useState<Record<number, string>>({});
  const [penaltyInputs, setPenaltyInputs] = useState<Record<number, string>>({});
  const [editingStepId, setEditingStepId] = useState<number | null>(null);
  const [editingStepDraft, setEditingStepDraft] = useState("");
  const [pickedGoalId, setPickedGoalId] = useState<number | null>(null);
  const [focusedGoalId, setFocusedGoalId] = useState<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const lastStepTapRef = useRef<{ stepId: number; time: number } | null>(null);

  const startEditingStep = (stepId: number, label: string) => {
    setEditingStepId(stepId);
    setEditingStepDraft(label);
  };

  useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current);
      }
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const revealGoalCard = (goalId: number) => {
    if (!filtered.some((g) => g.id === goalId)) {
      setHorizonFilter("all");
      setCatFilter("all");
      setOwnerFilter("all");
    }
    setPickedGoalId(null);
    setFocusedGoalId(goalId);

    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
    }

    scrollTimerRef.current = window.setTimeout(() => {
      document
        .getElementById(`timeline-goal-${goalId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);

    focusTimerRef.current = window.setTimeout(() => {
      setFocusedGoalId((curr) => (curr === goalId ? null : curr));
    }, 2800);
  };

  const submitQuickStep = (goalId: number) => {
    const val = (stepInputs[goalId] ?? "").trim();
    if (!stripHighlightMarkers(val).trim()) return;
    onAddStep(goalId, val);
    setStepInputs((prev) => ({ ...prev, [goalId]: "" }));
  };

  const filtered = useMemo(() => {
    const list = goals.filter((g) => {
      if (g.kind !== "timeline") return false;
      if (!isGoalRecentlyDoneOrActive(g)) return false;
      const effHorizon = getEffectiveHorizon(g);
      if (horizonFilter !== "all" && effHorizon !== horizonFilter) return false;
      if (catFilter !== "all" && g.category !== catFilter) return false;
      if (ownerFilter !== "all" && g.owner !== ownerFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "alpha") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "updated") {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortBy === "progress") {
        const diff = getGoalProgress(b) - getGoalProgress(a);
        if (diff !== 0) return diff;
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      // "deadline": keep active items before done items, then soonest targetDate first
      if ((a.status === "done") !== (b.status === "done")) {
        return a.status === "done" ? 1 : -1;
      }
      if (a.targetDate && b.targetDate) {
        const cmp = a.targetDate.localeCompare(b.targetDate);
        if (cmp !== 0) return cmp;
      } else if (a.targetDate || b.targetDate) {
        return a.targetDate ? -1 : 1;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [goals, horizonFilter, catFilter, ownerFilter, sortBy]);

  const hasActiveFilters =
    horizonFilter !== "all" || catFilter !== "all" || ownerFilter !== "all";

  const otherUserLabel = getOwnerLabel(getOtherUser(currentUser), userNames);

  return (
    <section className="space-y-5">
      {/* Filters & Sort */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setHorizonFilter("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                horizonFilter === "all"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
              }`}
            >
              All Horizons
            </button>
            {(Object.keys(HORIZON_META) as GoalHorizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonFilter(h)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  horizonFilter === h
                    ? "bg-gradient-to-r from-rose-500 to-violet-600 text-white shadow-sm"
                    : "bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
                }`}
              >
                {HORIZON_META[h].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200">
              <ArrowUpDown className="h-3.5 w-3.5 text-violet-500" />
              <select
                aria-label="Sort timeline goals"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as TimelineSort)}
                className="bg-transparent pr-1 outline-none"
              >
                <option value="deadline" className="text-zinc-900">
                  Sort: Soonest Deadline
                </option>
                <option value="progress" className="text-zinc-900">
                  Sort: Most Progress
                </option>
                <option value="updated" className="text-zinc-900">
                  Sort: Recently Updated
                </option>
                <option value="alpha" className="text-zinc-900">
                  Sort: A to Z
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                const candidates = filtered.filter((g) => g.status !== "done");
                const pool =
                  candidates.length > 0
                    ? candidates
                    : goals.filter(
                        (g) => g.kind === "timeline" && g.status !== "done"
                      );
                if (pool.length === 0) return;
                const avoidLast =
                  pool.length > 1
                    ? pool.filter((g) => g.id !== pickedGoalId)
                    : pool;
                const pick =
                  avoidLast[Math.floor(Math.random() * avoidLast.length)];
                setPickedGoalId(pick.id);
              }}
              title="Really just want to get into it? Spin me"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-bold text-white shadow-md transition hover:brightness-110 hover:shadow-lg active:scale-95"
              style={{ background: "var(--accent-grad)" }}
            >
              <Dices className="h-3.5 w-3.5" />
              Spin Me
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFilter("all")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              catFilter === "all"
                ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                : "bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
            }`}
          >
            All Categories
          </button>
          {(Object.keys(CATEGORY_META) as GoalCategory[]).map((cat) => {
            const meta = CATEGORY_META[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  catFilter === cat
                    ? `${meta.badgeClass} ring-2 ring-violet-500/30`
                    : "border-transparent bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
                }`}
              >
                {meta.emoji} {meta.label}
              </button>
            );
          })}
        </div>

        {/* Spin Me Spotlight */}
        {(() => {
          const pickedGoal = pickedGoalId
            ? goals.find((g) => g.id === pickedGoalId && g.status !== "done")
            : null;
          return (
            <AnimatePresence>
              {pickedGoal && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-violet-400/40 bg-gradient-to-r from-rose-500/10 via-violet-500/10 to-teal-500/10 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                      style={{ background: "var(--accent-grad)" }}
                    >
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">
                          Really just want to get into it? Try this:
                        </p>
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                          {pickedGoal.status === "in_progress"
                            ? "Active"
                            : "Planned"}
                        </span>
                      </div>
                      <p className="font-display text-base font-bold">
                        {pickedGoal.title}
                      </p>
                      {pickedGoal.notes && (
                        <p className="text-xs text-zinc-600 dark:text-zinc-300">
                          <HighlightedText text={pickedGoal.notes} />
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => revealGoalCard(pickedGoal.id)}
                      className="cursor-pointer rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 dark:bg-white dark:text-zinc-900"
                    >
                      Let&apos;s Go!
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickedGoalId(null)}
                      className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-white/60 dark:hover:bg-white/10"
                    >
                      Dismiss
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          );
        })()}

        <div className="flex flex-wrap gap-1.5">
          {(["all", "both", "user1", "user2"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOwnerFilter(o)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                ownerFilter === o
                  ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                  : "border-zinc-200/80 bg-white/70 text-zinc-500 hover:border-zinc-300 hover:text-zinc-800 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-200"
              }`}
            >
              {o === "all" ? "Everyone" : getOwnerLabel(o, userNames)}
            </button>
          ))}
        </div>
      </div>

      {/* Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
          <p className="font-display text-base font-semibold">
            {hasActiveFilters
              ? "No timeline goals match those filters"
              : "No timeline goals here yet!"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {hasActiveFilters
              ? "Try switching horizon, category, or partner filters."
              : "Add a goal with a target date to place it automatically in a horizon."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setHorizonFilter("all");
                setCatFilter("all");
                setOwnerFilter("all");
              }}
              className="mt-4 cursor-pointer rounded-full border border-zinc-200/80 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((goal) => {
            const cat = getCategoryMeta(goal.category);
            const ownerStyle = OWNER_STYLE[goal.owner];
            const ownerLabel = getOwnerLabel(goal.owner, userNames);
            const ownerTag = getOwnerShortTag(goal.owner, userNames);
            const effHorizon = getEffectiveHorizon(goal);
            const horizon = effHorizon ? HORIZON_META[effHorizon] : null;
            const countdown =
              goal.status === "done"
                ? null
                : formatCountdownLabel(goal.targetDate);
            const totalSteps = goal.steps.length;
            const doneSteps = goal.steps.filter((s) => s.isDone).length;
            const progress = getGoalProgress(goal);
            const isSoloSplit =
              goal.owner === "both" &&
              goal.completionMode === "each" &&
              goal.status !== "done";
            const overdue = isGoalOverdue(goal);
            const sameDayLocked = isSameDayTargetLocked(goal, currentUser);
            const deleteCheck = canDeleteGoal(goal, currentUser);
            const penaltyStatus = goal.penaltyStatus ?? "none";
            const isSoloGoal = goal.owner !== "both";
            const partnerLabel = isSoloGoal
              ? getOwnerLabel(
                  getOtherUser(goal.owner as AppUser),
                  userNames
                )
              : "";
            const isPenaltyPartner = isSoloGoal && currentUser !== goal.owner;

            return (
              <motion.article
                layout
                id={`timeline-goal-${goal.id}`}
                key={goal.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -3 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                className={`group relative overflow-hidden rounded-3xl border bg-gradient-to-br ${cat.softBgClass} p-5 pt-6 shadow-sm transition-shadow duration-200 hover:shadow-xl ${
                  focusedGoalId === goal.id
                    ? "border-violet-500 ring-2 ring-violet-500/70 shadow-xl shadow-violet-500/20 dark:border-violet-400 dark:ring-violet-400/70"
                    : goal.status === "done"
                      ? "border-emerald-400/50 bg-emerald-500/5"
                      : "border-zinc-200/80 bg-white/85 dark:border-white/10 dark:bg-[#191625]/85"
                }`}
              >
                {/* Category Glow Ribbon */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 opacity-85 transition-opacity group-hover:opacity-100"
                  style={{
                    background: `linear-gradient(90deg, ${cat.accentHex}, #845EF7)`,
                  }}
                />

                {/* Top Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}
                    >
                      {cat.emoji} {cat.label}
                    </span>
                    {horizon && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${horizon.badgeClass}`}
                      >
                        {horizon.label}
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ownerStyle.pillClass}`}
                    >
                      {ownerTag} · {ownerLabel}
                    </span>
                    {(goal.recurDays || goal.recurMonths) && (
                      <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <Repeat className="h-2.5 w-2.5" />
                          {goal.recurDays
                            ? goal.recurDays === 7
                              ? "Every 1w"
                              : `Every ${goal.recurDays}d`
                            : `Every ${goal.recurMonths}m`}
                        </span>
                        {goal.status !== "done" && (
                          <button
                            type="button"
                            onClick={() => onStopRepeating(goal.id)}
                            aria-label="Stop repeating"
                            title="Stop repeating after this cycle"
                            className="inline-flex items-center gap-1 rounded-full border border-zinc-300/80 bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 transition hover:border-rose-300 hover:bg-rose-500/10 hover:text-rose-600 dark:border-white/15 dark:bg-white/10 dark:text-zinc-300 dark:hover:text-rose-300"
                          >
                            <X className="h-2.5 w-2.5" />
                            Stop repeating
                          </button>
                        )}
                      </>
                    )}
                    {isSoloSplit && (
                      <span
                        title={`Marking done logs your win and leaves it for ${otherUserLabel}`}
                        className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300"
                      >
                        <Users className="h-2.5 w-2.5" />
                        Each of Us
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(goal)}
                      aria-label="Edit goal"
                      className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {goal.status === "done" && (
                      <button
                        type="button"
                        onClick={() => onArchive(goal.id, true)}
                        title="Archive win (keeps memory)"
                        aria-label="Archive goal"
                        className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-amber-600 dark:hover:bg-white/10"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!deleteCheck.allowed}
                      onClick={() => {
                        if (deleteCheck.allowed) onDelete(goal.id);
                      }}
                      title={
                        deleteCheck.allowed
                          ? "Delete goal"
                          : deleteCheck.reason
                      }
                      aria-label={
                        deleteCheck.allowed
                          ? "Delete goal"
                          : "Delete locked past deadline"
                      }
                      className={`rounded-full p-1.5 transition ${
                        deleteCheck.allowed
                          ? "text-zinc-400 hover:bg-white/80 hover:text-rose-600 dark:hover:bg-white/10"
                          : "cursor-not-allowed text-zinc-400/45"
                      }`}
                    >
                      {deleteCheck.allowed ? (
                        <Trash2 className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Title & Notes */}
                <div className="mt-3 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onStatusChange(
                        goal,
                        goal.status === "done" ? "in_progress" : "done"
                      )
                    }
                    title={
                      isSoloSplit
                        ? `Mark my part done (passes to ${otherUserLabel})`
                        : "Toggle goal completion"
                    }
                    aria-label="Toggle goal completion"
                    className="mt-0.5 shrink-0 transition active:scale-90"
                  >
                    {goal.status === "done" ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                    ) : (
                      <Circle className="h-6 w-6 text-zinc-300 hover:text-violet-500 dark:text-zinc-600" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <h3
                      className={`font-display text-base font-bold leading-snug ${
                        goal.status === "done"
                          ? "line-through opacity-65"
                          : ""
                      }`}
                    >
                      {goal.title}
                    </h3>
                    {goal.notes && (
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                        <HighlightedText
                          text={goal.notes}
                          onHighlightChange={(next) =>
                            onUpdateNotes(goal.id, next)
                          }
                        />
                      </p>
                    )}
                  </div>
                </div>

                {/* Progress Bar + Countdown */}
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    <span>
                      {totalSteps > 0
                        ? `${doneSteps}/${totalSteps} steps`
                        : goal.status === "done"
                          ? "Completed"
                          : goal.status === "in_progress"
                            ? "In Progress"
                            : "Up Next"}
                    </span>
                    <div className="flex items-center gap-2">
                      {countdown && (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <Calendar className="h-3 w-3" />
                          {countdown}
                        </span>
                      )}
                      <span>{progress}%</span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200/80 dark:bg-white/10">
                    <motion.div
                      initial={false}
                      animate={{ width: `${progress}%` }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 26,
                      }}
                      className="h-full rounded-full"
                      style={{
                        background:
                          goal.status === "done"
                            ? "#10B981"
                            : `linear-gradient(90deg, ${cat.accentHex}, #8B5CF6)`,
                      }}
                    />
                  </div>
                </div>

                {/* Deadline Reschedule Lock / Missed Deadline / No-Veto Pick */}
                {goal.status !== "done" && (
                  <>
                    {sameDayLocked && penaltyStatus === "none" && (
                      <div className="mt-3 rounded-2xl border border-amber-300/60 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-800 dark:border-amber-500/25 dark:text-amber-200">
                        Target date locked today (7+ days old). Finish today or choose tomorrow.
                      </div>
                    )}

                    {penaltyStatus === "pending" && isSoloGoal && (
                      <div className="mt-3 space-y-2 rounded-2xl border border-violet-300/60 bg-violet-500/10 p-3 text-xs dark:border-violet-400/25 dark:bg-violet-500/15">
                        {isPenaltyPartner ? (
                          <>
                            <p className="flex items-center gap-1.5 font-semibold text-violet-900 dark:text-violet-100">
                              <Film className="h-3.5 w-3.5 text-rose-500" />
                              Your turn: Pick a no-veto movie, treat, or dare
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {[
                                "Movie night (no veto)",
                                "Dessert or coffee treat",
                                "Pick next hangout spot",
                              ].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    setPenaltyInputs((prev) => ({
                                      ...prev,
                                      [goal.id]: preset,
                                    }))
                                  }
                                  className="rounded-full border border-violet-300/70 bg-white/80 px-2.5 py-0.5 text-[10px] font-semibold text-violet-700 hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-violet-200"
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const text = (
                                  penaltyInputs[goal.id] ?? ""
                                ).trim();
                                if (!text) return;
                                onDeadlineAction(goal.id, {
                                  penaltyAction: "assign_pick",
                                  penaltyText: text,
                                });
                                setPenaltyInputs((prev) => ({
                                  ...prev,
                                  [goal.id]: "",
                                }));
                              }}
                              className="flex gap-1.5"
                            >
                              <input
                                value={penaltyInputs[goal.id] ?? ""}
                                onChange={(e) =>
                                  setPenaltyInputs((prev) => ({
                                    ...prev,
                                    [goal.id]: e.target.value,
                                  }))
                                }
                                maxLength={200}
                                placeholder="Type your no-veto pick..."
                                className="flex-1 rounded-xl border border-violet-300/80 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-violet-500 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100"
                              />
                              <button
                                type="submit"
                                className="rounded-xl bg-gradient-to-r from-rose-500 to-violet-600 px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-105"
                              >
                                Lock In
                              </button>
                            </form>
                          </>
                        ) : (
                          <p className="text-[11px] font-medium text-violet-800 dark:text-violet-200">
                            Waiting for {partnerLabel} to choose a no-veto pick (delete locked until settled).
                          </p>
                        )}
                      </div>
                    )}

                    {penaltyStatus === "assigned" && goal.penaltyText && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-300/60 bg-rose-500/10 px-3 py-2.5 text-xs dark:border-rose-400/25 dark:bg-rose-500/15">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-200">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" />
                            No-Veto Pick
                            {goal.penaltyBy
                              ? ` from ${getOwnerLabel(goal.penaltyBy, userNames)}`
                              : ""}
                            :
                          </p>
                          <p className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-100">
                            {goal.penaltyText}
                          </p>
                        </div>
                        {isPenaltyPartner ? (
                          <button
                            type="button"
                            onClick={() =>
                              onDeadlineAction(goal.id, {
                                penaltyAction: "settle",
                              })
                            }
                            className="shrink-0 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-emerald-500"
                          >
                            Mark Settled
                          </button>
                        ) : (
                          <span className="text-[10px] font-medium text-rose-700/80 dark:text-rose-200/80">
                            Ask {partnerLabel} to settle once done
                          </span>
                        )}
                      </div>
                    )}

                    {overdue && penaltyStatus === "none" && (
                      <div className="mt-3 space-y-2 rounded-2xl border border-rose-300/50 bg-rose-500/5 px-3 py-2.5 text-xs dark:border-rose-400/20 dark:bg-rose-500/10">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                            {isSoloGoal
                              ? `Missed deadline. Add days or let ${partnerLabel} pick.`
                              : "Past target date. Push date forward:"}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {[3, 7, 14].map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() =>
                                  onDeadlineAction(goal.id, {
                                    penaltyAction: "extend",
                                    days: d,
                                  })
                                }
                                className="rounded-lg border border-zinc-200/80 bg-white px-2 py-1 text-[10px] font-bold text-zinc-700 hover:border-violet-400 hover:text-violet-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/20"
                              >
                                +{d}d
                              </button>
                            ))}
                            {isSoloGoal && (
                              <button
                                type="button"
                                onClick={() =>
                                  onDeadlineAction(goal.id, {
                                    penaltyAction: "request_pick",
                                  })
                                }
                                className="rounded-lg bg-gradient-to-r from-rose-500 to-violet-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm hover:brightness-105"
                              >
                                Let {partnerLabel} Pick
                              </button>
                            )}
                          </div>
                        </div>
                        {isSoloGoal && !deleteCheck.allowed && (
                          <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                            Delete locked while overdue (or ask {partnerLabel} to remove).
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Milestone Checklist */}
                <div className="mt-4 space-y-1.5">
                  {goal.steps.map((step, stepIdx) => {
                    const isEditingThisStep = editingStepId === step.id;
                    const moveStep = (dir: -1 | 1) => {
                      const nextIdx = stepIdx + dir;
                      if (nextIdx < 0 || nextIdx >= goal.steps.length) return;
                      const ids = goal.steps.map((s) => s.id);
                      const [moved] = ids.splice(stepIdx, 1);
                      ids.splice(nextIdx, 0, moved);
                      onReorderSteps(goal.id, ids);
                    };
                    return (
                      <div
                        key={step.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white/70 px-2.5 py-1.5 text-xs dark:bg-white/5"
                      >
                        {isEditingThisStep ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const clean = editingStepDraft.trim();
                              if (
                                stripHighlightMarkers(clean).trim() &&
                                clean !== step.label
                              ) {
                                onEditStep(goal.id, step.id, clean);
                              }
                              setEditingStepId(null);
                              setEditingStepDraft("");
                            }}
                            className="flex flex-1 items-start gap-1.5"
                          >
                            <div className="min-w-0 flex-1">
                              <HighlightInput
                                autoFocus
                                value={editingStepDraft}
                                onChange={setEditingStepDraft}
                                multiline={false}
                                compactToolbar
                                maxPlainLength={140}
                                ariaLabel="Edit step label"
                                onEnter={() => {
                                  const clean = editingStepDraft.trim();
                                  if (
                                    stripHighlightMarkers(clean).trim() &&
                                    clean !== step.label
                                  ) {
                                    onEditStep(goal.id, step.id, clean);
                                  }
                                  setEditingStepId(null);
                                  setEditingStepDraft("");
                                }}
                                onEscape={() => {
                                  setEditingStepId(null);
                                  setEditingStepDraft("");
                                }}
                                inputClassName="rounded-lg border border-violet-400 bg-white px-2 py-1 text-xs dark:bg-white/10"
                              />
                            </div>
                            <button
                              type="submit"
                              aria-label="Save step"
                              className="mt-0.5 rounded-lg bg-emerald-500 p-1 text-white hover:bg-emerald-600"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStepId(null);
                                setEditingStepDraft("");
                              }}
                              aria-label="Cancel step edit"
                              className="mt-0.5 rounded-lg p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </form>
                        ) : (
                          <>
                            <div className="flex min-w-0 flex-1 items-center gap-2 text-left">
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleStep(goal.id, step.id, !step.isDone)
                                }
                                aria-label={
                                  step.isDone
                                    ? "Mark step incomplete"
                                    : "Mark step complete"
                                }
                                className="shrink-0 cursor-pointer rounded-full transition active:scale-90"
                              >
                                {step.isDone ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <Circle className="h-4 w-4 text-zinc-400 hover:text-violet-500" />
                                )}
                              </button>
                              <div
                                onDoubleClick={() => {
                                  window.getSelection()?.removeAllRanges();
                                  lastStepTapRef.current = null;
                                  startEditingStep(step.id, step.label);
                                }}
                                onPointerUp={(e) => {
                                  if (e.pointerType === "mouse") return;
                                  const sel = window.getSelection();
                                  if (sel && sel.toString().trim().length > 0) {
                                    lastStepTapRef.current = null;
                                    return;
                                  }
                                  const now = Date.now();
                                  const prev = lastStepTapRef.current;
                                  if (
                                    prev &&
                                    prev.stepId === step.id &&
                                    now - prev.time < 320
                                  ) {
                                    lastStepTapRef.current = null;
                                    startEditingStep(step.id, step.label);
                                  } else {
                                    lastStepTapRef.current = {
                                      stepId: step.id,
                                      time: now,
                                    };
                                  }
                                }}
                                title="Double-click or double-tap to edit"
                                className={`min-w-0 flex-1 touch-manipulation select-text ${
                                  step.isDone ? "line-through opacity-55" : ""
                                }`}
                              >
                                <HighlightedText
                                  text={step.label}
                                  onHighlightChange={(next) =>
                                    onEditStep(goal.id, step.id, next)
                                  }
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {goal.steps.length > 1 && (
                                <>
                                  <button
                                    type="button"
                                    disabled={stepIdx === 0}
                                    onClick={() => moveStep(-1)}
                                    title="Move step up"
                                    aria-label="Move step up"
                                    className="p-0.5 text-zinc-400 hover:text-violet-600 disabled:opacity-25 dark:hover:text-violet-300"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={stepIdx === goal.steps.length - 1}
                                    onClick={() => moveStep(1)}
                                    title="Move step down"
                                    aria-label="Move step down"
                                    className="p-0.5 text-zinc-400 hover:text-violet-600 disabled:opacity-25 dark:hover:text-violet-300"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => onCopyStep(goal.id, step.id)}
                                title="Duplicate step below"
                                aria-label="Duplicate step"
                                className="p-0.5 text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-300"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  startEditingStep(step.id, step.label)
                                }
                                aria-label="Edit step"
                                className="p-0.5 text-zinc-400 hover:text-violet-600 dark:hover:text-violet-300"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteStep(goal.id, step.id)}
                                aria-label="Remove step"
                                className="p-0.5 text-zinc-400 hover:text-rose-500"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}

                  {/* Quick Add Step */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitQuickStep(goal.id);
                    }}
                    className="flex items-start gap-1.5 pt-1"
                  >
                    <div className="min-w-0 flex-1">
                      <HighlightInput
                        value={stepInputs[goal.id] ?? ""}
                        onChange={(next) =>
                          setStepInputs((prev) => ({
                            ...prev,
                            [goal.id]: next,
                          }))
                        }
                        multiline={false}
                        compactToolbar
                        toolbarMode="onFocusOrContent"
                        maxPlainLength={140}
                        ariaLabel="Add quick step"
                        placeholder="+ Quick step..."
                        onEnter={() => submitQuickStep(goal.id)}
                        inputClassName="rounded-xl border border-zinc-200/70 bg-white/70 px-2.5 py-1 text-xs focus:border-violet-500 dark:border-white/10 dark:bg-white/5"
                      />
                    </div>
                    {stripHighlightMarkers(stepInputs[goal.id] ?? "").trim()
                      .length > 0 && (
                      <button
                        type="submit"
                        aria-label="Add quick step"
                        className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </form>
                </div>

                {/* Status quick-pills */}
                <div className="mt-3 flex items-center justify-between border-t border-zinc-200/60 pt-3 text-[11px] dark:border-white/10">
                  <span className="text-zinc-400">
                    Added by {getOwnerLabel(goal.createdBy, userNames)}
                  </span>
                  <div className="flex gap-1">
                    {(["dreaming", "in_progress", "done"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onStatusChange(goal, s)}
                        className={`rounded-lg px-2 py-0.5 font-semibold transition ${
                          goal.status === s
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                            : "text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-white/10"
                        }`}
                      >
                        {s === "dreaming"
                          ? "Planned"
                          : s === "in_progress"
                            ? "Active"
                            : isSoloSplit
                              ? "Done my part"
                              : "Done"}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
