"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PartyPopper, X } from "lucide-react";
import type { GoalDTO } from "@/lib/types";

interface MemoryStampModalProps {
  goal: GoalDTO | null;
  onClose: () => void;
  onSaveMemory: (goalId: number, memoryNote: string) => Promise<void>;
}

export function MemoryStampModal({
  goal,
  onClose,
  onSaveMemory,
}: MemoryStampModalProps) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNote(goal?.memoryNote ?? "");
  }, [goal]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal || saving) return;
    setSaving(true);
    try {
      await onSaveMemory(goal.id, note.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {goal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-amber-300/40 bg-[#FFFBF5] p-6 shadow-2xl dark:border-white/10 dark:bg-[#191625]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow">
                  <PartyPopper className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold">
                    Crushed It! Stamp a Memory
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                    {goal.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <textarea
                rows={3}
                autoFocus
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="How did it feel? Where did you go? Any hilarious moments to remember?"
                className="w-full resize-none rounded-2xl border border-zinc-200 bg-white p-3.5 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/15 dark:border-white/10 dark:bg-white/5"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-2xl border border-zinc-200 py-2.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
                >
                  Skip for now
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 py-2.5 text-xs font-semibold text-white shadow-md shadow-rose-500/20"
                >
                  {saving ? "Saving..." : "Save Memory"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
