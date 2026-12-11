"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookHeart, ImagePlus, Trash2, X } from "lucide-react";
import { stripHighlightMarkers } from "@/lib/highlights";
import { compressImageFile } from "@/lib/image-compress";
import {
  QUOTE_CATEGORY_META,
  type QuoteCategory,
  type QuoteDTO,
} from "@/lib/types";
import { HighlightInput } from "./HighlightInput";

interface QuoteModalProps {
  open: boolean;
  editingQuote: QuoteDTO | null;
  onClose: () => void;
  onSave: (payload: {
    id?: number;
    text: string;
    category: QuoteCategory;
    author: string;
    imageMimeType?: string;
    imageData?: string;
    removeImage?: boolean;
  }) => Promise<void>;
}

export function QuoteModal({
  open,
  editingQuote,
  onClose,
  onSave,
}: QuoteModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [text, setText] = useState("");
  const [category, setCategory] = useState<QuoteCategory>("grounding");
  const [author, setAuthor] = useState("");
  const [pendingImage, setPendingImage] = useState<{
    mimeType: string;
    base64Data: string;
    previewUrl: string;
  } | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingQuote) {
      setText(editingQuote.text);
      setCategory(editingQuote.category);
      setAuthor(editingQuote.author);
    } else {
      setText("");
      setCategory("grounding");
      setAuthor("");
    }
    setPendingImage(null);
    setRemoveExistingImage(false);
    setUploadError(null);
    setCompressing(false);
    setSaving(false);
  }, [open, editingQuote]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  const handleImagePick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploadError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setPendingImage({
        mimeType: compressed.mimeType,
        base64Data: compressed.base64Data,
        previewUrl: compressed.previewUrl,
      });
      setRemoveExistingImage(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not process image."
      );
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripHighlightMarkers(text).trim() || saving || compressing) return;
    setSaving(true);
    setUploadError(null);
    try {
      await onSave({
        id: editingQuote?.id,
        text: text.trim(),
        category,
        author: author.trim(),
        ...(pendingImage
          ? {
              imageMimeType: pendingImage.mimeType,
              imageData: pendingImage.base64Data,
            }
          : {}),
        ...(removeExistingImage ? { removeImage: true } : {}),
      });
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not save note."
      );
    } finally {
      setSaving(false);
    }
  };

  const hasExistingImage = Boolean(editingQuote?.hasImage) && !removeExistingImage;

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
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/40 bg-[#FFFBF5] shadow-2xl dark:border-white/10 dark:bg-[#191625] sm:rounded-3xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200/60 px-6 pb-3.5 pt-5 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ background: "var(--accent-grad)" }}
                >
                  <BookHeart className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold">
                  {editingQuote ? "Edit Quiet Note" : "Add to Quiet Feed"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quote modal"
                className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              id="quote-modal-form"
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Quote or Gentle Reminder
                </label>
                <HighlightInput
                  value={text}
                  onChange={setText}
                  multiline
                  autoFocus
                  maxPlainLength={900}
                  ariaLabel="Quote text"
                  placeholder="Write something calming, grounding, or worth coming back to..."
                  inputClassName="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Vibe
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(QUOTE_CATEGORY_META) as QuoteCategory[]).map(
                    (cat) => {
                      const meta = QUOTE_CATEGORY_META[cat];
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? `${meta.badgeClass} ring-2 ring-violet-500/35`
                              : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
                          }`}
                        >
                          {meta.emoji} {meta.label}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Attribution / Source (optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g., Morning note, book line, or leave blank"
                  className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              {/* Optional Photo */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Image (optional)
                  </label>
                  <button
                    type="button"
                    disabled={compressing}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-500/20 disabled:opacity-50 dark:text-violet-200"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {compressing
                      ? "Compressing..."
                      : pendingImage || hasExistingImage
                        ? "Replace Image"
                        : "Attach Image"}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Choose quote image"
                    onChange={(e) => handleImagePick(e.target.files)}
                    className="hidden"
                  />
                </div>

                {uploadError && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {uploadError}
                  </p>
                )}

                {pendingImage ? (
                  <div className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingImage.previewUrl}
                      alt="Selected preview"
                      className="max-h-52 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPendingImage(null)}
                      aria-label="Remove selected image"
                      className="absolute right-2 top-2 rounded-full bg-zinc-950/75 p-1.5 text-white hover:bg-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  hasExistingImage &&
                  editingQuote && (
                    <div className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/quotes/${editingQuote.id}/image?v=${encodeURIComponent(editingQuote.updatedAt)}`}
                        alt="Attached quote visual"
                        className="max-h-52 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setRemoveExistingImage(true)}
                        aria-label="Remove existing image"
                        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-zinc-950/75 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-600"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  )
                )}
              </div>
            </form>

            <div className="shrink-0 border-t border-zinc-200/70 bg-[#FFFBF5]/95 px-6 py-4 backdrop-blur-md dark:border-white/10 dark:bg-[#191625]/95">
              <button
                type="submit"
                form="quote-modal-form"
                disabled={
                  saving ||
                  compressing ||
                  !stripHighlightMarkers(text).trim()
                }
                className="w-full cursor-pointer rounded-2xl py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                style={{ background: "var(--accent-grad)" }}
              >
                {saving
                  ? "Saving..."
                  : editingQuote
                    ? "Save Note"
                    : "Post to Quiet Feed"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
