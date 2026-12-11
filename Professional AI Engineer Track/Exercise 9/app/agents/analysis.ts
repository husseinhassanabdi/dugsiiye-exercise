import type { ProductOffer } from "@/app/types/product";
import { classifyMatchingOffers } from "@/app/lib/ai";
import {
  beginAgent,
  completeAgentTask,
  failAgent,
  finishAgent,
  updateAgentReport,
} from "@/app/lib/agent-state";
import { errorMessage } from "@/app/lib/utils";

const ignoredRequestTerms = new Set([
  "a",
  "an",
  "and",
  "cheapest",
  "find",
  "for",
  "get",
  "i",
  "me",
  "of",
  "please",
  "the",
  "to",
]);

const variantTerms = new Set(["air", "fe", "flip", "fold", "lite", "max", "mini", "plus", "pro", "se", "ultra"]);

function requestTerms(query: string): string[] {
  return [...new Set(
    query
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter((term) => !ignoredRequestTerms.has(term) && (term.length > 1 || /\d/.test(term))) ?? [],
  )];
}

function rejectionReason(query: string, title: string): string | null {
  const terms = requestTerms(query);
  if (terms.length === 0) return null;
  const normalizedTitle = title.toLowerCase();
  const compactTitle = normalizedTitle.replace(/[^a-z0-9]/g, "");
  const queryTokens = query.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const titleTokens = new Set(normalizedTitle.match(/[a-z0-9]+/g) ?? []);
  const missingVariants = [...new Set(queryTokens.filter((term) => variantTerms.has(term)))]
    .filter((term) => !titleTokens.has(term));
  if (missingVariants.length > 0) {
    return `Requested product variant${missingVariants.length > 1 ? "s" : ""} not found in listing title: ${missingVariants.join(", ")}.`;
  }
  const numericTerms = terms.filter((term) => /\d/.test(term));
  const matchesTerm = (term: string) =>
    normalizedTitle.includes(term) || compactTitle.includes(term.replace(/[^a-z0-9]/g, ""));
  const missingNumbers = numericTerms.filter((term) => !matchesTerm(term));
  if (missingNumbers.length > 0) {
    return `Requested model/specification term${missingNumbers.length > 1 ? "s" : ""} not found in listing title: ${missingNumbers.join(", ")}.`;
  }
  const matches = terms.filter(matchesTerm).length;
  if (matches < Math.ceil(terms.length * 0.6)) {
    return `Only ${matches} of ${terms.length} identifying request terms matched the listing title.`;
  }
  return null;
}

function deduplicate(offers: ProductOffer[]): {
  unique: ProductOffer[];
  duplicates: Array<{ removed: ProductOffer; retained: ProductOffer }>;
} {
  const seen = new Map<string, ProductOffer>();
  const unique: ProductOffer[] = [];
  const duplicates: Array<{ removed: ProductOffer; retained: ProductOffer }> = [];
  for (const offer of offers) {
    const parsedUrl = new URL(offer.url);
    parsedUrl.hostname = parsedUrl.hostname.replace(/^www\./i, "").toLowerCase();
    parsedUrl.hash = "";
    for (const key of [...parsedUrl.searchParams.keys()]) {
      if (/^(?:utm_|gclid|dclid|fbclid|msclkid|ref_|ref$|tag$|campaign|source)$/i.test(key)) {
        parsedUrl.searchParams.delete(key);
      }
    }
    parsedUrl.searchParams.sort();
    const normalizedUrl = parsedUrl.toString().replace(/\/$/, "");
    const retained = seen.get(normalizedUrl);
    if (retained) {
      duplicates.push({ removed: offer, retained });
    } else {
      seen.set(normalizedUrl, offer);
      unique.push(offer);
    }
  }
  return { unique, duplicates };
}

export async function runAnalysis(
  jobId: string,
  query: string,
  offers: ProductOffer[],
): Promise<ProductOffer[]> {
  await beginAgent(jobId, "analysis", "Checking offer relevance and data quality.");
  try {
    const modelDecision = await classifyMatchingOffers(query, offers);
    const aiMatches = modelDecision ? new Set(modelDecision.matchingIndexes) : null;
    const rejectedOffers: Array<{ offer: ProductOffer; reason: string }> = [];
    const relevant = offers.filter((offer, index) => {
      const ruleReason = rejectionReason(query, offer.title);
      if (ruleReason) {
        rejectedOffers.push({ offer, reason: ruleReason });
        return false;
      }
      if (aiMatches !== null && !aiMatches.has(index)) {
        rejectedOffers.push({
          offer,
          reason: `Excluded by AI relevance screening: ${modelDecision?.rationale ?? "the model did not mark it as a match."}`,
        });
        return false;
      }
      return true;
    });
    await completeAgentTask(
      jobId,
      "analysis",
      "Check product relevance",
      modelDecision
        ? "Applied AI relevance screening and conservative product-attribute checks."
        : "Applied conservative product-term and numeric-attribute checks (no AI key configured).",
      `${relevant.length} of ${offers.length} listings matched the request.`,
    );
    const { unique, duplicates } = deduplicate(relevant);
    await completeAgentTask(
      jobId,
      "analysis",
      "Remove duplicate listings",
      "Normalized product URLs and removed duplicate offers.",
      `Removed ${relevant.length - unique.length} duplicate listing${relevant.length - unique.length === 1 ? "" : "s"}.`,
    );
    const missingInformation = unique.flatMap((offer) => {
      const fields: string[] = [];
      if (offer.priceStatus === "snippet") fields.push("retailer-page price verification (search snippet only)");
      if (offer.priceStatus === "conflict") fields.push("price verification (conflicting values)");
      if (offer.priceStatus === "unavailable") fields.push("price");
      if (offer.priceStatus === "verified" && offer.currency === null) fields.push("currency");
      if (offer.shipping === null) fields.push("shipping");
      return fields.length > 0 ? [{ offer, fields }] : [];
    });
    const incomplete = unique.filter((offer) => offer.priceStatus !== "verified" || offer.currency === null).length;
    await completeAgentTask(
      jobId,
      "analysis",
      "Flag missing information",
      "Retained real listings and identified unverified, conflicting, or unavailable price data.",
      `${incomplete} listing${incomplete === 1 ? "" : "s"} have an unverified price or missing currency.`,
    );
    await updateAgentReport(jobId, "analysis", {
      kind: "analysis",
      method: modelDecision
        ? "AI relevance screening followed by required numeric and term-overlap checks."
        : "Conservative required-number and identifying-term overlap checks.",
      matchedOffers: unique,
      rejectedOffers,
      duplicates,
      missingInformation,
    });
    await finishAgent(
      jobId,
      "analysis",
      `Validated ${unique.length} relevant, unique offer${unique.length === 1 ? "" : "s"}.`,
      modelDecision ? [modelDecision.rationale] : [],
    );
    return unique;
  } catch (error) {
    const message = errorMessage(error);
    await failAgent(jobId, "analysis", message);
    throw error;
  }
}