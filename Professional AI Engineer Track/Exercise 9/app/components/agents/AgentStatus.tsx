import type { AgentStatus as AgentStatusType } from "@/app/types/agent";

const labels: Record<AgentStatusType, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  failed: "Failed",
};

const colors: Record<AgentStatusType, string> = {
  pending: "bg-slate-100 text-slate-500",
  in_progress: "bg-blue-50 text-[#355C7D]",
  completed: "bg-emerald-100 text-emerald-700",
  failed: "bg-rose-100 text-rose-700",
};

export default function AgentStatus({ status }: { status: AgentStatusType }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${colors[status]}`}>
      {status === "completed" ? (
        <span aria-hidden="true">✓</span>
      ) : status === "failed" ? (
        <span aria-hidden="true">!</span>
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full ${status === "in_progress" ? "animate-pulse bg-[#355C7D]" : "bg-slate-400"}`} />
      )}
      {labels[status]}
    </span>
  );
}