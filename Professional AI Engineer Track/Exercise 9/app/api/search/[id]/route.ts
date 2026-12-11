import { NextResponse } from "next/server";
import { getJob } from "@/app/lib/job-store";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const job = await getJob(id);
    if (!job) return NextResponse.json({ error: "Shopping job not found." }, { status: 404 });
    return NextResponse.json(job, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the shopping job.";
    const invalidId = message === "Invalid shopping job ID.";
    if (!invalidId) {
      console.error("[api/search/[id]] Could not read shopping job.", { error: message });
    }
    return NextResponse.json(
      { error: invalidId ? message : "Could not read the shopping job." },
      { status: invalidId ? 400 : 500 },
    );
  }
}
