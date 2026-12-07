import { Buffer } from "node:buffer";
import { createWorker } from "tesseract.js";

export class OcrError extends Error {
  constructor() {
    super("Packaging text could not be extracted from these images.");
    this.name = "OcrError";
  }
}

export async function recognizePackagingText(images: Uint8Array[]) {
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;

  try {
    worker = await createWorker("eng");
    const text: string[] = [];
    for (const image of images) {
      const result = await worker.recognize(Buffer.from(image));
      const recognized = result.data.text.trim();
      if (recognized) text.push(recognized);
    }

    return text.join("\n").slice(0, 20000);
  } catch {
    throw new OcrError();
  } finally {
    if (worker) await worker.terminate();
  }
}