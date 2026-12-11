import type { AgentId, AgentState } from "@/app/types/agent";
import type { ShoppingJob } from "@/app/types/workflow";

const agentDefinitions: Record<AgentId, Pick<AgentState, "name" | "assignedTask" | "pendingTasks">> = {
  supervisor: {
    name: "Supervisor Agent",
    assignedTask: "Coordinate the research workflow and verify every agent completes successfully.",
    pendingTasks: [
      "Interpret the shopping request",
      "Coordinate the agent workflow",
      "Complete product research",
      "Complete offer analysis",
      "Complete price comparison",
      "Prepare final results",
      "Verify all agent outcomes",
    ],
  },
  research: {
    name: "Research Agent",
    assignedTask: "Discover direct listings, retrieve retailer price data, and preserve price evidence.",
    pendingTasks: [
      "Search shopping and retailer listings",
      "Verify prices on retailer product pages",
      "Collect store, price, and shipping details",
      "Validate offer links",
    ],
  },
  analysis: {
    name: "Analysis Agent",
    assignedTask: "Check relevance, data quality, and duplicate listings.",
    pendingTasks: [
      "Check product relevance",
      "Remove duplicate listings",
      "Flag missing information",
    ],
  },
  comparison: {
    name: "Comparison Agent",
    assignedTask: "Calculate comparable totals and rank valid offers.",
    pendingTasks: [
      "Calculate available totals",
      "Rank offers by comparable prices",
      "Identify the lowest valid offer",
    ],
  },
  results: {
    name: "Results Agent",
    assignedTask: "Prepare structured findings for the shopping results view.",
    pendingTasks: [
      "Format ranked offers",
      "Calculate price differences",
      "Prepare the results summary",
    ],
  },
};

export function createInitialJob(id: string, query: string): ShoppingJob {
  const agents = {} as Record<AgentId, AgentState>;
  const agentIds: AgentId[] = ["supervisor", "research", "analysis", "comparison", "results"];
  for (const agentId of agentIds) {
    agents[agentId] = {
      id: agentId,
      ...agentDefinitions[agentId],
      status: "pending",
      progress: 0,
      activity: "Waiting for the workflow to start.",
      completedTasks: [],
      findings: [],
      report: null,
      output: null,
      error: null,
      startedAt: null,
      completedAt: null,
    };
  }
  const now = new Date().toISOString();
  return {
    id,
    query,
    status: "queued",
    createdAt: now,
    updatedAt: now,
    agents,
    offers: [],
    cheapestOfferId: null,
    cheapestOfferIds: [],
    summary: null,
    error: null,
  };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected workflow error occurred.";
}