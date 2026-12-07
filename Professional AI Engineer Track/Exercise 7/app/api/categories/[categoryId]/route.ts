import {
  errorResponse,
  handleApiError,
  parseRequestBody,
  successResponse,
} from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { categoryUpdateSchema, idSchema } from "@/app/lib/validations";

type RouteContext = { params: Promise<{ categoryId: string }> };

async function getCategoryId(context: RouteContext) {
  const { categoryId } = await context.params;
  const result = idSchema.safeParse(categoryId);
  return result.success ? result.data : null;
}

export async function GET(_request: Request, context: RouteContext) {
  const categoryId = await getCategoryId(context);
  if (!categoryId) return errorResponse(400, "INVALID_ID", "The category ID is invalid.");

  try {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      include: { _count: { select: { products: true } } },
    });
    if (!category) return errorResponse(404, "NOT_FOUND", "The category was not found.");
    return successResponse(category);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const categoryId = await getCategoryId(context);
  if (!categoryId) return errorResponse(400, "INVALID_ID", "The category ID is invalid.");

  const parsed = await parseRequestBody(request, categoryUpdateSchema);
  if (!parsed.success) return parsed.response;

  try {
    const duplicate = await prisma.category.findFirst({
      where: {
        id: { not: categoryId },
        OR: [
          ...(parsed.data.name
            ? [{ name: { equals: parsed.data.name, mode: "insensitive" as const } }]
            : []),
          ...(parsed.data.slug ? [{ slug: parsed.data.slug }] : []),
        ],
      },
      select: { id: true },
    });
    if (duplicate) {
      return errorResponse(409, "CATEGORY_EXISTS", "A category with this name or slug already exists.");
    }

    const category = await prisma.category.update({
      where: { id: categoryId },
      data: parsed.data,
    });
    return successResponse(category);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const categoryId = await getCategoryId(context);
  if (!categoryId) return errorResponse(400, "INVALID_ID", "The category ID is invalid.");

  try {
    await prisma.category.delete({ where: { id: categoryId } });
    return successResponse({ id: categoryId, deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
