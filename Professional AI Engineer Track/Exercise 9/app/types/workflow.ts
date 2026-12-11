import type { AgentId, AgentState } from "./agent";
import type { ComparedOffer } from "./product";

export type WorkflowStatus = "queued" | "in_progress" | "completed" | "failed";

export interface ShoppingJob {
  id: string;
  query: string;
  status: WorkflowStatus;
  createdAt: string;
  updatedAt: string;
  agents: Record<AgentId, AgentState>;
  offers: ComparedOffer[];
  cheapestOfferId: string | null;
  cheapestOfferIds: string[];
  summary: string | null;
  error: string | null;
}

export interface ShoppingSearchRequested {
  id: string;
  query: string;
}