"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Highlighter } from "lucide-react";
import {
  applyHighlightRange,
  getHighlightMeta,
  HIGHLIGHT_COLORS,
  normalizeHighlightColor,
  parseHighlightSegments,
  stripHighlightMarkers,
  type HighlightColor,
} from "@/lib/highlights";

interface HighlightInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  maxPlainLength?: number;
  ariaLabel?: string;
  inputClassName?: string;
  toolbarMode?: "always" | "onFocusOrContent";
  compactToolbar?: boolean;
  onEnter?: () => void;
  onEscape?: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEditorHtml(raw: string, multiline: boolean): string {
  const segments = parseHighlightSegments(raw);
  if (segments.length === 0) return "";

  return segments
    .map((seg) => {
      const escaped = escapeHtml(seg.text);
      const htmlContent = multiline ? escaped.replace(/\n/g, "<br>") : escaped;
      if (seg.color) {
        const meta = getHighlightMeta(seg.color);
        return `<mark data-hl="${seg.color}" class="${meta.markClass}">${htmlContent}</mark>`;
      }
      return htmlContent;
    })
    .join("");
}

function serializeEditorNode(
  node: Node,
  inheritedColor: HighlightColor | null,
  multiline: boolean
): Array<{ char: string; color: HighlightColor | null }> {
  const out: Array<{ char: string; color: HighlightColor | null }> = [];

  if (node.nodeType === Node.TEXT_NODE) {
    const rawText = (node.textContent ?? "").replace(/\u00A0/g, " ");
    const cleanText = multiline ? rawText : rawText.replace(/\r?\n/g, " ");
    for (const ch of cleanText) {
      out.push({ char: ch, color: inheritedColor });
    }
    return out;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return out;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();

  if (tag === "BR") {
    if (multiline) {
      out.push({ char: "\n", color: null });
    }
    return out;
  }

  const nextColor =
    tag === "MARK" || el.dataset.hl
      ? normalizeHighlightColor(el.dataset.hl)
      : inheritedColor;

  const isBlockWrapper = tag === "DIV" || tag === "P";
  const children = Array.from(el.childNodes);

  for (const child of children) {
    out.push(...serializeEditorNode(child, nextColor, multiline));
  }

  if (multiline && isBlockWrapper && el.nextSibling) {
    out.push({ char: "\n", color: null });
  }

  return out;
}

function serializeEditorRoot(root: HTMLElement, multiline: boolean): string {
  const chars: Array<{ char: string; color: HighlightColor | null }> = [];
  const children = Array.from(root.childNodes);

  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    // Browsers often place a trailing <br> at the end of a contenteditable block
    if (
      i === children.length - 1 &&
      child.nodeType === Node.ELEMENT_NODE &&
      (child as HTMLElement).tagName.toUpperCase() === "BR"
    ) {
      continue;
    }
    chars.push(...serializeEditorNode(child, null, multiline));
  }

  // Build ==color:...== tokens cleanly without emitting broken manual delimiters
  let result = "";
  let idx = 0;
  while (idx < chars.length) {
    const color = chars[idx].color;
    let end = idx + 1;
    while (end < chars.length && chars[end].color === color) {
      end += 1;
    }
    const chunk = chars
      .slice(idx, end)
      .map((c) => c.char)
      .join("")
      .replace(/==/g, "=");
    if (color && chunk.length > 0) {
      result += `==${color}:${chunk}==`;
    } else {
      result += chunk;
    }
    idx = end;
  }

  return result;
}

function getPlainSelectionOffsets(
  root: HTMLElement,
  multiline: boolean
): { start: number; end: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;

  const measureOffset = (container: Node, offset: number): number => {
    const pre = document.createRange();
    pre.selectNodeContents(root);
    pre.setEnd(container, offset);
    const frag = pre.cloneContents();
    const temp = document.createElement("div");
    temp.appendChild(frag);
    return stripHighlightMarkers(serializeEditorRoot(temp, multiline)).length;
  };

  const a = measureOffset(range.startContainer, range.startOffset);
  const b = measureOffset(range.endContainer, range.endOffset);
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

function setPlainCaretPosition(
  root: HTMLElement,
  targetPlainOffset: number,
  multiline: boolean
) {
  const sel = window.getSelection();
  if (!sel) return;

  let remaining = Math.max(0, targetPlainOffset);
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );

  let currentNode: Node | null = walker.nextNode();
  while (currentNode) {
    if (currentNode.nodeType === Node.TEXT_NODE) {
      const len = (currentNode.textContent ?? "").length;
      if (remaining <= len) {
        const range = document.createRange();
        range.setStart(currentNode, remaining);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      remaining -= len;
    } else if (
      multiline &&
      currentNode.nodeType === Node.ELEMENT_NODE &&
      (currentNode as HTMLElement).tagName.toUpperCase() === "BR"
    ) {
      if (remaining <= 1) {
        const range = document.createRange();
        range.setStartAfter(currentNode);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      remaining -= 1;
    }
    currentNode = walker.nextNode();
  }

  const fallbackRange = document.createRange();
  fallbackRange.selectNodeContents(root);
  fallbackRange.collapse(false);
  sel.removeAllRanges();
  sel.addRange(fallbackRange);
}

export function HighlightInput({
  value,
  onChange,
  placeholder = "",
  multiline = false,
  autoFocus = false,
  maxPlainLength,
  ariaLabel,
  inputClassName = "",
  toolbarMode = "always",
  compactToolbar = false,
  onEnter,
  onEscape,
}: HighlightInputProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSerializedRef = useRef<string | null>(null);
  const savedRangeRef = useRef<{ start: number; end: number } | null>(null);
  const tipTimerRef = useRef<number | null>(null);

  const [focused, setFocused] = useState(false);
  const [tip, setTip] = useState<string | null>(null);

  const plainText = stripHighlightMarkers(value);
  const isEmpty = plainText.length === 0;

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (lastSerializedRef.current !== value) {
      el.innerHTML = renderEditorHtml(value, multiline);
      lastSerializedRef.current = value;
    }
  }, [value, multiline]);

  useEffect(() => {
    if (!autoFocus || !editorRef.current) return;
    const el = editorRef.current;
    const timer = window.setTimeout(() => {
      el.focus();
      setPlainCaretPosition(el, stripHighlightMarkers(value).length, multiline);
    }, 30);
    return () => window.clearTimeout(timer);
    // Focus only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  useEffect(() => {
    return () => {
      if (tipTimerRef.current !== null) {
        window.clearTimeout(tipTimerRef.current);
      }
    };
  }, []);

  const showTip = (msg: string) => {
    setTip(msg);
    if (tipTimerRef.current !== null) {
      window.clearTimeout(tipTimerRef.current);
    }
    tipTimerRef.current = window.setTimeout(() => setTip(null), 2000);
  };

  const rememberSelection = () => {
    if (!editorRef.current) return;
    const offsets = getPlainSelectionOffsets(editorRef.current, multiline);
    if (offsets) {
      savedRangeRef.current = offsets;
    }
  };

  const handleInput = () => {
    const el = editorRef.current;
    if (!el) return;
    let next = serializeEditorRoot(el, multiline);

    if (maxPlainLength && stripHighlightMarkers(next).length > maxPlainLength) {
      // Restore previous clean value if user exceeded plain text limit
      el.innerHTML = renderEditorHtml(value, multiline);
      setPlainCaretPosition(el, plainText.length, multiline);
      showTip(`Max ${maxPlainLength} characters`);
      return;
    }

    lastSerializedRef.current = next;
    rememberSelection();
    onChange(next);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rawPaste = e.clipboardData.getData("text/plain");
    const cleanPaste = multiline
      ? rawPaste.replace(/\r\n/g, "\n")
      : rawPaste.replace(/\r?\n+/g, " ");

    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    range.deleteContents();
    const textNode = document.createTextNode(cleanPaste);
    range.insertNode(textNode);
    range.setStartAfter(textNode);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    handleInput();
  };

  const applyColor = (color: HighlightColor | null) => {
    const el = editorRef.current;
    if (!el) return;

    const liveOffsets = getPlainSelectionOffsets(el, multiline);
    const offsets = liveOffsets ?? savedRangeRef.current;

    if (!offsets) {
      showTip("Select words first, then tap a pastel dot");
      return;
    }

    let { start, end } = offsets;
    if (start === end) {
      // If cursor is inside an existing highlighted segment, allow recoloring or clearing that word
      const segments = parseHighlightSegments(value);
      const inside = segments.find(
        (s) =>
          s.color !== null &&
          start >= s.plainStart &&
          start <= s.plainEnd
      );
      if (inside) {
        start = inside.plainStart;
        end = inside.plainEnd;
      } else {
        showTip("Select words first, then tap a pastel dot");
        return;
      }
    }

    const next = applyHighlightRange(value, start, end, color);
    if (next !== value) {
      lastSerializedRef.current = next;
      el.innerHTML = renderEditorHtml(next, multiline);
      onChange(next);
    }

    el.focus();
    setPlainCaretPosition(el, end, multiline);
    savedRangeRef.current = { start: end, end };
  };

  const showToolbar =
    toolbarMode === "always" || focused || plainText.length > 0;

  return (
    <div className="space-y-1.5">
      <div className="relative">
        {isEmpty && placeholder && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 select-none text-zinc-400 dark:text-zinc-500 ${
              multiline ? "px-4 py-2.5 text-sm" : "px-3 py-2 text-xs"
            }`}
          >
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline={multiline}
          aria-label={ariaLabel}
          onInput={handleInput}
          onPaste={handlePaste}
          onFocus={() => {
            setFocused(true);
            rememberSelection();
          }}
          onBlur={() => {
            rememberSelection();
            setFocused(false);
          }}
          onMouseUp={rememberSelection}
          onKeyUp={rememberSelection}
          onKeyDown={(e) => {
            if (!multiline && e.key === "Enter") {
              e.preventDefault();
              onEnter?.();
            } else if (e.key === "Escape") {
              onEscape?.();
            }
          }}
          className={`relative z-10 w-full cursor-text break-words outline-none ${
            multiline
              ? "min-h-[72px] whitespace-pre-wrap"
              : "min-h-[30px] whitespace-pre-wrap"
          } ${inputClassName}`}
        />
      </div>

      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-zinc-400 ${
                compactToolbar ? "text-[10px]" : "text-[11px]"
              }`}
            >
              <Highlighter className="h-3 w-3 text-rose-400" />
              Mark:
            </span>
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={`Highlight ${c.label}`}
                aria-label={`Highlight ${c.label}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyColor(c.id);
                }}
                className={`cursor-pointer rounded-full border transition hover:scale-110 ${
                  compactToolbar ? "h-4 w-4" : "h-4.5 w-4.5"
                } ${c.dotClass}`}
              />
            ))}
            <button
              type="button"
              title="Clear highlight on selected text"
              aria-label="Clear highlight"
              onMouseDown={(e) => {
                e.preventDefault();
                applyColor(null);
              }}
              className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-zinc-200/80 bg-white/80 font-semibold text-zinc-500 transition hover:border-rose-300 hover:text-rose-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400 dark:hover:text-rose-300 ${
                compactToolbar ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[10px]"
              }`}
            >
              <Eraser className="h-2.5 w-2.5" />
              Clear
            </button>
          </div>

          {tip && (
            <span className="text-[10px] font-medium text-rose-500 dark:text-rose-300">
              {tip}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
