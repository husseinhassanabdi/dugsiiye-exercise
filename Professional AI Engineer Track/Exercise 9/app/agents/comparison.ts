import type { ComparedOffer, ProductOffer } from "@/app/types/product";
import {
  beginAgent,
  completeAgentTask,
  failAgent,
  finishAgent,
  updateAgentReport,
} from "@/app/lib/agent-state";
import { errorMessage } from "@/app/lib/utils";

function totalCost(offer: ProductOffer): number | null {
  if (
    offer.priceStatus !== "verified" ||
    offer.price === null ||
    offer.shipping === null ||
    offer.currency === null ||
    (!offer.shippingIsFree && offer.shippingCurrency !== offer.currency)
  ) {
    return null;
  }
  return offer.price + offer.shipping;
}

function offerOrder(a: ProductOffer, b: ProductOffer): number {
  return a.store.localeCompare(b.store) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

export async function runComparison(
  jobId: string,
  offers: ProductOffer[],
): Promise<{ offers: ComparedOffer[]; cheapestOfferIds: string[]; summary: string }> {
  await beginAgent(jobId, "comparison", "Comparing validated listings across currencies and shipping costs.");
  try {
    const offersByCurrency = new Map<string, ProductOffer[]>();
    for (const offer of offers) {
      if (offer.priceStatus !== "verified" || !offer.currency || offer.price === null) continue;
      const group = offersByCurrency.get(offer.currency) ?? [];
      group.push(offer);
      offersByCurrency.set(offer.currency, group);
    }

    const basisByCurrency = [...offersByCurrency].map(([currency, group]) => ({
      currency,
      basis: group.every((offer) => totalCost(offer) !== null)
        ? "total" as const
        : "product price" as const,
    }));
    const basisForCurrency = new Map(basisByCurrency.map(({ currency, basis }) => [currency, basis]));
    const comparisonAmount = (offer: ProductOffer): number | null => {
      if (offer.priceStatus !== "verified" || !offer.currency || offer.price === null) return null;
      return basisForCurrency.get(offer.currency) === "total" ? totalCost(offer) : offer.price;
    };
    const lowestByCurrency = new Map<string, number>();
    for (const offer of offers) {
      if (!offer.currency) continue;
      const amount = comparisonAmount(offer);
      if (amount === null) continue;
      const lowest = lowestByCurrency.get(offer.currency);
      if (lowest === undefined || amount < lowest) lowestByCurrency.set(offer.currency, amount);
    }
    const cheapestOfferIds = offers
      .filter((offer) => {
        const amount = comparisonAmount(offer);
        return amount !== null && offer.currency !== null && lowestByCurrency.get(offer.currency) === amount;
      })
      .map((offer) => offer.id);

    const withTotals = offers.map((offer) => ({ offer, total: totalCost(offer) }));
    const sorted = [...withTotals].sort((a, b) => {
      if (a.offer.currency !== b.offer.currency) {
        if (a.offer.currency === null) return 1;
        if (b.offer.currency === null) return -1;
        return a.offer.currency.localeCompare(b.offer.currency);
      }
      const aAmount = comparisonAmount(a.offer);
      const bAmount = comparisonAmount(b.offer);
      if (aAmount === null) return bAmount === null ? offerOrder(a.offer, b.offer) : 1;
      if (bAmount === null) return -1;
      return aAmount - bAmount || offerOrder(a.offer, b.offer);
    });

    const compared: ComparedOffer[] = sorted.map(({ offer, total }) => {
      const lowest = offer.currency ? lowestByCurrency.get(offer.currency) : undefined;
      const amount = comparisonAmount(offer);
      return {
        ...offer,
        total,
        priceDifference: lowest !== undefined && amount !== null ? amount - lowest : null,
        priceDifferenceBasis: offer.currency ? basisForCurrency.get(offer.currency) ?? null : null,
      };
    });

    const rankedByCurrency = [...offersByCurrency].map(([currency, group]) => {
      const basis = basisForCurrency.get(currency) ?? "product price";
      const lowestAmount = lowestByCurrency.get(currency);
      const lowestOffer = [...group].sort((a, b) => {
        const difference = (comparisonAmount(a) ?? Number.POSITIVE_INFINITY) -
          (comparisonAmount(b) ?? Number.POSITIVE_INFINITY);
        return difference || offerOrder(a, b);
      })[0];
      if (lowestAmount === undefined || !lowestOffer) return `${currency}: no comparable prices were available.`;

      const money = `${currency} ${lowestAmount.toFixed(2)}`;
      const cheapest = `${lowestOffer.title} at ${lowestOffer.store} (${money})`;
      if (basis === "product price") {
        return `${currency}: lowest listed product price is ${cheapest}; shipping is missing or not comparable for at least one listing, so delivered totals cannot be reliably ranked and shipping was not treated as free.`;
      }

      const productPriceOrder = [...group]
        .sort((a, b) => (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY) || offerOrder(a, b))
        .map(({ id }) => id);
      const totalOrder = [...group]
        .sort((a, b) => (totalCost(a) ?? Number.POSITIVE_INFINITY) - (totalCost(b) ?? Number.POSITIVE_INFINITY) || offerOrder(a, b))
        .map(({ id }) => id);
      const shippingChangedOrder = productPriceOrder.some((id, index) => id !== totalOrder[index]);
      return `${currency}: lowest delivered total is ${cheapest}; shipping ${shippingChangedOrder ? "changes" : "does not change"} the product-price order.`;
    });

    const summary = compared.length === 0
      ? "No offers with verified prices and known currencies were available for comparison. Snippet-only, conflicting, unavailable, or currency-unknown offers are retained at the end and are not ranked."
      : basisByCurrency.length > 1
        ? `Only verified prices are ranked within each currency; no global cheapest offer is claimed without currency conversion. ${rankedByCurrency.join(" ")} Snippet-only, conflicting, unavailable, or currency-unknown offers are retained at the end and are not ranked.`
        : `${rankedByCurrency[0] ?? "No comparable offers were found."} Snippet-only, conflicting, unavailable, or currency-unknown offers are retained at the end and are not ranked.`;

    await completeAgentTask(
      jobId,
      "comparison",
      "Calculate comparable delivered totals",
      "Added shipping only when its amount and currency are known (or shipping is explicitly free).",
      `${withTotals.filter(({ total }) => total !== null).length} of ${offers.length} offers have a calculable total.`,
    );
    await completeAgentTask(
      jobId,
      "comparison",
      "Rank offers and calculate price differences",
      "Ranked verified prices within each currency by delivered total only when shipping is known for every offer; otherwise ranked by product price. Unverified prices are not compared.",
      `${cheapestOfferIds.length} lowest offer${cheapestOfferIds.length === 1 ? "" : "s"} identified across ${basisByCurrency.length} comparable currency group${basisByCurrency.length === 1 ? "" : "s"}.`,
    );
    await completeAgentTask(
      jobId,
      "comparison",
      "Explain ranking and shipping impact",
      "Reported each currency's comparison basis, cheapest offer, shipping impact, and cases that cannot be fairly compared.",
      summary,
    );
    await updateAgentReport(jobId, "comparison", {
      kind: "comparison",
      basisByCurrency,
      offers: compared,
      cheapestOfferIds,
      summary,
    });
    await finishAgent(jobId, "comparison", summary);
    return { offers: compared, cheapestOfferIds, summary };
  } catch (error) {
    const message = errorMessage(error);
    await failAgent(jobId, "comparison", message);
    throw error;
  }
}
