"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  Compass,
  Clock,
  LogOut,
  Moon,
  MousePointer2,
  Palette,
  Plus,
  Settings,
  Snowflake,
  Sparkles,
  Sun,
  Trophy,
} from "lucide-react";
import type { AppMode } from "@/lib/app-mode";
import { toLocalDateStr } from "@/lib/deadline-rules";
import { stripHighlightMarkers } from "@/lib/highlights";
import {
  getOtherUser,
  getOwnerLabel,
  type AppUser,
  type CompletionMode,
  type CuriosityDTO,
  type CuriosityTopic,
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
import { RabbitHoleModal } from "./RabbitHoleModal";
import { RabbitHoleView } from "./RabbitHoleView";
import { RoomSettingsModal } from "./RoomSettingsModal";
import {
  resolveSeason,
  SeasonalParticles,
  type SeasonPreset,
} from "./SeasonalParticles";
import { TimelineView } from "./TimelineView";

interface WorkspaceProps {
  appMode?: AppMode;
  roomSlug?: string;
  user: AppUser;
  userNames: UserNames;
  initialGoals: GoalDTO[];
  initialCuriosities?: CuriosityDTO[];
  aiExpandAvailable?: boolean;
  initialSyncVersion?: number;
}

type ActiveTab = "timeline" | "bucket" | "memories" | "rabbithole";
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

export function Workspace({
  appMode = "single",
  roomSlug,
  user,
  userNames: initialUserNames,
  initialGoals,
  initialCuriosities = [],
  aiExpandAvailable = false,
  initialSyncVersion = 0,
}: WorkspaceProps) {
  const [userNames, setUserNames] = useState<UserNames>(initialUserNames);
  const [goals, setGoals] = useState<GoalDTO[]>(initialGoals);
  const [curiositiesList, setCuriositiesList] =
    useState<CuriosityDTO[]>(initialCuriosities);
  const [aiExpandAvailableState, setAiExpandAvailableState] =
    useState(aiExpandAvailable);
  const [tab, setTab] = useState<ActiveTab>("timeline");
  const [darkMode, setDarkMode] = useState(false);
  const [palette, setPalette] = useState<PalettePreset>("sunset");
  const [seasonPreset, setSeasonPreset] = useState<SeasonPreset>("auto");
  const [cursorEnabled, setCursorEnabled] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalDTO | null>(null);
  const [memoryGoal, setMemoryGoal] = useState<GoalDTO | null>(null);
  const [rabbitModalOpen, setRabbitModalOpen] = useState(false);
  const [editingCuriosity, setEditingCuriosity] = useState<CuriosityDTO | null>(
    null
  );
  const [roomSettingsOpen, setRoomSettingsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undo?: () => void;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const syncVersionRef = useRef<number>(initialSyncVersion);
  const inFlightMutationsRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const showArchivedRef = useRef<boolean>(showArchived);
  showArchivedRef.current = showArchived;
  const userNamesRef = useRef<UserNames>(userNames);
  userNamesRef.current = userNames;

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

  const showToast = (
    message: string,
    options?: { durationMs?: number; undo?: () => void }
  ) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, undo: options?.undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, options?.durationMs ?? 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const runThemeViewTransition = (
    event: React.MouseEvent<HTMLElement>,
    applyChange: () => void
  ) => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (prefersReducedMotion || !docWithVT.startViewTransition) {
      applyChange();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x =
      event.clientX > 0 ? event.clientX : rect.left + rect.width / 2;
    const y =
      event.clientY > 0 ? event.clientY : rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = docWithVT.startViewTransition(() => {
      flushSync(applyChange);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 480,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Ignore view transition interruptions on rapid double-clicks
      });
  };

  const toggleTheme = (event: React.MouseEvent<HTMLElement>) => {
    const next = !darkMode;
    runThemeViewTransition(event, () => {
      setDarkMode(next);
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("orbit-theme", next ? "dark" : "light");
    });
  };

  const cyclePalette = (event: React.MouseEvent<HTMLElement>) => {
    const idx = PALETTE_OPTIONS.findIndex((p) => p.id === palette);
    const next = PALETTE_OPTIONS[(idx + 1) % PALETTE_OPTIONS.length];
    runThemeViewTransition(event, () => {
      setPalette(next.id);
      document.documentElement.setAttribute("data-palette", next.id);
      window.localStorage.setItem("orbit-palette", next.id);
    });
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
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Navigate home regardless so stale client state is cleared
    }
    window.location.assign("/");
  };

  const applySyncVersion = (nextVersion?: number) => {
    if (typeof nextVersion === "number" && nextVersion > syncVersionRef.current) {
      syncVersionRef.current = nextVersion;
    }
  };

  const trackMutation = async <T,>(fn: () => Promise<T>): Promise<T> => {
    inFlightMutationsRef.current += 1;
    try {
      return await fn();
    } finally {
      inFlightMutationsRef.current = Math.max(
        0,
        inFlightMutationsRef.current - 1
      );
    }
  };

  const reloadGoals = async (includeArchived: boolean): Promise<boolean> => {
    const res = await fetch(
      `/api/goals${includeArchived ? "?archived=true" : ""}`,
      { cache: "no-store" }
    );
    if (res.status === 401 || res.status === 404) {
      window.location.assign("/");
      return false;
    }
    if (!res.ok) return false;
    const data = (await res.json()) as {
      goals: GoalDTO[];
      syncVersion?: number;
      userNames?: UserNames;
    };
    setGoals(data.goals);
    if (data.userNames) {
      setUserNames(data.userNames);
    }
    applySyncVersion(data.syncVersion);
    if (appMode === "single") {
      try {
        const cRes = await fetch("/api/curiosities", { cache: "no-store" });
        if (cRes.ok) {
          const cData = (await cRes.json()) as {
            curiosities?: CuriosityDTO[];
            syncVersion?: number;
            aiExpandAvailable?: boolean;
          };
          if (Array.isArray(cData.curiosities)) {
            setCuriositiesList(cData.curiosities);
          }
          if (typeof cData.aiExpandAvailable === "boolean") {
            setAiExpandAvailableState(cData.aiExpandAvailable);
          }
          applySyncVersion(cData.syncVersion);
        }
      } catch {
        // Ignore transient curiosity sync errors
      }
    }
    return true;
  };

  useEffect(() => {
    if (signingOut) return;

    const checkForUpdates = async () => {
      if (
        document.visibilityState !== "visible" ||
        inFlightMutationsRef.current > 0 ||
        syncInFlightRef.current
      ) {
        return;
      }

      syncInFlightRef.current = true;
      try {
        const res = await fetch("/api/sync", { cache: "no-store" });
        if (res.status === 401 || res.status === 404) {
          window.location.assign("/");
          return;
        }
        if (!res.ok) return;

        const data = (await res.json()) as {
          version?: number;
          updatedBy?: AppUser | null;
        };

        if (
          typeof data.version === "number" &&
          data.version !== syncVersionRef.current &&
          inFlightMutationsRef.current === 0
        ) {
          const ok = await reloadGoals(showArchivedRef.current);
          if (ok) {
            syncVersionRef.current = data.version;
            if (data.updatedBy && data.updatedBy !== user) {
              const partnerName = getOwnerLabel(
                data.updatedBy,
                userNamesRef.current
              );
              showToast(`Synced update from ${partnerName} ✨`, {
                durationMs: 2600,
              });
            } else if (data.updatedBy === user) {
              showToast("Synced latest changes ✨", { durationMs: 2200 });
            }
          }
        }
      } catch {
        // Ignore transient offline/network errors during background sync
      } finally {
        syncInFlightRef.current = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void checkForUpdates();
    }, 6000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdates();
      }
    };

    window.addEventListener("focus", onFocusOrVisible);
    window.addEventListener("online", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocusOrVisible);
      window.removeEventListener("online", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [signingOut, user]);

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
    recurDays: number | null;
    steps: string[];
  }) => {
    if (payload.id) {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${payload.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-client-date": toLocalDateStr(),
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          showToast(err.error || "Could not update goal.");
          return;
        }
        const { goal, syncVersion } = (await res.json()) as {
          goal: GoalDTO;
          syncVersion?: number;
        };
        applySyncVersion(syncVersion);
        setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
      });
    } else {
      await trackMutation(async () => {
        const res = await fetch("/api/goals", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-client-date": toLocalDateStr(),
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          showToast("Could not save goal.");
          return;
        }
        const { goal, syncVersion } = (await res.json()) as {
          goal: GoalDTO;
          syncVersion?: number;
        };
        applySyncVersion(syncVersion);
        setGoals((prev) => [goal, ...prev]);
      });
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
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goal.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-client-date": toLocalDateStr(),
          },
          body: JSON.stringify({ status }),
        });
        if (!res.ok) throw new Error("Failed");

        const data = (await res.json()) as {
          goal: GoalDTO;
          nextRecurringGoal?: GoalDTO | null;
          splitCompletedGoal?: GoalDTO | null;
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);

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
      });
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
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}/steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isDone }),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
      });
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
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}/steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label }),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
      });
    } catch {
      setGoals(prevGoals);
      showToast("Could not edit step, rolled back.");
    }
  };

  const handleAddStep = async (goalId: number, label: string) => {
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}/steps`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label }),
        });
        if (!res.ok) throw new Error("Failed");
        const { step, syncVersion } = await res.json();
        applySyncVersion(syncVersion);
        setGoals((prev) =>
          prev.map((g) =>
            g.id === goalId ? { ...g, steps: [...g.steps, step] } : g
          )
        );
      });
    } catch {
      showToast("Could not add step.");
    }
  };

  const handleDeleteStep = async (goalId: number, stepId: number) => {
    const prevGoals = goals;
    const targetGoal = goals.find((g) => g.id === goalId);
    const deletedIndex =
      targetGoal?.steps.findIndex((s) => s.id === stepId) ?? -1;
    const deletedStep =
      deletedIndex >= 0 ? targetGoal?.steps[deletedIndex] : undefined;

    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, steps: g.steps.filter((s) => s.id !== stepId) }
          : g
      )
    );
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}/steps/${stepId}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
      });

      if (deletedStep) {
        showToast("Step removed", {
          durationMs: 5000,
          undo: async () => {
            try {
              await trackMutation(async () => {
                const restoreRes = await fetch(`/api/goals/${goalId}/steps`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    label: deletedStep.label,
                    insertAt: deletedIndex,
                    isDone: deletedStep.isDone,
                  }),
                });
                if (!restoreRes.ok) throw new Error("Failed");
                const { step, syncVersion } = await restoreRes.json();
                applySyncVersion(syncVersion);
                setGoals((prev) =>
                  prev.map((g) => {
                    if (g.id !== goalId) return g;
                    const nextSteps = [...g.steps];
                    const idx = Math.max(
                      0,
                      Math.min(nextSteps.length, deletedIndex)
                    );
                    nextSteps.splice(idx, 0, step);
                    return {
                      ...g,
                      steps: nextSteps.map((s, i) => ({ ...s, sortOrder: i })),
                    };
                  })
                );
                showToast("Step restored.");
              });
            } catch {
              showToast("Could not restore step.");
            }
          },
        });
      }
    } catch {
      setGoals(prevGoals);
      showToast("Could not remove step.");
    }
  };

  const handleCopyStep = async (goalId: number, stepId: number) => {
    const targetGoal = goals.find((g) => g.id === goalId);
    const sourceStep = targetGoal?.steps.find((s) => s.id === stepId);
    if (!sourceStep) return;

    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}/steps`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: sourceStep.label,
            afterStepId: stepId,
            isDone: false,
          }),
        });
        if (!res.ok) throw new Error("Failed");
        const { step, syncVersion } = await res.json();
        applySyncVersion(syncVersion);
        setGoals((prev) =>
          prev.map((g) => {
            if (g.id !== goalId) return g;
            const idx = g.steps.findIndex((s) => s.id === stepId);
            const nextSteps = [...g.steps];
            nextSteps.splice(idx >= 0 ? idx + 1 : nextSteps.length, 0, step);
            return {
              ...g,
              steps: nextSteps.map((s, i) => ({ ...s, sortOrder: i })),
            };
          })
        );
        showToast("Step copied below.");
      });
    } catch {
      showToast("Could not duplicate step.");
    }
  };

  const handleReorderSteps = async (goalId: number, orderedStepIds: number[]) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const byId = new Map(g.steps.map((s) => [s.id, s]));
        const reordered = orderedStepIds
          .map((id, idx) => {
            const found = byId.get(id);
            return found ? { ...found, sortOrder: idx } : null;
          })
          .filter((s): s is NonNullable<typeof s> => s !== null);
        return { ...g, steps: reordered };
      })
    );

    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}/steps/reorder`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stepIds: orderedStepIds }),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
      });
    } catch {
      setGoals(prevGoals);
      showToast("Could not reorder steps, rolled back.");
    }
  };

  const handleDeleteGoal = async (goalId: number) => {
    const prevGoals = goals;
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}`, {
          method: "DELETE",
          headers: { "x-client-date": toLocalDateStr() },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || "Could not delete goal.");
        }
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
      });
    } catch (err) {
      setGoals(prevGoals);
      showToast(
        err instanceof Error ? err.message : "Could not delete goal."
      );
    }
  };

  const handleDeadlineAction = async (
    goalId: number,
    action:
      | { penaltyAction: "extend"; days: number }
      | { penaltyAction: "request_pick" }
      | { penaltyAction: "assign_pick"; penaltyText: string }
      | { penaltyAction: "settle" }
  ) => {
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-client-date": toLocalDateStr(),
          },
          body: JSON.stringify(action),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          showToast(err.error || "Could not update deadline.");
          return;
        }
        const { goal, syncVersion } = (await res.json()) as {
          goal: GoalDTO;
          syncVersion?: number;
        };
        applySyncVersion(syncVersion);
        setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));

        if (action.penaltyAction === "extend") {
          showToast(`Extended by ${action.days} days.`);
        } else if (action.penaltyAction === "request_pick") {
          showToast("No-veto pick requested from your partner!");
        } else if (action.penaltyAction === "assign_pick") {
          showToast("No-veto pick locked in!");
        } else if (action.penaltyAction === "settle") {
          showToast("Pick settled! Target date refreshed.");
        }
      });
    } catch {
      showToast("Network error while updating goal.");
    }
  };

  const handleStopRepeating = async (goalId: number) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId ? { ...g, recurMonths: null, recurDays: null } : g
      )
    );
    showToast("Stopped repeating for this goal.");
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recurMonths: null, recurDays: null }),
        });
        if (!res.ok) throw new Error("Failed");
        const { goal, syncVersion } = (await res.json()) as {
          goal: GoalDTO;
          syncVersion?: number;
        };
        applySyncVersion(syncVersion);
        setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
      });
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
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isArchived }),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
      });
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
    await trackMutation(async () => {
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
      const noteData = (await noteRes.json().catch(() => ({}))) as {
        syncVersion?: number;
      };
      applySyncVersion(noteData.syncVersion);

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
        const { photo, syncVersion } = (await photoRes.json()) as {
          photo: GoalPhotoDTO;
          syncVersion?: number;
        };
        applySyncVersion(syncVersion);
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
    });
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
      await trackMutation(async () => {
        const res = await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
        showToast("Photo removed.");
      });
    } catch {
      setGoals(prevGoals);
      showToast("Could not delete photo, rolled back.");
    }
  };

  const patchGoalTextField = async (
    goalId: number,
    patch: { notes: string } | { memoryNote: string }
  ) => {
    const prevGoals = goals;
    setGoals((prev) =>
      prev.map((g) => (g.id === goalId ? { ...g, ...patch } : g))
    );
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/goals/${goalId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          goal?: GoalDTO;
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
        if (data.goal) {
          setGoals((prev) =>
            prev.map((g) => (g.id === data.goal!.id ? data.goal! : g))
          );
        }
      });
    } catch {
      setGoals(prevGoals);
      showToast("Could not save highlight, rolled back.");
    }
  };

  const handleUpdateNotes = (goalId: number, notes: string) =>
    void patchGoalTextField(goalId, { notes });

  const handleUpdateMemoryNote = (goalId: number, memoryNote: string) =>
    void patchGoalTextField(goalId, { memoryNote });

  const handleSaveCuriosity = async (payload: {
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
  }) => {
    await trackMutation(async () => {
      if (payload.id) {
        const res = await fetch(`/api/curiosities/${payload.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          curiosity?: CuriosityDTO;
          syncVersion?: number;
        };
        if (!res.ok || !data.curiosity) {
          throw new Error(data.error || "Could not update card.");
        }
        applySyncVersion(data.syncVersion);
        setCuriositiesList((prev) =>
          prev.map((c) => (c.id === data.curiosity!.id ? data.curiosity! : c))
        );
        showToast("Card updated.");
      } else {
        const res = await fetch("/api/curiosities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          curiosity?: CuriosityDTO;
          syncVersion?: number;
        };
        if (!res.ok || !data.curiosity) {
          throw new Error(data.error || "Could not add card.");
        }
        applySyncVersion(data.syncVersion);
        setCuriositiesList((prev) => [data.curiosity!, ...prev]);
        showToast("Dropped into Rabbit Hole ✨");
      }
    });
  };

  const handleDeleteCuriosity = async (curiosityId: number) => {
    const prevItems = curiositiesList;
    setCuriositiesList((prev) => prev.filter((c) => c.id !== curiosityId));
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/curiosities/${curiosityId}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
        showToast("Removed card.");
      });
    } catch {
      setCuriositiesList(prevItems);
      showToast("Could not delete card.");
    }
  };

  const patchCuriosityField = async (
    curiosityId: number,
    optimisticPatch: Partial<CuriosityDTO>,
    serverPatch: Record<string, unknown>,
    errorMessage: string
  ) => {
    const prevItems = curiositiesList;
    setCuriositiesList((prev) =>
      prev.map((c) => (c.id === curiosityId ? { ...c, ...optimisticPatch } : c))
    );
    try {
      await trackMutation(async () => {
        const res = await fetch(`/api/curiosities/${curiosityId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(serverPatch),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json().catch(() => ({}))) as {
          curiosity?: CuriosityDTO;
          syncVersion?: number;
        };
        applySyncVersion(data.syncVersion);
        if (data.curiosity) {
          setCuriositiesList((prev) =>
            prev.map((c) => (c.id === data.curiosity!.id ? data.curiosity! : c))
          );
        }
      });
    } catch {
      setCuriositiesList(prevItems);
      if (errorMessage) {
        showToast(errorMessage);
      }
    }
  };

  const handleToggleCuriosityFavorite = (item: CuriosityDTO) =>
    patchCuriosityField(
      item.id,
      { isFavorite: !item.isFavorite },
      { isFavorite: !item.isFavorite },
      "Could not update bookmark."
    );

  const handleToggleCuriosityDiscuss = (item: CuriosityDTO) =>
    patchCuriosityField(
      item.id,
      { discussFlag: !item.discussFlag },
      { discussFlag: !item.discussFlag },
      "Could not update talk flag."
    );

  const handleToggleCuriositySeen = (item: CuriosityDTO) => {
    const nextSeen = !item.isSeen;
    return patchCuriosityField(
      item.id,
      { isSeen: nextSeen },
      { isSeen: nextSeen },
      "Could not update read state."
    );
  };

  const handleUpdateCuriosityHighlight = (
    curiosityId: number,
    nextBody: string
  ) =>
    patchCuriosityField(
      curiosityId,
      { body: nextBody },
      { body: nextBody },
      "Could not save highlight."
    );

  const handleAddPlaceToBucket = async (item: CuriosityDTO) => {
    await trackMutation(async () => {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          notes: stripHighlightMarkers(item.body),
          kind: "bucket",
          category: "travel",
          owner: "both",
          completionMode: "together",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        goal?: GoalDTO;
        syncVersion?: number;
      };
      if (!res.ok || !data.goal) {
        throw new Error(data.error || "Could not add place to bucket list.");
      }
      applySyncVersion(data.syncVersion);
      setGoals((prev) => [data.goal!, ...prev]);
      showToast("Added to Life Bucket List ✨");
    });

    if (!item.addedToBucket) {
      await patchCuriosityField(
        item.id,
        { addedToBucket: true },
        { addedToBucket: true },
        ""
      );
    }
  };

  const stats = useMemo(() => {
    const active = goals.filter((g) => !g.isArchived);
    const activeTimeline = active.filter((g) => g.kind === "timeline");
    const timelineCount = activeTimeline.filter(
      (g) => g.status !== "done"
    ).length;

    const bucketCount = active.filter(
      (g) => g.kind === "bucket" && g.status !== "done"
    ).length;
    const doneCount = goals.filter((g) => g.status === "done").length;

    return {
      timelineCount,
      bucketCount,
      doneCount,
    };
  }, [goals]);

  const currentPaletteMeta =
    PALETTE_OPTIONS.find((p) => p.id === palette) ?? PALETTE_OPTIONS[0];
  const currentSeasonMeta =
    SEASON_OPTIONS.find((s) => s.id === seasonPreset) ?? SEASON_OPTIONS[0];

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
              {appMode === "multi" && roomSlug && (
                <span className="rounded-full bg-violet-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                  {roomSlug}
                </span>
              )}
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-rose-500/20 transition hover:brightness-110 hover:shadow-lg active:scale-95"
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-zinc-200/80 bg-white/80 px-2.5 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-white"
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
              className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-zinc-200/80 bg-white/80 px-2.5 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-white"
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
              className={`hidden cursor-pointer items-center justify-center rounded-2xl border p-2 transition sm:inline-flex ${
                cursorEnabled
                  ? "border-violet-400/50 bg-violet-500/15 text-violet-700 hover:bg-violet-500/25 dark:text-violet-300 dark:hover:bg-violet-500/25"
                  : "border-zinc-200/80 bg-white/80 text-zinc-500 hover:border-zinc-300 hover:bg-white hover:text-zinc-800 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-zinc-100"
              }`}
            >
              <MousePointer2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Dark Mode (click for Light)" : "Light Mode (click for Dark)"}
              className="relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border border-zinc-200/80 bg-zinc-100/90 p-1 transition-colors hover:border-zinc-300 dark:border-white/15 dark:bg-white/10 dark:hover:border-white/25"
            >
              <span className="pointer-events-none flex w-full items-center justify-between px-1 text-zinc-400 dark:text-zinc-500">
                <Sun className="h-3 w-3" />
                <Moon className="h-3 w-3" />
              </span>
              <motion.span
                initial={false}
                animate={{ x: darkMode ? 24 : 0 }}
                transition={{ type: "spring", stiffness: 460, damping: 30 }}
                className="absolute left-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-amber-500 shadow-sm dark:bg-[#231E34] dark:text-violet-300"
              >
                {darkMode ? (
                  <Moon className="h-3.5 w-3.5" />
                ) : (
                  <Sun className="h-3.5 w-3.5" />
                )}
              </motion.span>
            </button>

            {appMode === "multi" && roomSlug && (
              <button
                type="button"
                onClick={() => setRoomSettingsOpen(true)}
                aria-label="Room settings"
                title="Room Settings"
                className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-zinc-200/80 bg-white/80 px-2.5 py-2 text-xs font-semibold text-zinc-600 transition hover:border-zinc-300 hover:bg-white hover:text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:border-white/20 dark:hover:bg-white/15 dark:hover:text-white"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Room</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLock}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign Out"
              className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-zinc-200/80 bg-white/80 px-3 py-2 text-xs font-semibold text-zinc-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {signingOut ? "Signing Out..." : "Sign Out"}
              </span>
            </button>
          </div>
        </header>

        {/* Desktop Tabs */}
        <nav className="mt-5 hidden gap-2 sm:flex">
          {(
            [
              { id: "timeline", label: "Timeline Goals", icon: Clock },
              { id: "bucket", label: "Life Bucket List", icon: Sparkles },
              { id: "memories", label: "Wins & Memories", icon: Trophy },
              ...(appMode === "single"
                ? [{ id: "rabbithole", label: "Rabbit Hole", icon: Compass } as const]
                : []),
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                tab === id
                  ? "bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900"
                  : "bg-white/60 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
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
              onCopyStep={handleCopyStep}
              onReorderSteps={handleReorderSteps}
              onStopRepeating={handleStopRepeating}
              onDeadlineAction={handleDeadlineAction}
              onUpdateNotes={handleUpdateNotes}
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
              onUpdateNotes={handleUpdateNotes}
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
              onUpdateMemoryNote={handleUpdateMemoryNote}
            />
          )}

          {appMode === "single" && tab === "rabbithole" && (
            <RabbitHoleView
              currentUser={user}
              items={curiositiesList}
              onAdd={() => {
                setEditingCuriosity(null);
                setRabbitModalOpen(true);
              }}
              onEdit={(item) => {
                setEditingCuriosity(item);
                setRabbitModalOpen(true);
              }}
              onDelete={handleDeleteCuriosity}
              onToggleFavorite={handleToggleCuriosityFavorite}
              onToggleDiscuss={handleToggleCuriosityDiscuss}
              onToggleSeen={handleToggleCuriositySeen}
              onUpdateHighlight={handleUpdateCuriosityHighlight}
              onAddPlaceToBucket={handleAddPlaceToBucket}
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
            ...(appMode === "single"
              ? [{ id: "rabbithole", label: "Rabbit Hole", icon: Compass } as const]
              : []),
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
        currentUser={user}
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

      {appMode === "single" && (
        <RabbitHoleModal
          open={rabbitModalOpen}
          editingItem={editingCuriosity}
          aiExpandAvailable={aiExpandAvailableState}
          onClose={() => {
            setRabbitModalOpen(false);
            setEditingCuriosity(null);
          }}
          onSave={handleSaveCuriosity}
        />
      )}

      {appMode === "multi" && roomSlug && (
        <RoomSettingsModal
          open={roomSettingsOpen}
          onClose={() => setRoomSettingsOpen(false)}
          roomSlug={roomSlug}
          userNames={userNames}
          onNamesUpdated={(next, syncVersion) => {
            setUserNames(next);
            applySyncVersion(syncVersion);
            showToast("Room settings updated");
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-zinc-900 sm:bottom-6">
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                const runUndo = toast.undo;
                if (toastTimerRef.current !== null) {
                  window.clearTimeout(toastTimerRef.current);
                  toastTimerRef.current = null;
                }
                setToast(null);
                runUndo?.();
              }}
              className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300 transition hover:bg-white/25 dark:bg-zinc-900/15 dark:text-violet-700 dark:hover:bg-zinc-900/25"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
