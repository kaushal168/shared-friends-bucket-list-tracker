export interface CompressedPhoto {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64Data: string;
  previewUrl: string;
}

const MAX_DIMENSION = 1200;
const TARGET_MAX_BYTES = 220 * 1024; // ~220 KB max per compressed memory photo for fast loads

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image"));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      const idx = res.indexOf(",");
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error("Could not read compressed blob"));
    reader.readAsDataURL(blob);
  });
}

export async function compressImageFile(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas is unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const preferredTypes: Array<"image/webp" | "image/jpeg"> = [
      "image/webp",
      "image/jpeg",
    ];
    const qualities = [0.82, 0.72, 0.62, 0.5];

    let chosenBlob: Blob | null = null;
    let chosenMime: "image/webp" | "image/jpeg" = "image/jpeg";

    for (const mime of preferredTypes) {
      for (const q of qualities) {
        const blob = await canvasToBlob(canvas, mime, q);
        if (!blob || blob.type !== mime) {
          break; // Browser doesn't support encoding this mime type
        }
        chosenBlob = blob;
        chosenMime = mime;
        if (blob.size <= TARGET_MAX_BYTES) {
          break;
        }
      }
      if (chosenBlob && chosenBlob.size <= TARGET_MAX_BYTES) {
        break;
      }
    }

    if (!chosenBlob) {
      throw new Error("Image compression failed.");
    }

    if (chosenBlob.size > 950 * 1024) {
      throw new Error("Image is still too large after compression.");
    }

    const base64Data = await blobToBase64(chosenBlob);
    const previewUrl = URL.createObjectURL(chosenBlob);

    return {
      mimeType: chosenMime,
      base64Data,
      previewUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
