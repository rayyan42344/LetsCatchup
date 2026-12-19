import { api } from "./api";

/**
 * Shrinks a photo on the phone (longest side 1280 px, JPEG ~0.8) before upload, to save data and storage.
 * `fill` paints a background first, so a see-through PNG (like a card design) doesn't turn black as a JPEG.
 */
export async function compressImage(file: File, maxSide = 1280, quality = 0.8, fill?: string): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that photo"))), "image/jpeg", quality),
  );
}

export async function uploadPhoto(file: File | Blob) {
  const blob = file instanceof File ? await compressImage(file) : file;
  const r = await api<{ key: string }>("/media", { raw: blob, contentType: "image/jpeg" });
  return r.key;
}
