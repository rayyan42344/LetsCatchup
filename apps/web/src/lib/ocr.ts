import { parseCard, type CardFields } from "./cardParse";

/**
 * F11: reads a photo of a paper card in the browser, in English and Arabic.
 * Tesseract and its language files load only the first time someone scans a paper card.
 */
export async function readCard(image: Blob, onProgress?: (share: number) => void): Promise<{ fields: CardFields; text: string }> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["eng", "ara"], 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(image);
    return { fields: parseCard(data.text), text: data.text };
  } finally {
    await worker.terminate();
  }
}
