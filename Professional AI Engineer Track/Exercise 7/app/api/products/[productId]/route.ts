import { NextResponse } from "next/server";
import {
  errorResponse,
  handleApiError,
  parseRequestBody,
  successResponse,
} from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { idSchema, productUpdateSchema } from "@/app/lib/validations";

type RouteContext = { params: Promise<{ productId: string }> };

async function getProductId(context: RouteContext) {
  const { productId } = await context.params;
  const result = idSchema.safeParse(productId);
  return result.success ? result.data : null;
}

export async function GET(_request: Request, context: RouteContext) {
  const productId = await getProductId(context);
  if (!productId) return errorResponse(400, "INVALID_ID", "The product ID is invalid.");

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { category: true },
    });
    if (!product) return errorResponse(404, "NOT_FOUND", "The product was not found.");
    return successResponse(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const productId = await getProductId(context);
  if (!productId) return errorResponse(400, "INVALID_ID", "The product ID is invalid.");

  const parsed = await parseRequestBody(request, productUpdateSchema);
  if (!parsed.success) return parsed.response;

  try {
    if (parsed.data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: parsed.data.categoryId },
        select: { id: true },
      });
      if (!category) {
        return errorResponse(404, "CATEGORY_NOT_FOUND", "The category was not found.");
      }
    }

    const product = await prisma.product.update({
      where: { id: productId },
      data: parsed.data,
      include: { category: true },
    });
    return successResponse(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const productId = await getProductId(context);
  if (!productId) return errorResponse(400, "INVALID_ID", "The product ID is invalid.");

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, scans: { select: { id: true }, take: 1 } },
    });
    if (!product) return errorResponse(404, "NOT_FOUND", "The product was not found.");
    if (product.scans.length > 0) {
      return NextResponse.json(
        {
          error: {
            code: "PRODUCT_HAS_HISTORY",
            message: "Products with scan history cannot be deleted.",
          },
        },
        { status: 409 },
      );
    }

    await prisma.product.delete({ where: { id: productId } });
    return successResponse({ id: productId, deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
