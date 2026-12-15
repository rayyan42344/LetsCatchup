import { api, ApiError } from "./api";
import { parseCard } from "./cardParse";
import { compressImage } from "./image";

/** Everything the app fills in from a card. Empty strings for what isn't on it. */
export interface CardRead {
  name: string;
  title: string;
  business: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  instagram: string;
  address: string;
  other: string;
}

export const emptyCard = (): CardRead => ({ name: "", title: "", business: "", phone: "", whatsapp: "", email: "", website: "", instagram: "", address: "", other: "" });

/**
 * Reads a photo of a paper card, in any language or mix of languages.
 * Online it asks the server (an AI model reads the card; the photo isn't kept). If that can't be reached,
 * it falls back to reading English and Arabic on the phone itself.
 */
export async function readCard(image: File, onStage?: (stage: "reading" | "on-phone") => void): Promise<CardRead> {
  onStage?.("reading");
  try {
    const small = await compressImage(image, 1600, 0.85);
    const r = await api<{ fields: CardRead }>("/cards/read", { raw: small, contentType: "image/jpeg" });
    return { ...emptyCard(), ...r.fields };
  } catch (e) {
    // A refusal for the photo itself (wrong type, too big, too many reads) is the answer; anything else falls back.
    if (e instanceof ApiError && [400, 413, 415, 429].includes(e.status)) throw e;
  }
  onStage?.("on-phone");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["eng", "ara"], 1);
  try {
    const { data } = await worker.recognize(image);
    return { ...emptyCard(), ...parseCard(data.text) };
  } finally {
    await worker.terminate();
  }
}
