import type { ProductOffer } from "@/app/types/product";

interface ModelMatchResponse {
  matchingIndexes: number[];
  rationale: string;
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

async function requestModel(systemPrompt: string, userPayload: unknown): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured on the server.");

  const baseUrl = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(userPayload) },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const mediaType = contentType.split(";", 1)[0].trim().toLowerCase();
  const isJson = mediaType === "application/json" || mediaType.endsWith("+json");

  if (!response.ok) {
    const detail =
      response.status === 429
        ? "The configured AI provider rate limit was reached."
        : `The configured AI provider returned HTTP ${response.status}.`;
    throw new Error(detail);
  }

  if (!isJson) {
    throw new Error(
      `The configured AI provider returned ${mediaType || "no content type"} instead of JSON (HTTP ${response.status}).`,
    );
  }

  let data: unknown;
  try {
    data = JSON.parse(await response.text());
  } catch {
    throw new Error(`The configured AI provider returned invalid JSON (HTTP ${response.status}).`);
  }
  if (typeof data !== "object" || data === null || !("choices" in data)) {
    throw new Error("The AI provider returned an invalid response.");
  }
  const choices = data.choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
    throw new Error("The AI provider returned no analysis result.");
  }
  const message = (choices[0] as { message?: { content?: unknown } }).message;
  if (typeof message?.content !== "string") {
    throw new Error("The AI provider response did not contain text.");
  }
  return message.content;
}

function parseModelJson(content: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("The AI provider returned malformed JSON.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("The AI provider returned an invalid JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export async function generateSearchQuery(request: string): Promise<string> {
  if (!isAiConfigured()) return request;
  const parsed = parseModelJson(
    await requestModel(
      "Create a concise web search query for the user's product request. Do not add product details, variants, or specifications that are absent from the request. Return JSON with a searchQuery string.",
      { request },
    ),
  );
  const searchQuery = parsed.searchQuery;
  if (typeof searchQuery !== "string" || searchQuery.trim().length < 2 || searchQuery.trim().length > 200) {
    throw new Error("The AI provider returned an invalid research query.");
  }
  const originalTerms = new Set<string>(request.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const proposedTerms: string[] = searchQuery.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  if (proposedTerms.some((term) => !originalTerms.has(term))) {
    throw new Error("The AI provider added product terms that were not present in the request.");
  }
  const requiredModelTerms = [...originalTerms].filter((term) => /\d/.test(term));
  if (requiredModelTerms.some((term) => !proposedTerms.includes(term))) {
    throw new Error("The AI provider removed a product model or version number from the research query.");
  }
  return searchQuery.trim();
}

export async function classifyMatchingOffers(
  query: string,
  offers: ProductOffer[],
): Promise<ModelMatchResponse | null> {
  if (!isAiConfigured()) return null;
  const parsed = parseModelJson(
    await requestModel(
      "You are a conservative product-offer relevance analyst. Only accept offers that clearly match the requested product. Do not infer missing specifications. Return JSON with matchingIndexes (zero-based integer indexes from the supplied list) and rationale (short string).",
      {
        request: query,
        offers: offers.map(({ title, store }) => ({ title, store })),
      },
    ),
  );
  if (!("matchingIndexes" in parsed)) {
    throw new Error("The AI provider response is missing matchingIndexes.");
  }
  const indexes = parsed.matchingIndexes;
  if (
    !Array.isArray(indexes) ||
    !indexes.every((index) => Number.isInteger(index) && index >= 0 && index < offers.length)
  ) {
    throw new Error("The AI provider returned invalid offer indexes.");
  }
  const validatedIndexes = indexes.filter(
    (index): index is number => typeof index === "number" && Number.isInteger(index),
  );
  const rationale =
    typeof parsed.rationale === "string"
      ? parsed.rationale
      : "Offers were screened for request relevance.";
  return { matchingIndexes: [...new Set(validatedIndexes)], rationale };
}