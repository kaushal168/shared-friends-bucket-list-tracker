"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  CalendarClock,
  Clock,
  Lock,
  Moon,
  MousePointer2,
  Palette,
  Plus,
  Snowflake,
  Sparkles,
  Sun,
  Trophy,
} from "lucide-react";
import {
  getOtherUser,
  getOwnerLabel,
  type AppUser,
  type CompletionMode,
  type GoalCategory,
  type GoalDTO,
  type GoalKind,
  type GoalOwner,
  type GoalPhotoDTO,
  type GoalStatus,
  type UserNames,
} from "@/lib/types";
import { BucketListView } from "./BucketListView";
import { CustomCursor } from "./CustomCursor";
import { GoalModal } from "./GoalModal";
import { MemoriesView } from "./MemoriesView";
import {
  MemoryStampModal,
  type PendingPhotoUpload,
} from "./MemoryStampModal";
import {
  resolveSeason,
  SeasonalParticles,
  type SeasonPreset,
} from "./SeasonalParticles";
import { TimelineView } from "./TimelineView";

interface WorkspaceProps {
  user: AppUser;
  userNames: UserNames;
  initialGoals: GoalDTO[];
}

type ActiveTab = "timeline" | "bucket" | "memories";
type PalettePreset = "sunset" | "orbit" | "matcha";

const PALETTE_OPTIONS: Array<{ id: PalettePreset; label: string; dot: string }> = [
  { id: "sunset", label: "Warm Sunset", dot: "#F43F5E" },
  { id: "orbit", label: "Midnight Orbit", dot: "#6366F1" },
  { id: "matcha", label: "Matcha Cream", dot: "#10B981" },
];

const SEASON_OPTIONS: Array<{ id: SeasonPreset; label: string; emoji: string }> = [
  { id: "auto", label: "Auto", emoji: "✨" },
  { id: "snow", label: "Snow", emoji: "❄️" },
  { id: "petals", label: "Petals", emoji: "🌸" },
  { id: "fireflies", label: "Fireflies", emoji: "🌟" },
  { id: "rain", label: "Rain", emoji: "🌧️" },
  { id: "leaves", label: "Leaves", emoji: "🍂" },
  { id: "off", label: "Off", emoji: "⏸️" },
];

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatDaysLeft(targetDate: string): string {
  const target = new Date(`${targetDate}T23:59:59`);
  const diffDays = Math.ceil(
    (target.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return "due today";
  if (diffDays > 0) return `${diffDays}d left`;
  return `${Math.abs(diffDays)}d overdue`;
}

function fireCelebration() {
  try {
    confetti({
      particleCount: 75,
      spread: 70,
      origin: { y: 0.65 },
      colors: ["#FF6B6B", "#845EF7", "#20C997", "#FCC419", "#339AF0"],
    });
  } catch {
    // Ignore confetti failures in headless environments
  }
}

export function Workspace({ user, userNames, initialGoals }: WorkspaceProps) {
  const router = useRouter();
  const [goals, setGoals] = useState<GoalDTO[]>(initialGoals);
  const [tab, setTab] = useState<ActiveTab>("timeline");
  const [darkMode, setDarkMode] = useState(false);
  const [palette, setPalette] = useState<PalettePreset>("sunset");
  const [seasonPreset, setSeasonPreset] = useState<SeasonPreset>("auto");
  const [cursorEnabled, setCursorEnabled] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalDTO | null>(null);
  const [memoryGoal, setMemoryGoal] = useState<GoalDTO | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("orbit-theme");
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const isDark = savedTheme ? savedTheme === "dark" : prefersDark;
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);

    const savedPalette = window.localStorage.getItem(
      "orbit-palette"
    ) as PalettePreset | null;
    if (
      savedPalette === "sunset" ||
      savedPalette === "orbit" ||
      savedPalette === "matcha"
    ) {
      setPalette(savedPalette);
      document.documentElement.setAttribute("data-palette", savedPalette);
    } else {
      document.documentElement.setAttribute("data-palette", "sunset");
    }

    const savedSeason = window.localStorage.getItem(
      "orbit-season"
    ) as SeasonPreset | null;
    if (savedSeason && SEASON_OPTIONS.some((o) => o.id === savedSeason)) {
      setSeasonPreset(savedSeason);
    }

    const savedCursor = window.localStorage.getItem("orbit-cursor");
    if (savedCursor === "off") {
      setCursorEnabled(false);
    }
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("orbit-theme", next ? "dark" : "light");
  };

  const cyclePalette = () => {
    const idx = PALETTE_OPTIONS.findIndex((p) => p.id === palette);
    const next = PALETTE_OPTIONS[(idx + 1) % PALETTE_OPTIONS.length];
    setPalette(next.id);
    document.documentElement.setAttribute("data-palette", next.id);
    window.localStorage.setItem("orbit-palette", next.id);
    showToast(`Theme: ${next.label}`);
  };

  const cycleSeason = () => {
    const idx = SEASON_OPTIONS.findIndex((s) => s.id === seasonPreset);
    const next = SEASON_OPTIONS[(idx + 1) % SEASON_OPTIONS.length];
    setSeasonPreset(next.id);
    window.localStorage.setItem("orbit-season", next.id);
    const activeName =
      next.id === "auto"
        ? `Auto (${resolveSeason("auto")})`
        : next.label;
    showToast(`Particles: ${activeName}`);
  };

  const toggleCursor = () => {
    const next = !cursorEnabled;
    setCursorEnabled(next);
    window.localStorage.setItem("orbit-cursor", next ? "on" : "off");
    showToast(next ? "Colored pointer enabled" : "Default pointer restored");
  };

  const handleLock = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  };

  const reloadGoals = async (includeArchived: boolean) => {
    const res = await fetch(
      `/api/goals${includeArchived ? "?archived=true" : ""}`
    );
    if (res.status === 401) {
      router.refresh();
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { goals: GoalDTO[] };
      setGoals(data.goals);
    }
  };

  const handleToggleArchived = async () => {
    const next = !showArchived;
    setShowArchived(next);
    await reloadGoals(next);
  };

  const handleSaveGoal = async (payload: {
    id?: number;
    kind: GoalKind;
    title: string;
    notes: string;
    category: GoalCategory;
    targetDate: string | null;
    owner: GoalOwner;
    completionMode: CompletionMode;
    recurMonths: number | null;
    steps: string[];
  }) => {
    if (payload.id) {
      const res = await fetch(`/api/goals/${payload.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showToast("Could not update goal.");
        return;
      }
      const { goal } = (await res.json()) as { goal: GoalDTO };
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
    } else {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showToast("Could not save goal.");
        return;
      }
      const { goal } = (await res.json()) as { goal: GoalDTO };
      setGoals((prev) => [goal, ...prev]);
    }
  };

  const handleStatusChange = async (goal: GoalDTO, status: GoalStatus) => {
    const prevGoals = goals;
    const nowIso = new Date().toISOString();
    const willSplit =
      status === "done" &&
      goal.status !== "done" &&
      goal.owner === "both" &&
      goal.completionMode === "each";

    if (status === "done" && goal.status !== "done") {
      fireCelebration();
    }

    if (!willSplit) {
      const optimisticGoal: GoalDTO = {
        ...goal,
        status,
        completedBy: status === "done" ? user : null,
        completedAt: status === "done" ? nowIso : null,
        updatedAt: nowIso,
      };

      setGoals((prev) =>
        prev.map((g) => (g.id === goal.id ? optimisticGoal : g))
      );

      if (status === "done" && goal.status !== "done") {
        setMemoryGoal(optimisticGoal);
      }
    }

    try {
      const res = await fetch(`/api/goals/${goal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed");

      const data = (await res.json()) as {
        goal: GoalDTO;
        nextRecurringGoal?: GoalDTO | null;
        splitCompletedGoal?: GoalDTO | null;
      };

      if (data.splitCompletedGoal) {
        const remainingFriend = getOwnerLabel(getOtherUser(user), userNames);
        setGoals((prev) => [
          data.splitCompletedGoal!,
          ...prev.map((g) => (g.id === data.goal.id ? data.goal : g)),
        ]);
        setMemoryGoal(data.splitCompletedGoal);
        showToast(
          `Logged your win! Remaining goal passed to ${remainingFriend}.`
        );
        return;
      }

      setGoals((prev) => {
        const updatedList = prev.map((g) =>
          g.id === data.goal.id ? data.goal : g
        );
        return data.nextRecurringGoal
          ? [data.nextRecurringGoal, ...updatedList]
          : updatedList;
      });

      if (data.nextRecurringGoal) {
        showToast(
          `Next cycle scheduled for ${data.nextRecurringGoal.targetDate ?? "next horizon"}!`
        );
      }
    } catch {
      setGoals(prevGoals);
      showToast("Sync failed, rolled back change.");
    }
  };

  const handleToggleStep = async (
    goalId: number,
    stepId: number,
    isDone: boolean
  ) => {
    const prevGoals = goals;

    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const nextSteps = g.steps.map((s) =>
          s.id === stepId ? { ...s, isDone } : s
        );
        if (isDone && nextSteps.every((s) => s.isDone)) {
          fireCelebration();
        }
        return { ...g, steps: nextSteps };
      })
    );

    try {
      const res = await fetch(`/api/goals/${goalId}/steps/${stepId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDone }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setGoals(prevGoals);
      showToast("Could not update step, rolled back.");
    }
  };

  const handleEditStep = async (
    goalId: number,
    stepId: number,
    label: string
  ) => {
    const prevGoals = goals;

    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          steps: g.steps.map((s) => (s.id === stepId ? { ...s, label } : s)),
        };
      })
    );

    try {
      const res = await fetch(`/api/goals/${goalId}/steps/${stepId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setGoals(prevGoals);
      showToast("Could not edit step, rolled back.");
    }
  };

  const handleAddStep = async (goalId: number, label: string) => {
    try {
      const res = await fetch(`/api/goals/${goalId}/steps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      if (!res.ok) throw new Error("Failed");
      const { step } = await res.json();
      setGoals((prev) =>
        prev.map((g) =>
          g.id === goalId ? { ...g, steps: [...g.steps, step] } : g
        )
      );
    } catch {
      showToast("Could not add step.");
    }
  };

  const handleDeleteStep = async (goalId: number, stepId: number) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, steps: g.steps.filter((s) => s.id !== stepId) }
          : g
      )
    );
    try {
      const res = await fetch(`/api/goals/${goalId}/steps/${stepId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setGoals(prevGoals);
      showToast("Could not remove step.");
    }
  };

  const handleDeleteGoal = async (goalId: number) => {
    const prevGoals = goals;
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    try {
      const res = await fetch(`/api/goals/${goalId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setGoals(prevGoals);
      showToast("Could not delete goal.");
    }
  };

  const handleStopRepeating = async (goalId: number) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) => (g.id === goalId ? { ...g, recurMonths: null } : g))
    );
    showToast("Stopped repeating for this goal.");
    try {
      const res = await fetch(`/api/goals/${goalId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recurMonths: null }),
      });
      if (!res.ok) throw new Error("Failed");
      const { goal } = (await res.json()) as { goal: GoalDTO };
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
    } catch {
      setGoals(prevGoals);
      showToast("Could not stop repeating, rolled back.");
    }
  };

  const handleArchiveGoal = async (goalId: number, isArchived: boolean) => {
    const prevGoals = goals;
    setGoals((prev) =>
      showArchived
        ? prev.map((g) => (g.id === goalId ? { ...g, isArchived } : g))
        : prev.filter((g) => g.id !== goalId)
    );
    try {
      const res = await fetch(`/api/goals/${goalId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setGoals(prevGoals);
      showToast("Could not update archive state.");
    }
  };

  const handleSaveMemory = async (
    goalId: number,
    memoryNote: string,
    pendingPhotos: PendingPhotoUpload[]
  ) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) => (g.id === goalId ? { ...g, memoryNote } : g))
    );

    const noteRes = await fetch(`/api/goals/${goalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memoryNote }),
    });
    if (!noteRes.ok) {
      setGoals(prevGoals);
      showToast("Could not save memory note.");
      throw new Error("Could not save memory note.");
    }

    const uploadedPhotos: GoalPhotoDTO[] = [];
    for (const item of pendingPhotos) {
      const photoRes = await fetch(`/api/goals/${goalId}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: item.mimeType,
          data: item.base64Data,
          caption: item.caption,
        }),
      });
      if (!photoRes.ok) {
        const errData = (await photoRes.json().catch(() => ({}))) as {
          error?: string;
        };
        if (uploadedPhotos.length > 0) {
          setGoals((prev) =>
            prev.map((g) =>
              g.id === goalId
                ? { ...g, photos: [...(g.photos ?? []), ...uploadedPhotos] }
                : g
            )
          );
        }
        throw new Error(errData.error || "Could not upload photo.");
      }
      const { photo } = (await photoRes.json()) as { photo: GoalPhotoDTO };
      uploadedPhotos.push(photo);
    }

    if (uploadedPhotos.length > 0) {
      setGoals((prev) =>
        prev.map((g) =>
          g.id === goalId
            ? { ...g, photos: [...(g.photos ?? []), ...uploadedPhotos] }
            : g
        )
      );
      showToast(
        `Saved memory with ${uploadedPhotos.length} ${uploadedPhotos.length === 1 ? "photo" : "photos"}!`
      );
    }
  };

  const handleDeletePhoto = async (goalId: number, photoId: number) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              photos: (g.photos ?? []).filter((p) => p.id !== photoId),
            }
          : g
      )
    );
    try {
      const res = await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      showToast("Photo removed.");
    } catch {
      setGoals(prevGoals);
      showToast("Could not delete photo, rolled back.");
    }
  };

  const stats = useMemo(() => {
    const active = goals.filter((g) => !g.isArchived);
    const activeTimeline = active.filter((g) => g.kind === "timeline");
    const timelineCount = activeTimeline.filter(
      (g) => g.status !== "done"
    ).length;
    const timelineDone = activeTimeline.filter(
      (g) => g.status === "done"
    ).length;
    const timelinePercent =
      activeTimeline.length > 0
        ? Math.round((timelineDone / activeTimeline.length) * 100)
        : 0;

    const nextDeadline =
      activeTimeline
        .filter((g) => g.status !== "done" && Boolean(g.targetDate))
        .sort((a, b) =>
          (a.targetDate ?? "").localeCompare(b.targetDate ?? "")
        )[0] ?? null;

    const bucketCount = active.filter(
      (g) => g.kind === "bucket" && g.status !== "done"
    ).length;
    const doneCount = goals.filter((g) => g.status === "done").length;

    return {
      timelineCount,
      timelineTotal: activeTimeline.length,
      timelineDone,
      timelinePercent,
      nextDeadline,
      bucketCount,
      doneCount,
    };
  }, [goals]);

  const currentPaletteMeta =
    PALETTE_OPTIONS.find((p) => p.id === palette) ?? PALETTE_OPTIONS[0];
  const currentSeasonMeta =
    SEASON_OPTIONS.find((s) => s.id === seasonPreset) ?? SEASON_OPTIONS[0];

  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (stats.timelinePercent / 100) * ringCircumference;

  const badgeInitials = `${(userNames.user1.trim()[0] || "1").toUpperCase()}${(userNames.user2.trim()[0] || "2").toUpperCase()}`;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)]">
      <SeasonalParticles preset={seasonPreset} />
      <CustomCursor variant={user} enabled={cursorEnabled} />

      {/* Lively ambient gradients driven by palette preset */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -left-24 -top-24 h-96 w-96 rounded-full blur-3xl transition-colors duration-500"
          style={{ backgroundColor: "var(--blob-1)" }}
        />
        <div
          className="absolute right-0 top-1/4 h-96 w-96 rounded-full blur-3xl transition-colors duration-500"
          style={{ backgroundColor: "var(--blob-2)" }}
        />
        <div
          className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full blur-3xl transition-colors duration-500"
          style={{ backgroundColor: "var(--blob-3)" }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-4 pt-6 sm:px-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/60 bg-white/75 p-4 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#191625]/75 sm:p-5">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-xs font-bold text-white"
                style={{ background: "var(--accent-grad)" }}
              >
                {badgeInitials}
              </span>
              <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                Hey {getOwnerLabel(user, userNames)} ✨
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {userNames.user1} &amp; {userNames.user2}&apos;s shared orbit:{" "}
              <span className="font-semibold text-rose-500">
                {pluralize(stats.timelineCount, "active goal")}
              </span>
              ,{" "}
              <span className="font-semibold text-violet-500">
                {pluralize(stats.bucketCount, "bucket dream")}
              </span>
              ,{" "}
              <span className="font-semibold text-emerald-500">
                {pluralize(stats.doneCount, "win")}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-rose-500/20 transition hover:brightness-105 active:scale-95"
              style={{ background: "var(--accent-grad)" }}
            >
              <Plus className="h-4 w-4" />
              New Goal
            </button>

            <button
              type="button"
              onClick={cyclePalette}
              aria-label="Switch color palette"
              title={`Palette: ${currentPaletteMeta.label}`}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-zinc-200/80 bg-white/80 px-2.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-200"
            >
              <Palette className="h-3.5 w-3.5" />
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: currentPaletteMeta.dot }}
              />
              <span className="hidden md:inline">
                {currentPaletteMeta.label}
              </span>
            </button>

            <button
              type="button"
              onClick={cycleSeason}
              aria-label="Switch seasonal particles"
              title={`Particles: ${currentSeasonMeta.label}`}
              className="inline-flex items-center gap-1 rounded-2xl border border-zinc-200/80 bg-white/80 px-2.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-200"
            >
              <Snowflake className="h-3.5 w-3.5" />
              <span>{currentSeasonMeta.emoji}</span>
              <span className="hidden lg:inline">{currentSeasonMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={toggleCursor}
              aria-label="Toggle colored pointer"
              title={
                cursorEnabled
                  ? "Colored pointer: On"
                  : "Colored pointer: Off"
              }
              className={`hidden items-center justify-center rounded-2xl border p-2 transition sm:inline-flex ${
                cursorEnabled
                  ? "border-violet-400/50 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                  : "border-zinc-200/80 bg-white/80 text-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400"
              }`}
            >
              <MousePointer2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-2xl border border-zinc-200/80 bg-white/80 p-2 text-zinc-600 transition hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
            >
              {darkMode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLock}
              aria-label="Lock workspace"
              title="Lock Now"
              className="inline-flex items-center gap-1 rounded-2xl border border-zinc-200/80 bg-white/80 px-3 py-2 text-xs font-semibold text-zinc-600 transition hover:border-rose-300 hover:text-rose-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </header>

        {/* Horizon Momentum Spotlight Banner */}
        <div className="mt-4 flex flex-col gap-3 rounded-3xl border border-white/60 bg-white/70 px-5 py-3.5 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#191625]/70 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90">
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="4.5"
                />
                <motion.circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#momentumGrad)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={false}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ type: "spring", stiffness: 120, damping: 18 }}
                />
                <defs>
                  <linearGradient
                    id="momentumGrad"
                    x1="0"
                    y1="0"
                    x2="48"
                    y2="48"
                  >
                    <stop offset="0%" stopColor="#FF6B6B" />
                    <stop offset="100%" stopColor="#20C997" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="font-display absolute text-[11px] font-bold">
                {stats.timelinePercent}%
              </span>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Horizon Momentum
              </p>
              <p className="font-display text-sm font-bold">
                {stats.timelineDone} of {stats.timelineTotal} sprint goals
                completed
              </p>
            </div>
          </div>

          {stats.nextDeadline?.targetDate ? (
            <button
              type="button"
              onClick={() => setTab("timeline")}
              className="flex items-center gap-2.5 self-start rounded-2xl bg-rose-500/10 px-3.5 py-2 text-left transition hover:bg-rose-500/15 sm:self-auto"
            >
              <CalendarClock className="h-4 w-4 shrink-0 text-rose-500" />
              <div className="text-xs">
                <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                  Next up: {stats.nextDeadline.title}
                </span>
                <span className="ml-2 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {formatDaysLeft(stats.nextDeadline.targetDate)}
                </span>
              </div>
            </button>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Add a target date to a timeline goal to track your next countdown.
            </p>
          )}
        </div>

        {/* Desktop Tabs */}
        <nav className="mt-5 hidden gap-2 sm:flex">
          {(
            [
              { id: "timeline", label: "Timeline Goals", icon: Clock },
              { id: "bucket", label: "Life Bucket List", icon: Sparkles },
              { id: "memories", label: "Wins & Memories", icon: Trophy },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                tab === id
                  ? "bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900"
                  : "bg-white/60 text-zinc-600 hover:bg-white dark:bg-white/5 dark:text-zinc-300"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        {/* Content */}
        <div className="mt-5">
          {tab === "timeline" && (
            <TimelineView
              currentUser={user}
              userNames={userNames}
              goals={goals.filter((g) => !g.isArchived)}
              onEdit={(g) => {
                setEditingGoal(g);
                setGoalModalOpen(true);
              }}
              onDelete={handleDeleteGoal}
              onArchive={handleArchiveGoal}
              onStatusChange={handleStatusChange}
              onToggleStep={handleToggleStep}
              onEditStep={handleEditStep}
              onAddStep={handleAddStep}
              onDeleteStep={handleDeleteStep}
              onStopRepeating={handleStopRepeating}
            />
          )}

          {tab === "bucket" && (
            <BucketListView
              currentUser={user}
              userNames={userNames}
              goals={goals.filter((g) => !g.isArchived)}
              onEdit={(g) => {
                setEditingGoal(g);
                setGoalModalOpen(true);
              }}
              onDelete={handleDeleteGoal}
              onStatusChange={handleStatusChange}
            />
          )}

          {tab === "memories" && (
            <MemoriesView
              userNames={userNames}
              goals={goals}
              showArchived={showArchived}
              onToggleShowArchived={handleToggleArchived}
              onOpenMemoryModal={(g) => setMemoryGoal(g)}
              onArchive={handleArchiveGoal}
              onDeletePhoto={handleDeletePhoto}
            />
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-4 left-4 right-4 z-30 flex items-center justify-around rounded-3xl border border-white/60 bg-white/90 p-1.5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#191625]/95 sm:hidden">
        {(
          [
            { id: "timeline", label: "Timeline", icon: Clock },
            { id: "bucket", label: "Bucket List", icon: Sparkles },
            { id: "memories", label: "Memories", icon: Trophy },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition ${
              tab === id
                ? "text-white"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
            style={tab === id ? { background: "var(--accent-grad)" } : undefined}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>

      {/* Modals */}
      <GoalModal
        open={goalModalOpen}
        userNames={userNames}
        defaultKind={tab === "bucket" ? "bucket" : "timeline"}
        editingGoal={editingGoal}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        onSave={handleSaveGoal}
      />

      <MemoryStampModal
        goal={
          memoryGoal
            ? (goals.find((g) => g.id === memoryGoal.id) ?? memoryGoal)
            : null
        }
        onClose={() => setMemoryGoal(null)}
        onSaveMemory={handleSaveMemory}
        onDeletePhoto={handleDeletePhoto}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-zinc-900 sm:bottom-6">
          {toast}
        </div>
      )}
    </div>
  );
}
