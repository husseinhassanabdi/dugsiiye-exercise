import { runAnalysis } from "@/app/agents/analysis";
import { runComparison } from "@/app/agents/comparison";
import { runResearch } from "@/app/agents/research";
import { runResults } from "@/app/agents/results";
import { completeSupervisor, markSupervisorStage, runSupervisor } from "@/app/agents/supervisor";
import { failAgent } from "@/app/lib/agent-state";
import { errorMessage } from "@/app/lib/utils";
import { getJob, updateJob } from "@/app/lib/job-store";
import { inngest } from "@/app/inngest/client";
import { shoppingSearchRequested } from "@/app/inngest/events";
import type { AgentId } from "@/app/types/agent";

const workerAgentIds = ["research", "analysis", "comparison", "results"] as const;

export const shoppingResearchWorkflow = inngest.createFunction(
  {
    id: "shopping-research-workflow",
    retries: 2,
    triggers: [{ event: shoppingSearchRequested }],
    onFailure: async ({ event, error, step }) => {
      const eventData: unknown = event.data.event.data;
      if (
        typeof eventData !== "object" ||
        eventData === null ||
        !("id" in eventData) ||
        typeof eventData.id !== "string"
      ) {
        throw new Error("The Inngest failure event did not include a valid shopping job ID.");
      }
      const jobId = eventData.id;

      await step.run("record-final-workflow-failure", async () => {
        const job = await getJob(jobId);
        if (!job) throw new Error("Could not record failure because the shopping job no longer exists.");

        const failedWorker = workerAgentIds.find(
          (agentId) => job.agents[agentId].status === "failed",
        );
        const activeWorker = workerAgentIds.find(
          (agentId) => job.agents[agentId].status === "in_progress",
        );
        const failedAgent: AgentId = failedWorker ?? activeWorker ?? "supervisor";
        const message = errorMessage(error);

        if (failedAgent !== "supervisor") {
          await failAgent(jobId, failedAgent, message);
        }
        await failAgent(jobId, "supervisor", `Workflow stopped: ${message}`);
        await updateJob(jobId, (current) => ({
          ...current,
          status: "failed",
          error: message,
        }));
      });
    },
  },
  async ({ event, step }) => {
    const data: unknown = event.data;
    if (
      typeof data !== "object" ||
      data === null ||
      !("id" in data) ||
      typeof data.id !== "string" ||
      !("query" in data) ||
      typeof data.query !== "string"
    ) {
      throw new Error("The Inngest event is missing its job ID or product request.");
    }
    const { id: jobId, query } = data;

    const searchQuery = await step.run("supervisor-coordinates", async () => {
      await updateJob(jobId, (job) => ({ ...job, status: "in_progress", error: null }));
      return runSupervisor(jobId, query);
    });

    const researchedOffers = await step.run("research-agent-searches-serper", () =>
      runResearch(jobId, searchQuery),
    );
    await step.run("supervisor-confirms-research", () =>
      markSupervisorStage(
        jobId,
        "Complete product research",
        `Research Agent returned ${researchedOffers.length} real listings.`,
      ),
    );

    const validatedOffers = await step.run("analysis-agent-validates-offers", () =>
      runAnalysis(jobId, query, researchedOffers),
    );
    await step.run("supervisor-confirms-analysis", () =>
      markSupervisorStage(
        jobId,
        "Complete offer analysis",
        `Analysis Agent validated ${validatedOffers.length} relevant listings.`,
      ),
    );

    const comparison = await step.run("comparison-agent-ranks-offers", () =>
      runComparison(jobId, validatedOffers),
    );
    await step.run("supervisor-confirms-comparison", () =>
      markSupervisorStage(
        jobId,
        "Complete price comparison",
        "Comparison Agent completed price and shipping analysis.",
      ),
    );

    await step.run("results-agent-prepares-output", () =>
      runResults(jobId, comparison.offers, comparison.cheapestOfferIds, comparison.summary),
    );
    await step.run("supervisor-confirms-results", () =>
      markSupervisorStage(
        jobId,
        "Prepare final results",
        "Results Agent prepared the structured results.",
      ),
    );

    const job = await getJob(jobId);
    const allOtherAgentsCompleted =
      job !== null &&
      workerAgentIds.every((agentId) => job.agents[agentId].status === "completed");
    if (!allOtherAgentsCompleted) {
      throw new Error("Cannot complete workflow: one or more agents did not finish successfully.");
    }

    await step.run("supervisor-completes-workflow", async () => {
      await completeSupervisor(jobId, comparison.summary);
      await updateJob(jobId, (current) => ({ ...current, status: "completed", error: null }));
    });
    return { jobId, offers: comparison.offers.length };
  },
);

export const functions = [shoppingResearchWorkflow];
