import type { AgentStatus } from "@/app/types/agent";

export default function AgentProgress({
  progress,
  status,
}: {
  progress: number;
  status: AgentStatus;
}) {
  const fillColor =
    status === "failed"
      ? "bg-rose-500"
      : status === "completed"
        ? "bg-emerald-500"
        : "bg-[#355C7D]";
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${progress}% complete`}
      >
        <div className={`h-full rounded-full transition-all duration-500 ${fillColor}`} style={{ width: `${progress}%` }} />
      </div>
      <span className="w-9 text-right text-xs font-semibold tabular-nums text-slate-500">{progress}%</span>
    </div>
  );
}