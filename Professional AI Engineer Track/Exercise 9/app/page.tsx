"use client";

import { useEffect, useState } from "react";
import AgentCard from "@/app/components/agents/AgentCard";
import SupervisorCard from "@/app/components/agents/SupervisorCard";
import ProductSearch from "@/app/components/search/ProductSearch";
import ResultsTable from "@/app/components/results/ResultsTable";
import type { ShoppingJob } from "@/app/types/workflow";

type JsonRecord = Record<string, unknown>;

async function responseJson(response: Response): Promise<JsonRecord> {
  const contentType = response.headers.get("content-type") ?? "";
  const mediaType = contentType.split(";", 1)[0].trim().toLowerCase();
  const body = await response.text();
  const endpoint = response.url ? new URL(response.url).pathname : "the API";

  if (mediaType !== "application/json" && !mediaType.endsWith("+json")) {
    const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
      ?.replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const detail = title ? `: ${title}` : "";
    throw new Error(
      `Request to ${endpoint} returned HTTP ${response.status} with ${mediaType || "no content type"} instead of JSON${detail}.`,
    );
  }

  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw new Error(`Request to ${endpoint} returned invalid JSON (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const message =
      typeof value === "object" && value !== null && "error" in value && typeof value.error === "string"
        ? value.error
        : `Request to ${endpoint} failed with HTTP ${response.status}.`;
    throw new Error(message);
  }
  if (typeof value !== "object" || value === null) {
    throw new Error(`Request to ${endpoint} returned an invalid JSON response.`);
  }
  return value as JsonRecord;
}

export default function Home() {
  const [job, setJob] = useState<ShoppingJob | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startSearch(query: string) {
    setError(null);
    setJob(null);
    setIsStarting(true);
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await responseJson(response);
      if (typeof data.id !== "string") throw new Error("The search response did not include a job ID.");
      const initialResponse = await fetch(`/api/search/${data.id}`, { cache: "no-store" });
      const initialData = await responseJson(initialResponse);
      setJob(initialData as unknown as ShoppingJob);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "The search could not be started.");
    } finally {
      setIsStarting(false);
    }
  }

  useEffect(() => {
    const jobId = job?.id;
    const jobStatus = job?.status;
    if (!jobId || jobStatus === "completed" || jobStatus === "failed") return;
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const response = await fetch(`/api/search/${jobId}`, { cache: "no-store" });
        const data = await responseJson(response);
        if (!cancelled) setJob(data as unknown as ShoppingJob);
      } catch (pollError) {
        if (!cancelled) setError(pollError instanceof Error ? pollError.message : "Could not refresh search status.");
      }
      if (!cancelled) timeout = setTimeout(poll, 1200);
    };
    timeout = setTimeout(poll, 900);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [job?.id, job?.status]);

  const agentIds = ["research", "analysis", "comparison", "results"] as const;
  const showResults = job?.status === "completed" || job?.status === "failed";
  const workerAgents = job
    ? agentIds.map((agentId) => job.agents[agentId])
    : [];

  return (
    <div className="min-h-screen bg-[#F7F9FB]">
      <main className="mx-auto max-w-4xl space-y-10 px-5 py-10 sm:px-8 sm:py-14">
        <section id="search" className="scroll-mt-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E3A5F]">
              <span aria-hidden="true">✦</span> Your AI shopping research team
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Find the right product, <span className="text-[#1E3A5F]">for the right price.</span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Five AI agents research real stores, check matching products, and compare available prices and shipping.
            </p>
            <div className="mt-7 text-left">
              <ProductSearch onSearch={startSearch} isLoading={isStarting} />
            </div>
            {error && <p role="alert" className="mt-3 text-left text-sm font-medium text-rose-700">{error}</p>}
            <p className="mt-3 text-xs text-slate-500">Search results come from live web listings. Prices are not guaranteed.</p>
          </div>
        </section>

        {job && (
          <>
            <section id="agents" className="scroll-mt-8 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#355C7D]">Live workflow</p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">AI Agents at Work</h2>
                </div>
                <span className="max-w-full truncate rounded-lg bg-white px-3 py-1.5 text-xs text-slate-600 sm:max-w-sm">{job.query}</span>
              </div>
              <SupervisorCard agent={job.agents.supervisor} workerAgents={workerAgents} />
              <div className="grid gap-3 sm:grid-cols-2">
                {agentIds.map((agentId) => <AgentCard key={agentId} agent={job.agents[agentId]} />)}
              </div>
              {job.status === "failed" && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                  <p className="font-semibold">Research workflow failed</p>
                  <p className="mt-1">{job.error ?? "An agent did not complete successfully. Check the failed agent for details."}</p>
                </div>
              )}
            </section>
            {showResults && (
              <ResultsTable
                offers={job.offers}
                cheapestOfferIds={job.cheapestOfferIds}
                summary={job.summary}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
