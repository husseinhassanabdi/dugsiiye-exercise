export {};
import { NextResponse } from "next/server";
import { handleApiError, parseRequestBody, successResponse } from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { productCreateSchema } from "@/app/lib/validations";

export async function GET() {
  try {
    const products = await prisma.product.findMany({
      include: { category: true },
      orderBy: { createdAt: "desc" },
    });
    return successResponse(products);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const parsed = await parseRequestBody(request, productCreateSchema);
  if (!parsed.success) return parsed.response;

  try {
    if (parsed.data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: parsed.data.categoryId },
        select: { id: true },
      });
      if (!category) {
        return NextResponse.json(
          { error: { code: "CATEGORY_NOT_FOUND", message: "The category was not found." } },
          { status: 404 },
        );
      }
    }

    const product = await prisma.product.create({
      data: parsed.data,
      include: { category: true },
    });
    return successResponse(product, 201);
  } catch (error) {
    return handleApiError(error);
  }
}