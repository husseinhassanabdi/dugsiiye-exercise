import type { z } from "zod";
import {
  analysisResponseSchema,
  barcodeLookupResponseSchema,
} from "@/app/lib/validations";

export type ProductAnalysisResult = z.infer<typeof analysisResponseSchema>;
export type BarcodeLookupResult = z.infer<typeof barcodeLookupResponseSchema>;