import { createHash } from "node:crypto";
import { z } from "zod";

export class CloudinaryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CloudinaryError";
  }
}

const cloudinaryUploadSchema = z.object({
  secure_url: z.url().refine((value) => new URL(value).protocol === "https:"),
  public_id: z.string(),
});

const cloudinaryErrorSchema = z.object({
  error: z.object({ message: z.string().optional() }).optional(),
});

function uploadErrorMessage(status: number, providerMessage?: string) {
  const message = providerMessage?.toLowerCase() ?? "";

  if (message.includes("missing permissions") && message.includes("create")) {
    return "Cloudinary denied this upload because the configured API key lacks permission to create assets. Verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET belong to the same account, and that the key allows image uploads.";
  }
  if (message.includes("invalid signature")) {
    return "Cloudinary rejected the upload signature. Verify the Cloudinary credentials and server clock.";
  }
  if (message.includes("invalid cloud name")) {
    return "Cloudinary rejected the configured cloud name. Verify CLOUDINARY_CLOUD_NAME matches the account used by the API key.";
  }
  if (message.includes("invalid api key") || message.includes("unknown api key")) {
    return "Cloudinary rejected the API key. Verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET belong to the same account.";
  }
  if (
    message.includes("upload preset") &&
    (message.includes("required") || message.includes("must be specified"))
  ) {
    return "Cloudinary expected an upload preset. Verify the signed-upload credentials and account configuration.";
  }
  if (message.includes("file size") || message.includes("too large")) {
    return "The image exceeds Cloudinary's upload size limit. Choose a smaller image.";
  }
  if (
    message.includes("unsupported image") ||
    message.includes("invalid image file") ||
    message.includes("unsupported file format")
  ) {
    return "Cloudinary could not recognize this image. Upload a valid JPEG, PNG, or WebP file.";
  }
  if (status === 429) {
    return "Cloudinary is rate limiting uploads. Please wait a moment and try again.";
  }
  if (status >= 500) {
    return "Cloudinary is temporarily unavailable. Please try again.";
  }
  if (status === 401 || status === 403) {
    return "Cloudinary rejected the upload credentials or permissions. Verify the configured account and image-upload permissions.";
  }

  return `Cloudinary rejected the upload (HTTP ${status}). Verify the account configuration and image-upload settings.`;
}

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
}

export async function uploadProductImage(bytes: Uint8Array, mimeType: string) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new CloudinaryError("Image storage is not configured.");
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = "productiq";
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");
  const body = new FormData();
  const filename =
    mimeType === "image/jpeg"
      ? "product-image.jpg"
      : mimeType === "image/png"
        ? "product-image.png"
        : "product-image.webp";
  body.append("file", new Blob([Uint8Array.from(bytes)], { type: mimeType }), filename);
  body.append("api_key", apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("signature", signature);

  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new CloudinaryError("Image storage upload timed out. Try a smaller image or retry later.");
    }
    throw new CloudinaryError("Image storage could not be reached.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new CloudinaryError(uploadErrorMessage(response.status));
    }
    throw new CloudinaryError("Image storage returned an invalid response.");
  }

  if (!response.ok) {
    const cloudinaryError = cloudinaryErrorSchema.safeParse(payload);
    throw new CloudinaryError(
      uploadErrorMessage(
        response.status,
        cloudinaryError.success ? cloudinaryError.data.error?.message : undefined,
      ),
    );
  }

  const result = cloudinaryUploadSchema.safeParse(payload);
  if (!result.success) {
    throw new CloudinaryError("Image storage returned an invalid response.");
  }

  return result.data.secure_url;
}