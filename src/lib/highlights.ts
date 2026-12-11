export type HighlightColor = "orange" | "rose" | "mint" | "purple";

export interface HighlightStyleMeta {
  id: HighlightColor;
  label: string;
  dotClass: string;
  markClass: string;
}

export const HIGHLIGHT_COLORS: readonly HighlightStyleMeta[] = [
  {
    id: "orange",
    label: "Peach Orange",
    dotClass:
      "bg-orange-300 border-orange-400/75 dark:bg-orange-400 dark:border-orange-300/80",
    markClass:
      "rounded-[5px] bg-orange-200/85 px-1 py-0.5 text-orange-950 shadow-[inset_0_-2px_0_rgba(251,146,60,0.42)] dark:bg-orange-400/25 dark:text-orange-100 dark:shadow-[inset_0_-2px_0_rgba(251,146,60,0.45)]",
  },
  {
    id: "rose",
    label: "Blush Rose",
    dotClass:
      "bg-rose-300 border-rose-400/75 dark:bg-rose-400 dark:border-rose-300/80",
    markClass:
      "rounded-[5px] bg-rose-200/80 px-1 py-0.5 text-rose-950 shadow-[inset_0_-2px_0_rgba(244,63,94,0.36)] dark:bg-rose-400/25 dark:text-rose-100 dark:shadow-[inset_0_-2px_0_rgba(251,113,133,0.45)]",
  },
  {
    id: "mint",
    label: "Matcha Mint",
    dotClass:
      "bg-emerald-300 border-emerald-400/75 dark:bg-emerald-400 dark:border-emerald-300/80",
    markClass:
      "rounded-[5px] bg-emerald-200/80 px-1 py-0.5 text-emerald-950 shadow-[inset_0_-2px_0_rgba(16,185,129,0.36)] dark:bg-emerald-400/25 dark:text-emerald-100 dark:shadow-[inset_0_-2px_0_rgba(52,211,153,0.45)]",
  },
  {
    id: "purple",
    label: "Sweet Orchid",
    dotClass:
      "bg-gradient-to-br from-fuchsia-300 to-purple-400 border-purple-400/80 dark:from-fuchsia-400 dark:to-purple-500 dark:border-fuchsia-300/80",
    markClass:
      "rounded-[5px] bg-purple-200/90 bg-gradient-to-r from-fuchsia-200/75 to-purple-200/85 px-1 py-0.5 text-purple-950 shadow-[inset_0_-2px_0_rgba(168,85,247,0.45)] dark:bg-purple-500/35 dark:from-fuchsia-500/25 dark:to-purple-500/35 dark:text-purple-100 dark:shadow-[inset_0_-2px_0_rgba(216,180,254,0.52)]",
  },
] as const;

const HIGHLIGHT_COLOR_MAP: Record<HighlightColor, HighlightStyleMeta> = {
  orange: HIGHLIGHT_COLORS[0],
  rose: HIGHLIGHT_COLORS[1],
  mint: HIGHLIGHT_COLORS[2],
  purple: HIGHLIGHT_COLORS[3],
};

const MARKER_REGEX =
  /==(?:(orange|rose|mint|purple|butter|lilac):)?([\s\S]*?)==/g;

export function normalizeHighlightColor(
  rawColor: string | undefined
): HighlightColor {
  if (rawColor === "rose" || rawColor === "mint" || rawColor === "purple") {
    return rawColor;
  }
  if (rawColor === "lilac") return "purple";
  return "orange";
}

export function getHighlightMeta(color: HighlightColor): HighlightStyleMeta {
  return HIGHLIGHT_COLOR_MAP[color];
}

export interface HighlightSegment {
  text: string;
  color: HighlightColor | null;
  plainStart: number;
  plainEnd: number;
}

export function parseHighlightSegments(raw: string): HighlightSegment[] {
  if (!raw) return [];

  const segments: HighlightSegment[] = [];
  const regex = new RegExp(MARKER_REGEX.source, "g");
  let lastIdx = 0;
  let plainCursor = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      const plainChunk = raw.slice(lastIdx, match.index);
      segments.push({
        text: plainChunk,
        color: null,
        plainStart: plainCursor,
        plainEnd: plainCursor + plainChunk.length,
      });
      plainCursor += plainChunk.length;
    }

    const inner = match[2] ?? "";
    if (inner.length > 0) {
      const color = normalizeHighlightColor(match[1]);
      segments.push({
        text: inner,
        color,
        plainStart: plainCursor,
        plainEnd: plainCursor + inner.length,
      });
      plainCursor += inner.length;
    }

    lastIdx = regex.lastIndex;
  }

  if (lastIdx < raw.length) {
    const trailing = raw.slice(lastIdx);
    segments.push({
      text: trailing,
      color: null,
      plainStart: plainCursor,
      plainEnd: plainCursor + trailing.length,
    });
  }

  return segments;
}

export function stripHighlightMarkers(raw: string): string {
  return parseHighlightSegments(raw)
    .map((s) => s.text)
    .join("");
}

export function serializeHighlightRuns(
  chars: Array<{ char: string; color: HighlightColor | null }>
): string {
  let out = "";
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
      // Keep plain text safe from broken manual == delimiters inside serialized blocks
      .replace(/==/g, "=");

    if (color && chunk.length > 0) {
      out += `==${color}:${chunk}==`;
    } else {
      out += chunk;
    }
    idx = end;
  }

  return out;
}

export function applyHighlightRange(
  raw: string,
  plainStart: number,
  plainEnd: number,
  color: HighlightColor | null
): string {
  const segments = parseHighlightSegments(raw);
  const chars: Array<{ char: string; color: HighlightColor | null }> = [];

  for (const seg of segments) {
    for (const ch of seg.text) {
      chars.push({ char: ch, color: seg.color });
    }
  }

  let start = Math.max(0, Math.min(chars.length, plainStart));
  let end = Math.max(start, Math.min(chars.length, plainEnd));

  if (color !== null) {
    // Trim leading/trailing whitespace so accidental double-click spaces don't get highlighted
    while (start < end && /\s/.test(chars[start].char)) start += 1;
    while (end > start && /\s/.test(chars[end - 1].char)) end -= 1;
  }

  if (start >= end) {
    return raw;
  }

  for (let i = start; i < end; i++) {
    chars[i].color = color;
  }

  return serializeHighlightRuns(chars);
}
