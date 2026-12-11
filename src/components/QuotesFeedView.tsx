"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BookHeart,
  Heart,
  Pencil,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  QUOTE_CATEGORY_META,
  type AppUser,
  type QuoteCategory,
  type QuoteDTO,
} from "@/lib/types";
import { HighlightedText } from "./HighlightedText";

interface QuotesFeedViewProps {
  currentUser: AppUser;
  quotes: QuoteDTO[];
  onAddQuote: () => void;
  onEditQuote: (quote: QuoteDTO) => void;
  onDeleteQuote: (quoteId: number) => void;
  onToggleFavorite: (quote: QuoteDTO) => void;
  onUpdateQuoteHighlight: (quoteId: number, nextText: string) => void;
}

export function QuotesFeedView({
  currentUser,
  quotes,
  onAddQuote,
  onEditQuote,
  onDeleteQuote,
  onToggleFavorite,
  onUpdateQuoteHighlight,
}: QuotesFeedViewProps) {
  const [catFilter, setCatFilter] = useState<QuoteCategory | "all">("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<number[] | null>(null);
  const [spotlightId, setSpotlightId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const canManage = currentUser === "user1";
  const favCount = useMemo(
    () => quotes.filter((q) => q.isFavorite).length,
    [quotes]
  );

  const orderedQuotes = useMemo(() => {
    const filtered = quotes.filter((q) => {
      if (favoritesOnly && !q.isFavorite) return false;
      if (catFilter !== "all" && q.category !== catFilter) return false;
      return true;
    });

    if (!shuffledIds) return filtered;

    const rank = new Map(shuffledIds.map((id, idx) => [id, idx]));
    return [...filtered].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [quotes, catFilter, favoritesOnly, shuffledIds]);

  const spotlightQuote = useMemo(() => {
    if (quotes.length === 0) return null;
    if (spotlightId !== null) {
      const explicit = quotes.find((q) => q.id === spotlightId);
      if (explicit) return explicit;
    }
    // Stable daily pick per calendar day so each day opens on a fresh calming note
    const now = new Date();
    const daySeed =
      now.getFullYear() * 10000 +
      (now.getMonth() + 1) * 100 +
      now.getDate();
    return quotes[daySeed % quotes.length];
  }, [quotes, spotlightId]);

  const handleShuffleFeed = () => {
    const ids = quotes.map((q) => q.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledIds(ids);
  };

  const drawAnotherSpotlight = () => {
    const pool =
      orderedQuotes.length > 0
        ? orderedQuotes
        : quotes;
    if (pool.length === 0) return;
    const candidates =
      pool.length > 1 && spotlightQuote
        ? pool.filter((q) => q.id !== spotlightQuote.id)
        : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setSpotlightId(pick.id);
  };

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      {/* Calm Header & Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Quiet Feed
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Unhurried notes to read instead of scrolling feeds. Select any
              phrase to highlight in pastel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShuffleFeed}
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

            {canManage && (
              <button
                type="button"
                onClick={onAddQuote}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-95"
                style={{ background: "var(--accent-grad)" }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Note
              </button>
            )}
          </div>
        </div>

        {/* Vibe & Favorites Filter Strip */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCatFilter("all");
              setFavoritesOnly(false);
            }}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              catFilter === "all" && !favoritesOnly
                ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                : "bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
            }`}
          >
            All ({quotes.length})
          </button>

          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              favoritesOnly
                ? "border-rose-400 bg-rose-500/15 text-rose-700 ring-2 ring-rose-500/25 dark:text-rose-200"
                : "border-transparent bg-white/80 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
            }`}
          >
            <Heart
              className={`h-3 w-3 ${favoritesOnly ? "fill-rose-500 text-rose-500" : ""}`}
            />
            Favorites ({favCount})
          </button>

          {(Object.keys(QUOTE_CATEGORY_META) as QuoteCategory[]).map((cat) => {
            const meta = QUOTE_CATEGORY_META[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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
      </div>

      {/* One Calm Thought For Right Now */}
      {spotlightQuote && (
        <div className="relative overflow-hidden rounded-3xl border border-violet-300/45 bg-gradient-to-br from-rose-500/10 via-amber-400/10 to-violet-500/15 p-5 shadow-sm dark:border-violet-400/20 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-violet-700 dark:text-violet-300">
              <Sparkles className="h-3.5 w-3.5" />
              Pause For One Thought
            </span>
            <button
              type="button"
              onClick={drawAnotherSpotlight}
              className="cursor-pointer rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-zinc-700 transition hover:bg-white dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/20"
            >
              Draw Another
            </button>
          </div>
          <p className="font-display mt-3 text-base font-semibold leading-relaxed text-zinc-900 dark:text-zinc-50 sm:text-lg">
            <HighlightedText
              text={spotlightQuote.text}
              onHighlightChange={(next) =>
                onUpdateQuoteHighlight(spotlightQuote.id, next)
              }
            />
          </p>
          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>
              {QUOTE_CATEGORY_META[spotlightQuote.category].emoji}{" "}
              {QUOTE_CATEGORY_META[spotlightQuote.category].label}
              {spotlightQuote.author ? ` · ${spotlightQuote.author}` : ""}
            </span>
            <button
              type="button"
              onClick={() => onToggleFavorite(spotlightQuote)}
              aria-label={
                spotlightQuote.isFavorite
                  ? "Remove from favorites"
                  : "Save to favorites"
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/75 px-2.5 py-1 font-semibold text-zinc-700 transition hover:bg-white dark:bg-white/10 dark:text-zinc-200"
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  spotlightQuote.isFavorite
                    ? "fill-rose-500 text-rose-500"
                    : "text-zinc-400"
                }`}
              />
              {spotlightQuote.isFavorite ? "Saved" : "Save"}
            </button>
          </div>
        </div>
      )}

      {/* Vertical Cozy Scroll Feed */}
      {orderedQuotes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300/80 bg-white/50 p-10 text-center dark:border-white/15 dark:bg-white/5">
          <BookHeart className="mx-auto h-8 w-8 text-rose-400" />
          <p className="font-display mt-3 text-base font-semibold">
            {favoritesOnly
              ? "No saved favorites yet"
              : "No notes match that filter"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {favoritesOnly
              ? "Tap the heart on any quote to keep it in your favorites."
              : "Try switching back to All to read everything."}
          </p>
          {(favoritesOnly || catFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setFavoritesOnly(false);
                setCatFilter("all");
              }}
              className="mt-4 cursor-pointer rounded-full border border-zinc-200/80 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200"
            >
              Show All Notes
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {orderedQuotes.map((quote) => {
            const meta = QUOTE_CATEGORY_META[quote.category];
            const isConfirmingDelete = confirmDeleteId === quote.id;

            return (
              <motion.article
                layout
                key={quote.id}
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

                {quote.hasImage && (
                  <div className="mb-4 overflow-hidden rounded-2xl border border-zinc-200/70 bg-zinc-100 dark:border-white/10 dark:bg-white/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/quotes/${quote.id}/image?v=${encodeURIComponent(quote.updatedAt)}`}
                      alt={quote.author || meta.label}
                      loading="lazy"
                      className="max-h-80 w-full object-cover"
                    />
                  </div>
                )}

                <p className="font-display whitespace-pre-wrap text-base font-medium leading-relaxed text-zinc-900 dark:text-zinc-100 sm:text-[17px]">
                  <HighlightedText
                    text={quote.text}
                    onHighlightChange={(next) =>
                      onUpdateQuoteHighlight(quote.id, next)
                    }
                  />
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/50 pt-3 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.emoji} {meta.label}
                    </span>
                    {quote.author && (
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        · {quote.author}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canManage && !isConfirmingDelete && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditQuote(quote)}
                          aria-label="Edit quote"
                          className="cursor-pointer rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(quote.id)}
                          aria-label="Delete quote"
                          className="cursor-pointer rounded-full p-1.5 text-zinc-400 transition hover:bg-white/80 hover:text-rose-600 dark:hover:bg-white/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {canManage && isConfirmingDelete && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteQuote(quote.id);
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

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(quote)}
                      aria-label={
                        quote.isFavorite
                          ? "Remove from favorites"
                          : "Save to favorites"
                      }
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        quote.isFavorite
                          ? "border-rose-300/70 bg-rose-500/15 text-rose-600 dark:border-rose-400/30 dark:text-rose-300"
                          : "border-zinc-200/70 bg-white/70 text-zinc-500 hover:border-rose-300 hover:text-rose-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400"
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          quote.isFavorite
                            ? "fill-rose-500 text-rose-500"
                            : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
