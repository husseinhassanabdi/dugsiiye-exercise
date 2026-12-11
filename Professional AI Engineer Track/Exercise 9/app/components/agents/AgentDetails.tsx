import type { AgentReportById, AgentState } from "@/app/types/agent";
import type { ProductOffer } from "@/app/types/product";

function priceText(offer: ProductOffer): string {
  switch (offer.priceStatus) {
    case "verified":
      return offer.pagePriceText ?? offer.priceText ?? "Price unavailable";
    case "snippet":
      return `Search snippet only: ${offer.snippetPriceText ?? "Price unavailable"}`;
    case "conflict":
      return `Conflicting prices — retailer page: ${offer.pagePriceText ?? "unavailable"}; search listing: ${offer.snippetPriceText ?? "unavailable"}`;
    case "unavailable":
    default:
      return "Price unavailable";
  }
}

function OfferLink({ offer }: { offer: ProductOffer }) {
  return (
    <a
      href={offer.url}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-[#1E3A5F] underline decoration-slate-300 underline-offset-2 hover:decoration-[#1E3A5F]"
    >
      {offer.title}
    </a>
  );
}

function OfferEvidence({ offer }: { offer: ProductOffer }) {
  return (
    <div className="min-w-0">
      <OfferLink offer={offer} />
      <p className="mt-1 text-xs text-slate-500">
        {offer.store} · Price: {priceText(offer)} · Currency: {offer.currency ?? offer.snippetCurrency ?? "Unavailable"} · Shipping: {offer.shippingText ?? "Unavailable"} · Source: {offer.source === "shopping" ? "Shopping" : "Web"}
      </p>
    </div>
  );
}

function ResearchReport({ report }: { report: AgentReportById["research"] }) {
  return (
    <div className="mt-5 space-y-4">
      <div>
        <h4 className="font-semibold text-slate-800">Searches executed</h4>
        <ul className="mt-2 space-y-2">
          {report.searches.map((search, index) => (
            <li key={`${search.provider}-${index}`} className="rounded-lg bg-slate-50 p-3">
              <span className="block text-xs font-semibold text-slate-500">{search.provider}</span>
              <code className="mt-1 block break-words text-sm text-slate-800">{search.query}</code>
              <span className={`mt-2 inline-block text-xs font-medium ${search.status === "failed" ? "text-rose-700" : "text-emerald-700"}`}>
                {search.status === "failed" ? "Search failed" : search.status === "completed" ? "Search completed" : "Search executed"}
              </span>
              {search.status === "failed" && search.error && (
                <p className="mt-1 break-words text-xs text-rose-700">{search.error}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h4 className="font-semibold text-slate-800">Discovered listings ({report.offers.length})</h4>
        {report.offers.length > 0 ? (
          <ul className="mt-2 space-y-3">
            {report.offers.map((offer) => <li key={offer.id}><OfferEvidence offer={offer} /></li>)}
          </ul>
        ) : <p className="mt-1 text-slate-500">The searches returned no usable product listings.</p>}
      </div>
    </div>
  );
}

function AnalysisReport({ report }: { report: AgentReportById["analysis"] }) {
  return (
    <div className="mt-5 space-y-4">
      <p className="text-sm text-slate-600">Method: {report.method}</p>
      <div>
        <h4 className="font-semibold text-slate-800">Matched offers ({report.matchedOffers.length})</h4>
        {report.matchedOffers.length > 0 ? (
          <ul className="mt-2 space-y-2">{report.matchedOffers.map((offer) => <li key={offer.id}><OfferEvidence offer={offer} /></li>)}</ul>
        ) : <p className="mt-1 text-slate-500">No offers passed the relevance checks.</p>}
      </div>
      <div>
        <h4 className="font-semibold text-slate-800">Rejected offers ({report.rejectedOffers.length})</h4>
        {report.rejectedOffers.length > 0 ? (
          <ul className="mt-2 space-y-3">
            {report.rejectedOffers.map(({ offer, reason }) => (
              <li key={offer.id}>
                <OfferEvidence offer={offer} />
                <p className="mt-1 text-xs text-rose-700">Rejected: {reason}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-slate-500">No offers were rejected.</p>}
      </div>
      {report.duplicates.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800">Duplicate listings removed ({report.duplicates.length})</h4>
          <ul className="mt-2 space-y-2 text-sm text-slate-600">
            {report.duplicates.map(({ removed, retained }) => (
              <li key={removed.id}>
                Removed <OfferLink offer={removed} /> as a duplicate of <OfferLink offer={retained} />.
              </li>
            ))}
          </ul>
        </div>
      )}
      {report.missingInformation.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800">Unavailable listing information</h4>
          <ul className="mt-2 space-y-2 text-sm text-slate-600">
            {report.missingInformation.map(({ offer, fields }) => (
              <li key={offer.id}><OfferLink offer={offer} /> — unavailable: {fields.join(", ")}.</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function RankedReport({
  offers,
  cheapestOfferIds,
  summary,
  basis,
}: {
  offers: AgentReportById["comparison"]["offers"];
  cheapestOfferIds: string[];
  summary: string;
  basis?: AgentReportById["comparison"]["basisByCurrency"];
}) {
  return (
    <div className="mt-5 space-y-3">
      <p className="text-sm leading-6 text-slate-600">{summary}</p>
      {basis && basis.length > 0 && (
        <p className="text-xs text-slate-500">
          Ranking basis: {basis.map(({ currency, basis: method }) => `${currency} by ${method === "total" ? "delivered total" : "product price"}`).join("; ")}.
        </p>
      )}
      {offers.length > 0 ? (
        <ol className="space-y-3">
          {offers.map((offer, index) => (
            <li key={offer.id} className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{index + 1}</span>
              <div>
                <OfferEvidence offer={offer} />
                <p className="mt-1 text-xs text-slate-500">
                  Total: {offer.total === null ? "Unavailable" : `${offer.currency ?? ""} ${offer.total.toFixed(2)}`}
                  {offer.priceStatus === "verified" && offer.priceDifference !== null
                    ? ` · ${offer.priceDifference.toFixed(2)} ${offer.currency ?? ""} above the lowest ${offer.priceDifferenceBasis === "total" ? "delivered total" : "product price"}`
                    : ""}
                  {offer.priceStatus === "verified" && cheapestOfferIds.includes(offer.id) ? " · Lowest comparable" : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="text-slate-500">No final offers were available.</p>}
    </div>
  );
}

function AgentReport({ report }: { report: AgentReportById[AgentState["id"]] }) {
  switch (report.kind) {
    case "supervisor":
      return (
        <div className="mt-5 space-y-2 text-sm">
          <p><span className="font-semibold text-slate-700">Request:</span> {report.request}</p>
          <p><span className="font-semibold text-slate-700">Research query:</span> <code className="break-words">{report.searchQuery}</code></p>
        </div>
      );
    case "research":
      return <ResearchReport report={report} />;
    case "analysis":
      return <AnalysisReport report={report} />;
    case "comparison":
      return <RankedReport offers={report.offers} cheapestOfferIds={report.cheapestOfferIds} summary={report.summary} basis={report.basisByCurrency} />;
    case "results":
      return <RankedReport offers={report.offers} cheapestOfferIds={report.cheapestOfferIds} summary={report.summary} />;
  }
}

export default function AgentDetails({ agent }: { agent: AgentState }) {
  return (
    <div className="mt-4 border-t border-slate-200 pt-4 text-sm">
      <p className="font-medium text-slate-700">Assigned task</p>
      <p className="mt-1 leading-6 text-slate-500">{agent.assignedTask}</p>
      {agent.findings.length > 0 && (
        <div className="mt-4">
          <p className="font-medium text-slate-700">Activity findings</p>
          <ul className="mt-1 space-y-1 text-slate-500">
            {agent.findings.map((finding, index) => <li key={`${finding}-${index}`}>{finding}</li>)}
          </ul>
        </div>
      )}
      {agent.report && (
        <section>
          <h3 className="mt-5 font-semibold text-slate-800">Work report</h3>
          <AgentReport report={agent.report} />
        </section>
      )}
      <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
        <div>
          <p className="font-medium text-slate-700">Completed tasks</p>
          {agent.completedTasks.length ? (
            <ul className="mt-2 space-y-1.5 text-slate-600">
              {agent.completedTasks.map((task) => <li key={task} className="flex gap-2"><span className="text-emerald-700">✓</span>{task}</li>)}
            </ul>
          ) : <p className="mt-2 text-slate-400">None yet</p>}
        </div>
        <div>
          <p className="font-medium text-slate-700">Pending tasks</p>
          {agent.pendingTasks.length ? (
            <ul className="mt-2 space-y-1.5 text-slate-500">
              {agent.pendingTasks.map((task) => <li key={task} className="flex gap-2"><span className="text-slate-300">○</span>{task}</li>)}
            </ul>
          ) : <p className="mt-2 text-emerald-700">All tasks complete</p>}
        </div>
      </div>
      {agent.output && (
        <div className="mt-4 rounded-lg bg-slate-50 p-3">
          <p className="font-medium text-slate-700">Agent output</p>
          <p className="mt-1 text-slate-600">{agent.output}</p>
        </div>
      )}
      {agent.error && (
        <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">
          <p className="font-semibold">Agent error</p>
          <p className="mt-1">{agent.error}</p>
        </div>
      )}
    </div>
  );
}
