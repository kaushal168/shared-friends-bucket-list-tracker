"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Compass,
  ImagePlus,
  Link2,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { stripHighlightMarkers } from "@/lib/highlights";
import { compressImageFile } from "@/lib/image-compress";
import {
  CURIOSITY_TOPIC_META,
  type CuriosityDTO,
  type CuriosityTopic,
} from "@/lib/types";
import { HighlightInput } from "./HighlightInput";

interface RabbitHoleModalProps {
  open: boolean;
  editingItem: CuriosityDTO | null;
  aiExpandAvailable: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: number;
    title: string;
    body: string;
    topic: CuriosityTopic;
    personalNote: string;
    sourceUrl: string;
    imageUrl?: string;
    imageMimeType?: string;
    imageData?: string;
    removeImage?: boolean;
  }) => Promise<void>;
}

export function RabbitHoleModal({
  open,
  editingItem,
  aiExpandAvailable,
  onClose,
  onSave,
}: RabbitHoleModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [quickInput, setQuickInput] = useState("");
  const [expanding, setExpanding] = useState(false);
  const [expandMsg, setExpandMsg] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [topic, setTopic] = useState<CuriosityTopic>("mind_world");
  const [personalNote, setPersonalNote] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [pendingImage, setPendingImage] = useState<{
    mimeType: string;
    base64Data: string;
    previewUrl: string;
  } | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setTitle(editingItem.title);
      setBody(editingItem.body);
      setTopic(editingItem.topic);
      setPersonalNote(editingItem.personalNote);
      setSourceUrl(editingItem.sourceUrl ?? "");
      setImageUrl(editingItem.imageUrl ?? "");
    } else {
      setTitle("");
      setBody("");
      setTopic("mind_world");
      setPersonalNote("");
      setSourceUrl("");
      setImageUrl("");
    }
    setQuickInput("");
    setExpanding(false);
    setExpandMsg(null);
    setPendingImage(null);
    setRemoveExistingImage(false);
    setErrorMsg(null);
    setCompressing(false);
    setSaving(false);
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  const handleMagicExpand = async () => {
    if (!quickInput.trim() || expanding) return;
    setExpanding(true);
    setExpandMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/curiosities/expand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: quickInput.trim(),
          sourceUrl: sourceUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        title?: string;
        body?: string;
        topic?: CuriosityTopic;
        sourceUrl?: string | null;
      };
      if (!res.ok || !data.title || !data.body) {
        setExpandMsg(data.error || "Could not expand that yet.");
        return;
      }
      setTitle(data.title);
      setBody(data.body);
      if (data.topic) setTopic(data.topic);
      if (data.sourceUrl && !sourceUrl.trim()) {
        setSourceUrl(data.sourceUrl);
      }
      setExpandMsg("Draft ready below. Tweak or add a From K note!");
    } catch {
      setExpandMsg("Network error while expanding.");
    } finally {
      setExpanding(false);
    }
  };

  const handleImagePick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setErrorMsg(null);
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
      setErrorMsg(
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
    if (
      !title.trim() ||
      !stripHighlightMarkers(body).trim() ||
      saving ||
      compressing
    ) {
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        id: editingItem?.id,
        title: title.trim(),
        body: body.trim(),
        topic,
        personalNote: personalNote.trim(),
        sourceUrl: sourceUrl.trim(),
        imageUrl: removeExistingImage ? "" : imageUrl.trim(),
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
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save discovery."
      );
    } finally {
      setSaving(false);
    }
  };

  const hasExistingImage =
    (Boolean(editingItem?.hasImage) || Boolean(imageUrl.trim())) &&
    !removeExistingImage;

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
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/40 bg-[#FFFBF5] shadow-2xl dark:border-white/10 dark:bg-[#191625] sm:rounded-3xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200/60 px-6 pb-3.5 pt-5 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ background: "var(--accent-grad)" }}
                >
                  <Compass className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold">
                  {editingItem ? "Edit Rabbit Hole Card" : "Drop Something Cool"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              id="rabbit-hole-modal-form"
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-4"
            >
              {/* Quick Link / 1-Liner AI Expand */}
              {!editingItem && (
                <div className="rounded-2xl border border-violet-300/45 bg-violet-500/5 p-3.5 dark:border-violet-400/20">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                      <Wand2 className="h-3.5 w-3.5" />
                      Quick Expand (Link or 1-Liner)
                    </span>
                    {!aiExpandAvailable && (
                      <span className="text-[10px] font-medium text-zinc-400">
                        Needs GEMINI_API_KEY
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={quickInput}
                      onChange={(e) => setQuickInput(e.target.value)}
                      placeholder="Paste a URL or rough thought (e.g. Socrates footballer)..."
                      className="min-w-0 flex-1 rounded-xl border border-zinc-200/80 bg-white px-3 py-1.5 text-xs outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5"
                    />
                    <button
                      type="button"
                      disabled={
                        !aiExpandAvailable || !quickInput.trim() || expanding
                      }
                      onClick={handleMagicExpand}
                      title={
                        aiExpandAvailable
                          ? "Turn link or thought into a plain-English card"
                          : "Add GEMINI_API_KEY to .env to enable AI expand"
                      }
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-white dark:text-zinc-900"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {expanding ? "Drafting..." : "Expand"}
                    </button>
                  </div>
                  {expandMsg && (
                    <p className="mt-1.5 text-[11px] font-medium text-violet-700 dark:text-violet-300">
                      {expandMsg}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Catchy Hook Title
                </label>
                <input
                  required
                  maxLength={180}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., The Footballer Who Helped Pause a Civil War"
                  className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  The Story (Plain English, 3-5 Lines)
                </label>
                <HighlightInput
                  value={body}
                  onChange={setBody}
                  multiline
                  maxPlainLength={1600}
                  ariaLabel="Discovery story"
                  placeholder="Explain it like you are telling her something cool over coffee..."
                  inputClassName="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Topic
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(CURIOSITY_TOPIC_META) as CuriosityTopic[]).map(
                    (key) => {
                      const meta = CURIOSITY_TOPIC_META[key];
                      const active = topic === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setTopic(key)}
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
                  Note From K (optional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  placeholder="e.g., Read this on the commute, wild right?"
                  className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  <Link2 className="h-3.5 w-3.5" />
                  Go Deeper Link (optional)
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://en.wikipedia.org/wiki/..."
                  className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Image URL (optional, great for places)
                </label>
                <input
                  type="url"
                  maxLength={700}
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setRemoveExistingImage(false);
                  }}
                  placeholder="https://..."
                  className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              {/* Optional Photo */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Photo (optional)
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
                    aria-label="Choose discovery photo"
                    onChange={(e) => handleImagePick(e.target.files)}
                    className="hidden"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errorMsg}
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
                  editingItem && (
                    <div className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          editingItem.hasImage
                            ? `/api/curiosities/${editingItem.id}/image?v=${encodeURIComponent(editingItem.updatedAt)}`
                            : imageUrl.trim()
                        }
                        alt={editingItem.title}
                        referrerPolicy="no-referrer"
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
                form="rabbit-hole-modal-form"
                disabled={
                  saving ||
                  compressing ||
                  !title.trim() ||
                  !stripHighlightMarkers(body).trim()
                }
                className="w-full cursor-pointer rounded-2xl py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                style={{ background: "var(--accent-grad)" }}
              >
                {saving
                  ? "Saving..."
                  : editingItem
                    ? "Save Card"
                    : "Drop Into Rabbit Hole"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
