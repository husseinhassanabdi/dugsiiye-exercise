// const API_URL = "https://gen.pollinations.ai";

// const IMAGE_MODEL = "black-forest-labs/flux.1-schnell";

// export async function generateImage(prompt: string) {
//   const apiKey = process.env.IMAGE_GENERATION_API_KEY;

//   if (!apiKey) {
//     throw new Error("IMAGE_GENERATION_API_KEY is missing");
//   }

//   if (!prompt.trim()) {
//     throw new Error("Please enter an image description");
//   }

//   const imageUrl = new URL(
//     `${API_URL}/image/${encodeURIComponent(prompt)}`
//   );

//   imageUrl.searchParams.set("model", IMAGE_MODEL);
//   imageUrl.searchParams.set("width", "1024");
//   imageUrl.searchParams.set("height", "1024");
//   imageUrl.searchParams.set("nologo", "true");

//   const response = await fetch(imageUrl.toString(), {
//     method: "GET",
//     headers: {
//       Authorization: `Bearer ${apiKey}`,
//     },
//     cache: "no-store",
//   });

//   if (!response.ok) {
//     const errorText = await response.text();

//     throw new Error(
//       `Image generation failed (${response.status}): ${errorText}`
//     );
//   }

//   const imageBuffer = Buffer.from(
//     await response.arrayBuffer()
//   );

//   return {
//     imageBuffer,
//     contentType:
//       response.headers.get("content-type") || "image/jpeg",
//     model: IMAGE_MODEL,
//     prompt,
//   };
// }


const IMAGE_MODEL = "recraft/recraft-v4.1-flash-v2";

export async function generateImage(prompt: string) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is missing");
  }

  if (!prompt.trim()) {
    throw new Error("Please enter an image description");
  }

  const response = await fetch(
    "https://openrouter.ai/api/v1/images",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt: prompt.trim(),
        n: 1,
        aspect_ratio: "1:1",
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error?.message || "OpenRouter image generation failed"
    );
  }

  const base64 = result.data?.[0]?.b64_json;

  if (!base64) {
    throw new Error("OpenRouter returned no image");
  }

  return {
    imageUrl: `data:image/png;base64,${base64}`,
    model: IMAGE_MODEL,
    prompt: prompt.trim(),
  };
}