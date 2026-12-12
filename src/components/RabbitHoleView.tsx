"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Bookmark,
  Check,
  CheckCheck,
  Compass,
  Dices,
  ExternalLink,
  Heart,
  MapPinPlus,
  MessageCircleHeart,
  Pencil,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CURIOSITY_TOPIC_META,
  type AppUser,
  type CuriosityDTO,
  type CuriosityTopic,
} from "@/lib/types";
import { HighlightedText } from "./HighlightedText";

interface RabbitHoleViewProps {
  currentUser: AppUser;
  items: CuriosityDTO[];
  onAdd: () => void;
  onEdit: (item: CuriosityDTO) => void;
  onDelete: (id: number) => void;
  onToggleFavorite: (item: CuriosityDTO) => void;
  onToggleDiscuss: (item: CuriosityDTO) => void;
  onToggleSeen: (item: CuriosityDTO) => void;
  onUpdateHighlight: (id: number, nextBody: string) => void;
  onAddPlaceToBucket: (item: CuriosityDTO) => Promise<void>;
}

type User1FilterMode = "all" | "unread" | "read" | "saved" | "discuss";
type User2ViewMode = "discover" | "read" | "saved" | "discuss";

function CuriosityMedia({
  item,
  lazy = false,
}: {
  item: CuriosityDTO;
  lazy?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = item.hasImage
    ? `/api/curiosities/${item.id}/image?v=${encodeURIComponent(item.updatedAt)}`
    : item.imageUrl;

  if (!src || failedSrc === src) return null;

  return (
    <div className="mt-3.5 overflow-hidden rounded-2xl border border-zinc-200/70 bg-zinc-100 dark:border-white/10 dark:bg-white/5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={item.title}
        loading={lazy ? "lazy" : undefined}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className="max-h-72 w-full object-cover"
      />
    </div>
  );
}

function pickRandomCandidate(
  pool: CuriosityDTO[],
  browsedSet: Set<number>,
  excludeId?: number
): CuriosityDTO | null {
  if (pool.length === 0) return null;

  const freshUnread = pool.filter(
    (i) => !i.isSeen && !browsedSet.has(i.id) && i.id !== excludeId
  );
  if (freshUnread.length > 0) {
    return freshUnread[Math.floor(Math.random() * freshUnread.length)];
  }

  const anyUnread = pool.filter((i) => !i.isSeen && i.id !== excludeId);
  if (anyUnread.length > 0) {
    return anyUnread[Math.floor(Math.random() * anyUnread.length)];
  }

  const singleUnread = pool.filter((i) => !i.isSeen);
  if (singleUnread.length > 0) {
    return singleUnread[Math.floor(Math.random() * singleUnread.length)];
  }

  const fallbackOthers = pool.filter((i) => i.id !== excludeId);
  const source = fallbackOthers.length > 0 ? fallbackOthers : pool;
  return source[Math.floor(Math.random() * source.length)];
}

export function RabbitHoleView({
  currentUser,
  items,
  onAdd,
  onEdit,
  onDelete,
  onToggleFavorite,
  onToggleDiscuss,
  onToggleSeen,
  onUpdateHighlight,
  onAddPlaceToBucket,
}: RabbitHoleViewProps) {
  const canManage = currentUser === "user1";

  const [topicFilter, setTopicFilter] = useState<CuriosityTopic | "all">("all");
  const [user1Mode, setUser1Mode] = useState<User1FilterMode>("all");
  const [user2Mode, setUser2Mode] = useState<User2ViewMode>("discover");
  const [shuffledIds, setShuffledIds] = useState<number[] | null>(null);
  const [spotlightId, setSpotlightId] = useState<number | null>(null);
  const [browsedIds, setBrowsedIds] = useState<Set<number>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [bucketBusyId, setBucketBusyId] = useState<number | null>(null);

  const counts = useMemo(() => {
    let unread = 0;
    let read = 0;
    let saved = 0;
    let discuss = 0;
    for (const item of items) {
      if (item.isSeen) {
        read += 1;
      } else {
        unread += 1;
      }
      if (item.isFavorite) saved += 1;
      if (item.discussFlag) discuss += 1;
    }
    return { unread, read, saved, discuss };
  }, [items]);

  const topicPool = useMemo(() => {
    if (topicFilter === "all") return items;
    return items.filter((item) => item.topic === topicFilter);
  }, [items, topicFilter]);

  const topicUnreadCount = useMemo(
    () => topicPool.filter((i) => !i.isSeen).length,
    [topicPool]
  );

  // Pick and lock a deterministic initial spotlight card per topic filter.
  useEffect(() => {
    if (topicPool.length === 0) {
      if (spotlightId !== null) setSpotlightId(null);
      return;
    }
    const stillValid =
      spotlightId !== null && topicPool.some((i) => i.id === spotlightId);
    if (stillValid) return;

    const unread = topicPool.filter((i) => !i.isSeen);
    const pool = unread.length > 0 ? unread : topicPool;
    const now = new Date();
    const seed =
      now.getFullYear() * 10000 +
      (now.getMonth() + 1) * 100 +
      now.getDate();
    setSpotlightId(pool[seed % pool.length].id);
  }, [topicPool, spotlightId]);

  const surpriseItem = useMemo(() => {
    if (topicPool.length === 0) return null;
    if (spotlightId !== null) {
      const explicit = topicPool.find((i) => i.id === spotlightId);
      if (explicit) return explicit;
    }
    return topicPool[0];
  }, [topicPool, spotlightId]);

  const handleSelectTopic = (nextTopic: CuriosityTopic | "all") => {
    setTopicFilter(nextTopic);
    const nextPool =
      nextTopic === "all"
        ? items
        : items.filter((item) => item.topic === nextTopic);
    const picked = pickRandomCandidate(
      nextPool,
      browsedIds,
      surpriseItem?.id
    );
    setSpotlightId(picked ? picked.id : null);
  };

  const handleNextRandom = () => {
    const nextBrowsed = new Set(browsedIds);
    if (surpriseItem) {
      nextBrowsed.add(surpriseItem.id);
    }

    const remainingFresh = topicPool.filter(
      (i) => !i.isSeen && !nextBrowsed.has(i.id) && i.id !== surpriseItem?.id
    );
    const cycleSet = remainingFresh.length > 0 ? nextBrowsed : new Set<number>();
    if (surpriseItem && remainingFresh.length === 0) {
      cycleSet.add(surpriseItem.id);
    }
    setBrowsedIds(cycleSet);

    const picked = pickRandomCandidate(
      topicPool,
      cycleSet,
      surpriseItem?.id
    );
    if (picked) {
      setSpotlightId(picked.id);
    }
  };

  const handleShuffle = () => {
    const ids = items.map((i) => i.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledIds(ids);
  };

  const handleBucketClick = async (item: CuriosityDTO) => {
    if (item.addedToBucket || bucketBusyId === item.id) return;
    setBucketBusyId(item.id);
    try {
      await onAddPlaceToBucket(item);
    } finally {
      setBucketBusyId((curr) => (curr === item.id ? null : curr));
    }
  };

  const deckItems = useMemo(() => {
    if (!canManage) {
      if (user2Mode === "discover") return [];
      return items.filter((item) => {
        if (topicFilter !== "all" && item.topic !== topicFilter) return false;
        if (user2Mode === "read") return item.isSeen;
        if (user2Mode === "saved") return item.isFavorite;
        if (user2Mode === "discuss") return item.discussFlag;
        return false;
      });
    }

    const filtered = items.filter((item) => {
      if (
        topicFilter === "all" &&
        user1Mode === "all" &&
        surpriseItem &&
        item.id === surpriseItem.id &&
        items.length > 1
      ) {
        return false;
      }
      if (topicFilter !== "all" && item.topic !== topicFilter) return false;
      if (user1Mode === "unread" && item.isSeen) return false;
      if (user1Mode === "read" && !item.isSeen) return false;
      if (user1Mode === "saved" && !item.isFavorite) return false;
      if (user1Mode === "discuss" && !item.discussFlag) return false;
      return true;
    });

    if (!shuffledIds) return filtered;

    const rank = new Map(shuffledIds.map((id, idx) => [id, idx]));
    return [...filtered].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [
    canManage,
    user2Mode,
    user1Mode,
    items,
    topicFilter,
    surpriseItem,
    shuffledIds,
  ]);

  const showSpotlight = canManage || user2Mode === "discover";

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      {/* Header & Top Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Rabbit Hole
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {canManage
                ? "AI, healthcare, deep ideas, dream places, food & word origins, and wild true stories."
                : "One calm discovery at a time. Tap Mark Read when you finish one."}
            </p>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShuffle}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  shuffledIds
                    ? "border-violet-400/60 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                    : "border-zinc-200/80 bg-white/80 text-zinc-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15"
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                {shuffledIds ? "Reshuffle" : "Shuffle"}
              </button>

              {shuffledIds && (
                <button
                  type="button"
                  onClick={() => setShuffledIds(null)}
                  className="cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:bg-white/70 dark:text-zinc-400 dark:hover:bg-white/10"
                >
                  Reset order
                </button>
              )}

              <button
                type="button"
                onClick={onAdd}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-95"
                style={{ background: "var(--accent-grad)" }}
              >
                <Plus className="h-3.5 w-3.5" />
                Drop Something Cool
              </button>
            </div>
          )}
        </div>

        {/* Mode Filter Pills */}
        {canManage ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${items.length})` },
                { id: "unread", label: `Unread (${counts.unread})` },
                { id: "read", label: `Read (${counts.read})` },
                { id: "saved", label: `Saved (${counts.saved})` },
                { id: "discuss", label: `Talk About This (${counts.discuss})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setUser1Mode(pill.id)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  user1Mode === pill.id
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                    : "border-transparent bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
                }`}
              >
                {pill.id === "read" && <CheckCheck className="h-3 w-3" />}
                {pill.id === "saved" && (
                  <Heart
                    className={`h-3 w-3 ${
                      user1Mode === "saved" ? "fill-rose-400 text-rose-400" : ""
                    }`}
                  />
                )}
                {pill.id === "discuss" && (
                  <MessageCircleHeart className="h-3 w-3" />
                )}
                {pill.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: "discover",
                  label: `Surprise Me (${counts.unread} unread)`,
                },
                { id: "read", label: `Read (${counts.read})` },
                { id: "saved", label: `Saved (${counts.saved})` },
                { id: "discuss", label: `Talk About This (${counts.discuss})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setUser2Mode(pill.id)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  user2Mode === pill.id
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                    : "border-transparent bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
                }`}
              >
                {pill.id === "discover" && <Sparkles className="h-3 w-3" />}
                {pill.id === "read" && <CheckCheck className="h-3 w-3" />}
                {pill.id === "saved" && (
                  <Heart
                    className={`h-3 w-3 ${
                      user2Mode === "saved" ? "fill-rose-400 text-rose-400" : ""
                    }`}
                  />
                )}
                {pill.id === "discuss" && (
                  <MessageCircleHeart className="h-3 w-3" />
                )}
                {pill.label}
              </button>
            ))}
          </div>
        )}

        {/* Topic Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectTopic("all")}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
              topicFilter === "all"
                ? "bg-violet-600 text-white"
                : "bg-white/75 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15"
            }`}
          >
            All Topics
          </button>
          {(Object.keys(CURIOSITY_TOPIC_META) as CuriosityTopic[]).map(
            (key) => {
              const meta = CURIOSITY_TOPIC_META[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectTopic(key)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    topicFilter === key
                      ? `${meta.badgeClass} ring-2 ring-violet-500/30`
                      : "border-transparent bg-white/75 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15"
                  }`}
                >
                  {meta.emoji} {meta.label}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Top Surprise Me Card */}
      {showSpotlight &&
        surpriseItem &&
        (() => {
          const meta = CURIOSITY_TOPIC_META[surpriseItem.topic];
          return (
            <div className="relative overflow-hidden rounded-3xl border border-violet-300/50 bg-gradient-to-br from-sky-500/10 via-violet-500/10 to-rose-500/10 p-5 shadow-sm dark:border-violet-400/25 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-violet-700 dark:text-violet-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Surprise Me
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.emoji} {meta.label}
                  </span>
                  {topicFilter !== "all" && (
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {topicUnreadCount} unread in topic
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleNextRandom}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-95"
                  style={{ background: "var(--accent-grad)" }}
                >
                  <Dices className="h-3.5 w-3.5" />
                  {canManage ? "Next Random" : "Next Surprise"}
                </button>
              </div>

              <CuriosityMedia item={surpriseItem} />

              <h3 className="font-display mt-3.5 text-lg font-bold leading-snug text-zinc-900 dark:text-zinc-50 sm:text-xl">
                {surpriseItem.title}
              </h3>

              <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                <HighlightedText
                  text={surpriseItem.body}
                  onHighlightChange={(next) =>
                    onUpdateHighlight(surpriseItem.id, next)
                  }
                />
              </p>

              {surpriseItem.personalNote && (
                <p className="mt-3 rounded-2xl bg-white/75 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:bg-white/10 dark:text-zinc-200">
                  <span className="font-bold text-violet-700 dark:text-violet-300">
                    From K:{" "}
                  </span>
                  {surpriseItem.personalNote}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/60 pt-3 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleSeen(surpriseItem)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      surpriseItem.isSeen
                        ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-zinc-200/80 bg-white/80 text-zinc-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-white/10 dark:bg-white/10 dark:text-zinc-300"
                    }`}
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    {surpriseItem.isSeen ? "Read" : "Mark Read"}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(surpriseItem)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      surpriseItem.isFavorite
                        ? "border-rose-300/70 bg-rose-500/15 text-rose-700 dark:border-rose-400/30 dark:text-rose-200"
                        : "border-zinc-200/80 bg-white/80 text-zinc-600 hover:border-rose-300 hover:text-rose-600 dark:border-white/10 dark:bg-white/10 dark:text-zinc-300"
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        surpriseItem.isFavorite
                          ? "fill-rose-500 text-rose-500"
                          : ""
                      }`}
                    />
                    {surpriseItem.isFavorite ? "Saved" : "Save"}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleDiscuss(surpriseItem)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      surpriseItem.discussFlag
                        ? "border-violet-400/70 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                        : "border-zinc-200/80 bg-white/80 text-zinc-600 hover:border-violet-300 hover:text-violet-600 dark:border-white/10 dark:bg-white/10 dark:text-zinc-300"
                    }`}
                  >
                    <MessageCircleHeart className="h-3.5 w-3.5" />
                    {surpriseItem.discussFlag ? "On Call List" : "Talk About This"}
                  </button>

                  {surpriseItem.topic === "dream_places" && (
                    <button
                      type="button"
                      disabled={
                        surpriseItem.addedToBucket ||
                        bucketBusyId === surpriseItem.id
                      }
                      onClick={() => handleBucketClick(surpriseItem)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        surpriseItem.addedToBucket
                          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "border-orange-300/80 bg-orange-500/10 text-orange-800 hover:bg-orange-500/20 dark:border-orange-400/30 dark:text-orange-200"
                      }`}
                    >
                      {surpriseItem.addedToBucket ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <MapPinPlus className="h-3.5 w-3.5" />
                      )}
                      {surpriseItem.addedToBucket
                        ? "In Bucket List"
                        : bucketBusyId === surpriseItem.id
                          ? "Adding..."
                          : "Add to Bucket List"}
                    </button>
                  )}
                </div>

                {surpriseItem.sourceUrl && (
                  <a
                    href={surpriseItem.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
                  >
                    Go Deeper
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          );
        })()}

      {/* Empty Spotlight State if selected topic has no cards */}
      {showSpotlight && !surpriseItem && (
        <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
          <Compass className="mx-auto h-8 w-8 text-violet-400" />
          <p className="font-display mt-3 text-base font-semibold">
            Nothing in this topic yet
          </p>
          <button
            type="button"
            onClick={() => handleSelectTopic("all")}
            className="mt-4 cursor-pointer rounded-full border border-zinc-200/80 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200"
          >
            Back to All Topics
          </button>
        </div>
      )}

      {/* User 1 Full Deck OR User 2 Read / Saved / Call Lists */}
      {(canManage || user2Mode !== "discover") &&
        (deckItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
            <Compass className="mx-auto h-8 w-8 text-violet-400" />
            <p className="font-display mt-3 text-base font-semibold">
              {canManage
                ? user1Mode === "unread"
                  ? "You read everything in the deck!"
                  : user1Mode === "read"
                    ? "No cards marked read yet"
                    : user1Mode === "saved"
                      ? "No saved cards yet"
                      : user1Mode === "discuss"
                        ? "No cards flagged for calls yet"
                        : "No cards match those filters"
                : user2Mode === "read"
                  ? "No cards marked read yet"
                  : user2Mode === "saved"
                    ? "No saved discoveries yet"
                    : "Nothing flagged for calls yet"}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {canManage
                ? "Reset filters to browse the full Rabbit Hole deck."
                : user2Mode === "read"
                  ? "Tap Mark Read on any Surprise Me card to collect your finished reads here."
                  : "Tap Save or Talk About This on any Surprise Me card to keep it here."}
            </p>
            {(canManage
              ? user1Mode !== "all" || topicFilter !== "all"
              : true) && (
              <button
                type="button"
                onClick={() => {
                  if (canManage) {
                    setUser1Mode("all");
                  } else {
                    setUser2Mode("discover");
                  }
                  setTopicFilter("all");
                }}
                className="mt-4 cursor-pointer rounded-full border border-zinc-200/80 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200"
              >
                {canManage ? `Show All (${items.length})` : "Back to Surprise Me"}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {deckItems.map((item) => {
              const meta = CURIOSITY_TOPIC_META[item.topic];
              const isConfirmingDelete = confirmDeleteId === item.id;

              return (
                <motion.article
                  layout
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`group relative overflow-hidden rounded-3xl border border-zinc-200/80 bg-gradient-to-br ${meta.cardTintClass} bg-white/85 p-5 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-[#191625]/85 sm:p-6`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 opacity-75"
                    style={{
                      background: `linear-gradient(90deg, ${meta.accentHex}, #845EF7)`,
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.emoji} {meta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleSeen(item)}
                        title={
                          item.isSeen
                            ? "Marked read (click to move back to Unread)"
                            : "Click to mark as read"
                        }
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                          item.isSeen
                            ? "bg-zinc-200/80 text-zinc-600 hover:bg-zinc-300/70 dark:bg-white/10 dark:text-zinc-300"
                            : "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                        }`}
                      >
                        <CheckCheck className="h-3 w-3" />
                        {item.isSeen ? "Read" : "New · Mark Read"}
                      </button>
                    </div>

                    {canManage && !isConfirmingDelete && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          aria-label="Edit card"
                          className="cursor-pointer rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="Delete card"
                          className="cursor-pointer rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-rose-600 dark:hover:bg-white/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {canManage && isConfirmingDelete && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="cursor-pointer rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-600"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded-full px-2 py-1 text-[11px] font-semibold text-zinc-500 hover:bg-white/70 dark:text-zinc-300 dark:hover:bg-white/10"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  <CuriosityMedia item={item} lazy />

                  <h3 className="font-display mt-3 text-base font-bold leading-snug text-zinc-900 dark:text-zinc-50 sm:text-lg">
                    {item.title}
                  </h3>

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                    <HighlightedText
                      text={item.body}
                      onHighlightChange={(next) =>
                        onUpdateHighlight(item.id, next)
                      }
                    />
                  </p>

                  {item.personalNote && (
                    <p className="mt-3 rounded-2xl bg-white/75 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:bg-white/10 dark:text-zinc-200">
                      <span className="font-bold text-violet-700 dark:text-violet-300">
                        From K:{" "}
                      </span>
                      {item.personalNote}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/50 pt-3 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item)}
                        aria-label={
                          item.isFavorite ? "Unsave card" : "Save card"
                        }
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          item.isFavorite
                            ? "border-rose-300/70 bg-rose-500/15 text-rose-700 dark:border-rose-400/30 dark:text-rose-200"
                            : "border-zinc-200/70 bg-white/70 text-zinc-500 hover:border-rose-300 hover:text-rose-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400"
                        }`}
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 ${
                            item.isFavorite ? "fill-rose-500 text-rose-500" : ""
                          }`}
                        />
                        {item.isFavorite ? "Saved" : "Save"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleDiscuss(item)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          item.discussFlag
                            ? "border-violet-400/70 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                            : "border-zinc-200/70 bg-white/70 text-zinc-500 hover:border-violet-300 hover:text-violet-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400"
                        }`}
                      >
                        <MessageCircleHeart className="h-3.5 w-3.5" />
                        {item.discussFlag ? "On Call List" : "Talk About This"}
                      </button>

                      {item.topic === "dream_places" && (
                        <button
                          type="button"
                          disabled={
                            item.addedToBucket || bucketBusyId === item.id
                          }
                          onClick={() => handleBucketClick(item)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                            item.addedToBucket
                              ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-orange-300/80 bg-orange-500/10 text-orange-800 hover:bg-orange-500/20 dark:border-orange-400/30 dark:text-orange-200"
                          }`}
                        >
                          {item.addedToBucket ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <MapPinPlus className="h-3.5 w-3.5" />
                          )}
                          {item.addedToBucket
                            ? "In Bucket List"
                            : bucketBusyId === item.id
                              ? "Adding..."
                              : "Add to Bucket List"}
                        </button>
                      )}
                    </div>

                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
                      >
                        Go Deeper
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        ))}
    </section>
  );
}
