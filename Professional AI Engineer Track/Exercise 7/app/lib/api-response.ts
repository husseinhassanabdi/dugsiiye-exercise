import { NextResponse } from "next/server";
import { z } from "zod";

export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: Array<{ path: string; message: string }>,
) {
  return NextResponse.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status },
  );
}

export function invalidRequest(error: z.ZodError) {
  return errorResponse(
    400,
    "INVALID_REQUEST",
    "The request data is invalid.",
    error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  );
}

export function handleApiError(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    if (error.code === "P2002") {
      return errorResponse(409, "CONFLICT", "A record with these values already exists.");
    }

    if (error.code === "P2025") {
      return errorResponse(404, "NOT_FOUND", "The requested record was not found.");
    }

    if (error.code === "P2003") {
      return errorResponse(409, "RELATION_CONFLICT", "The requested change conflicts with related records.");
    }
  }

  console.error("API request failed.");
  return errorResponse(500, "INTERNAL_ERROR", "An unexpected error occurred.");
}

export async function parseRequestBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<
  | { success: true; data: z.infer<T> }
  | { success: false; response: NextResponse }
> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return {
      success: false,
      response: errorResponse(400, "INVALID_JSON", "The request body must be valid JSON."),
    };
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    return { success: false, response: invalidRequest(result.error) };
  }

  return { success: true, data: result.data };
}
