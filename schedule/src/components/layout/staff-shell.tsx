import {
  CalendarDays,
  ClipboardList,
  FileText,
  ExternalLink,
  Hammer,
  LayoutDashboard,
  MapPinned,
  Settings,
  Shield,
  Users,
  UsersRound,
  Wrench,
} from "lucide-react";
import { cn } from "../../lib/utils";
import type { StaffBootstrap } from "../../lib/staff-api";

export type StaffRoute =
  | "today"
  | "dispatch"
  | "requests"
  | "quotations"
  | "orders"
  | "appointments"
  | "technicians"
  | "teams"
  | "skills"
  | "areas"
  | "repairs"
  | "setup";

const NAV: Array<{ id: StaffRoute; label: string; icon: typeof LayoutDashboard; group: string }> = [
  { id: "today", label: "Today", icon: LayoutDashboard, group: "Work" },
  { id: "dispatch", label: "Dispatch", icon: CalendarDays, group: "Work" },
  { id: "requests", label: "Requests", icon: ClipboardList, group: "Work" },
  { id: "quotations", label: "Quotations", icon: FileText, group: "Work" },
  { id: "orders", label: "Orders", icon: Wrench, group: "Work" },
  { id: "appointments", label: "Appointments", icon: CalendarDays, group: "Work" },
  { id: "technicians", label: "Technicians", icon: Users, group: "People" },
  { id: "teams", label: "Teams", icon: UsersRound, group: "People" },
  { id: "skills", label: "Skills", icon: Shield, group: "People" },
  { id: "areas", label: "Service areas", icon: MapPinned, group: "People" },
  { id: "repairs", label: "Repairs", icon: Hammer, group: "Shop" },
  { id: "setup", label: "Setup", icon: Settings, group: "Shop" },
];

export function StaffShell({
  route,
  boot,
  onNavigate,
  children,
}: {
  route: StaffRoute;
  boot: StaffBootstrap | null;
  onNavigate: (route: StaffRoute) => void;
  children: React.ReactNode;
}) {
  const groups = ["Work", "People", "Shop"];
  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f4f1ea] text-slate-900">
      <aside className="flex w-60 shrink-0 flex-col bg-[#16324f] text-white">
        <div className="border-b border-white/10 px-5 py-5">
          <p className="text-[11px] uppercase tracking-[0.22em] text-sky-200">Beveren</p>
          <h1 className="mt-1 text-lg font-semibold">Field Service</h1>
          <p className="mt-1 truncate text-xs text-slate-300">{boot?.company || "Staff desk"}</p>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group} className="mb-4">
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">{group}</p>
              {NAV.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={cn(
                      "mb-0.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm",
                      active ? "bg-white text-[#16324f]" : "text-slate-200 hover:bg-white/10"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-3 py-3">
          <a
            href="/desk/service"
            className="mb-3 flex items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/20"
          >
            <ExternalLink className="h-4 w-4" />
            Open desk
          </a>
          <p className="truncate px-1 text-xs font-medium text-white">{boot?.full_name || boot?.user || "Signed in"}</p>
          <p className="truncate px-1 text-xs text-slate-300">{boot?.time_zone || ""}</p>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
    </div>
  );
}
