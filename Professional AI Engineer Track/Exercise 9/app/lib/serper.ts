import type { ProductOffer } from "@/app/types/product";
import type {
  SearchQueryRecord,
  SerperSearchResponse,
  SerperSearchResult,
  ShoppingSearchOutput,
} from "@/app/types/search";

interface Retailer {
  name: string;
  domains: string[];
}

const retailers: Retailer[] = [
  { name: "Amazon", domains: ["amazon.com", "amazon.co.uk", "amazon.ca", "amazon.de", "amazon.fr", "amazon.co.jp", "amazon.in", "amazon.com.au", "amazon.it", "amazon.es"] },
  { name: "eBay", domains: ["ebay.com", "ebay.co.uk", "ebay.ca", "ebay.com.au", "ebay.de", "ebay.fr", "ebay.it", "ebay.es"] },
  { name: "Alibaba", domains: ["alibaba.com"] },
  { name: "AliExpress", domains: ["aliexpress.com"] },
  { name: "Walmart", domains: ["walmart.com", "walmart.ca"] },
  { name: "Best Buy", domains: ["bestbuy.com", "bestbuy.ca"] },
  { name: "Target", domains: ["target.com"] },
  { name: "Costco", domains: ["costco.com", "costco.ca"] },
  { name: "Newegg", domains: ["newegg.com", "newegg.ca"] },
  { name: "B&H Photo", domains: ["bhphotovideo.com"] },
  { name: "Home Depot", domains: ["homedepot.com", "homedepot.ca"] },
  { name: "Lowe's", domains: ["lowes.com"] },
  { name: "Apple", domains: ["apple.com"] },
  { name: "Samsung", domains: ["samsung.com"] },
  { name: "Etsy", domains: ["etsy.com"] },
  { name: "Wayfair", domains: ["wayfair.com"] },
];

const blockedHosts = [
  "google.com",
  "googleusercontent.com",
  "bing.com",
  "yahoo.com",
  "duckduckgo.com",
  "search.brave.com",
  "yandex.com",
  "baidu.com",
  "facebook.com",
  "instagram.com",
  "pinterest.com",
  "youtube.com",
];

const blockedPath = /(?:^|\/)(?:search|s|results?|category|categories|collections|stores|browse|directory)(?:\/|$)/i;
const trackingParameter = /^(?:utm_.+|gclid|dclid|fbclid|msclkid|ref_|ref$|tag$|campaign|source)$/i;

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function parseAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const match = value.replace(/,/g, "").match(/-?\d+(?:\.\d{1,2})?/);
  if (!match) return null;
  const amount = Number(match[0]);
  return Number.isFinite(amount) ? amount : null;
}

function currencyCode(value: unknown, rawPrice: string | null): string | null {
  if (typeof value === "string" && /^[A-Z]{3}$/.test(value.trim())) return value.trim();
  if (!rawPrice) return null;
  const normalizedPrice = rawPrice.toUpperCase();
  if (normalizedPrice.includes("USD") || normalizedPrice.includes("US$")) return "USD";
  if (normalizedPrice.includes("CAD") || normalizedPrice.includes("C$")) return "CAD";
  if (normalizedPrice.includes("AUD") || normalizedPrice.includes("A$")) return "AUD";
  if (rawPrice.includes("$")) return "$";
  if (rawPrice.includes("€")) return "€";
  if (rawPrice.includes("£")) return "£";
  if (rawPrice.includes("¥")) return "¥";
  return rawPrice.match(/\b[A-Z]{3}\b/)?.[0] ?? null;
}

function snippetPriceEvidence(value: string | null): {
  text: string | null;
  amount: number | null;
  currency: string | null;
  ambiguous: boolean;
} {
  if (!value) return { text: null, amount: null, currency: null, ambiguous: false };
  const prices = value.match(/(?:US\s*\$|CA\$|A\$|USD|CAD|AUD|GBP|EUR|JPY|INR|[$€£¥₹])\s*\d[\d.,]*/gi) ?? [];
  if (prices.length === 0) return { text: null, amount: null, currency: null, ambiguous: false };
  if (prices.length > 1) {
    return { text: prices.join(" / "), amount: null, currency: null, ambiguous: true };
  }
  const priceText = prices[0]?.trim();
  if (!priceText) return { text: null, amount: null, currency: null, ambiguous: false };
  return {
    text: priceText,
    amount: parseAmount(priceText),
    currency: currencyCode(null, priceText),
    ambiguous: false,
  };
}

function shippingDetails(
  result: SerperSearchResult,
): { amount: number | null; currency: string | null; isFree: boolean; label: string | null } {
  const rawValue = result.shipping ?? result.delivery;
  if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
    return {
      amount: rawValue,
      currency: currencyCode(result.shippingCurrency, null),
      isFree: false,
      label: String(rawValue),
    };
  }
  const raw = text(rawValue);
  if (!raw) return { amount: null, currency: null, isFree: false, label: null };
  if (/free shipping|free delivery/i.test(raw)) return { amount: 0, currency: null, isFree: true, label: raw };
  const currency = currencyCode(result.shippingCurrency, raw);
  return {
    amount: currency ? parseAmount(raw) : null,
    currency,
    isFree: false,
    label: raw,
  };
}

function isDomainOrSubdomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function isBlockedHost(hostname: string): boolean {
  return blockedHosts.some((domain) => isDomainOrSubdomain(hostname, domain));
}

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function unwrapSearchRedirect(value: string): URL | null {
  let url = parseHttpUrl(value);
  for (let attempt = 0; url && attempt < 3 && isBlockedHost(url.hostname); attempt += 1) {
    const destination = ["url", "q", "adurl", "redirect", "u"]
      .map((key) => url?.searchParams.get(key))
      .find((candidate) => candidate && /^https?:\/\//i.test(candidate));
    if (!destination) return null;
    url = parseHttpUrl(destination);
  }
  return url && !isBlockedHost(url.hostname) ? url : null;
}

function retailerForHost(hostname: string): Retailer | null {
  return retailers.find(({ domains }) => domains.some((domain) => isDomainOrSubdomain(hostname, domain))) ?? null;
}

function sourceMatchesRetailer(source: string | null, retailer: Retailer | null, hostname: string): boolean {
  if (!source) return true;
  const normalizedSource = source.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (retailer) {
    const normalizedName = retailer.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    return normalizedSource.includes(normalizedName);
  }
  const domainLabel = registrableLabel(hostname).replace(/[^a-z0-9]/g, "");
  return domainLabel.length >= 4 && normalizedSource.includes(domainLabel);
}

function registrableLabel(hostname: string): string {
  const labels = hostname.toLowerCase().split(".").filter(Boolean);
  const twoPartSuffixes = new Set(["co.uk", "com.au", "co.jp", "com.br", "co.nz", "co.in", "com.mx", "com.sg"]);
  const suffix = labels.slice(-2).join(".");
  return labels.length >= 3 && twoPartSuffixes.has(suffix) ? labels.at(-3) ?? hostname : labels.at(-2) ?? hostname;
}

function isPlausibleProductPath(url: URL, retailer: Retailer | null): boolean {
  const path = url.pathname.toLowerCase().replace(/\/+$/, "");
  if (!path || path === "" || blockedPath.test(path)) return false;

  if (retailer?.name === "Amazon") return /\/(?:dp|gp\/product)\/[a-z0-9]{10}(?:\/|$)/i.test(path);
  if (retailer?.name === "eBay") return /\/itm\/(?:[^/]+\/)?\d{8,}(?:\/|$)/i.test(path);
  if (retailer?.name === "Alibaba") return /\/(?:product|offer)\/[^/]+\.html$/i.test(path);
  if (retailer?.name === "AliExpress") return /\/item\/\d+\.html$/i.test(path);
  if (retailer?.name === "Walmart") return /\/ip\/(?:[^/]+\/)?\d+(?:\/|$)/i.test(path);
  if (retailer?.name === "Best Buy") return /\/site\/.+\/\d+\.p$/i.test(path);
  if (retailer?.name === "Target") return /\/p\/.+\/-\/a-\d+$/i.test(path);
  if (retailer?.name === "Apple") return /\/(?:shop\/buy|[^/]+\/buy)/i.test(path) && path.split("/").length >= 4;
  if (retailer?.name === "Etsy") return /\/listing\/\d+/i.test(path);
  if (retailer?.name === "Costco") return /\/p\/.+/i.test(path);

  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return false;
  const productRoute = /(?:^|\/)(?:product|products|item|items|p|pd|dp|itm|listing|offer|goods|buy|catalog|site|ip|sku|detail|details)(?:\/|[-_]|$)/i;
  const hasProductIdentifier = productRoute.test(path) || /\.html?$/i.test(path) || /\d{4,}/.test(path);
  const hasSpecificSlug = parts.length >= 2 || /[a-z].*-[a-z].*/i.test(parts.at(-1) ?? "");
  return hasProductIdentifier || hasSpecificSlug;
}

export function supportedRetailerNameForProductUrl(value: string): string | null {
  const url = parseHttpUrl(value);
  if (!url) return null;
  const retailer = retailerForHost(url.hostname);
  return retailer && isPlausibleProductPath(url, retailer) ? retailer.name : null;
}

function directRetailerUrl(value: string, source: string | null): { url: string; store: string } | null {
  const url = unwrapSearchRedirect(value);
  if (!url || isBlockedHost(url.hostname)) return null;
  const retailer = retailerForHost(url.hostname);
  if (!sourceMatchesRetailer(source, retailer, url.hostname)) return null;
  if (!isPlausibleProductPath(url, retailer)) return null;

  for (const key of [...url.searchParams.keys()]) {
    if (trackingParameter.test(key)) url.searchParams.delete(key);
  }
  url.hash = "";
  const store = retailer?.name ?? source ?? registrableLabel(url.hostname).replace(/[-_]/g, " ");
  return { url: url.toString(), store };
}

function normalizedProductUrl(value: string): string {
  const url = new URL(value);
  url.hostname = url.hostname.replace(/^www\./i, "").toLowerCase();
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (trackingParameter.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.toString().replace(/\/$/, "");
}

function createOffer(
  result: SerperSearchResult,
  source: ProductOffer["source"],
): ProductOffer | null {
  const title = text(result.title);
  const link = text(result.link);
  if (!title || !link) return null;
  const directLink = directRetailerUrl(link, text(result.source));
  if (!directLink) return null;

  const rawPrice = text(result.price);
  const rawSnippet = text(result.snippet);
  const snippetEvidence = snippetPriceEvidence(rawSnippet);
  const rawPriceEvidence = snippetPriceEvidence(rawPrice);
  const parsedPrice = parseAmount(result.extractedPrice) ?? parseAmount(rawPrice) ?? snippetEvidence.amount;
  const currency = currencyCode(result.currency, rawPrice) ?? snippetEvidence.currency;
  const sourcePricesConflict = rawPrice !== null &&
    snippetEvidence.amount !== null &&
    ((parsedPrice !== null && parsedPrice !== snippetEvidence.amount) ||
      (currency !== null && snippetEvidence.currency !== null && currency !== snippetEvidence.currency));
  const snippetPriceAmbiguous = rawPriceEvidence.ambiguous || snippetEvidence.ambiguous || sourcePricesConflict;
  const snippetPriceText = rawPrice && snippetPriceAmbiguous && snippetEvidence.text
    ? `${rawPrice}; search snippet also shows ${snippetEvidence.text}`
    : rawPrice ?? snippetEvidence.text;
  const numericPrice = parsedPrice;
  const priceStatus = snippetPriceAmbiguous
    ? "conflict"
    : snippetPriceText || numericPrice !== null
      ? "snippet"
      : "unavailable";
  const shipping = shippingDetails(result);
  const url = directLink.url;

  return {
    id: `${source}-${encodeURIComponent(normalizedProductUrl(url))}`,
    title,
    store: directLink.store,
    url,
    priceStatus,
    price: null,
    priceText: snippetPriceText,
    currency: null,
    pagePrice: null,
    pagePriceText: null,
    pageCurrency: null,
    snippetPrice: numericPrice,
    snippetPriceText,
    snippetCurrency: currency,
    snippetPriceAmbiguous,
    shipping: shipping.amount,
    shippingCurrency: shipping.currency,
    shippingIsFree: shipping.isFree,
    shippingText: shipping.label,
    total: null,
    imageUrl: text(result.imageUrl) ?? text(result.thumbnailUrl),
    source,
  };
}

export function parseSerperOffers(payload: unknown, source: ProductOffer["source"]): ProductOffer[] {
  const response = record(payload) as SerperSearchResponse;
  const results = source === "shopping"
    ? (Array.isArray(response.shopping) ? response.shopping : [])
    : (Array.isArray(response.organic) ? response.organic : []);
  const seen = new Set<string>();
  const offers: ProductOffer[] = [];
  for (const result of results) {
    const offer = createOffer(result, source);
    if (!offer) continue;
    const key = normalizedProductUrl(offer.url);
    if (seen.has(key)) continue;
    seen.add(key);
    offers.push(offer);
  }
  return offers;
}

function responseErrorMessage(body: string): string {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "message" in parsed) {
      const message = parsed.message;
      if (typeof message === "string" && message.trim()) return message.trim();
    }
  } catch {
    // Keep the response text below when Serper does not return JSON.
  }
  return body.trim().slice(0, 1000) || "Serper returned an empty error response.";
}

async function searchSerper(endpoint: "shopping" | "search", query: string): Promise<unknown> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) throw new Error("SERPER_API_KEY is not configured on the server.");

  const searchQuery = query.trim();
  if (!searchQuery) throw new Error("Serper search query cannot be empty.");

  let response: Response;
  try {
    response = await fetch(`https://google.serper.dev/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": apiKey,
      },
      body: JSON.stringify({ q: searchQuery, num: 20 }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown network error.";
    console.error("[Serper] Request could not be completed.", {
      endpoint,
      query: searchQuery,
      error: detail,
    });
    throw new Error(`Serper ${endpoint} request could not be completed: ${detail}`);
  }

  const responseBody = await response.text();
  if (!response.ok) {
    const detail = responseErrorMessage(responseBody);
    const safeBody = responseBody.slice(0, 2000).replaceAll(apiKey, "[REDACTED]");
    console.error("[Serper] Request failed.", {
      endpoint,
      status: response.status,
      query: searchQuery,
      responseBody: safeBody,
    });
    throw new Error(`Serper ${endpoint} request failed (${response.status}): ${detail}`);
  }

  try {
    return JSON.parse(responseBody) as unknown;
  } catch {
    console.error("[Serper] Successful response contained invalid JSON.", {
      endpoint,
      query: searchQuery,
    });
    throw new Error(`Serper ${endpoint} returned an invalid JSON response.`);
  }
}

export async function searchShoppingOffers(query: string): Promise<ShoppingSearchOutput> {
  const searches: SearchQueryRecord[] = [];
  const offers: ProductOffer[] = [];
  const seenUrls = new Set<string>();
  let successfulSearches = 0;

  const collect = async (
    endpoint: "shopping" | "search",
    searchQuery: string,
  ): Promise<void> => {
    const provider = endpoint === "shopping" ? "Google Shopping" : "Google Search";
    const searchIndex = searches.push({ provider, query: searchQuery }) - 1;
    try {
      const payload = await searchSerper(endpoint, searchQuery);
      successfulSearches += 1;
      searches[searchIndex] = { ...searches[searchIndex], status: "completed" };
      const found = parseSerperOffers(payload, endpoint === "shopping" ? "shopping" : "organic");
      for (const offer of found) {
        const key = normalizedProductUrl(offer.url);
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        offers.push(offer);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown Serper error.";
      searches[searchIndex] = { ...searches[searchIndex], status: "failed", error: detail };
    }
  };

  const normalizedQuery = query.trim();
  if (!normalizedQuery) throw new Error("Product research query cannot be empty.");
  await collect("shopping", normalizedQuery);
  for (const retailer of retailers.slice(0, 6)) {
    await collect("search", `${normalizedQuery} ${retailer.name}`);
  }
  await collect("search", normalizedQuery);
  if (successfulSearches === 0) {
    const failures = searches.flatMap((search) => search.error ? [search.error] : []);
    throw new Error(`All Serper searches failed. ${failures.join(" ")}`);
  }
  return { offers, searches };
}
