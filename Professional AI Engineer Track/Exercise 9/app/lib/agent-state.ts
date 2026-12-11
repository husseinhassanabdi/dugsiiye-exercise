import type { AgentId, AgentReportById } from "@/app/types/agent";
import { updateAgent, updateJob } from "@/app/lib/job-store";

export async function beginAgent(jobId: string, agentId: AgentId, activity: string): Promise<void> {
  await updateAgent(jobId, agentId, (agent) => ({
    ...agent,
    status: "in_progress",
    progress: 0,
    activity,
    completedTasks: [],
    pendingTasks: agent.pendingTasks,
    findings: [],
    report: null,
    output: null,
    error: null,
    startedAt: new Date().toISOString(),
    completedAt: null,
  }));
  await updateJob(jobId, (job) => ({ ...job, status: "in_progress", error: null }));
}

export async function updateAgentReport<T extends AgentId>(
  jobId: string,
  agentId: T,
  report: AgentReportById[T],
): Promise<void> {
  await updateAgent(jobId, agentId, (agent) => ({ ...agent, report }));
}

export async function completeAgentTask(
  jobId: string,
  agentId: AgentId,
  task: string,
  activity: string,
  finding?: string,
): Promise<void> {
  await updateAgent(jobId, agentId, (agent) => {
    const taskCount = agent.completedTasks.length + agent.pendingTasks.length;
    const completedTasks = agent.completedTasks.includes(task)
      ? agent.completedTasks
      : [...agent.completedTasks, task];
    return {
      ...agent,
      completedTasks,
      pendingTasks: agent.pendingTasks.filter((pendingTask) => pendingTask !== task),
      progress: taskCount === 0 ? 100 : Math.round((completedTasks.length / taskCount) * 100),
      activity,
      findings: finding ? [...agent.findings, finding] : agent.findings,
    };
  });
}

export async function finishAgent(
  jobId: string,
  agentId: AgentId,
  output: string,
  findings: string[] = [],
): Promise<void> {
  await updateAgent(jobId, agentId, (agent) => ({
    ...agent,
    status: "completed",
    progress: 100,
    activity: "All assigned tasks are complete.",
    completedTasks: [...new Set([...agent.completedTasks, ...agent.pendingTasks])],
    pendingTasks: [],
    findings: [...agent.findings, ...findings],
    output,
    error: null,
    completedAt: new Date().toISOString(),
  }));
}

export async function failAgent(jobId: string, agentId: AgentId, error: string): Promise<void> {
  await updateAgent(jobId, agentId, (agent) => ({
    ...agent,
    status: "failed",
    activity: "The agent stopped because its task failed.",
    error,
  }));
}
