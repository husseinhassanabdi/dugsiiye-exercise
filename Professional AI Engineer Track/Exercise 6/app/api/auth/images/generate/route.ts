
import { NextResponse } from "next/server";
import { db } from "@/app/DB/drizzle";
import { generatedImages } from "@/app/DB/schema";
import { getSession } from "@/app/lib/get-session";
import { generateImage } from "@/app/lib/image-generator";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    // Verify logged-in user
    const session = await getSession();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Read prompt
    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json(
        { error: "Please provide an image prompt" },
        { status: 400 }
      );
    }

    // Generate image using OpenRouter
    const generated = await generateImage(prompt.trim());

    // Save image information in Neon
    const [savedImage] = await db
      .insert(generatedImages)
      .values({
        userId: session.user.id,
        prompt: generated.prompt,
        imageUrl: generated.imageUrl,
        model: generated.model,
      })
      .returning();

    return NextResponse.json({
      success: true,
      image: savedImage,
    });
  } catch (error) {
    console.error("Image generation error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Image generation failed",
      },
      { status: 500 }
    );
  }
}
