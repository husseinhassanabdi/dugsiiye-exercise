import { errorResponse, handleApiError, invalidRequest, successResponse } from "@/app/lib/api-response";
import { CloudinaryError, uploadProductImage } from "@/app/lib/cloudinary";
import { productImageSchema } from "@/app/lib/validations";

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(400, "INVALID_FORM", "The request must use multipart form data.");
  }

  const parsed = productImageSchema.safeParse(formData.get("image"));
  if (!parsed.success) return invalidRequest(parsed.error);

  try {
    const imageUrl = await uploadProductImage(
      new Uint8Array(await parsed.data.arrayBuffer()),
      parsed.data.type,
    );
    return successResponse({ imageUrl }, 201);
  } catch (error) {
    if (error instanceof CloudinaryError) {
      return errorResponse(503, "IMAGE_STORAGE_FAILED", error.message);
    }
    return handleApiError(error);
  }
}