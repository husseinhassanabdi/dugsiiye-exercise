import type { ProductOffer } from "@/app/types/product";
import { supportedRetailerNameForProductUrl } from "@/app/lib/serper";

interface PagePrice {
  amount: number;
  currency: string | null;
  text: string;
}

const maxPageBytes = 2 * 1024 * 1024;
const pageTimeoutMs = 8_000;
const ignoredTitleTokens = new Set(["a", "an", "and", "for", "from", "new", "of", "on", "the", "with"]);

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, "\u00a0")
    .replace(/&pound;/gi, "£")
    .replace(/&euro;/gi, "€")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function currencyCode(value: unknown, rawPrice: string): string | null {
  if (typeof value === "string" && /^[A-Z]{3}$/.test(value.trim())) return value.trim();
  const text = rawPrice.toUpperCase();
  if (text.includes("USD") || text.includes("US$")) return "USD";
  if (text.includes("CAD") || text.includes("C$")) return "CAD";
  if (text.includes("AUD") || text.includes("A$")) return "AUD";
  if (text.includes("GBP") || text.includes("£")) return "GBP";
  if (text.includes("EUR") || text.includes("€")) return "EUR";
  if (text.includes("JPY") || text.includes("¥")) return "JPY";
  if (text.includes("INR") || text.includes("₹")) return "INR";
  if (text.includes("$")) return "$";
  return text.match(/\b[A-Z]{3}\b/)?.[0] ?? null;
}

function parseAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const normalizedValue = value.replace(/(?<=\d)[\s\u00a0](?=\d{3}(?:\D|$))/g, "");
  const matches = normalizedValue.match(/[0-9][0-9.,]*/g);
  if (!matches || matches.length !== 1) return null;
  let numeric = matches[0];
  const lastComma = numeric.lastIndexOf(",");
  const lastDot = numeric.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const groupingSeparator = decimalSeparator === "," ? "." : ",";
    numeric = numeric.replaceAll(groupingSeparator, "");
    if (decimalSeparator === ",") numeric = numeric.replace(",", ".");
  } else if (lastComma >= 0) {
    const decimals = numeric.length - lastComma - 1;
    numeric = decimals > 0 && decimals <= 2
      ? numeric.replace(",", ".")
      : numeric.replaceAll(",", "");
  }
  const amount = Number(numeric);
  return Number.isFinite(amount) ? amount : null;
}

function attributes(tag: string): Record<string, string> {
  const result: Record<string, string> = {};
  const attributePattern = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  for (const match of tag.matchAll(attributePattern)) {
    result[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  return result;
}

function addCandidate(
  candidates: PagePrice[],
  rawPrice: unknown,
  rawCurrency: unknown,
): void {
  const rawText = typeof rawPrice === "string" || typeof rawPrice === "number"
    ? String(rawPrice).trim()
    : "";
  const amount = parseAmount(rawPrice);
  if (amount === null || !rawText) return;
  candidates.push({
    amount,
    currency: currencyCode(rawCurrency, rawText),
    text: rawText,
  });
}

function listingTitleMatches(pageTitle: string, expectedTitle: string): boolean {
  const expectedTokens = [...new Set(
    expectedTitle.toLowerCase().match(/[a-z0-9]+/g)?.filter((token) => !ignoredTitleTokens.has(token)) ?? [],
  )];
  const pageTokens = new Set(pageTitle.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  if (expectedTokens.length === 0) return false;
  const requiredNumbers = expectedTokens.filter((token) => /\d/.test(token));
  if (requiredNumbers.some((token) => !pageTokens.has(token))) return false;
  const matched = expectedTokens.filter((token) => pageTokens.has(token)).length;
  return matched >= Math.ceil(expectedTokens.length * 0.7);
}

function collectStructuredPrices(
  value: unknown,
  candidates: PagePrice[],
  expectedTitle: string,
  depth = 0,
  productMatched = false,
): void {
  if (depth > 20 || value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectStructuredPrices(item, candidates, expectedTitle, depth + 1, productMatched);
    return;
  }

  const object = value as Record<string, unknown>;
  const typeValue = object["@type"];
  const types = Array.isArray(typeValue) ? typeValue : [typeValue];
  const typeNames = types
    .filter((type): type is string => typeof type === "string")
    .map((type) => (type.split("/").at(-1) ?? type).toLowerCase());
  const isProduct = typeNames.includes("product") || typeNames.includes("productgroup");
  if (isProduct && typeof object.name === "string" && !listingTitleMatches(object.name, expectedTitle)) return;
  const matchesCurrentProduct = productMatched || (isProduct && typeof object.name === "string");
  if (matchesCurrentProduct && (typeNames.includes("offer") || typeNames.includes("product"))) {
    addCandidate(candidates, object.price, object.priceCurrency);
  }
  for (const child of Object.values(object)) {
    collectStructuredPrices(child, candidates, expectedTitle, depth + 1, matchesCurrentProduct);
  }
}

function extractPagePrices(html: string, expectedTitle: string): PagePrice[] {
  const candidates: PagePrice[] = [];
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      collectStructuredPrices(JSON.parse(decodeEntities(match[1])), candidates, expectedTitle);
    } catch {
      continue;
    }
  }

  const tags = html.match(/<(?:meta|span|div)\b[^>]*>/gi) ?? [];
  const metadata = tags.map(attributes);
  const pageCurrency = metadata
    .find((attrs) => /(?:product:price:currency|og:price:currency|pricecurrency)/i.test(
      `${attrs.property ?? ""} ${attrs.name ?? ""} ${attrs.itemprop ?? ""}`,
    ))
    ?.content;
  for (const attrs of metadata) {
    const key = `${attrs.property ?? ""} ${attrs.name ?? ""} ${attrs.itemprop ?? ""}`.toLowerCase();
    const isPrice = attrs.itemprop?.toLowerCase() === "price" ||
      /(?:product:price:amount|og:price:amount)/i.test(key);
    if (isPrice) addCandidate(candidates, attrs.content ?? attrs.value, pageCurrency);
  }

  const microdataPattern = /<(span|div|data)\b([^>]*\bitemprop=["']price["'][^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const match of html.matchAll(microdataPattern)) {
    const attrs = attributes(match[0].slice(0, match[0].indexOf(">") + 1));
    const raw = attrs.content ?? attrs.value ?? decodeEntities(match[3].replace(/<[^>]*>/g, "")).trim();
    addCandidate(candidates, raw, pageCurrency);
  }

  const amazonPriceBlocks = [
    "corePriceDisplay_desktop_feature_div",
    "corePriceDisplay_mobile_feature_div",
    "corePrice_feature_div",
    "apex_offerDisplay_desktop",
    "apex_dp_offer_display",
    "apex_offerDisplay_single_desktop",
    "apex",
    "priceblock_dealprice",
    "priceblock_ourprice",
  ];
  for (const blockId of amazonPriceBlocks) {
    const block = elementById(html, blockId);
    if (!block) continue;
    const priceElements = [...block.matchAll(/<span\b[^>]*\bclass=["'][^"']*\ba-price\b[^"']*["'][^>]*>/gi)];
    const currentPriceElements = priceElements.filter((match) =>
      /priceToPay|apex-pricetopay-value|reinventPricePriceToPayMargin/i.test(match[0]),
    );
    const selectedElements = currentPriceElements.length > 0 ? currentPriceElements : priceElements;
    for (const match of selectedElements) {
      if (match.index === undefined) continue;
      const priceElement = elementAt(block, "span", match.index);
      const visiblePrice = priceElement?.match(/<span\b[^>]*\bclass=["'][^"']*\ba-offscreen\b[^>]*>([\s\S]*?)<\/span>/i)?.[1];
      if (visiblePrice) addCandidate(candidates, decodeEntities(visiblePrice.replace(/<[^>]*>/g, "")).trim(), pageCurrency);
    }
    if (selectedElements.length > 0) break;
  }

  const amazonPriceData = new Map<string, string>();
  const amazonDataTags = html.match(/<(?:input|meta|span|div)\b[^>]*>/gi) ?? [];
  for (const tag of amazonDataTags) {
    const attrs = attributes(tag);
    if (typeof attrs.id === "string" && attrs.id.startsWith("items[0.base][customerVisiblePrice][")) {
      amazonPriceData.set(attrs.id, attrs.value ?? attrs.content ?? "");
    }
  }
  const amazonDisplayPrice = amazonPriceData.get("items[0.base][customerVisiblePrice][displayString]");
  const amazonAmount = amazonPriceData.get("items[0.base][customerVisiblePrice][amount]");
  const amazonCurrency = amazonPriceData.get("items[0.base][customerVisiblePrice][currencyCode]");
  if (amazonDisplayPrice) {
    addCandidate(candidates, amazonDisplayPrice, amazonCurrency);
  } else if (amazonAmount) {
    addCandidate(candidates, amazonAmount, amazonCurrency);
  }

  return candidates;
}

function elementById(html: string, id: string): string | null {
  const openingTag = new RegExp(`<([a-z][\\w:-]*)\\b(?=[^>]*\\bid=["']${id}["'])[^>]*>`, "i").exec(html);
  if (!openingTag) return null;
  return elementAt(html, openingTag[1], openingTag.index);
}

function elementAt(html: string, tagName: string, openingIndex: number): string | null {
  const tagPattern = new RegExp(`<\\/?${tagName}\\b[^>]*>`, "gi");
  tagPattern.lastIndex = openingIndex;
  let depth = 0;
  for (const match of html.matchAll(tagPattern)) {
    if (match.index === undefined) continue;
    const isClosing = /^<\//.test(match[0]);
    depth += isClosing ? -1 : 1;
    if (depth === 0) return html.slice(openingIndex, match.index + match[0].length);
  }
  return null;
}

function comparableCurrencies(a: string | null, b: string | null): boolean {
  return a === null || b === null || a === b;
}

function uniquePagePrices(candidates: PagePrice[]): PagePrice[] {
  const unique: PagePrice[] = [];
  for (const candidate of candidates) {
    const match = unique.find((existing) =>
      existing.amount === candidate.amount &&
      comparableCurrencies(existing.currency, candidate.currency),
    );
    if (match) {
      if (!match.currency && candidate.currency) match.currency = candidate.currency;
      if (candidate.text.length > match.text.length) match.text = candidate.text;
    } else {
      unique.push({ ...candidate });
    }
  }
  return unique;
}

async function readLimitedBody(response: Response): Promise<string | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let byteLength = 0;
  let html = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = maxPageBytes - byteLength;
    if (value.byteLength > remaining) {
      if (remaining > 0) html += decoder.decode(value.subarray(0, remaining), { stream: true });
      await reader.cancel();
      return html + decoder.decode();
    }
    byteLength += value.byteLength;
    html += decoder.decode(value, { stream: true });
  }
  return html + decoder.decode();
}

async function fetchProductPage(url: string, store: string): Promise<string | null> {
  const initialUrl = new URL(url);
  const host = initialUrl.hostname;
  let currentUrl = initialUrl;
  for (let redirectCount = 0; redirectCount <= 2; redirectCount += 1) {
    if (supportedRetailerNameForProductUrl(currentUrl.toString()) !== store) {
      console.warn("[PriceVerification] Refused a redirect outside the retailer product domain.", {
        store,
        host: currentUrl.hostname,
      });
      return null;
    }
    try {
      const response = await fetch(currentUrl, {
        method: "GET",
        headers: { Accept: "text/html,application/xhtml+xml" },
        redirect: "manual",
        signal: AbortSignal.timeout(pageTimeoutMs),
        cache: "no-store",
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || redirectCount === 2) return null;
        currentUrl = new URL(location, currentUrl);
        continue;
      }
      if (!response.ok) {
        console.warn("[PriceVerification] Retailer product page was inaccessible.", {
          store,
          host,
          status: response.status,
        });
        return null;
      }
      const contentType = response.headers.get("content-type");
      if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) return null;
      const html = await readLimitedBody(response);
      return html;
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown retrieval error.";
      console.warn("[PriceVerification] Retailer product page could not be retrieved.", {
        store,
        host,
        error: detail,
      });
      return null;
    }
  }
  return null;
}

function fallbackStatus(offer: ProductOffer): ProductOffer["priceStatus"] {
  if (offer.snippetPriceAmbiguous) return "conflict";
  return offer.snippetPrice !== null || offer.snippetPriceText !== null ? "snippet" : "unavailable";
}

function applyPageEvidence(offer: ProductOffer, prices: PagePrice[]): ProductOffer {
  const uniquePrices = uniquePagePrices(prices);
  if (uniquePrices.length === 0) {
    return {
      ...offer,
      priceStatus: fallbackStatus(offer),
      price: null,
      priceText: offer.snippetPriceAmbiguous ? null : offer.snippetPriceText,
      currency: null,
      pagePrice: null,
      pagePriceText: null,
      pageCurrency: null,
      total: null,
    };
  }

  if (uniquePrices.length > 1) {
    return {
      ...offer,
      priceStatus: "conflict",
      price: null,
      priceText: null,
      currency: null,
      pagePrice: null,
      pagePriceText: uniquePrices.map(({ text }) => text).join(" / "),
      pageCurrency: null,
      total: null,
    };
  }

  const pagePrice = uniquePrices[0];
  const snippetConflicts =
    offer.snippetPriceAmbiguous ||
    (offer.snippetPrice !== null &&
      (offer.snippetPrice !== pagePrice.amount ||
        !comparableCurrencies(offer.snippetCurrency, pagePrice.currency)));
  if (snippetConflicts) {
    return {
      ...offer,
      priceStatus: "conflict",
      price: null,
      priceText: null,
      currency: null,
      pagePrice: pagePrice.amount,
      pagePriceText: pagePrice.text,
      pageCurrency: pagePrice.currency,
      total: null,
    };
  }

  return {
    ...offer,
    priceStatus: "verified",
    price: pagePrice.amount,
    priceText: pagePrice.text,
    currency: pagePrice.currency,
    pagePrice: pagePrice.amount,
    pagePriceText: pagePrice.text,
    pageCurrency: pagePrice.currency,
    total: null,
  };
}

export async function verifyProductPrice(offer: ProductOffer): Promise<ProductOffer> {
  const store = supportedRetailerNameForProductUrl(offer.url);
  if (!store) {
    return {
      ...offer,
      priceStatus: fallbackStatus(offer),
      price: null,
      currency: null,
      total: null,
    };
  }

  const html = await fetchProductPage(offer.url, store);
  if (!html) {
    return {
      ...offer,
      priceStatus: fallbackStatus(offer),
      price: null,
      currency: null,
      total: null,
    };
  }
  return applyPageEvidence(offer, extractPagePrices(html, offer.title));
}

export async function verifyProductPrices(offers: ProductOffer[]): Promise<ProductOffer[]> {
  const results: ProductOffer[] = new Array(offers.length);
  let nextIndex = 0;
  const worker = async (): Promise<void> => {
    while (true) {
      const index = nextIndex++;
      if (index >= offers.length) return;
      results[index] = await verifyProductPrice(offers[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, offers.length) }, worker));
  return results;
}
