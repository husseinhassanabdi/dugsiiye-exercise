export interface ProductOffer {
  id: string;
  title: string;
  store: string;
  url: string;
  priceStatus: "verified" | "snippet" | "unavailable" | "conflict";
  price: number | null;
  priceText: string | null;
  currency: string | null;
  pagePrice: number | null;
  pagePriceText: string | null;
  pageCurrency: string | null;
  snippetPrice: number | null;
  snippetPriceText: string | null;
  snippetCurrency: string | null;
  snippetPriceAmbiguous: boolean;
  shipping: number | null;
  shippingCurrency: string | null;
  shippingIsFree: boolean;
  shippingText: string | null;
  total: number | null;
  imageUrl: string | null;
  source: "shopping" | "organic";
}

export interface ComparedOffer extends ProductOffer {
  priceDifference: number | null;
  priceDifferenceBasis: "total" | "product price" | null;
}