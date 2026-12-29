import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { fetchDashboard, type DashboardCounts } from "../../lib/staff-api";
import type { StaffRoute } from "../../components/layout/staff-shell";

const CARDS: Array<{ key: keyof DashboardCounts; label: string; hint: string; route: StaffRoute }> = [
  { key: "unassigned", label: "Unassigned visits", hint: "Waiting on the dispatch tray", route: "dispatch" },
  { key: "today_visits", label: "Visits today", hint: "Scheduled in the company day", route: "dispatch" },
  { key: "open_requests", label: "Open requests", hint: "Intake still waiting", route: "requests" },
  { key: "open_quotes", label: "Open quotations", hint: "Waiting for approval", route: "quotations" },
  { key: "open_orders", label: "Open orders", hint: "Jobs still in progress", route: "orders" },
];

export function TodayPage({ onNavigate }: { onNavigate: (route: StaffRoute) => void }) {
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboard()
      .then(setCounts)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div className="flex h-full flex-col overflow-auto p-6">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Dispatch desk</p>
          <h2 className="text-2xl font-semibold">Today</h2>
          <p className="mt-1 text-sm text-slate-600">See what is waiting, then put visits on a technician.</p>
        </div>
        <Button onClick={() => onNavigate("dispatch")}>Open dispatch board</Button>
      </div>
      {error ? <p className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CARDS.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => onNavigate(card.route)}
            className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-sky-300"
          >
            <p className="text-sm text-slate-500">{card.label}</p>
            <p className="mt-2 text-3xl font-semibold">{counts ? counts[card.key] : "—"}</p>
            <p className="mt-2 text-xs text-slate-500">{card.hint}</p>
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <QuickAction title="Log a request" body="Capture the customer, address, and problem." onClick={() => onNavigate("requests")} />
        <QuickAction title="Write a quotation" body="Price labor and parts from ERPNext items." onClick={() => onNavigate("quotations")} />
        <QuickAction title="Book a visit" body="Create an appointment from an open order." onClick={() => onNavigate("orders")} />
      </div>
    </div>
  );
}

function QuickAction({ title, body, onClick }: { title: string; body: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-sky-300">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{body}</p>
    </button>
  );
}
