"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ImagePlus, PartyPopper, Trash2, X } from "lucide-react";
import {
  compressImageFile,
  type CompressedPhoto,
} from "@/lib/image-compress";
import { MAX_PHOTOS_PER_GOAL } from "@/lib/photo-validation";
import type { GoalDTO } from "@/lib/types";
import { HighlightInput } from "./HighlightInput";

export interface PendingPhotoUpload extends CompressedPhoto {
  localId: string;
  caption: string;
}

interface MemoryStampModalProps {
  goal: GoalDTO | null;
  onClose: () => void;
  onSaveMemory: (
    goalId: number,
    memoryNote: string,
    pendingPhotos: PendingPhotoUpload[]
  ) => Promise<void>;
  onDeletePhoto: (goalId: number, photoId: number) => Promise<void>;
}

export function MemoryStampModal({
  goal,
  onClose,
  onSaveMemory,
  onDeletePhoto,
}: MemoryStampModalProps) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<PendingPhotoUpload[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNote(goal?.memoryNote ?? "");
    setUploadError(null);
    setConfirmDeleteId(null);
    setPending((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
  }, [goal?.id]);

  useEffect(() => {
    return () => {
      pending.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [pending]);

  const existingCount = goal?.photos?.length ?? 0;
  const remainingSlots = Math.max(
    0,
    MAX_PHOTOS_PER_GOAL - existingCount - pending.length
  );

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0 || !goal) return;
    setUploadError(null);

    const allowedCount = Math.max(
      0,
      MAX_PHOTOS_PER_GOAL - existingCount - pending.length
    );
    if (allowedCount === 0) {
      setUploadError(
        `Max ${MAX_PHOTOS_PER_GOAL} photos per memory. Remove one first.`
      );
      return;
    }

    const picked = Array.from(files).slice(0, allowedCount);
    if (files.length > allowedCount) {
      setUploadError(
        `Added ${allowedCount} photo(s). Limit is ${MAX_PHOTOS_PER_GOAL} per memory.`
      );
    }

    setCompressing(true);
    try {
      const nextUploads: PendingPhotoUpload[] = [];
      for (const file of picked) {
        const compressed = await compressImageFile(file);
        nextUploads.push({
          ...compressed,
          localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          caption: "",
        });
      }
      setPending((prev) => [...prev, ...nextUploads]);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not process selected image."
      );
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const removePending = (localId: string) => {
    setPending((prev) => {
      const target = prev.find((p) => p.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.localId !== localId);
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal || saving || compressing) return;
    setSaving(true);
    setUploadError(null);
    try {
      await onSaveMemory(goal.id, note.trim(), pending);
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not save memory."
      );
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-amber-300/40 bg-[#FFFBF5] shadow-2xl dark:border-white/10 dark:bg-[#191625] sm:rounded-3xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-200/60 px-6 pb-3.5 pt-5 dark:border-white/10">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow">
                  <PartyPopper className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold">
                    Stamp a Memory
                  </h3>
                  <p className="line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {goal.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close memory modal"
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              id="memory-stamp-form"
              onSubmit={handleSave}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Memory Note
                </label>
                <HighlightInput
                  value={note}
                  onChange={setNote}
                  multiline
                  autoFocus
                  maxPlainLength={600}
                  ariaLabel="Memory note"
                  placeholder="How did it feel? Where did you go? Any hilarious moments to remember?"
                  inputClassName="rounded-2xl border border-zinc-200 bg-white p-3.5 text-sm focus:border-amber-500 focus:ring-4 focus:ring-amber-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              {/* Photos Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Photos ({existingCount + pending.length}/
                    {MAX_PHOTOS_PER_GOAL})
                  </label>
                  {remainingSlots > 0 && (
                    <button
                      type="button"
                      disabled={compressing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-200"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {compressing ? "Compressing..." : "Add Photos"}
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    aria-label="Choose memory photos"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                    className="hidden"
                  />
                </div>

                {uploadError && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {uploadError}
                  </p>
                )}

                {/* Existing saved photos */}
                {goal.photos && goal.photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {goal.photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-white/10 dark:bg-white/5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/photos/${photo.id}`}
                          alt={photo.caption || goal.title}
                          className="aspect-square w-full object-cover"
                        />
                        {confirmDeleteId === photo.id ? (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-zinc-950/75 p-1.5 text-center">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeletePhoto(goal.id, photo.id);
                                setConfirmDeleteId(null);
                              }}
                              className="w-full rounded-lg bg-rose-500 py-1 text-[10px] font-bold text-white"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="w-full rounded-lg bg-white/15 py-0.5 text-[10px] font-semibold text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(photo.id)}
                            aria-label="Delete saved photo"
                            className="absolute right-1.5 top-1.5 rounded-full bg-zinc-950/65 p-1.5 text-white transition hover:bg-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Pending compressed uploads */}
                {pending.length > 0 && (
                  <div className="space-y-2">
                    {pending.map((item) => (
                      <div
                        key={item.localId}
                        className="flex items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-2 dark:border-white/10 dark:bg-white/5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.previewUrl}
                          alt="Pending upload preview"
                          className="h-14 w-14 shrink-0 rounded-xl object-cover"
                        />
                        <input
                          value={item.caption}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPending((prev) =>
                              prev.map((p) =>
                                p.localId === item.localId
                                  ? { ...p, caption: val }
                                  : p
                              )
                            );
                          }}
                          placeholder="Optional caption..."
                          className="flex-1 rounded-xl border border-zinc-200/80 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-white/10"
                        />
                        <button
                          type="button"
                          onClick={() => removePending(item.localId)}
                          aria-label="Remove pending photo"
                          className="rounded-full p-1.5 text-zinc-400 hover:text-rose-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>

            <div className="flex shrink-0 gap-2 border-t border-zinc-200/60 bg-[#FFFBF5]/95 px-6 py-4 backdrop-blur-md dark:border-white/10 dark:bg-[#191625]/95">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-2xl border border-zinc-200 py-2.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
              >
                Skip for now
              </button>
              <button
                type="submit"
                form="memory-stamp-form"
                disabled={saving || compressing}
                className="flex-1 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 py-2.5 text-xs font-semibold text-white shadow-md shadow-rose-500/20 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Memory"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
