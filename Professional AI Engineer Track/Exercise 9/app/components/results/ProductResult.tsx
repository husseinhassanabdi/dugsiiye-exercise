import type { ComparedOffer } from "@/app/types/product";

function amountLabel(amount: number | null, currency: string | null): string {
  if (amount === null) return "Unavailable";
  const formatted = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  if (!currency) return `${formatted} (currency unknown)`;
  if (/^[A-Z]{3}$/.test(currency)) return `${currency} ${formatted}`;
  return `${currency}${formatted}`;
}

export default function ProductResult({
  offer,
  isCheapest,
}: {
  offer: ComparedOffer;
  isCheapest: boolean;
}) {
  const priceStatus = offer.priceStatus ?? (offer.price === null ? "unavailable" : "snippet");
  const verifiedCheapest = isCheapest && priceStatus === "verified";
  const price = priceStatus === "verified"
    ? offer.pagePriceText ?? offer.priceText ?? amountLabel(offer.price, offer.currency)
    : priceStatus === "snippet"
      ? offer.snippetPriceText ?? offer.priceText ?? amountLabel(offer.snippetPrice, offer.snippetCurrency)
      : priceStatus === "conflict"
        ? "Conflicting prices"
        : "Price unavailable";
  const statusLabel = {
    verified: "Retailer-page price",
    snippet: "Search snippet only",
    conflict: "Price conflict — verify",
    unavailable: "Price unavailable",
  }[priceStatus];
  const statusColor = {
    verified: "bg-emerald-50 text-emerald-800",
    snippet: "bg-slate-100 text-slate-600",
    conflict: "bg-amber-50 text-amber-800",
    unavailable: "bg-slate-100 text-slate-600",
  }[priceStatus];
  const currency = priceStatus === "verified"
    ? offer.currency ?? "Unavailable"
    : priceStatus === "snippet"
      ? offer.snippetCurrency ?? "Unavailable"
      : priceStatus === "conflict"
        ? `Page: ${offer.pageCurrency ?? "unknown"} · Search: ${offer.snippetCurrency ?? "unknown"}`
        : "Unavailable";
  return (
    <article className={`rounded-xl border bg-white p-5 transition-colors ${verifiedCheapest ? "border-emerald-300" : "border-slate-200"}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {verifiedCheapest && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800">Lowest comparable</span>}
            <a
              href={offer.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-[#1E3A5F]"
            >
              {offer.store}
            </a>
          </div>
          <h3 className="mt-3 text-base font-semibold leading-6 text-slate-900">
            <a href={offer.url} target="_blank" rel="noopener noreferrer" className="hover:text-[#1E3A5F]">
              {offer.title}
            </a>
          </h3>
          <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusColor}`}>{statusLabel}</span>
          {priceStatus === "conflict" && (
            <p className="mt-2 text-xs leading-5 text-amber-800">
              Retailer page: {offer.pagePriceText ?? "unavailable"} · Search listing: {offer.snippetPriceText ?? "unavailable"}
            </p>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-slate-400">Product price</dt><dd className="mt-1 font-semibold text-slate-800">{price}</dd></div>
            <div><dt className="text-xs text-slate-400">Currency</dt><dd className="mt-1 font-medium text-slate-700">{currency}</dd></div>
            <div><dt className="text-xs text-slate-400">Shipping</dt><dd className="mt-1 font-medium text-slate-700">{offer.shippingText ?? (offer.shipping === 0 ? "Free" : offer.shipping === null ? "Unavailable" : amountLabel(offer.shipping, offer.shippingCurrency))}</dd></div>
            <div><dt className="text-xs text-slate-400">Total</dt><dd className="mt-1 font-semibold text-slate-800">{offer.total === null ? "Unavailable" : amountLabel(offer.total, offer.currency)}</dd></div>
          </dl>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
          {priceStatus === "verified" && offer.priceDifference !== null && offer.priceDifference > 0 && (
            <span className="text-xs font-medium text-slate-500">
              +{amountLabel(offer.priceDifference, offer.currency)} vs. lowest {offer.priceDifferenceBasis === "total" ? "total" : "product price"}
            </span>
          )}
          <a
            href={offer.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] px-3.5 py-2.5 text-sm font-semibold text-[#1E3A5F] transition-colors hover:bg-slate-50"
          >
            View offer <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </article>
  );
}