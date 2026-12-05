"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Archive,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  getEffectiveHorizon,
  getOtherUser,
  getOwnerLabel,
  getOwnerShortTag,
  HORIZON_META,
  OWNER_STYLE,
  type AppUser,
  type GoalDTO,
  type GoalHorizon,
  type GoalOwner,
  type GoalStatus,
  type UserNames,
} from "@/lib/types";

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
  onStopRepeating: (goalId: number) => void;
}

function formatCountdown(targetDate: string | null): string | null {
  if (!targetDate) return null;
  const target = new Date(`${targetDate}T23:59:59`);
  const diffDays = Math.ceil(
    (target.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  if (Number.isNaN(diffDays)) return null;
  if (diffDays === 0) return "Due today";
  if (diffDays > 0) return `${diffDays}d left`;
  return `${Math.abs(diffDays)}d past`;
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
  onStopRepeating,
}: TimelineViewProps) {
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | "all">(
    "all"
  );
  const [ownerFilter, setOwnerFilter] = useState<GoalOwner | "all">("all");
  const [sortBy, setSortBy] = useState<TimelineSort>("deadline");
  const [stepInputs, setStepInputs] = useState<Record<number, string>>({});
  const [editingStepId, setEditingStepId] = useState<number | null>(null);
  const [editingStepDraft, setEditingStepDraft] = useState("");

  const filtered = useMemo(() => {
    const list = goals.filter((g) => {
      if (g.kind !== "timeline") return false;
      const effHorizon = getEffectiveHorizon(g);
      if (horizonFilter !== "all" && effHorizon !== horizonFilter) return false;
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
  }, [goals, horizonFilter, ownerFilter, sortBy]);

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

          <div className="inline-flex items-center gap-1.5 self-start rounded-2xl border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 sm:self-auto">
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
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", "both", "user1", "user2"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOwnerFilter(o)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                ownerFilter === o
                  ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                  : "border-zinc-200/80 bg-white/70 text-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400"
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
            No timeline goals here yet!
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Add a goal with a target date to place it automatically in a horizon.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((goal) => {
            const cat = CATEGORY_META[goal.category];
            const ownerStyle = OWNER_STYLE[goal.owner];
            const ownerLabel = getOwnerLabel(goal.owner, userNames);
            const ownerTag = getOwnerShortTag(goal.owner, userNames);
            const effHorizon = getEffectiveHorizon(goal);
            const horizon = effHorizon ? HORIZON_META[effHorizon] : null;
            const countdown = formatCountdown(goal.targetDate);
            const totalSteps = goal.steps.length;
            const doneSteps = goal.steps.filter((s) => s.isDone).length;
            const progress = getGoalProgress(goal);
            const isSoloSplit =
              goal.owner === "both" &&
              goal.completionMode === "each" &&
              goal.status !== "done";

            return (
              <motion.article
                layout
                key={goal.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -3 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                className={`group relative overflow-hidden rounded-3xl border bg-gradient-to-br ${cat.softBgClass} p-5 pt-6 shadow-sm transition-shadow duration-200 hover:shadow-xl ${
                  goal.status === "done"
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
                    {goal.recurMonths && (
                      <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <Repeat className="h-2.5 w-2.5" />
                          Every {goal.recurMonths}m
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
                      onClick={() => onDelete(goal.id)}
                      aria-label="Delete goal"
                      className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-rose-600 dark:hover:bg-white/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
                      <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {goal.notes}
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

                {/* Milestone Checklist */}
                <div className="mt-4 space-y-1.5">
                  {goal.steps.map((step) => {
                    const isEditingThisStep = editingStepId === step.id;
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
                              if (clean && clean !== step.label) {
                                onEditStep(goal.id, step.id, clean);
                              }
                              setEditingStepId(null);
                              setEditingStepDraft("");
                            }}
                            className="flex flex-1 items-center gap-1.5"
                          >
                            <input
                              autoFocus
                              value={editingStepDraft}
                              onChange={(e) =>
                                setEditingStepDraft(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Escape") {
                                  setEditingStepId(null);
                                  setEditingStepDraft("");
                                }
                              }}
                              aria-label="Edit step label"
                              className="flex-1 rounded-lg border border-violet-400 bg-white px-2 py-0.5 text-xs outline-none dark:bg-white/10"
                            />
                            <button
                              type="submit"
                              aria-label="Save step"
                              className="rounded-lg bg-emerald-500 p-1 text-white hover:bg-emerald-600"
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
                              className="rounded-lg p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleStep(goal.id, step.id, !step.isDone)
                              }
                              className="flex flex-1 items-center gap-2 text-left"
                            >
                              {step.isDone ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-zinc-400" />
                              )}
                              <span
                                className={
                                  step.isDone ? "line-through opacity-55" : ""
                                }
                              >
                                {step.label}
                              </span>
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStepId(step.id);
                                  setEditingStepDraft(step.label);
                                }}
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
                      const val = (stepInputs[goal.id] ?? "").trim();
                      if (!val) return;
                      onAddStep(goal.id, val);
                      setStepInputs((prev) => ({ ...prev, [goal.id]: "" }));
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      value={stepInputs[goal.id] ?? ""}
                      onChange={(e) =>
                        setStepInputs((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }))
                      }
                      placeholder="+ Quick step..."
                      className="flex-1 rounded-xl border border-zinc-200/70 bg-white/70 px-2.5 py-1 text-xs outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5"
                    />
                    {(stepInputs[goal.id] ?? "").trim().length > 0 && (
                      <button
                        type="submit"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-violet-600 text-white"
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
