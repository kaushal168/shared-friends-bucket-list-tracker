"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  addMonthsToDate,
  computeHorizonFromDate,
  HORIZON_META,
} from "@/lib/types";

interface DatePickerProps {
  value: string;
  onChange: (nextDate: string) => void;
  disabled?: boolean;
  lockReason?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatDisplayDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function addDaysFromToday(days: number): string {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
    12
  );
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DatePicker({
  value,
  onChange,
  disabled = false,
  lockReason,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const initialView = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialView.year);
  const [viewMonth, setViewMonth] = useState(initialView.month);

  const openCalendar = () => {
    setViewYear(initialView.year);
    setViewMonth(initialView.month);
    setOpen((v) => !v);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, iso: null });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(viewMonth + 1).padStart(2, "0");
      const d = String(day).padStart(2, "0");
      cells.push({ day, iso: `${viewYear}-${m}-${d}` });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    undefined,
    { month: "long", year: "numeric" }
  );

  const todayIso = addDaysFromToday(0);
  const derivedHorizon = value ? computeHorizonFromDate(value) : null;

  const quickPresets = [
    { label: "+1D", date: addDaysFromToday(1) },
    { label: "+1W", date: addDaysFromToday(7) },
    { label: "+2W", date: addDaysFromToday(14) },
    { label: "+1M", date: addMonthsToDate(null, 1) },
    { label: "+3M", date: addMonthsToDate(null, 3) },
    { label: "+6M", date: addMonthsToDate(null, 6) },
    { label: "+1Y", date: addMonthsToDate(null, 12) },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Target Date
        </label>
        {derivedHorizon && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${HORIZON_META[derivedHorizon].badgeClass}`}
          >
            Auto: {HORIZON_META[derivedHorizon].label}
          </span>
        )}
      </div>

      {/* Quick Presets */}
      {!disabled && (
        <div className="flex flex-wrap gap-1.5">
          {quickPresets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                onChange(p.date);
                const [y, m] = p.date.split("-").map(Number);
                setViewYear(y);
                setViewMonth(m - 1);
              }}
              className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                value === p.date
                  ? "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200"
                  : "border-zinc-200 bg-white text-zinc-600 hover:border-violet-300 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {/* Trigger Input */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={openCalendar}
          className={`flex flex-1 items-center justify-between rounded-2xl border border-zinc-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-zinc-800 transition dark:border-white/10 dark:bg-white/5 dark:text-zinc-100 ${
            disabled
              ? "cursor-not-allowed opacity-60"
              : "hover:border-violet-400"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Calendar className="h-4 w-4 text-violet-500" />
            {value ? formatDisplayDate(value) : "Pick a target date..."}
          </span>
          <span className="text-[11px] text-zinc-400">
            {disabled ? "Locked" : open ? "Hide" : "Calendar"}
          </span>
        </button>

        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear target date"
            className="rounded-xl border border-zinc-200 bg-white p-2.5 text-zinc-400 hover:text-rose-500 dark:border-white/10 dark:bg-white/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {disabled && lockReason && (
        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
          {lockReason}
        </p>
      )}

      {/* Inline Calendar Panel */}
      <AnimatePresence>
        {open && !disabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-1 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-lg dark:border-white/10 dark:bg-[#211D30]">
              <div className="mb-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-display text-xs font-bold">
                  {monthTitle}
                </span>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-zinc-400">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return <div key={`empty-${idx}`} />;
                  }
                  const isSelected = value === cell.iso;
                  const isToday = todayIso === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => {
                        onChange(cell.iso!);
                        setOpen(false);
                      }}
                      className={`flex h-8 w-full items-center justify-center rounded-xl font-semibold transition ${
                        isSelected
                          ? "bg-gradient-to-br from-rose-500 to-violet-600 text-white shadow-sm"
                          : isToday
                            ? "border border-violet-400/60 text-violet-600 dark:text-violet-300"
                            : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10"
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
