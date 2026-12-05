import { sanitizeText } from "./validation";

export type AllowedPhotoMime = "image/jpeg" | "image/png" | "image/webp";

export const ALLOWED_PHOTO_MIMES = new Set<AllowedPhotoMime>([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_PHOTO_BYTES = 1_000_000; // 1 MB server cap
export const MAX_PHOTOS_PER_GOAL = 6;

export function matchesMagicBytes(
  mimeType: AllowedPhotoMime,
  buf: Buffer
): boolean {
  if (mimeType === "image/jpeg") {
    return (
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.toString("ascii", 0, 4) === "RIFF" &&
      buf.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

export function validatePhotoPayload(input: {
  mimeType?: unknown;
  data?: unknown;
  caption?: unknown;
}):
  | {
      ok: true;
      mimeType: AllowedPhotoMime;
      normalizedBase64: string;
      caption: string;
    }
  | { ok: false; error: string } {
  const mimeType = input.mimeType;
  if (
    typeof mimeType !== "string" ||
    !ALLOWED_PHOTO_MIMES.has(mimeType as AllowedPhotoMime)
  ) {
    return {
      ok: false,
      error: "Only JPEG, PNG, and WebP images are supported.",
    };
  }

  if (typeof input.data !== "string" || !input.data.trim()) {
    return { ok: false, error: "Image data is required." };
  }

  const rawBase64 = input.data.replace(/^data:[^;]+;base64,/, "").trim();
  const buf = Buffer.from(rawBase64, "base64");

  if (buf.length === 0) {
    return { ok: false, error: "Image data could not be decoded." };
  }

  if (buf.length > MAX_PHOTO_BYTES) {
    return {
      ok: false,
      error: "Image exceeds the 1 MB limit after compression.",
    };
  }

  if (!matchesMagicBytes(mimeType as AllowedPhotoMime, buf)) {
    return {
      ok: false,
      error: "Image file signature does not match its declared type.",
    };
  }

  return {
    ok: true,
    mimeType: mimeType as AllowedPhotoMime,
    normalizedBase64: buf.toString("base64"),
    caption: sanitizeText(input.caption, 160),
  };
}
