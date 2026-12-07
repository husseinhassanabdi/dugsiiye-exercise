import { errorResponse, handleApiError, successResponse } from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { idSchema } from "@/app/lib/validations";

type RouteContext = { params: Promise<{ scanId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { scanId } = await context.params;
  const result = idSchema.safeParse(scanId);
  if (!result.success) return errorResponse(400, "INVALID_ID", "The scan ID is invalid.");

  try {
    const scan = await prisma.productScan.findUnique({
      where: { id: result.data },
      include: {
        product: { include: { category: true } },
        analysis: true,
      },
    });
    if (!scan) return errorResponse(404, "NOT_FOUND", "The scan was not found.");
    return successResponse(scan);
  } catch (error) {
    return handleApiError(error);
  }
}
