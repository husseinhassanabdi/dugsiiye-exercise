import { useState } from "react";
import { z } from "zod";
import { analysisResponseSchema } from "@/app/lib/validations";
import type { ProductAnalysisResult } from "@/app/types/product";

const apiErrorSchema = z.object({
  error: z.object({ message: z.string() }),
});

export function useProductUpload() {
  const [result, setResult] = useState<ProductAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyzeImages(files: File[], productHint: string) {
    setIsAnalyzing(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    files.forEach((file) => formData.append("images", file));
    formData.set("productHint", productHint);

    try {
      const response = await fetch("/api/analyze", { method: "POST", body: formData });
      const body: unknown = await response.json();

      if (!response.ok) {
        const apiError = apiErrorSchema.safeParse(body);
        throw new Error(
          apiError.success
            ? apiError.data.error.message
            : "Product analysis failed. Please try again.",
        );
      }

      const parsed = analysisResponseSchema.safeParse(
        body && typeof body === "object" && "data" in body ? body.data : null,
      );
      if (!parsed.success) {
        throw new Error("The server returned an invalid product analysis.");
      }

      setResult(parsed.data);
      return parsed.data;
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Product analysis failed. Please try again.";
      setError(message);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  }

  return { result, isAnalyzing, error, analyzeImages, setResult, setError };
}