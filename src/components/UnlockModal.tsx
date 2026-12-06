"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  Dice5,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  ShieldAlert,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import type { AppMode } from "@/lib/app-mode";

const LAST_ROOM_STORAGE_KEY = "orbit-last-room";

const ADJECTIVES = [
  "velvet",
  "amber",
  "lunar",
  "golden",
  "cedar",
  "coral",
  "silver",
  "misty",
  "cosmic",
  "quiet",
];

const NOUNS = [
  "comet",
  "orbit",
  "harbor",
  "meadow",
  "lantern",
  "horizon",
  "pine",
  "ripple",
  "starlight",
  "cove",
];

function makeRandomRoomSlug(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${adj}-${noun}-${num}`;
}

interface UnlockModalProps {
  open: boolean;
  onClose: () => void;
  appMode?: AppMode;
  initialRoomCode?: string;
  initialView?: "unlock" | "create";
}

type ModalView = "unlock" | "create" | "recover" | "created";

export function UnlockModal({
  open,
  onClose,
  appMode = "single",
  initialRoomCode,
  initialView = "unlock",
}: UnlockModalProps) {
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);
  const roomInputRef = useRef<HTMLInputElement | null>(null);

  const isMulti = appMode === "multi";
  const invitedRoomSlug = isMulti
    ? initialRoomCode?.trim().toLowerCase() ?? ""
    : "";

  const [view, setView] = useState<ModalView>("unlock");
  const [roomCode, setRoomCode] = useState("");
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);

  // Create room fields
  const [newRoomCode, setNewRoomCode] = useState("");
  const [user1Name, setUser1Name] = useState("");
  const [user2Name, setUser2Name] = useState("");
  const [user1Passcode, setUser1Passcode] = useState("");
  const [user2Passcode, setUser2Passcode] = useState("");
  const [withStarterGoals, setWithStarterGoals] = useState(true);

  // Created room confirmation state
  const [createdRoomSlug, setCreatedRoomSlug] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Recover passcodes state
  const [recoverRoomCode, setRecoverRoomCode] = useState("");
  const [recoverKeyInput, setRecoverKeyInput] = useState("");
  const [recoverPasscode1, setRecoverPasscode1] = useState("");
  const [recoverPasscode2, setRecoverPasscode2] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);

  useEffect(() => {
    if (!open) return;

    setEntering(false);
    setView(isMulti && initialView === "create" ? "create" : "unlock");
    setPasscode("");
    setShowPasscode(false);
    setError(null);
    setNotice(null);
    setCopiedKey(false);
    setCopiedInvite(false);

    let prefill = invitedRoomSlug;
    if (!prefill && isMulti && typeof window !== "undefined") {
      prefill =
        window.localStorage.getItem(LAST_ROOM_STORAGE_KEY)?.trim() ?? "";
    }
    setRoomCode(prefill);
    setRecoverRoomCode(prefill);
    setNewRoomCode(makeRandomRoomSlug());
    setUser1Name("");
    setUser2Name("");
    setUser1Passcode("");
    setUser2Passcode("");
    setWithStarterGoals(true);
    setRecoverKeyInput("");
    setRecoverPasscode1("");
    setRecoverPasscode2("");

    const t = window.setTimeout(() => {
      if (isMulti && !prefill && initialView !== "create") {
        roomInputRef.current?.focus();
      } else if (initialView !== "create") {
        passcodeInputRef.current?.focus();
      }
    }, 60);
    return () => window.clearTimeout(t);
  }, [open, invitedRoomSlug, initialView, isMulti]);

  const enterWorkspace = () => {
    if (entering) return;
    setEntering(true);
    // Full navigation guarantees SSR re-reads the fresh session cookie and clears ?room= params
    window.location.assign("/");
  };

  const handleClose = () => {
    if (entering) return;
    if (view === "created") {
      enterWorkspace();
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (entering) return;
        if (view === "created") {
          enterWorkspace();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, view, entering, onClose]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || submitting) return;
    if (isMulti && !roomCode.trim()) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isMulti
            ? { roomCode: roomCode.trim().toLowerCase(), passcode }
            : { passcode },
        ),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        user?: string;
        roomSlug?: string;
      };

      if (!res.ok) {
        setError(data.error || "Could not unlock.");
        setShakeTick((n) => n + 1);
        return;
      }

      if (isMulti && typeof window !== "undefined") {
        const slugToSave =
          data.roomSlug || roomCode.trim().toLowerCase();
        if (slugToSave) {
          window.localStorage.setItem(LAST_ROOM_STORAGE_KEY, slugToSave);
        }
      }

      setPasscode("");
      enterWorkspace();
    } catch {
      setError("Network error. Try again.");
      setShakeTick((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomCode: newRoomCode.trim().toLowerCase(),
          user1Name: user1Name.trim(),
          user2Name: user2Name.trim(),
          user1Passcode,
          user2Passcode,
          withStarterGoals,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        roomSlug?: string;
        recoveryKey?: string;
      };

      if (!res.ok || !data.roomSlug || !data.recoveryKey) {
        setError(data.error || "Could not create room.");
        setShakeTick((n) => n + 1);
        return;
      }

      if (typeof window !== "undefined") {
        window.localStorage.setItem(LAST_ROOM_STORAGE_KEY, data.roomSlug);
      }

      setCreatedRoomSlug(data.roomSlug);
      setRecoveryKey(data.recoveryKey);
      setView("created");
    } catch {
      setError("Network error. Try again.");
      setShakeTick((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const payload: {
        roomCode: string;
        recoveryKey: string;
        user1Passcode?: string;
        user2Passcode?: string;
      } = {
        roomCode: recoverRoomCode.trim().toLowerCase(),
        recoveryKey: recoverKeyInput.trim(),
      };
      if (recoverPasscode1) payload.user1Passcode = recoverPasscode1;
      if (recoverPasscode2) payload.user2Passcode = recoverPasscode2;

      const res = await fetch("/api/rooms/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Recovery failed.");
        setShakeTick((n) => n + 1);
        return;
      }

      setRoomCode(recoverRoomCode.trim().toLowerCase());
      setPasscode("");
      setView("unlock");
      setNotice("Passcodes updated. Unlock with your new passcode.");
    } catch {
      setError("Network error. Try again.");
      setShakeTick((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = async (
    value: string,
    which: "key" | "invite",
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      if (which === "key") {
        setCopiedKey(true);
        window.setTimeout(() => setCopiedKey(false), 1800);
      } else {
        setCopiedInvite(true);
        window.setTimeout(() => setCopiedInvite(false), 1800);
      }
    } catch {
      // Clipboard blocked
    }
  };

  const titleByView: Record<ModalView, { heading: string; sub: string }> = {
    unlock: {
      heading: isMulti ? "Unlock Your Orbit" : "Enter Secret Passcode",
      sub: isMulti
        ? "Room code + personal key opens your duo space"
        : "Personal key opens your orbit",
    },
    create: {
      heading: "Create a Duo Room",
      sub: "Private space for two partners, isolated from everyone else",
    },
    recover: {
      heading: "Recover Passcode",
      sub: "Use your saved recovery key to set new passcodes",
    },
    created: {
      heading: "Save Your Recovery Key",
      sub: "Shown once only. Keep it somewhere safe.",
    },
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-md"
          onClick={handleClose}
        >
          <motion.div
            key={shakeTick}
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              x: shakeTick > 0 ? [0, -8, 8, -6, 6, 0] : 0,
            }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-white/40 bg-white/90 p-6 shadow-2xl shadow-violet-500/15 backdrop-blur-xl dark:border-white/10 dark:bg-[#191625]/95"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-violet-600 text-white shadow-sm">
                  {view === "create" ? (
                    <UserPlus className="h-4 w-4" />
                  ) : view === "recover" ? (
                    <ShieldAlert className="h-4 w-4" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                    {titleByView[view].heading}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {titleByView[view].sub}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={entering}
                aria-label="Close"
                className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {view === "unlock" && (
              <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-3.5">
                {invitedRoomSlug && (
                  <p className="rounded-2xl border border-violet-300/50 bg-violet-500/10 px-3.5 py-2.5 text-xs text-violet-800 dark:border-violet-400/20 dark:bg-violet-500/15 dark:text-violet-200">
                    Joining{" "}
                    <span className="font-mono font-semibold">
                      {invitedRoomSlug}
                    </span>
                    . Enter your passcode below.
                  </p>
                )}

                {isMulti && (
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      ref={roomInputRef}
                      type="text"
                      autoComplete="username"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value)}
                      placeholder="Room code (e.g. velvet-comet-42)"
                      className="w-full rounded-2xl border border-zinc-200 bg-white py-3 pl-10 pr-4 text-sm text-zinc-900 outline-none ring-violet-500/30 transition focus:border-violet-500 focus:ring-4 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                    />
                  </div>
                )}

                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    ref={passcodeInputRef}
                    type={showPasscode ? "text" : "password"}
                    autoComplete="current-password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Your passcode..."
                    className="w-full rounded-2xl border border-zinc-200 bg-white py-3 pl-10 pr-11 text-sm text-zinc-900 outline-none ring-violet-500/30 transition focus:border-violet-500 focus:ring-4 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                  >
                    {showPasscode ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {notice && (
                  <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {notice}
                  </p>
                )}

                {error && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    entering ||
                    !passcode.trim() ||
                    (isMulti && !roomCode.trim())
                  }
                  className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  {entering
                    ? "Entering Orbit..."
                    : submitting
                      ? "Checking..."
                      : "Unlock"}
                </button>

                {isMulti && (
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setView("create");
                      }}
                      className="font-semibold text-violet-600 hover:underline dark:text-violet-300"
                    >
                      New duo? Create room
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setRecoverRoomCode(roomCode);
                        setView("recover");
                      }}
                      className="text-zinc-500 hover:text-zinc-700 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
                    >
                      Forgot passcode?
                    </button>
                  </div>
                )}
              </form>
            )}

            {isMulti && view === "create" && (
              <form onSubmit={handleCreateSubmit} className="mt-5 space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Room Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newRoomCode}
                      onChange={(e) => setNewRoomCode(e.target.value)}
                      placeholder="velvet-comet-42"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={() => setNewRoomCode(makeRandomRoomSlug())}
                      title="Generate random room code"
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-zinc-200 px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10"
                    >
                      <Dice5 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                      Partner 1
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={user1Name}
                      onChange={(e) => setUser1Name(e.target.value)}
                      placeholder="Name"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                      Passcode 1
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={user1Passcode}
                      onChange={(e) => setUser1Passcode(e.target.value)}
                      placeholder="4+ chars"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                      Partner 2
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={user2Name}
                      onChange={(e) => setUser2Name(e.target.value)}
                      placeholder="Name"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                      Passcode 2
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={user2Passcode}
                      onChange={(e) => setUser2Passcode(e.target.value)}
                      placeholder="Different key"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-white/5 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={withStarterGoals}
                    onChange={(e) => setWithStarterGoals(e.target.checked)}
                    className="h-4 w-4 rounded accent-violet-600"
                  />
                  Include starter goals and bucket list ideas
                </label>

                {error && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-50"
                >
                  {submitting ? "Creating Room..." : "Create Private Room"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setView("unlock");
                  }}
                  className="w-full text-center text-xs text-zinc-500 hover:underline dark:text-zinc-400"
                >
                  Already have a room? Back to unlock
                </button>
              </form>
            )}

            {isMulti && view === "created" && (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-amber-300/60 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  <p className="font-semibold">Room code: {createdRoomSlug}</p>
                  <p className="mt-2 font-mono text-sm font-bold tracking-wider text-zinc-900 dark:text-white">
                    {recoveryKey}
                  </p>
                  <p className="mt-1.5 text-[11px] opacity-85">
                    Write this down or save it in a password manager. It cannot be viewed again.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(recoveryKey, "key")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/10"
                  >
                    {copiedKey ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey ? "Copied Key" : "Copy Key"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `${window.location.origin}/?room=${encodeURIComponent(createdRoomSlug)}`,
                        "invite",
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/10"
                  >
                    {copiedInvite ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedInvite ? "Copied Link" : "Invite Link"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={enterWorkspace}
                  disabled={entering}
                  className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-70"
                >
                  {entering ? "Entering Orbit..." : "Enter Our Orbit"}
                </button>
              </div>
            )}

            {isMulti && view === "recover" && (
              <form onSubmit={handleRecoverSubmit} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  value={recoverRoomCode}
                  onChange={(e) => setRecoverRoomCode(e.target.value)}
                  placeholder="Room code"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                />
                <input
                  type="text"
                  required
                  value={recoverKeyInput}
                  onChange={(e) => setRecoverKeyInput(e.target.value)}
                  placeholder="ORBIT-XXXX-XXXX-XXXX"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                />
                <input
                  type="password"
                  value={recoverPasscode1}
                  onChange={(e) => setRecoverPasscode1(e.target.value)}
                  placeholder="New Partner 1 passcode (optional)"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                />
                <input
                  type="password"
                  value={recoverPasscode2}
                  onChange={(e) => setRecoverPasscode2(e.target.value)}
                  placeholder="New Partner 2 passcode (optional)"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                />

                {error && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !recoverRoomCode.trim() ||
                    !recoverKeyInput.trim() ||
                    (!recoverPasscode1 && !recoverPasscode2)
                  }
                  className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-50"
                >
                  {submitting ? "Updating..." : "Reset Passcodes"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setView("unlock");
                  }}
                  className="w-full text-center text-xs text-zinc-500 hover:underline dark:text-zinc-400"
                >
                  Back to unlock
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
