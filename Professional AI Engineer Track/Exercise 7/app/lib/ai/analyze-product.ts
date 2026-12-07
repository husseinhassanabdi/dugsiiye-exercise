import { identifyProduct } from "@/app/lib/ai/identify-product";
import type { CategoryGuide } from "@/app/lib/category-guides";
import { recognizePackagingText } from "@/app/lib/scanners/ocr";

export async function analyzeProduct(
  images: Array<{ mimeType: string; bytes: Uint8Array }>,
  productHint: string | null,
  categories: CategoryGuide[],
) {
  const extractedText = await recognizePackagingText(images.map((image) => image.bytes));
  const product = await identifyProduct(images, extractedText, productHint, categories);
  return { product, extractedText };
}