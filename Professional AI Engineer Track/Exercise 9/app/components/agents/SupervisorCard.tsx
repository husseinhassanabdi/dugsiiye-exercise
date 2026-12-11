import { useState } from "react";
import type { AgentState } from "@/app/types/agent";
import AgentDetails from "@/app/components/agents/AgentDetails";
import AgentProgress from "@/app/components/agents/AgentProgress";
import AgentStatus from "@/app/components/agents/AgentStatus";

export default function SupervisorCard({
  agent,
  workerAgents,
}: {
  agent: AgentState;
  workerAgents: AgentState[];
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <article className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-6 sm:p-7">
      <button
        type="button"
        className="w-full text-left"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#1E3A5F] text-lg font-bold text-white">S</span>
            <span>
              <span className="block text-lg font-bold text-slate-950">Supervisor Agent</span>
              <span className="mt-0.5 block text-sm text-slate-500">Orchestrates and verifies the entire research workflow</span>
            </span>
          </span>
          <AgentStatus status={agent.status} />
        </span>
        <span className="mt-6 block text-sm text-slate-600">{agent.activity}</span>
        <span className="mt-3 block"><AgentProgress progress={agent.progress} status={agent.status} /></span>
        <span className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>{agent.completedTasks.length} of {agent.completedTasks.length + agent.pendingTasks.length} workflow checks complete</span>
          <span className="font-semibold text-[#1E3A5F]">{expanded ? "Hide details −" : "View details +"}</span>
        </span>
      </button>
      {expanded && (
        <>
          <AgentDetails agent={agent} />
          <div className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="font-semibold text-slate-800">Delegated agent outcomes</h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {workerAgents.map((worker) => (
                <li key={worker.id} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">{worker.name}</span>
                    <AgentStatus status={worker.status} />
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-500">{worker.output ?? worker.error ?? worker.activity}</p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </article>
  );
}