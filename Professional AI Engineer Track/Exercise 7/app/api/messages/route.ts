import { errorResponse, handleApiError, parseRequestBody, successResponse } from "@/app/lib/api-response";
import { prisma } from "@/app/lib/prisma";
import { idSchema, messageCreateSchema } from "@/app/lib/validations";

export async function GET(request: Request) {
  const conversationIdParam = new URL(request.url).searchParams.get("conversationId");
  const result = idSchema.safeParse(conversationIdParam);
  if (!result.success) {
    return errorResponse(400, "INVALID_ID", "A valid conversationId query parameter is required.");
  }

  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id: result.data },
      select: { id: true },
    });
    if (!conversation) return errorResponse(404, "CONVERSATION_NOT_FOUND", "The conversation was not found.");

    const messages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return successResponse(messages);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const parsed = await parseRequestBody(request, messageCreateSchema);
  if (!parsed.success) return parsed.response;

  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id: parsed.data.conversationId },
      select: { id: true },
    });
    if (!conversation) return errorResponse(404, "CONVERSATION_NOT_FOUND", "The conversation was not found.");

    const [message] = await prisma.$transaction([
      prisma.message.create({ data: parsed.data }),
      prisma.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() },
        select: { id: true },
      }),
    ]);
    return successResponse(message, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
