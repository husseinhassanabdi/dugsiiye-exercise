import type { ComparedOffer } from "@/app/types/product";
import ProductResult from "@/app/components/results/ProductResult";

export default function ResultsTable({
  offers,
  cheapestOfferIds,
  summary,
}: {
  offers: ComparedOffer[];
  cheapestOfferIds: string[];
  summary: string | null;
}) {
  return (
    <section id="results" className="scroll-mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#355C7D]">Research findings</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950">Product offers</h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{offers.length} {offers.length === 1 ? "offer" : "offers"}</span>
      </div>
      {summary && <p className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">{summary}</p>}
      {offers.length > 0 ? (
        <div className="space-y-3">
          {offers.map((offer) => (
            <ProductResult key={offer.id} offer={offer} isCheapest={cheapestOfferIds.includes(offer.id)} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <p className="font-semibold text-slate-700">No matching offers found</p>
          <p className="mt-1 text-sm text-slate-500">Try a different product name or more specific model details.</p>
        </div>
      )}
      <p className="mt-3 text-xs leading-5 text-slate-400">Prices and availability can change. Product links are provided by live search results.</p>
    </section>
  );
}