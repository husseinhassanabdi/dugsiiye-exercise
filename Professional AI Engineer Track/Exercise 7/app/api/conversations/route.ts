import { errorResponse, handleApiError, parseRequestBody, successResponse } from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { conversationCreateSchema, idSchema } from "@/app/lib/validations";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productIdParam = searchParams.get("productId");
  const categoryIdParam = searchParams.get("categoryId");

  if (productIdParam && categoryIdParam) {
    return errorResponse(400, "INVALID_FILTER", "Filter by either a product or a category, not both.");
  }

  const targetId = productIdParam ?? categoryIdParam;
  const targetIdResult = targetId ? idSchema.safeParse(targetId) : null;
  if (targetIdResult && !targetIdResult.success) {
    return errorResponse(400, "INVALID_ID", "The conversation scope ID is invalid.");
  }

  try {
    const conversations = await prisma.conversation.findMany({
      where: productIdParam
        ? { productId: targetIdResult?.success ? targetIdResult.data : undefined }
        : categoryIdParam
          ? { categoryId: targetIdResult?.success ? targetIdResult.data : undefined }
          : undefined,
      include: { _count: { select: { messages: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return successResponse(conversations);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const parsed = await parseRequestBody(request, conversationCreateSchema);
  if (!parsed.success) return parsed.response;

  try {
    if (parsed.data.productId) {
      const product = await prisma.product.findUnique({
        where: { id: parsed.data.productId },
        select: { id: true },
      });
      if (!product) return errorResponse(404, "PRODUCT_NOT_FOUND", "The product was not found.");
    }

    if (parsed.data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: parsed.data.categoryId },
        select: { id: true },
      });
      if (!category) return errorResponse(404, "CATEGORY_NOT_FOUND", "The category was not found.");
    }

    const conversation = await prisma.conversation.create({
      data: parsed.data,
      include: {
        product: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
      },
    });
    return successResponse(conversation, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
