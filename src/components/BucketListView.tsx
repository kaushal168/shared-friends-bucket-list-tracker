"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  CheckCircle2,
  Circle,
  Dices,
  Pencil,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  CATEGORY_META,
  getCategoryMeta,
  getOtherUser,
  getOwnerLabel,
  getOwnerShortTag,
  OWNER_STYLE,
  type AppUser,
  type GoalCategory,
  type GoalDTO,
  type GoalOwner,
  type GoalStatus,
  type UserNames,
} from "@/lib/types";
import { isGoalRecentlyDoneOrActive } from "@/lib/deadline-rules";
import { HighlightedText } from "./HighlightedText";

type BucketSort = "status" | "updated" | "category" | "alpha";

const STATUS_RANK: Record<GoalStatus, number> = {
  in_progress: 0,
  dreaming: 1,
  done: 2,
};

interface BucketListViewProps {
  currentUser: AppUser;
  userNames: UserNames;
  goals: GoalDTO[];
  onEdit: (goal: GoalDTO) => void;
  onDelete: (goalId: number) => void;
  onStatusChange: (goal: GoalDTO, status: GoalStatus) => void;
  onUpdateNotes: (goalId: number, notes: string) => void;
}

export function BucketListView({
  currentUser,
  userNames,
  goals,
  onEdit,
  onDelete,
  onStatusChange,
  onUpdateNotes,
}: BucketListViewProps) {
  const [catFilter, setCatFilter] = useState<GoalCategory | "all">("all");
  const [ownerFilter, setOwnerFilter] = useState<GoalOwner | "all">("all");
  const [sortBy, setSortBy] = useState<BucketSort>("status");
  const [pickedAdventure, setPickedAdventure] = useState<GoalDTO | null>(null);
  const [focusedGoalId, setFocusedGoalId] = useState<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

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

  const revealBucketCard = (goalId: number) => {
    if (!bucketGoals.some((g) => g.id === goalId)) {
      setCatFilter("all");
      setOwnerFilter("all");
    }
    setPickedAdventure(null);
    setFocusedGoalId(goalId);

    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
    }

    scrollTimerRef.current = window.setTimeout(() => {
      document
        .getElementById(`bucket-goal-${goalId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);

    focusTimerRef.current = window.setTimeout(() => {
      setFocusedGoalId((curr) => (curr === goalId ? null : curr));
    }, 2800);
  };

  const bucketGoals = useMemo(() => {
    const list = goals.filter((g) => {
      if (g.kind !== "bucket") return false;
      if (!isGoalRecentlyDoneOrActive(g)) return false;
      if (catFilter !== "all" && g.category !== catFilter) return false;
      if (ownerFilter !== "all" && g.owner !== ownerFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "alpha") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "category") {
        const catCmp = a.category.localeCompare(b.category);
        if (catCmp !== 0) return catCmp;
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "updated") {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [goals, catFilter, ownerFilter, sortBy]);

  const spinAdventure = () => {
    const candidates = bucketGoals.filter((g) => g.status !== "done");
    if (candidates.length === 0) return;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setPickedAdventure(chosen);
  };

  const otherUserLabel = getOwnerLabel(getOtherUser(currentUser), userNames);

  return (
    <section className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCatFilter("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                catFilter === "all"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
              }`}
            >
              All Dreams
            </button>
            {(Object.keys(CATEGORY_META) as GoalCategory[]).map((cat) => {
              const meta = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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

          <button
            type="button"
            onClick={spinAdventure}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold text-white shadow-md transition hover:brightness-110 hover:shadow-lg active:scale-95"
            style={{ background: "var(--accent-grad)" }}
          >
            <Dices className="h-4 w-4" />
            Spin Next Adventure
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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

          <div className="inline-flex items-center gap-1.5 self-start rounded-2xl border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 sm:self-auto">
            <ArrowUpDown className="h-3.5 w-3.5 text-violet-500" />
            <select
              aria-label="Sort bucket list"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as BucketSort)}
              className="bg-transparent pr-1 outline-none"
            >
              <option value="status" className="text-zinc-900">
                Sort: Active First
              </option>
              <option value="category" className="text-zinc-900">
                Sort: Category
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
      </div>

      {/* Randomizer Spotlight */}
      <AnimatePresence>
        {pickedAdventure && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-amber-400/50 bg-gradient-to-r from-amber-400/15 via-rose-500/15 to-violet-500/15 p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ background: "var(--accent-grad)" }}
              >
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                  Fate Picked This One
                </p>
                <p className="font-display text-base font-bold">
                  {pickedAdventure.title}
                </p>
                {pickedAdventure.notes && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    <HighlightedText text={pickedAdventure.notes} />
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => revealBucketCard(pickedAdventure.id)}
                className="cursor-pointer rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 dark:bg-white dark:text-zinc-900"
              >
                Let&apos;s Do It!
              </button>
              <button
                type="button"
                onClick={() => setPickedAdventure(null)}
                className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-white/60 dark:hover:bg-white/10"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid */}
      {bucketGoals.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
          <p className="font-display text-base font-semibold">
            Bucket list is wide open!
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Drop wild adventures, cozy food crawls, or future memories here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bucketGoals.map((goal) => {
            const cat = getCategoryMeta(goal.category);
            const ownerStyle = OWNER_STYLE[goal.owner];
            const ownerLabel = getOwnerLabel(goal.owner, userNames);
            const ownerTag = getOwnerShortTag(goal.owner, userNames);
            const isSoloSplit =
              goal.owner === "both" &&
              goal.completionMode === "each" &&
              goal.status !== "done";

            return (
              <motion.article
                layout
                id={`bucket-goal-${goal.id}`}
                key={goal.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -3 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-gradient-to-br ${cat.softBgClass} p-5 pt-6 shadow-sm transition-shadow duration-200 hover:shadow-xl ${
                  focusedGoalId === goal.id
                    ? "border-violet-500 ring-2 ring-violet-500/70 shadow-xl shadow-violet-500/20 dark:border-violet-400 dark:ring-violet-400/70"
                    : goal.status === "done"
                      ? "border-emerald-400/50"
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
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}
                      >
                        {cat.emoji} {cat.label}
                      </span>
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
                        aria-label="Edit item"
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/80 hover:text-zinc-700 dark:hover:bg-white/10"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(goal.id)}
                        aria-label="Delete item"
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/80 hover:text-rose-600 dark:hover:bg-white/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onStatusChange(
                          goal,
                          goal.status === "done" ? "dreaming" : "done"
                        )
                      }
                      title={
                        isSoloSplit
                          ? `Mark my part done (passes to ${otherUserLabel})`
                          : "Toggle bucket list completion"
                      }
                      aria-label="Toggle bucket list completion"
                      className="mt-0.5 shrink-0 transition active:scale-90"
                    >
                      {goal.status === "done" ? (
                        <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                      ) : (
                        <Circle className="h-6 w-6 text-zinc-300 hover:text-rose-500 dark:text-zinc-600" />
                      )}
                    </button>
                    <div>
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
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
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
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-200/60 pt-3 text-[11px] dark:border-white/10">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-semibold ${ownerStyle.pillClass}`}
                  >
                    {ownerTag} · {ownerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onStatusChange(
                        goal,
                        goal.status === "dreaming"
                          ? "in_progress"
                          : goal.status === "in_progress"
                            ? "done"
                            : "dreaming"
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      goal.status === "done"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : goal.status === "in_progress"
                          ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                          : "bg-zinc-200/70 text-zinc-700 dark:bg-white/10 dark:text-zinc-200"
                    }`}
                  >
                    {goal.status === "done"
                      ? "Done ✨"
                      : goal.status === "in_progress"
                        ? "Planning..."
                        : "Dreaming"}
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
