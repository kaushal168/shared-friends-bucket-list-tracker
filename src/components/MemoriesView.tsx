"use client";

import { motion } from "framer-motion";
import { ArchiveRestore, Award, MessageSquareHeart } from "lucide-react";
import {
  CATEGORY_META,
  getOwnerLabel,
  type GoalDTO,
  type UserNames,
} from "@/lib/types";

interface MemoriesViewProps {
  userNames: UserNames;
  goals: GoalDTO[];
  showArchived: boolean;
  onToggleShowArchived: () => void;
  onOpenMemoryModal: (goal: GoalDTO) => void;
  onArchive: (goalId: number, isArchived: boolean) => void;
}

export function MemoriesView({
  userNames,
  goals,
  showArchived,
  onToggleShowArchived,
  onOpenMemoryModal,
  onArchive,
}: MemoriesViewProps) {
  const completed = goals.filter((g) => g.status === "done");

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">
            Wins &amp; Memory Wall
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Every goal crushed and adventure stamped along the way.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleShowArchived}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            showArchived
              ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
              : "border-zinc-200 bg-white/80 text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
          }`}
        >
          {showArchived ? "Showing Archived" : "Include Archived"}
        </button>
      </div>

      {completed.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
          <Award className="mx-auto h-8 w-8 text-amber-500" />
          <p className="font-display mt-3 text-base font-semibold">
            Your first shared win awaits!
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Check off any timeline goal or bucket-list dream to stamp a memory
            here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {completed.map((goal) => {
            const cat = CATEGORY_META[goal.category];
            const dateLabel = goal.completedAt
              ? new Date(goal.completedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "";
            return (
              <motion.article
                key={goal.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl border border-emerald-400/35 bg-white/85 p-5 shadow-sm dark:border-emerald-400/20 dark:bg-[#191625]/85"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}
                  >
                    {cat.emoji} {cat.label}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                    {dateLabel && <span>{dateLabel}</span>}
                    {goal.isArchived && (
                      <button
                        type="button"
                        onClick={() => onArchive(goal.id, false)}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-700 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200"
                      >
                        <ArchiveRestore className="h-3 w-3" /> Unarchive
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="font-display mt-3 text-base font-bold">
                  {goal.title}
                </h3>

                {goal.memoryNote ? (
                  <p className="mt-2 rounded-2xl bg-amber-500/10 p-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">
                    &ldquo;{goal.memoryNote}&rdquo;
                  </p>
                ) : (
                  <p className="mt-2 text-xs italic text-zinc-400">
                    No memory note added yet.
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
                  <span>
                    Marked done by{" "}
                    <strong className="text-zinc-800 dark:text-zinc-200">
                      {goal.completedBy
                        ? getOwnerLabel(goal.completedBy, userNames)
                        : "Us"}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenMemoryModal(goal)}
                    className="inline-flex items-center gap-1 font-semibold text-violet-600 hover:underline dark:text-violet-300"
                  >
                    <MessageSquareHeart className="h-3.5 w-3.5" />
                    {goal.memoryNote ? "Edit memory" : "Add memory"}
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
