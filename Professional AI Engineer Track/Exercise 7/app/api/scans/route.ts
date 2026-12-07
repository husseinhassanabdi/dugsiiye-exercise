import { errorResponse, handleApiError, parseRequestBody, successResponse } from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { idSchema, scanCreateSchema } from "@/app/lib/validations";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productIdParam = searchParams.get("productId");
  let productId: string | undefined;

  if (productIdParam) {
    const result = idSchema.safeParse(productIdParam);
    if (!result.success) return errorResponse(400, "INVALID_ID", "The product ID is invalid.");
    productId = result.data;
  }

  try {
    if (productId) {
      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { id: true },
      });
      if (!product) return errorResponse(404, "PRODUCT_NOT_FOUND", "The product was not found.");
    }

    const scans = await prisma.productScan.findMany({
      where: productId ? { productId } : undefined,
      include: {
        product: { select: { id: true, name: true, brand: true } },
        analysis: true,
      },
      orderBy: { scannedAt: "desc" },
    });
    return successResponse(scans);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const parsed = await parseRequestBody(request, scanCreateSchema);
  if (!parsed.success) return parsed.response;

  try {
    const product = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      select: { id: true },
    });
    if (!product) return errorResponse(404, "PRODUCT_NOT_FOUND", "The product was not found.");

    const scan = await prisma.productScan.create({
      data: parsed.data,
      include: { product: { select: { id: true, name: true, brand: true } } },
    });
    return successResponse(scan, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
