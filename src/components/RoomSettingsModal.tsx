"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, Settings, Trash2, X } from "lucide-react";
import type { UserNames } from "@/lib/types";

interface RoomSettingsModalProps {
  open: boolean;
  onClose: () => void;
  roomSlug: string;
  userNames: UserNames;
  onNamesUpdated: (names: UserNames, syncVersion?: number) => void;
}

export function RoomSettingsModal({
  open,
  onClose,
  roomSlug,
  userNames,
  onNamesUpdated,
}: RoomSettingsModalProps) {
  const [name1, setName1] = useState(userNames.user1);
  const [name2, setName2] = useState(userNames.user2);
  const [currentPasscode, setCurrentPasscode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [deletePasscode, setDeletePasscode] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName1(userNames.user1);
    setName2(userNames.user2);
    setCurrentPasscode("");
    setNewPasscode("");
    setDeletePasscode("");
    setConfirmDeleteOpen(false);
    setError(null);
    setNotice(null);
  }, [open, userNames]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  const handleCopyInvite = async () => {
    try {
      const url = `${window.location.origin}/?room=${encodeURIComponent(roomSlug)}`;
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const payload: {
        user1Name: string;
        user2Name: string;
        currentPasscode?: string;
        newPasscode?: string;
      } = {
        user1Name: name1.trim(),
        user2Name: name2.trim(),
      };

      if (currentPasscode || newPasscode) {
        payload.currentPasscode = currentPasscode;
        payload.newPasscode = newPasscode;
      }

      const res = await fetch("/api/rooms/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        user1Name?: string;
        user2Name?: string;
        syncVersion?: number;
      };

      if (!res.ok) {
        setError(data.error || "Could not update room settings.");
        return;
      }

      if (data.user1Name && data.user2Name) {
        onNamesUpdated(
          { user1: data.user1Name, user2: data.user2Name },
          data.syncVersion
        );
      }
      setCurrentPasscode("");
      setNewPasscode("");
      setNotice("Room settings saved.");
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms/current");
      if (!res.ok) {
        setError("Could not download backup.");
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `orbit-${roomSlug}-backup.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download backup.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePasscode || deleting) return;

    setDeleting(true);
    setError(null);

    let redirecting = false;
    try {
      const res = await fetch("/api/rooms/current", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPasscode: deletePasscode }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Could not delete room.");
        return;
      }

      redirecting = true;
      window.location.assign("/");
    } catch {
      setError("Network error while deleting room.");
    } finally {
      if (!redirecting) {
        setDeleting(false);
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/40 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-[#191625]/95"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-sm">
                  <Settings className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                    Room Settings
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Room code: <span className="font-mono font-semibold">{roomSlug}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                {copiedInvite ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedInvite ? "Copied Invite Link" : "Copy Invite Link"}
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? "Exporting..." : "Export JSON"}
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Partner 1 Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={name1}
                    onChange={(e) => setName1(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Partner 2 Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={name2}
                    onChange={(e) => setName2(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200/80 p-3 dark:border-white/10">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                  Change Your Passcode (Optional)
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    value={currentPasscode}
                    onChange={(e) => setCurrentPasscode(e.target.value)}
                    placeholder="Current passcode"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                  />
                  <input
                    type="password"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="New (4+ chars)"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
                  />
                </div>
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
                disabled={saving}
                className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </form>

            <div className="mt-5 border-t border-zinc-200/80 pt-4 dark:border-white/10">
              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setConfirmDeleteOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete this room permanently
                </button>
              ) : (
                <form onSubmit={handleDeleteRoom} className="space-y-2.5">
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    This removes all goals, steps, and photos in <span className="font-semibold">{roomSlug}</span>. Enter your passcode to confirm.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      required
                      value={deletePasscode}
                      onChange={(e) => setDeletePasscode(e.target.value)}
                      placeholder="Your passcode"
                      className="flex-1 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-rose-500 dark:border-rose-500/30 dark:bg-white/5 dark:text-zinc-100"
                    />
                    <button
                      type="submit"
                      disabled={deleting || !deletePasscode}
                      className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {deleting ? "Deleting..." : "Confirm"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
