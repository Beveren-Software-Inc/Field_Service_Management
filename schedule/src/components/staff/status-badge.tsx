import { cn } from "../../lib/utils";

const TONES: Record<string, string> = {
  Open: "bg-sky-100 text-sky-800",
  Unassigned: "bg-slate-200 text-slate-800",
  Scheduled: "bg-blue-100 text-blue-800",
  Dispatched: "bg-violet-100 text-violet-800",
  "En route": "bg-amber-100 text-amber-900",
  "On site": "bg-orange-100 text-orange-900",
  Paused: "bg-zinc-200 text-zinc-800",
  Completed: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-stone-200 text-stone-600",
  Quotation: "bg-indigo-100 text-indigo-800",
  Converted: "bg-emerald-100 text-emerald-800",
  Ordered: "bg-emerald-100 text-emerald-800",
  "Due Soon": "bg-amber-100 text-amber-900",
  Overdue: "bg-rose-100 text-rose-800",
  "On Hold": "bg-stone-200 text-stone-700",
  Closed: "bg-slate-200 text-slate-700",
  "In Progress": "bg-orange-100 text-orange-900",
  Review: "bg-violet-100 text-violet-800",
  Low: "bg-slate-100 text-slate-700",
  Medium: "bg-sky-100 text-sky-800",
  High: "bg-amber-100 text-amber-900",
  Critical: "bg-rose-100 text-rose-800",
};

export function StatusBadge({ value }: { value?: unknown }) {
  const text = value == null || value === "" ? "—" : String(value);
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", TONES[text] || "bg-muted text-foreground")}>
      {text}
    </span>
  );
}
