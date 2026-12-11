import { NextResponse } from "next/server";
import { inngest } from "@/app/inngest/client";
import { shoppingSearchRequested } from "@/app/inngest/events";
import { createJob, updateJob } from "@/app/lib/job-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null || !("query" in payload)) {
    return NextResponse.json({ error: "Provide a product request in the query field." }, { status: 400 });
  }
  const query = payload.query;
  if (typeof query !== "string" || query.trim().length < 2 || query.trim().length > 200) {
    return NextResponse.json(
      { error: "Product request must be between 2 and 200 characters." },
      { status: 400 },
    );
  }

  const id = crypto.randomUUID();
  let jobCreated = false;
  try {
    await createJob(id, query.trim());
    jobCreated = true;
    await inngest.send({
      name: shoppingSearchRequested,
      data: { id, query: query.trim() },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start the shopping workflow.";
    console.error("[api/search] Could not create or queue the shopping workflow.", {
      jobId: id,
      error: message,
    });
    if (jobCreated) {
      try {
        await updateJob(id, (job) => ({
          ...job,
          status: "failed",
          error: message,
          agents: {
            ...job.agents,
            supervisor: {
              ...job.agents.supervisor,
              status: "failed",
              activity: "The workflow could not be queued.",
              error: message,
            },
          },
        }));
      } catch (updateError) {
        console.error("[api/search] Could not record the failed workflow state.", {
          jobId: id,
          error: updateError instanceof Error ? updateError.message : "Unknown job-store error.",
        });
      }
    }
    return NextResponse.json({ error: message }, { status: 503 });
  }

  return NextResponse.json({ id }, { status: 202 });
}
