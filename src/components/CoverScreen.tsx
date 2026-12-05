"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { AppMode } from "@/lib/app-mode";
import { CustomCursor } from "./CustomCursor";
import { SeasonalParticles } from "./SeasonalParticles";
import { UnlockModal } from "./UnlockModal";

const AMBIENT_LINES = [
  "Small steps turn distant horizons into familiar ground.",
  "Collect moments, keep your curiosity loud, move at your own pace.",
  "Every quiet plan eventually becomes a story worth telling.",
];

interface CoverScreenProps {
  appMode?: AppMode;
  initialRoomCode?: string;
}

export function CoverScreen({
  appMode = "single",
  initialRoomCode,
}: CoverScreenProps) {
  const isMulti = appMode === "multi";
  const [modalOpen, setModalOpen] = useState(
    isMulti && Boolean(initialRoomCode?.trim()),
  );
  const [modalView, setModalView] = useState<"unlock" | "create">("unlock");
  const [showHoldRing, setShowHoldRing] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);

  const revealTimerRef = useRef<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);

  const openModal = (nextView: "unlock" | "create") => {
    setModalView(nextView);
    setModalOpen(true);
  };

  useEffect(() => {
    setQuoteIdx(new Date().getDate() % AMBIENT_LINES.length);

    try {
      const savedTheme = window.localStorage.getItem("orbit-theme");
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      const isDark = savedTheme ? savedTheme === "dark" : prefersDark;
      document.documentElement.classList.toggle("dark", isDark);

      const savedPalette = window.localStorage.getItem("orbit-palette");
      const palette =
        savedPalette === "sunset" ||
        savedPalette === "orbit" ||
        savedPalette === "matcha"
          ? savedPalette
          : "sunset";
      document.documentElement.setAttribute("data-palette", palette);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isVKey =
        e.code === "KeyV" || e.key.toLowerCase() === "v";
      const isAltTrigger = e.altKey && !e.ctrlKey && !e.metaKey && isVKey;
      const isFallbackTrigger =
        (e.ctrlKey || e.metaKey) && e.shiftKey && isVKey;

      if (isAltTrigger || isFallbackTrigger) {
        e.preventDefault();
        openModal("unlock");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const clearHoldTimers = () => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
    setShowHoldRing(false);
  };

  useEffect(() => {
    return () => clearHoldTimers();
  }, []);

  const handlePointerDown = () => {
    clearHoldTimers();

    // Wait 300ms before showing the ring so accidental taps never flash a secret UI cue
    revealTimerRef.current = window.setTimeout(() => {
      setShowHoldRing(true);
    }, 300);

    unlockTimerRef.current = window.setTimeout(() => {
      clearHoldTimers();
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(18);
        } catch {
          // Ignore vibration restrictions
        }
      }
      openModal("unlock");
    }, 1500);
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-6 text-zinc-900 dark:text-zinc-100">
      <SeasonalParticles preset="auto" />
      <CustomCursor variant="cover" />
      {/* Ambient background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -left-24 -top-24 h-80 w-80 rounded-full blur-3xl transition-colors duration-500"
          style={{ backgroundColor: "var(--blob-1)" }}
        />
        <div
          className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full blur-3xl transition-colors duration-500"
          style={{ backgroundColor: "var(--blob-2)" }}
        />
        <div
          className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl transition-colors duration-500"
          style={{ backgroundColor: "var(--blob-3)" }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`relative z-10 text-center ${isMulti ? "max-w-lg" : "max-w-md"}`}
      >
        <div
          className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl p-[2px] shadow-lg shadow-rose-500/10"
          style={{ background: "var(--accent-grad)" }}
        >
          <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-[#FFFBF5] dark:bg-[#0F0D17]">
            <svg
              viewBox="0 0 32 32"
              className="h-7 w-7 text-violet-600 dark:text-violet-300"
              fill="none"
            >
              <circle
                cx="16"
                cy="16"
                r="10"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <circle cx="23" cy="9" r="2.3" fill="#FF6B6B" />
              <circle cx="10" cy="22" r="1.8" fill="#20C997" />
            </svg>
          </div>
        </div>

        <p className="font-display text-xs font-semibold uppercase tracking-[0.26em] text-zinc-400 dark:text-zinc-500">
          {isMulti ? "Orbit for Two" : "Orbit Journal"}
        </p>
        <h1 className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          {isMulti
            ? "Plans You Make Together, Memories You Keep"
            : "Horizons & Quiet Notes"}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
          {isMulti
            ? "A quiet private space for two people to track timeline goals, spin up bucket list ideas, and save photos from the moments you finish."
            : AMBIENT_LINES[quoteIdx]}
        </p>

        {isMulti && (
          <div className="mt-6 flex flex-col items-center gap-4">
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <span className="rounded-full border border-zinc-200/80 bg-white/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                Timeline &amp; Horizons
              </span>
              <span className="rounded-full border border-zinc-200/80 bg-white/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                Adventure Spinner
              </span>
              <span className="rounded-full border border-zinc-200/80 bg-white/70 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                Memory Photo Gallery
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openModal("create")}
                className="cursor-pointer rounded-full px-5 py-2.5 text-xs font-bold tracking-wide text-white shadow-md transition hover:brightness-110 hover:shadow-lg active:scale-[0.98]"
                style={{ background: "var(--accent-grad)" }}
              >
                Create Your Room
              </button>
              <button
                type="button"
                onClick={() => openModal("unlock")}
                className="cursor-pointer rounded-full border border-zinc-200/80 bg-white/80 px-5 py-2.5 text-xs font-semibold tracking-wide text-zinc-700 shadow-sm backdrop-blur transition hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-white/10 dark:text-zinc-200 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-white"
              >
                Already Have a Room
              </button>
            </div>

            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
              Private by design · Backup or delete your room anytime · No sign-ups, emails, or feeds.
            </p>
          </div>
        )}
      </motion.div>

      {/* Subtle corner emblem: decorative on desktop, stealth 1.5s long-press on mobile */}
      <button
        type="button"
        aria-label="Orbit ambient mark"
        onPointerDown={handlePointerDown}
        onPointerUp={clearHoldTimers}
        onPointerLeave={clearHoldTimers}
        onPointerCancel={clearHoldTimers}
        onContextMenu={(e) => e.preventDefault()}
        className="stealth-hold fixed bottom-6 right-6 z-20 flex h-12 w-12 items-center justify-center rounded-full text-zinc-400/70 transition-colors hover:text-zinc-600 focus:outline-none dark:text-zinc-500/70 dark:hover:text-zinc-300"
      >
        {showHoldRing && (
          <svg
            viewBox="0 0 44 44"
            className="pointer-events-none absolute inset-0 h-12 w-12 -rotate-90"
          >
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.18"
              strokeWidth="2.5"
            />
            <motion.circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="url(#ringGrad)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={113.1}
              initial={{ strokeDashoffset: 113.1 }}
              animate={{ strokeDashoffset: 0 }}
              transition={{ duration: 1.2, ease: "linear" }}
            />
            <defs>
              <linearGradient id="ringGrad" x1="0" y1="0" x2="44" y2="44">
                <stop offset="0%" stopColor="#FF6B6B" />
                <stop offset="100%" stopColor="#845EF7" />
              </linearGradient>
            </defs>
          </svg>
        )}
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
          <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
        </svg>
      </button>

      <UnlockModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        appMode={appMode}
        initialRoomCode={initialRoomCode}
        initialView={modalView}
      />
    </main>
  );
}
