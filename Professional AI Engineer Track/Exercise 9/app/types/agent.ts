import type { ComparedOffer, ProductOffer } from "@/app/types/product";
import type { SearchQueryRecord } from "@/app/types/search";

export type AgentId =
  | "supervisor"
  | "research"
  | "analysis"
  | "comparison"
  | "results";

export type AgentStatus = "pending" | "in_progress" | "completed" | "failed";

export interface SupervisorReport {
  kind: "supervisor";
  request: string;
  searchQuery: string;
}

export interface ResearchReport {
  kind: "research";
  searches: SearchQueryRecord[];
  offers: ProductOffer[];
}

export interface AnalysisReport {
  kind: "analysis";
  method: string;
  matchedOffers: ProductOffer[];
  rejectedOffers: Array<{ offer: ProductOffer; reason: string }>;
  duplicates: Array<{ removed: ProductOffer; retained: ProductOffer }>;
  missingInformation: Array<{ offer: ProductOffer; fields: string[] }>;
}

export interface ComparisonReport {
  kind: "comparison";
  basisByCurrency: Array<{ currency: string; basis: "total" | "product price" }>;
  offers: ComparedOffer[];
  cheapestOfferIds: string[];
  summary: string;
}

export interface ResultsReport {
  kind: "results";
  offers: ComparedOffer[];
  cheapestOfferIds: string[];
  summary: string;
}

export interface AgentReportById {
  supervisor: SupervisorReport;
  research: ResearchReport;
  analysis: AnalysisReport;
  comparison: ComparisonReport;
  results: ResultsReport;
}

export interface AgentState {
  id: AgentId;
  name: string;
  status: AgentStatus;
  progress: number;
  assignedTask: string;
  activity: string;
  completedTasks: string[];
  pendingTasks: string[];
  findings: string[];
  report: AgentReportById[AgentId] | null;
  output: string | null;
  error: string | null;
  startedAt: string | null;
  completedAt: string | null;
}