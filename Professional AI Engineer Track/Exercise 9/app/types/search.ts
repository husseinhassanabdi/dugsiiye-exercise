export interface SerperSearchResult {
  title?: string;
  source?: string;
  link?: string;
  snippet?: string;
  price?: string;
  extractedPrice?: number;
  delivery?: string | number;
  shipping?: string | number;
  imageUrl?: string;
  thumbnailUrl?: string;
  [key: string]: unknown;
}

export interface SerperSearchResponse {
  shopping?: SerperSearchResult[];
  organic?: SerperSearchResult[];
}

export interface SearchQueryRecord {
  provider: "Google Shopping" | "Google Search";
  query: string;
  status?: "completed" | "failed";
  error?: string;
}

export interface ShoppingSearchOutput {
  offers: import("@/app/types/product").ProductOffer[];
  searches: SearchQueryRecord[];
}