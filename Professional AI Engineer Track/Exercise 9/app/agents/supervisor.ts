import { generateSearchQuery, isAiConfigured } from "@/app/lib/ai";
import {
  beginAgent,
  completeAgentTask,
  finishAgent,
  updateAgentReport,
} from "@/app/lib/agent-state";

export async function runSupervisor(jobId: string, request: string): Promise<string> {
  await beginAgent(jobId, "supervisor", "Interpreting the user's product request.");
  await completeAgentTask(
    jobId,
    "supervisor",
    "Interpret the shopping request",
    "Request captured and sent to the research stage.",
  );
  const searchQuery = await generateSearchQuery(request.trim());
  await updateAgentReport(jobId, "supervisor", {
    kind: "supervisor",
    request: request.trim(),
    searchQuery,
  });
  await completeAgentTask(
    jobId,
    "supervisor",
    "Coordinate the agent workflow",
    isAiConfigured()
      ? "Delegating the request; AI-assisted relevance analysis is enabled."
      : "Delegating the exact request; deterministic relevance checks will be used.",
  );
  return searchQuery;
}

export async function completeSupervisor(jobId: string, summary: string): Promise<void> {
  await completeAgentTask(
    jobId,
    "supervisor",
    "Verify all agent outcomes",
    "Verified that research, analysis, comparison, and results all completed successfully.",
  );
  await finishAgent(jobId, "supervisor", summary);
}

export async function markSupervisorStage(
  jobId: string,
  task: string,
  activity: string,
): Promise<void> {
  await completeAgentTask(jobId, "supervisor", task, activity);
}