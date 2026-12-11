import type { ComparedOffer } from "@/app/types/product";
import { updateJob } from "@/app/lib/job-store";
import {
  beginAgent,
  completeAgentTask,
  failAgent,
  finishAgent,
  updateAgentReport,
} from "@/app/lib/agent-state";
import { errorMessage } from "@/app/lib/utils";

export async function runResults(
  jobId: string,
  offers: ComparedOffer[],
  cheapestOfferIds: string[],
  summary: string,
): Promise<void> {
  await beginAgent(jobId, "results", "Preparing the ranked shopping results.");
  try {
    await completeAgentTask(
      jobId,
      "results",
      "Format ranked offers",
      "Prepared the offers in their comparison order.",
    );
    await completeAgentTask(
      jobId,
      "results",
      "Calculate price differences",
      "Included differences only for offers with a known comparable currency and price.",
    );
    await completeAgentTask(
      jobId,
      "results",
      "Prepare the results summary",
      "Prepared structured product offers and an evidence-based summary.",
    );
    await updateJob(jobId, (job) => ({
      ...job,
      offers,
      cheapestOfferIds,
      cheapestOfferId: cheapestOfferIds.length === 1 ? cheapestOfferIds[0] : null,
      summary,
    }));
    await updateAgentReport(jobId, "results", {
      kind: "results",
      offers,
      cheapestOfferIds,
      summary,
    });
    await finishAgent(jobId, "results", summary);
  } catch (error) {
    const message = errorMessage(error);
    await failAgent(jobId, "results", message);
    throw error;
  }
}