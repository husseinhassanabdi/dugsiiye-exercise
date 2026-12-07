import { errorResponse, handleApiError, successResponse } from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { idSchema } from "@/app/lib/validations";

type RouteContext = { params: Promise<{ conversationId: string }> };

async function getConversationId(context: RouteContext) {
  const { conversationId } = await context.params;
  const result = idSchema.safeParse(conversationId);
  return result.success ? result.data : null;
}

export async function GET(_request: Request, context: RouteContext) {
  const conversationId = await getConversationId(context);
  if (!conversationId) return errorResponse(400, "INVALID_ID", "The conversation ID is invalid.");

  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        product: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        messages: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      },
    });
    if (!conversation) return errorResponse(404, "NOT_FOUND", "The conversation was not found.");
    return successResponse(conversation);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const conversationId = await getConversationId(context);
  if (!conversationId) return errorResponse(400, "INVALID_ID", "The conversation ID is invalid.");

  try {
    await prisma.conversation.delete({ where: { id: conversationId } });
    return successResponse({ id: conversationId, deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
