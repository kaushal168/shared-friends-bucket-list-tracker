"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArchiveRestore,
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  Images,
  LayoutList,
  MessageSquareHeart,
  Trash2,
  X,
} from "lucide-react";
import {
  getCategoryMeta,
  getOwnerLabel,
  type GoalDTO,
  type GoalPhotoDTO,
  type UserNames,
} from "@/lib/types";
import { HighlightedText } from "./HighlightedText";

interface MemoriesViewProps {
  userNames: UserNames;
  goals: GoalDTO[];
  showArchived: boolean;
  onToggleShowArchived: () => void;
  onOpenMemoryModal: (goal: GoalDTO) => void;
  onArchive: (goalId: number, isArchived: boolean) => void;
  onDeletePhoto: (goalId: number, photoId: number) => Promise<void>;
  onUpdateMemoryNote: (goalId: number, memoryNote: string) => void;
}

interface GalleryEntry {
  photo: GoalPhotoDTO;
  goal: GoalDTO;
}

export function MemoriesView({
  userNames,
  goals,
  showArchived,
  onToggleShowArchived,
  onOpenMemoryModal,
  onArchive,
  onDeletePhoto,
  onUpdateMemoryNote,
}: MemoriesViewProps) {
  const [subView, setSubView] = useState<"wall" | "gallery">("gallery");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const completed = useMemo(
    () => goals.filter((g) => g.status === "done"),
    [goals]
  );

  const galleryItems: GalleryEntry[] = useMemo(() => {
    const entries: GalleryEntry[] = [];
    for (const g of goals) {
      for (const p of g.photos ?? []) {
        entries.push({ photo: p, goal: g });
      }
    }
    return entries.sort((a, b) =>
      b.photo.createdAt.localeCompare(a.photo.createdAt)
    );
  }, [goals]);

  const activeEntry =
    lightboxIndex !== null ? galleryItems[lightboxIndex] ?? null : null;

  const openLightboxForPhoto = (photoId: number) => {
    const idx = galleryItems.findIndex((item) => item.photo.id === photoId);
    if (idx >= 0) {
      setConfirmDelete(false);
      setLightboxIndex(idx);
    }
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    if (galleryItems.length === 0) {
      setLightboxIndex(null);
      return;
    }
    if (lightboxIndex >= galleryItems.length) {
      setLightboxIndex(galleryItems.length - 1);
    }
  }, [galleryItems.length, lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight" && galleryItems.length > 1) {
        setConfirmDelete(false);
        setLightboxIndex((i) =>
          i === null ? 0 : (i + 1) % galleryItems.length
        );
      } else if (e.key === "ArrowLeft" && galleryItems.length > 1) {
        setConfirmDelete(false);
        setLightboxIndex((i) =>
          i === null
            ? 0
            : (i - 1 + galleryItems.length) % galleryItems.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, galleryItems.length]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">
            Wins &amp; Memory Wall
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Every goal crushed, memory stamped, and photo saved along the way.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-zinc-200 bg-white/80 p-0.5 dark:border-white/10 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setSubView("gallery")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                subView === "gallery"
                  ? "text-white"
                  : "text-zinc-600 dark:text-zinc-300"
              }`}
              style={
                subView === "gallery"
                  ? { background: "var(--accent-grad)" }
                  : undefined
              }
            >
              <Images className="h-3.5 w-3.5" />
              Gallery ({galleryItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView("wall")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                subView === "wall"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-zinc-600 dark:text-zinc-300"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Wall
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleShowArchived}
            title="Show or hide completed wins archived from Timeline Goals"
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              showArchived
                ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                : "border-zinc-200 bg-white/80 text-zinc-600 hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-white"
            }`}
          >
            {showArchived ? "Showing Archived Wins" : "Archived Wins"}
          </button>
        </div>
      </div>

      {subView === "gallery" ? (
        galleryItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
            <Camera className="mx-auto h-8 w-8 text-rose-500" />
            <p className="font-display mt-3 text-base font-semibold">
              Your shared photo gallery is empty!
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Complete any goal or click &ldquo;Add memory&rdquo; on a win to
              snap or attach Polaroid memories here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {galleryItems.map((entry, idx) => {
              const dateLabel = new Date(
                entry.photo.createdAt
              ).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              });
              const tilt = idx % 2 === 0 ? "-rotate-1" : "rotate-1";
              return (
                <motion.button
                  key={entry.photo.id}
                  type="button"
                  whileHover={{ y: -4, rotate: 0 }}
                  onClick={() => openLightboxForPhoto(entry.photo.id)}
                  className={`group flex flex-col rounded-2xl border border-zinc-200/90 bg-white p-2.5 pb-3 text-left shadow-md transition dark:border-white/10 dark:bg-[#1F1B2E] ${tilt}`}
                >
                  <div className="overflow-hidden rounded-xl bg-zinc-100 dark:bg-white/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/photos/${entry.photo.id}`}
                      alt={entry.photo.caption || entry.goal.title}
                      loading="lazy"
                      className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <p className="font-display mt-2.5 line-clamp-1 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {entry.photo.caption || entry.goal.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                    {getOwnerLabel(entry.photo.uploadedBy, userNames)} ·{" "}
                    {dateLabel}
                  </p>
                </motion.button>
              );
            })}
          </div>
        )
      ) : completed.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
          <Award className="mx-auto h-8 w-8 text-amber-500" />
          <p className="font-display mt-3 text-base font-semibold">
            Your first shared win awaits!
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Check off any timeline goal or bucket-list dream to stamp a memory
            and add photos here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {completed.map((goal) => {
            const cat = getCategoryMeta(goal.category);
            const dateLabel = goal.completedAt
              ? new Date(goal.completedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "";
            const photos = goal.photos ?? [];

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
                  <p className="mt-2 whitespace-pre-wrap rounded-2xl bg-amber-500/10 p-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">
                    &ldquo;
                    <HighlightedText
                      text={goal.memoryNote}
                      onHighlightChange={(next) =>
                        onUpdateMemoryNote(goal.id, next)
                      }
                    />
                    &rdquo;
                  </p>
                ) : (
                  <p className="mt-2 text-xs italic text-zinc-400">
                    No memory note added yet.
                  </p>
                )}

                {photos.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {photos.map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => openLightboxForPhoto(photo.id)}
                        className="group overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100 shadow-sm dark:border-white/10 dark:bg-white/5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/photos/${photo.id}`}
                          alt={photo.caption || goal.title}
                          loading="lazy"
                          className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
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
                    {goal.memoryNote || photos.length > 0
                      ? "Edit memory & photos"
                      : "Add memory & photos"}
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeEntry && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#191625] text-zinc-100 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-bold">
                    {activeEntry.goal.title}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Uploaded by{" "}
                    {getOwnerLabel(activeEntry.photo.uploadedBy, userNames)} ·{" "}
                    {new Date(activeEntry.photo.createdAt).toLocaleDateString(
                      undefined,
                      { month: "short", day: "numeric", year: "numeric" }
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {confirmDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeletePhoto(
                            activeEntry.goal.id,
                            activeEntry.photo.id
                          );
                          setConfirmDelete(false);
                        }}
                        className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-200"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Delete photo"
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(null)}
                    aria-label="Close lightbox"
                    className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="relative flex flex-1 items-center justify-center bg-black/40 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/photos/${activeEntry.photo.id}`}
                  alt={activeEntry.photo.caption || activeEntry.goal.title}
                  className="max-h-[65vh] w-auto rounded-2xl object-contain"
                />

                {galleryItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setLightboxIndex((i) =>
                          i === null
                            ? 0
                            : (i - 1 + galleryItems.length) %
                              galleryItems.length
                        );
                      }}
                      aria-label="Previous photo"
                      className="absolute left-3 rounded-full bg-black/60 p-2 text-white transition hover:bg-black/80"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setLightboxIndex((i) =>
                          i === null ? 0 : (i + 1) % galleryItems.length
                        );
                      }}
                      aria-label="Next photo"
                      className="absolute right-3 rounded-full bg-black/60 p-2 text-white transition hover:bg-black/80"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>

              {activeEntry.photo.caption && (
                <div className="border-t border-white/10 px-5 py-3 text-center text-xs text-zinc-200">
                  {activeEntry.photo.caption}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
