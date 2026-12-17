"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArchiveRestore,
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Images,
  LayoutList,
  MessageSquareHeart,
  Sparkles,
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
import { stripHighlightMarkers } from "@/lib/highlights";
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

function hasGoalMemoryOrPhoto(goal: GoalDTO): boolean {
  return (
    stripHighlightMarkers(goal.memoryNote ?? "").trim().length > 0 ||
    (goal.photos?.length ?? 0) > 0
  );
}

function collectGalleryEntries(
  goals: GoalDTO[],
  archivedOnly: boolean
): GalleryEntry[] {
  const entries: GalleryEntry[] = [];
  for (const g of goals) {
    if (Boolean(g.isArchived) !== archivedOnly) continue;
    for (const p of g.photos ?? []) {
      entries.push({ photo: p, goal: g });
    }
  }
  return entries.sort((a, b) =>
    b.photo.createdAt.localeCompare(a.photo.createdAt)
  );
}

function SmoothMemoryImage({
  src,
  alt,
  priority = false,
  className = "aspect-square w-full object-cover transition duration-500 ease-out group-hover:scale-105",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoadedSrc(src);
    }
  }, [src]);

  const isLoaded = loadedSrc === src;
  const isFailed = failedSrc === src;

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-gradient-to-br from-rose-100/75 via-amber-50/75 to-violet-100/75 dark:from-white/5 dark:via-white/10 dark:to-white/5">
      {!isLoaded && !isFailed && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-tr from-white/10 via-white/55 to-white/10 dark:from-transparent dark:via-white/10 dark:to-transparent"
        />
      )}

      {isFailed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-zinc-400">
          <ImageOff className="h-5 w-5" />
          <span className="text-[10px] font-medium">Unavailable</span>
        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
          className={`${className} ${
            isLoaded ? "scale-100 opacity-100" : "scale-[1.03] opacity-0"
          }`}
        />
      )}
    </div>
  );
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
  const [subView, setSubView] = useState<"wall" | "gallery" | "archived">(
    "gallery"
  );
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxLoadedId, setLightboxLoadedId] = useState<number | null>(null);
  const lightboxImgRef = useRef<HTMLImageElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const wallGoals = useMemo(
    () =>
      goals.filter(
        (g) => g.status === "done" && !g.isArchived && hasGoalMemoryOrPhoto(g)
      ),
    [goals]
  );

  const archivedGoals = useMemo(
    () =>
      goals.filter(
        (g) =>
          g.status === "done" && (g.isArchived || !hasGoalMemoryOrPhoto(g))
      ),
    [goals]
  );

  const displayedWins = subView === "archived" ? archivedGoals : wallGoals;

  const galleryItems: GalleryEntry[] = useMemo(
    () => collectGalleryEntries(goals, false),
    [goals]
  );

  const archivedPhotoEntries: GalleryEntry[] = useMemo(
    () => collectGalleryEntries(goals, true),
    [goals]
  );

  const lightboxItems =
    subView === "archived" ? archivedPhotoEntries : galleryItems;

  const activeEntry =
    lightboxIndex !== null ? lightboxItems[lightboxIndex] ?? null : null;

  useEffect(() => {
    if (!activeEntry) return;
    const el = lightboxImgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLightboxLoadedId(activeEntry.photo.id);
    }
  }, [activeEntry]);

  const openLightboxForPhoto = (photoId: number) => {
    const idx = lightboxItems.findIndex((item) => item.photo.id === photoId);
    if (idx >= 0) {
      setConfirmDelete(false);
      setLightboxIndex(idx);
    }
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    if (lightboxItems.length === 0) {
      setLightboxIndex(null);
      return;
    }
    if (lightboxIndex >= lightboxItems.length) {
      setLightboxIndex(lightboxItems.length - 1);
    }
  }, [lightboxItems.length, lightboxIndex]);

  // Preload previous & next lightbox photos so arrow navigation feels instant.
  useEffect(() => {
    if (lightboxIndex === null || lightboxItems.length <= 1) return;
    const prevIdx =
      (lightboxIndex - 1 + lightboxItems.length) % lightboxItems.length;
    const nextIdx = (lightboxIndex + 1) % lightboxItems.length;
    for (const idx of [prevIdx, nextIdx]) {
      const target = lightboxItems[idx];
      if (!target) continue;
      const preloader = new window.Image();
      preloader.src = `/api/photos/${target.photo.id}`;
    }
  }, [lightboxIndex, lightboxItems]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight" && lightboxItems.length > 1) {
        setConfirmDelete(false);
        setLightboxIndex((i) =>
          i === null ? 0 : (i + 1) % lightboxItems.length
        );
      } else if (e.key === "ArrowLeft" && lightboxItems.length > 1) {
        setConfirmDelete(false);
        setLightboxIndex((i) =>
          i === null
            ? 0
            : (i - 1 + lightboxItems.length) % lightboxItems.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, lightboxItems.length]);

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
          <div className="inline-flex rounded-full border border-zinc-200 bg-white/85 p-0.5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setSubView("gallery")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                subView === "gallery"
                  ? "text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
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
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                subView === "wall"
                  ? "bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Wall
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubView("archived");
              if (!showArchived) {
                onToggleShowArchived();
              }
            }}
            title="Show completed wins without memories or photos and manually archived wins"
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              subView === "archived"
                ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                : "border-zinc-200 bg-white/80 text-zinc-600 hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-white"
            }`}
          >
            Archived Wins
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {subView === "gallery" ? (
          <motion.div
            key="gallery-view"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {galleryItems.length === 0 ? (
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
                  const tilt =
                    idx % 3 === 0
                      ? "-rotate-1"
                      : idx % 3 === 1
                        ? "rotate-1"
                        : "-rotate-[0.4deg]";

                  return (
                    <button
                      key={entry.photo.id}
                      type="button"
                      onClick={() => openLightboxForPhoto(entry.photo.id)}
                      className={`group relative flex cursor-pointer flex-col rounded-2xl border border-zinc-200/85 bg-[#FFFEFC] p-2.5 pb-3 text-left shadow-sm transition duration-300 ease-out hover:-translate-y-1.5 hover:rotate-0 hover:shadow-xl dark:border-white/10 dark:bg-[#1F1B2E] ${tilt}`}
                    >
                      <div className="relative">
                        <SmoothMemoryImage
                          src={`/api/photos/${entry.photo.id}`}
                          alt={entry.photo.caption || entry.goal.title}
                          priority={idx < 8}
                        />
                        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white opacity-0 backdrop-blur-sm transition duration-200 group-hover:opacity-100">
                          View
                        </span>
                      </div>
                      <p className="font-display mt-2.5 line-clamp-1 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {entry.photo.caption || entry.goal.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                        {getOwnerLabel(entry.photo.uploadedBy, userNames)} ·{" "}
                        {dateLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key={subView === "archived" ? "archived-view" : "wall-view"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {displayedWins.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
                <Award className="mx-auto h-8 w-8 text-amber-500" />
                <p className="font-display mt-3 text-base font-semibold">
                  {subView === "archived"
                    ? "No archived wins yet"
                    : "Your first shared win awaits!"}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {subView === "archived"
                    ? "Completed wins without a memory note or photo, plus manually archived wins, appear here."
                    : "Add a memory note or photo to any completed win to display it on the Wall."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {displayedWins.map((goal) => {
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
                      className="rounded-3xl border border-emerald-400/35 bg-white/85 p-5 shadow-sm transition hover:shadow-md dark:border-emerald-400/20 dark:bg-[#191625]/85"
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
                          {photos.map((photo, pIdx) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => openLightboxForPhoto(photo.id)}
                              className="group cursor-pointer overflow-hidden rounded-2xl border border-zinc-200/80 shadow-sm dark:border-white/10"
                            >
                              <SmoothMemoryImage
                                src={`/api/photos/${photo.id}`}
                                alt={photo.caption || goal.title}
                                priority={pIdx < 3}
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
                          className="inline-flex cursor-pointer items-center gap-1 font-semibold text-violet-600 hover:underline dark:text-violet-300"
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
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeEntry && lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/88 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#191625] text-zinc-100 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display truncate text-sm font-bold">
                      {activeEntry.goal.title}
                    </p>
                    {lightboxItems.length > 1 && (
                      <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                        {lightboxIndex + 1} / {lightboxItems.length}
                      </span>
                    )}
                  </div>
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
                        className="cursor-pointer rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="cursor-pointer rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-200"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Delete photo"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(null)}
                    aria-label="Close lightbox"
                    className="cursor-pointer rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="relative flex min-h-[260px] flex-1 items-center justify-center bg-black/45 p-4">
                {lightboxLoadedId !== activeEntry.photo.id && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-md">
                      <Sparkles className="h-3.5 w-3.5 animate-spin text-violet-300" />
                      Loading memory...
                    </div>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <motion.img
                    ref={lightboxImgRef}
                    key={activeEntry.photo.id}
                    initial={{ opacity: 0.2, scale: 0.985 }}
                    animate={{
                      opacity:
                        lightboxLoadedId === activeEntry.photo.id ? 1 : 0.35,
                      scale: 1,
                    }}
                    exit={{ opacity: 0.1 }}
                    transition={{ duration: 0.18 }}
                    src={`/api/photos/${activeEntry.photo.id}`}
                    alt={activeEntry.photo.caption || activeEntry.goal.title}
                    decoding="async"
                    onLoad={() => setLightboxLoadedId(activeEntry.photo.id)}
                    className="max-h-[65vh] w-auto rounded-2xl object-contain shadow-lg"
                  />
                </AnimatePresence>

                {lightboxItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setLightboxIndex((i) =>
                          i === null
                            ? 0
                            : (i - 1 + lightboxItems.length) %
                              lightboxItems.length
                        );
                      }}
                      aria-label="Previous photo"
                      className="absolute left-3 cursor-pointer rounded-full bg-black/65 p-2 text-white backdrop-blur-sm transition hover:scale-105 hover:bg-black/85"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setLightboxIndex((i) =>
                          i === null ? 0 : (i + 1) % lightboxItems.length
                        );
                      }}
                      aria-label="Next photo"
                      className="absolute right-3 cursor-pointer rounded-full bg-black/65 p-2 text-white backdrop-blur-sm transition hover:scale-105 hover:bg-black/85"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>

              {(activeEntry.photo.caption || galleryItems.length > 1) && (
                <div className="space-y-2 border-t border-white/10 px-5 py-3 text-center">
                  {activeEntry.photo.caption && (
                    <p className="text-xs text-zinc-200">
                      {activeEntry.photo.caption}
                    </p>
                  )}
                  {galleryItems.length > 1 && galleryItems.length <= 12 && (
                    <div className="flex items-center justify-center gap-1.5">
                      {galleryItems.map((entry, idx) => (
                        <button
                          key={entry.photo.id}
                          type="button"
                          onClick={() => {
                            setConfirmDelete(false);
                            setLightboxIndex(idx);
                          }}
                          aria-label={`Jump to photo ${idx + 1}`}
                          className={`h-1.5 cursor-pointer rounded-full transition-all ${
                            idx === lightboxIndex
                              ? "w-5 bg-violet-400"
                              : "w-1.5 bg-white/25 hover:bg-white/50"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
