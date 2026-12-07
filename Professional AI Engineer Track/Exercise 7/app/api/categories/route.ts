import {
  errorResponse,
  handleApiError,
  parseRequestBody,
  successResponse,
} from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { categoryCreateSchema } from "@/app/lib/validations";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: { name: "asc" },
    });
    return successResponse(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const parsed = await parseRequestBody(request, categoryCreateSchema);
  if (!parsed.success) return parsed.response;

  try {
    const duplicate = await prisma.category.findFirst({
      where: {
        OR: [
          { name: { equals: parsed.data.name, mode: "insensitive" } },
          { slug: parsed.data.slug },
        ],
      },
      select: { id: true },
    });
    if (duplicate) {
      return errorResponse(409, "CATEGORY_EXISTS", "A category with this name or slug already exists.");
    }

    const category = await prisma.category.create({ data: parsed.data });
    return successResponse(category, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
