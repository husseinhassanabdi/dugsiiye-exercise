import {
  errorResponse,
  handleApiError,
  invalidRequest,
  parseRequestBody,
  successResponse,
} from "@/app/lib/api-response";
import { getDefaultCategoryGuide } from "@/app/lib/category-guides";
import { CloudinaryError, isCloudinaryConfigured, uploadProductImage } from "@/app/lib/cloudinary";
import { prisma } from "@/app/lib/prisma";
import { barcodeLookupSchema, productImageSchema } from "@/app/lib/validations";
import { normalizeProductCode } from "@/app/lib/scanners/barcode";
import { findOrCreateCategory } from "@/app/lib/services/product-service";
import { z } from "zod";

const openFoodFactsResponseSchema = z
  .object({
    status: z.number().optional(),
    product: z
      .object({
        product_name: z.string().optional(),
        generic_name: z.string().optional(),
        brands: z.string().optional(),
        categories: z.string().optional(),
        quantity: z.string().optional(),
        packaging: z.string().optional(),
        ingredients_text: z.string().optional(),
        allergens: z.string().optional(),
        traces: z.string().optional(),
        nutriments: z.record(z.string(), z.unknown()).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

function firstValue(value: string | undefined) {
  return value?.split(",").map((part) => part.trim()).find(Boolean) ?? null;
}

function nutritionSummary(nutriments: Record<string, unknown> | undefined) {
  if (!nutriments) return null;
  const keys: Array<[string, string]> = [
    ["energy-kcal_100g", "Energy per 100 g (kcal)"],
    ["fat_100g", "Fat per 100 g"],
    ["saturated-fat_100g", "Saturated fat per 100 g"],
    ["carbohydrates_100g", "Carbohydrates per 100 g"],
    ["sugars_100g", "Sugars per 100 g"],
    ["proteins_100g", "Protein per 100 g"],
    ["salt_100g", "Salt per 100 g"],
  ];
  const lines = keys.flatMap(([key, label]) => {
    const value = nutriments[key];
    return typeof value === "number" || typeof value === "string"
      ? [`${label}: ${value}`]
      : [];
  });
  return lines.length ? lines.join("\n") : null;
}

export async function POST(request: Request) {
  let codeInput: string;
  let scanImage: File | null = null;
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return errorResponse(400, "INVALID_FORM", "The request must use multipart form data.");
    }
    const parsedCode = barcodeLookupSchema.safeParse({ code: formData.get("code") });
    if (!parsedCode.success) return invalidRequest(parsedCode.error);
    codeInput = parsedCode.data.code;

    const imageValue = formData.get("image");
    if (imageValue !== null) {
      const parsedImage = productImageSchema.safeParse(imageValue);
      if (!parsedImage.success) return invalidRequest(parsedImage.error);
      scanImage = parsedImage.data;
    }
  } else {
    const parsed = await parseRequestBody(request, barcodeLookupSchema);
    if (!parsed.success) return parsed.response;
    codeInput = parsed.data.code;
  }

  const code = normalizeProductCode(codeInput);
  if (!code) {
    return successResponse({
      found: false,
      code: codeInput,
      message: "This code is not an Open Food Facts product barcode. Continue with image analysis.",
    });
  }

  let response: Response;
  try {
    response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,generic_name,brands,categories,quantity,packaging,ingredients_text,allergens,traces,nutriments`,
      {
        headers: { "User-Agent": "ProductIQ/1.0 (product identification)" },
        signal: AbortSignal.timeout(10000),
      },
    );
  } catch {
    return errorResponse(502, "LOOKUP_UNAVAILABLE", "Open Food Facts could not be reached. Try again or use image analysis.");
  }

  if (!response.ok) {
  const errorBody = await response.text().catch(() => "");

  console.error("Open Food Facts lookup failed:", {
    status: response.status,
    statusText: response.statusText,
    body: errorBody,
  });

  if (response.status === 404) {
    return successResponse({
      found: false,
      code,
      message: "Product not found. Continue with AI image analysis.",
    });
  }

  return errorResponse(
    502,
    "LOOKUP_UNAVAILABLE",
    "Open Food Facts could not complete this lookup.",
  );
}

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    return errorResponse(502, "LOOKUP_INVALID_RESPONSE", "Open Food Facts returned an unreadable response.");
  }
  const payload = openFoodFactsResponseSchema.safeParse(responseBody);
  if (!payload.success) {
    return errorResponse(502, "LOOKUP_INVALID_RESPONSE", "Open Food Facts returned an unreadable response.");
  }

  const offProduct = payload.data.product;
  const name = offProduct?.product_name?.trim().slice(0, 200);
  if (payload.data.status !== 1 || !offProduct || !name) {
    return successResponse({
      found: false,
      code,
      message: "No product was found for this code. Continue with image-based identification.",
    });
  }

  const brand = firstValue(offProduct.brands);
  const ingredients = offProduct.ingredients_text?.trim() || null;
  const allergens = offProduct.allergens?.trim() || null;
  const traces = offProduct.traces?.trim() || null;
  const nutrition = nutritionSummary(offProduct.nutriments);
  const overview = offProduct.generic_name?.trim() || null;
  const packagingInfo = [offProduct.quantity, offProduct.packaging].filter(Boolean).join(" · ") || null;
  const specifications = offProduct.quantity?.trim() || null;

  try {
    const foodCategory = getDefaultCategoryGuide("Food & Beverages");
    if (!foodCategory) {
      return errorResponse(500, "CATEGORY_UNAVAILABLE", "The food product category is unavailable.");
    }
    let imageUrls: string[] = [];
    if (scanImage) {
      if (!isCloudinaryConfigured()) {
        return errorResponse(
          503,
          "IMAGE_STORAGE_UNAVAILABLE",
          "Product image storage is not configured.",
        );
      }
      imageUrls = [
        await uploadProductImage(
          new Uint8Array(await scanImage.arrayBuffer()),
          scanImage.type,
        ),
      ];
    }

    const saved = await prisma.$transaction(async (transaction) => {
      const categoryId = await findOrCreateCategory(
        transaction,
        foodCategory.name,
        foodCategory.description,
      );

      const product = await transaction.product.upsert({
        where: { barcode: code },
        create: {
          name,
          brand,
          purpose: overview,
          barcode: code,
          description: overview,
          categoryId,
        },
        update: {
          name,
          ...(brand ? { brand } : {}),
          ...(overview ? { purpose: overview } : {}),
          ...(overview ? { description: overview } : {}),
          ...(categoryId ? { categoryId } : {}),
        },
        include: {
          category: { select: { id: true, name: true, slug: true, description: true } },
        },
      });

      const scan = await transaction.productScan.create({
        data: {
          productId: product.id,
          imageUrls,
          extractedText: ingredients,
        },
      });
      const analysis = await transaction.productAnalysis.create({
        data: {
          scanId: scan.id,
          overview,
          packagingInfo,
          ingredients,
          allergens,
          warnings: traces ? `May contain traces of: ${traces}` : null,
          nutritionalInfo: nutrition,
          specifications,
          uncertaintyNotes: "Product details were imported from Open Food Facts and may be incomplete.",
        },
      });

      return { product, scan, analysis };
    });

    return successResponse({ found: true, code, result: saved });
  } catch (error) {
    if (error instanceof CloudinaryError) {
      return errorResponse(503, "IMAGE_STORAGE_FAILED", error.message);
    }
    return handleApiError(error);
  }
}