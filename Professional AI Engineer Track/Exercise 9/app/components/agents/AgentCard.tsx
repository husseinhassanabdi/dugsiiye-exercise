import { useState } from "react";
import type { AgentState } from "@/app/types/agent";
import AgentDetails from "@/app/components/agents/AgentDetails";
import AgentProgress from "@/app/components/agents/AgentProgress";
import AgentStatus from "@/app/components/agents/AgentStatus";

export default function AgentCard({ agent }: { agent: AgentState }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300">
      <button
        type="button"
        className="w-full text-left"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="font-semibold text-slate-900">{agent.name}</span>
          <AgentStatus status={agent.status} />
        </span>
        <span className="mt-2 block text-sm leading-5 text-slate-500">{agent.activity}</span>
        <span className="mt-4 block"><AgentProgress progress={agent.progress} status={agent.status} /></span>
        <span className="mt-3 block text-xs text-slate-400">
          {agent.completedTasks.length} of {agent.completedTasks.length + agent.pendingTasks.length} tasks complete
          <span className="float-right font-medium text-[#1E3A5F]">{expanded ? "Hide details −" : "View details +"}</span>
        </span>
      </button>
      {expanded && <AgentDetails agent={agent} />}
    </article>
  );
}