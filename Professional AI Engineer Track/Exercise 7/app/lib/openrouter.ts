export const DEFAULT_OPENROUTER_MODEL = "qwen/qwen3.7-flash";
export const OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;

type OpenRouterContent =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    >;

type OpenRouterMessage = {
  role: "user" | "assistant" | "system";
  content: OpenRouterContent;
};

type OpenRouterResponse = {
  choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  error?: { message?: string };
};

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "OpenRouterError";
  }
}

export async function requestOpenRouter(
  messages: OpenRouterMessage[],
  options: { jsonMode?: boolean } = {},
) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new OpenRouterError("OpenRouter is not configured.", 503);
  }

  let response: Response;
  try {
    response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://productiq.app",
        "X-Title": "ProductIQ",
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages,
        temperature: 0.1,
        ...(options.jsonMode === false ? {} : { response_format: { type: "json_object" } }),
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new OpenRouterError("The analysis service timed out. Please try again.", 504);
    }
    throw new OpenRouterError("The analysis service could not be reached.", 502);
  }

  if (!response.ok) {
    throw new OpenRouterError(
      response.status === 429
        ? "The analysis service is busy. Please try again shortly."
        : "The analysis service could not complete this request.",
      response.status,
    );
  }

  let payload: OpenRouterResponse;
  try {
    payload = (await response.json()) as OpenRouterResponse;
  } catch {
    throw new OpenRouterError("The analysis service returned an invalid response.", 502);
  }
  const content = payload.choices?.[0]?.message?.content;
  const text =
    typeof content === "string"
      ? content
      : content?.filter((part) => part.type === "text").map((part) => part.text ?? "").join("");

  if (!text?.trim()) {
    throw new OpenRouterError("The analysis service returned an empty response.", 502);
  }

  return text;
}