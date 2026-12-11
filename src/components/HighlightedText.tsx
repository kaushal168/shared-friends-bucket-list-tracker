"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eraser } from "lucide-react";
import {
  applyHighlightRange,
  getHighlightMeta,
  HIGHLIGHT_COLORS,
  parseHighlightSegments,
  type HighlightColor,
  type HighlightSegment,
} from "@/lib/highlights";

interface PopoverTarget {
  plainStart: number;
  plainEnd: number;
  rect: { top: number; left: number; width: number; bottom: number };
  isExistingMark: boolean;
  activeColor: HighlightColor | null;
}

interface HighlightedTextProps {
  text: string;
  onHighlightChange?: (nextRaw: string) => void;
  className?: string;
}

export function HighlightedText({
  text,
  onHighlightChange,
  className = "",
}: HighlightedTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popover, setPopover] = useState<PopoverTarget | null>(null);

  const segments = useMemo(() => parseHighlightSegments(text), [text]);
  const interactive = Boolean(onHighlightChange);

  useEffect(() => {
    if (!popover) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        popoverRef.current?.contains(target) ||
        containerRef.current?.contains(target)
      ) {
        return;
      }
      setPopover(null);
    };

    const handleEscOrScroll = () => setPopover(null);

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    window.addEventListener("scroll", handleEscOrScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("scroll", handleEscOrScroll, true);
    };
  }, [popover]);

  const openSelectionPopover = () => {
    if (!interactive || !containerRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;

    const range = sel.getRangeAt(0);
    if (!containerRef.current.contains(range.commonAncestorContainer)) return;

    const selectedText = sel.toString();
    if (!selectedText.trim()) return;

    const pre = document.createRange();
    pre.selectNodeContents(containerRef.current);
    pre.setEnd(range.startContainer, range.startOffset);
    const plainStart = pre.toString().length;
    const plainEnd = plainStart + selectedText.length;

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    setPopover({
      plainStart,
      plainEnd,
      rect: {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        bottom: rect.bottom,
      },
      isExistingMark: false,
      activeColor: null,
    });
  };

  const handleMarkClick = (
    e: React.MouseEvent<HTMLElement>,
    seg: HighlightSegment
  ) => {
    if (!interactive || !seg.color) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
      return;
    }

    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setPopover({
      plainStart: seg.plainStart,
      plainEnd: seg.plainEnd,
      rect: {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        bottom: rect.bottom,
      },
      isExistingMark: true,
      activeColor: seg.color,
    });
  };

  const applyChoice = (color: HighlightColor | null) => {
    if (!popover || !onHighlightChange) return;
    const next = applyHighlightRange(
      text,
      popover.plainStart,
      popover.plainEnd,
      color
    );
    window.getSelection()?.removeAllRanges();
    setPopover(null);
    if (next !== text) {
      onHighlightChange(next);
    }
  };

  const popoverCoords = useMemo(() => {
    if (!popover || typeof window === "undefined") return null;
    const estimatedWidth = popover.isExistingMark ? 186 : 148;
    const center = popover.rect.left + popover.rect.width / 2;
    const left = Math.max(
      12,
      Math.min(window.innerWidth - estimatedWidth - 12, center - estimatedWidth / 2)
    );
    const placeBelow = popover.rect.top < 64;
    const top = placeBelow
      ? Math.min(window.innerHeight - 48, popover.rect.bottom + 8)
      : Math.max(12, popover.rect.top - 44);
    return { top, left };
  }, [popover]);

  return (
    <>
      <span
        ref={containerRef}
        onMouseUp={interactive ? () => window.setTimeout(openSelectionPopover, 10) : undefined}
        onTouchEnd={interactive ? () => window.setTimeout(openSelectionPopover, 40) : undefined}
        className={`${interactive ? "select-text" : ""} ${className}`}
      >
        {segments.map((seg, idx) =>
          seg.color ? (
            <mark
              key={`${idx}-${seg.plainStart}`}
              onClick={interactive ? (e) => handleMarkClick(e, seg) : undefined}
              className={`${getHighlightMeta(seg.color).markClass} ${
                interactive ? "cursor-pointer transition hover:brightness-95" : ""
              }`}
            >
              {seg.text}
            </mark>
          ) : (
            <span key={`${idx}-${seg.plainStart}`}>{seg.text}</span>
          )
        )}
      </span>

      {popover &&
        popoverCoords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
            style={{ top: popoverCoords.top, left: popoverCoords.left }}
            className="fixed z-[80] flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md dark:border-white/15 dark:bg-[#1F1B2E]/95"
          >
            <span className="pr-0.5 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              Mark
            </span>
            {HIGHLIGHT_COLORS.map((c) => {
              const isSelected = popover.activeColor === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  aria-label={`Highlight ${c.label}`}
                  onClick={() => applyChoice(c.id)}
                  className={`h-5 w-5 cursor-pointer rounded-full border transition hover:scale-110 ${c.dotClass} ${
                    isSelected ? "ring-2 ring-zinc-900/60 dark:ring-white/80" : ""
                  }`}
                />
              );
            })}
            {popover.isExistingMark && (
              <button
                type="button"
                title="Remove highlight"
                aria-label="Remove highlight"
                onClick={() => applyChoice(null)}
                className="ml-0.5 inline-flex h-5 cursor-pointer items-center gap-1 rounded-full bg-rose-500/10 px-2 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
              >
                <Eraser className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
