import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AgentId } from "@/app/types/agent";
import type { ShoppingJob } from "@/app/types/workflow";
import { createInitialJob } from "@/app/lib/utils";

const storeDirectory = path.join(process.cwd(), ".shopping-jobs");
const jobIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jobPath(jobId: string): string {
  if (!jobIdPattern.test(jobId)) throw new Error("Invalid shopping job ID.");
  return path.join(storeDirectory, `${jobId}.json`);
}

export async function createJob(jobId: string, query: string): Promise<ShoppingJob> {
  const job = createInitialJob(jobId, query);
  await mkdir(storeDirectory, { recursive: true });
  await writeFile(jobPath(jobId), JSON.stringify(job), { encoding: "utf8", flag: "wx" });
  return job;
}

export async function getJob(jobId: string): Promise<ShoppingJob | null> {
  try {
    const contents = await readFile(jobPath(jobId), "utf8");
    return JSON.parse(contents) as ShoppingJob;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

export async function updateJob(
  jobId: string,
  update: (job: ShoppingJob) => ShoppingJob,
): Promise<ShoppingJob> {
  const current = await getJob(jobId);
  if (!current) throw new Error("Shopping job not found.");
  const updated = { ...update(current), updatedAt: new Date().toISOString() };
  const destination = jobPath(jobId);
  const temporary = `${destination}.${crypto.randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(updated), "utf8");
  await rename(temporary, destination);
  return updated;
}

export async function updateAgent(
  jobId: string,
  agentId: AgentId,
  update: (agent: ShoppingJob["agents"][AgentId], job: ShoppingJob) => ShoppingJob["agents"][AgentId],
): Promise<ShoppingJob> {
  return updateJob(jobId, (job) => ({
    ...job,
    agents: {
      ...job.agents,
      [agentId]: update(job.agents[agentId], job),
    },
  }));
}
