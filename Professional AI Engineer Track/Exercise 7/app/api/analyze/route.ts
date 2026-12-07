import { errorResponse, handleApiError, invalidRequest, successResponse } from "@/app/lib/api-response";
import { analyzeProduct } from "@/app/lib/ai/analyze-product";
import { DEFAULT_CATEGORY_GUIDES } from "@/app/lib/category-guides";
import { CloudinaryError, isCloudinaryConfigured, uploadProductImage } from "@/app/lib/cloudinary";
import { OpenRouterError } from "@/app/lib/openrouter";
import { prisma } from "@/app/lib/prisma";
import { OcrError } from "@/app/lib/scanners/ocr";
import { findOrCreateCategory } from "@/app/lib/services/product-service";
import { productHintSchema, productImageSchema } from "@/app/lib/validations";

const maximumImages = 5;

function parseDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(400, "INVALID_FORM", "The request must use multipart form data.");
  }

  const imageValues = formData.getAll("images");
  if (imageValues.length < 1 || imageValues.length > maximumImages) {
    return errorResponse(400, "INVALID_IMAGES", "Upload between one and five product images.");
  }

  const imagesResult = productImageSchema.array().min(1).max(maximumImages).safeParse(imageValues);
  if (!imagesResult.success) return invalidRequest(imagesResult.error);

  const hintValue = formData.get("productHint") ?? "";
  if (typeof hintValue !== "string") {
    return errorResponse(400, "INVALID_HINT", "The product hint must be text.");
  }
  const hintResult = productHintSchema.safeParse(hintValue);
  if (!hintResult.success) return invalidRequest(hintResult.error);

  if (!process.env.OPENROUTER_API_KEY) {
    return errorResponse(503, "ANALYSIS_UNAVAILABLE", "Product analysis is not configured.");
  }
  if (!isCloudinaryConfigured()) {
    return errorResponse(503, "IMAGE_STORAGE_UNAVAILABLE", "Product image storage is not configured.");
  }

  const images = await Promise.all(
    imagesResult.data.map(async (file) => ({
      mimeType: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
    })),
  );

  try {
    const savedCategories = await prisma.category.findMany({
      select: { name: true, description: true },
      orderBy: { name: "asc" },
    });
    const categories = [...DEFAULT_CATEGORY_GUIDES];
    for (const savedCategory of savedCategories) {
      const existing = categories.find(
        (category) => category.name.toLowerCase() === savedCategory.name.toLowerCase(),
      );
      if (existing) {
        existing.description = savedCategory.description || existing.description;
      } else {
        categories.push({
          id: savedCategory.name,
          name: savedCategory.name,
          description: savedCategory.description || "A user-defined product category.",
        });
      }
    }

    const { product: identified, extractedText } = await analyzeProduct(
      images,
      hintResult.data || null,
      categories,
    );
    const productName = identified.name?.trim() || hintResult.data.trim();
    if (!productName) {
      return errorResponse(
        422,
        "PRODUCT_NOT_IDENTIFIED",
        "The product could not be identified from these images. Try a clearer label photo or enter its name.",
      );
    }

    const imageUrls = await Promise.all(
      images.map((image) => uploadProductImage(image.bytes, image.mimeType)),
    );
    const uncertaintyNotes = [...identified.uncertaintyNotes];
    if (!identified.name && hintResult.data) {
      uncertaintyNotes.push("Product name is based on the user-provided hint, not confirmed by the images.");
    }

    const saved = await prisma.$transaction(async (transaction) => {
      const selectedCategory = categories.find(
        (category) => category.name.toLowerCase() === identified.category?.toLowerCase(),
      );
      const categoryName =
        selectedCategory?.name ??
        categories.find((category) => category.name === "Other Products")?.name ??
        "Other Products";
      const categoryDescription = selectedCategory?.description ?? null;
      const categoryId = await findOrCreateCategory(
        transaction,
        categoryName,
        categoryDescription,
      );

      const existingProduct = await transaction.product.findFirst({
        where: { name: productName, brand: identified.brand },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });

      const product = existingProduct
        ? await transaction.product.update({
            where: { id: existingProduct.id },
            data: {
              ...(identified.brand ? { brand: identified.brand } : {}),
              ...(identified.manufacturer ? { manufacturer: identified.manufacturer } : {}),
              ...(identified.purpose ? { purpose: identified.purpose } : {}),
              ...(identified.description ? { description: identified.description } : {}),
              ...(categoryId ? { categoryId } : {}),
            },
            include: {
              category: { select: { id: true, name: true, slug: true, description: true } },
            },
          })
        : await transaction.product.create({
            data: {
              name: productName,
              brand: identified.brand,
              manufacturer: identified.manufacturer,
              purpose: identified.purpose,
              description: identified.description,
              categoryId,
            },
            include: {
              category: { select: { id: true, name: true, slug: true, description: true } },
            },
          });

      const scan = await transaction.productScan.create({
        data: {
          productId: product.id,
          imageUrls,
          extractedText: extractedText || null,
        },
      });
      const analysis = await transaction.productAnalysis.create({
        data: {
          scanId: scan.id,
          overview: identified.description,
          packagingInfo: identified.packagingInfo,
          ingredients: identified.ingredients,
          allergens: identified.allergens,
          warnings: identified.warnings,
          usageInstructions: identified.usageInstructions,
          storageInstructions: identified.storageInstructions,
          nutritionalInfo: identified.nutritionalInfo,
          materials: identified.materials,
          specifications: identified.specifications,
          manufacturingDate: parseDate(identified.manufacturingDate),
          expiryDate: parseDate(identified.expiryDate),
          shelfLifeInfo: identified.shelfLifeInfo,
          uncertaintyNotes: uncertaintyNotes.length ? uncertaintyNotes.join("\n") : null,
        },
      });

      return { product, scan, analysis };
    });

    return successResponse(saved, 201);
  } catch (error) {
    if (error instanceof OpenRouterError) {
      const status =
        error.status === 429 || error.status === 503 || error.status === 504
          ? error.status
          : 502;
      return errorResponse(status, "ANALYSIS_FAILED", error.message);
    }
    if (error instanceof CloudinaryError) {
      return errorResponse(503, "IMAGE_STORAGE_FAILED", error.message);
    }
    if (error instanceof OcrError) {
      return errorResponse(502, "OCR_FAILED", error.message);
    }
    return handleApiError(error);
  }
}