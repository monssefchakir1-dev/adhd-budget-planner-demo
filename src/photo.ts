const MAX_DATA_URL = 180_000;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) reject(new Error("empty"));
      else resolve(result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("read"));
    reader.readAsDataURL(file);
  });
}

/** Shrink phone photos before storing so localStorage / React don't freeze. */
export async function compressAvatar(file: File, maxSize = 256, quality = 0.72): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(bitmap, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length > MAX_DATA_URL) {
        return canvas.toDataURL("image/jpeg", 0.55);
      }
      return dataUrl;
    } finally {
      bitmap.close();
    }
  } catch {
    if (file.size > 350_000) throw new Error("too-large");
    const raw = await readAsDataUrl(file);
    if (raw.length > MAX_DATA_URL) throw new Error("too-large");
    return raw;
  }
}

/** Drop oversized legacy avatars that freeze the app on load. */
export function sanitizePhoto(photo: string | undefined): string {
  if (!photo || typeof photo !== "string") return "";
  if (photo.length > MAX_DATA_URL) return "";
  return photo;
}
