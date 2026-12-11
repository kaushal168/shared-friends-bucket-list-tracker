"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Repeat, Trash2, Users, X } from "lucide-react";
import { stripHighlightMarkers } from "@/lib/highlights";
import { canEditTargetDate } from "@/lib/deadline-rules";
import {
  CATEGORY_META,
  getOwnerLabel,
  normalizeGoalCategory,
  type AppUser,
  type CompletionMode,
  type GoalCategory,
  type GoalDTO,
  type GoalKind,
  type GoalOwner,
  type UserNames,
} from "@/lib/types";
import { DatePicker } from "./DatePicker";
import { HighlightedText } from "./HighlightedText";
import { HighlightInput } from "./HighlightInput";

interface GoalModalProps {
  open: boolean;
  currentUser: AppUser;
  userNames: UserNames;
  defaultKind: GoalKind;
  editingGoal: GoalDTO | null;
  onClose: () => void;
  onSave: (payload: {
    id?: number;
    kind: GoalKind;
    title: string;
    notes: string;
    category: GoalCategory;
    targetDate: string | null;
    owner: GoalOwner;
    completionMode: CompletionMode;
    recurMonths: number | null;
    recurDays: number | null;
    steps: string[];
  }) => Promise<void>;
}

const RECUR_PRESETS = [
  { label: "One-time", days: null, months: null },
  { label: "1d", days: 1, months: null },
  { label: "1w", days: 7, months: null },
  { label: "1m", days: null, months: 1 },
  { label: "2m", days: null, months: 2 },
  { label: "3m", days: null, months: 3 },
  { label: "6m", days: null, months: 6 },
] as const;

export function GoalModal({
  open,
  currentUser,
  userNames,
  defaultKind,
  editingGoal,
  onClose,
  onSave,
}: GoalModalProps) {
  const [kind, setKind] = useState<GoalKind>(defaultKind);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState<GoalCategory>("travel");
  const [targetDate, setTargetDate] = useState("");
  const [owner, setOwner] = useState<GoalOwner>("both");
  const [completionMode, setCompletionMode] =
    useState<CompletionMode>("together");
  const [recurMonths, setRecurMonths] = useState<number | null>(null);
  const [recurDays, setRecurDays] = useState<number | null>(null);
  const [customRecurInput, setCustomRecurInput] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const [stepDraft, setStepDraft] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      setKind(editingGoal.kind);
      setTitle(editingGoal.title);
      setNotes(editingGoal.notes);
      setCategory(normalizeGoalCategory(editingGoal.category));
      setTargetDate(editingGoal.targetDate ?? "");
      setOwner(editingGoal.owner);
      setCompletionMode(editingGoal.completionMode ?? "together");
      setRecurMonths(editingGoal.recurMonths ?? null);
      setRecurDays(editingGoal.recurDays ?? null);
      setCustomRecurInput(
        editingGoal.recurMonths &&
          ![1, 2, 3, 6].includes(editingGoal.recurMonths)
          ? String(editingGoal.recurMonths)
          : ""
      );
      setSteps([]);
    } else {
      setKind(defaultKind);
      setTitle("");
      setNotes("");
      setCategory(defaultKind === "timeline" ? "productive" : "travel");
      setTargetDate("");
      setOwner("both");
      setCompletionMode("together");
      setRecurMonths(null);
      setRecurDays(null);
      setCustomRecurInput("");
      setSteps([]);
    }
    setStepDraft("");
  }, [open, defaultKind, editingGoal]);

  const addDraftStep = () => {
    const clean = stepDraft.trim();
    if (!stripHighlightMarkers(clean).trim()) return;
    setSteps((prev) => [...prev, clean]);
    setStepDraft("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        id: editingGoal?.id,
        kind,
        title: title.trim(),
        notes: notes.trim(),
        category,
        targetDate: kind === "timeline" && targetDate ? targetDate : null,
        owner,
        completionMode: owner === "both" ? completionMode : "together",
        recurMonths: kind === "timeline" ? recurMonths : null,
        recurDays: kind === "timeline" ? recurDays : null,
        steps,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/40 bg-[#FFFBF5] shadow-2xl dark:border-white/10 dark:bg-[#191625] sm:rounded-3xl"
          >
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200/60 px-6 pb-3.5 pt-5 dark:border-white/10">
              <h2 className="font-display text-lg font-bold">
                {editingGoal ? "Edit Goal" : "Add Something Exciting"}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Form */}
            <form
              id="goal-modal-form"
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-4"
            >
              {!editingGoal && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-zinc-200/60 p-1 dark:bg-white/5">
                  {(["timeline", "bucket"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={`rounded-xl py-2 text-xs font-semibold transition ${
                        kind === k
                          ? "bg-white text-zinc-900 shadow-sm dark:bg-violet-600 dark:text-white"
                          : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      }`}
                    >
                      {k === "timeline"
                        ? "⏳ Timeline Goal"
                        : "✨ Life Bucket List"}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    kind === "timeline"
                      ? "e.g., 5-Movie Watch Party"
                      : "e.g., Learn to Roller Skate"
                  }
                  className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Notes / Vibe
                </label>
                <HighlightInput
                  value={notes}
                  onChange={setNotes}
                  multiline
                  maxPlainLength={1000}
                  ariaLabel="Notes or vibe"
                  placeholder="Why it matters, fun ideas, or details..."
                  inputClassName="rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 text-sm focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Category
                </label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(CATEGORY_META) as GoalCategory[]).map((cat) => {
                    const meta = CATEGORY_META[cat];
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? `${meta.badgeClass} ring-2 ring-violet-500/40`
                            : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
                        }`}
                      >
                        {meta.emoji} {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  For Who
                </label>
                <div className="flex gap-1.5">
                  {(["both", "user1", "user2"] as GoalOwner[]).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOwner(o)}
                      className={`flex-1 rounded-xl border py-2 text-xs font-semibold transition ${
                        owner === o
                          ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                          : "border-zinc-200 bg-white text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
                      }`}
                    >
                      {getOwnerLabel(o, userNames)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Solo-split toggle when Both of Us is selected */}
              {owner === "both" && (
                <div className="rounded-2xl border border-violet-300/40 bg-violet-500/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      <Users className="h-3.5 w-3.5 text-violet-500" />
                      How is it completed?
                    </span>
                    <div className="flex rounded-xl bg-white/80 p-0.5 dark:bg-white/10">
                      {(
                        [
                          { id: "together", label: "Together" },
                          { id: "each", label: "Each of Us" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setCompletionMode(m.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            completionMode === m.id
                              ? "bg-violet-600 text-white"
                              : "text-zinc-600 dark:text-zinc-300"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {completionMode === "each"
                      ? "When one of you marks it done, it logs their win and passes the goal to the other."
                      : "Marked done for both of you at the same time."}
                  </p>
                </div>
              )}

              {/* Target Date (auto-computes horizon) + Recurring */}
              {kind === "timeline" && (() => {
                const dateLockCheck = editingGoal
                  ? canEditTargetDate(editingGoal, "__check__", currentUser)
                  : { allowed: true as const };

                return (
                  <>
                    <DatePicker
                      value={targetDate}
                      onChange={setTargetDate}
                      disabled={!dateLockCheck.allowed}
                      lockReason={
                        !dateLockCheck.allowed
                          ? dateLockCheck.reason
                          : undefined
                      }
                    />

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      <Repeat className="h-3.5 w-3.5 text-emerald-500" />
                      Repeat After Completion
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {RECUR_PRESETS.map((p) => {
                        const isSelected =
                          !customRecurInput &&
                          recurDays === p.days &&
                          recurMonths === p.months;
                        return (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => {
                              setRecurDays(p.days);
                              setRecurMonths(p.months);
                              setCustomRecurInput("");
                            }}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                              isSelected
                                ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "border-zinc-200 bg-white text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={36}
                          value={customRecurInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomRecurInput(val);
                            const n = Number(val);
                            if (Number.isInteger(n) && n >= 1 && n <= 36) {
                              setRecurDays(null);
                              setRecurMonths(n);
                            }
                          }}
                          placeholder="+X mo"
                          className="w-16 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5"
                        />
                      </div>
                    </div>
                    {recurDays ? (
                      <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                        Auto-schedules next cycle +{recurDays}{" "}
                        {recurDays === 1 ? "day" : "days"} once marked done.
                      </p>
                    ) : (
                      recurMonths && (
                        <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                          Auto-schedules next cycle +{recurMonths}{" "}
                          {recurMonths === 1 ? "month" : "months"} once marked
                          done.
                        </p>
                      )
                    )}
                  </div>
                </>
                );
              })()}

              {!editingGoal && kind === "timeline" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Mini-Steps (optional)
                  </label>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <HighlightInput
                        value={stepDraft}
                        onChange={setStepDraft}
                        multiline={false}
                        compactToolbar
                        toolbarMode="onFocusOrContent"
                        maxPlainLength={140}
                        ariaLabel="Add a milestone step"
                        placeholder="Add a milestone step..."
                        onEnter={addDraftStep}
                        inputClassName="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-violet-500 dark:border-white/10 dark:bg-white/5"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addDraftStep}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                  {steps.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {steps.map((s, idx) => (
                        <li
                          key={`${s}-${idx}`}
                          className="flex items-center justify-between rounded-xl bg-zinc-100 px-3 py-1.5 text-xs dark:bg-white/5"
                        >
                          <HighlightedText text={s} />
                          <button
                            type="button"
                            onClick={() =>
                              setSteps((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-zinc-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </form>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-zinc-200/70 bg-[#FFFBF5]/95 px-6 py-4 backdrop-blur-md dark:border-white/10 dark:bg-[#191625]/95">
              <button
                type="submit"
                form="goal-modal-form"
                disabled={saving || !title.trim()}
                className="w-full rounded-2xl py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                style={{ background: "var(--accent-grad)" }}
              >
                {saving
                  ? "Saving..."
                  : editingGoal
                    ? "Save Changes"
                    : "Add to Our Orbit"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
