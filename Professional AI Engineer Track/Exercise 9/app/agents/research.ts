import type { ProductOffer } from "@/app/types/product";
import {
  beginAgent,
  completeAgentTask,
  failAgent,
  finishAgent,
  updateAgentReport,
} from "@/app/lib/agent-state";
import { errorMessage } from "@/app/lib/utils";
import { searchShoppingOffers } from "@/app/lib/serper";
import { verifyProductPrices } from "@/app/lib/price-verification";
import { updateAgent } from "@/app/lib/job-store";

export async function runResearch(jobId: string, query: string): Promise<ProductOffer[]> {
  await beginAgent(jobId, "research", "Searching and verifying real retailer product listings.");
  try {
    const search = await searchShoppingOffers(query);
    const { searches } = search;
    const failedSearches = searches.filter(({ status }) => status === "failed");
    await completeAgentTask(
      jobId,
      "research",
      "Search shopping and retailer listings",
      `${searches.length - failedSearches.length} of ${searches.length} Serper searches completed.`,
      `Serper discovered ${search.offers.length} direct listings${failedSearches.length > 0 ? `; ${failedSearches.length} search${failedSearches.length === 1 ? "" : "es"} failed and are recorded in the report.` : "."}`,
    );
    await updateAgent(jobId, "research", (agent) => ({
      ...agent,
      activity: `Verifying retailer-page price data for ${search.offers.length} listings.`,
    }));
    const offers = await verifyProductPrices(search.offers);
    const verifiedCount = offers.filter(({ priceStatus }) => priceStatus === "verified").length;
    const snippetCount = offers.filter(({ priceStatus }) => priceStatus === "snippet").length;
    const conflictCount = offers.filter(({ priceStatus }) => priceStatus === "conflict").length;
    const unavailableCount = offers.filter(({ priceStatus }) => priceStatus === "unavailable").length;
    await updateAgentReport(jobId, "research", {
      kind: "research",
      searches,
      offers,
    });
    await completeAgentTask(
      jobId,
      "research",
      "Verify prices on retailer product pages",
      "Checked retailer product-page structured price data without inventing values when extraction was unavailable.",
      `${verifiedCount} page-verified, ${snippetCount} snippet-reported, ${conflictCount} conflicting, ${unavailableCount} unavailable.`,
    );
    await completeAgentTask(
      jobId,
      "research",
      "Collect store, price, and shipping details",
      "Extracted product, store, price, currency, and available shipping data.",
    );
    await completeAgentTask(
      jobId,
      "research",
      "Validate offer links",
      "Kept only direct retailer-hosted product pages; excluded search engines and homepages.",
    );
    await finishAgent(
      jobId,
      "research",
      `Collected ${offers.length} real listing${offers.length === 1 ? "" : "s"}; verified ${verifiedCount} prices from retailer pages.`,
      failedSearches.length > 0
        ? [`${failedSearches.length} of ${searches.length} searches failed; remaining searches completed.`]
        : [],
    );
    return offers;
  } catch (error) {
    const message = errorMessage(error);
    await failAgent(jobId, "research", message);
    throw error;
  }
}