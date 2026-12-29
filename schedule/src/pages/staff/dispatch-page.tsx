import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Map as MapIcon } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { StatusBadge } from "../../components/staff/status-badge";
import { assignVisit, fetchBoard, fetchBoardOptions } from "../../hooks/use-appointments";
import { setVisitStatus } from "../../lib/staff-api";
import type { BoardPayload, BoardTechnician, BoardVisit } from "../schedule/types";
import {
  addDaysKey,
  formatDayHeading,
  formatShortDay,
  formatTime,
  getCompanyTimeZone,
  startOfWeekKey,
  todayKey,
} from "../../lib/company-time";
import { MapsView } from "../../components/schedule/maps-view";

const DAY_START = 7;
const DAY_END = 19;
const SNAP_MIN = 15;
const ROW_H = 72;
const HOUR_W = 88;

const STATUS_COLOR: Record<string, string> = {
  Unassigned: "#cbd5e1",
  Scheduled: "#93c5fd",
  Dispatched: "#c4b5fd",
  "En route": "#fcd34d",
  "On site": "#fdba74",
  Paused: "#d4d4d8",
  Completed: "#86efac",
  Cancelled: "#e5e7eb",
};

function snapMinutes(total: number): number {
  return Math.round(total / SNAP_MIN) * SNAP_MIN;
}

function minutesFromMidnight(wall: string): number {
  const time = wall.slice(11, 16);
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function visitDurationMin(visit: BoardVisit): number {
  const start = minutesFromMidnight(visit.scheduled_start_datetime);
  const end = minutesFromMidnight(visit.scheduled_finish_datetime);
  const sameDay = visit.scheduled_start_datetime.slice(0, 10) === visit.scheduled_finish_datetime.slice(0, 10);
  if (!sameDay) return 120;
  return Math.max(SNAP_MIN, end - start);
}

export function DispatchPage() {
  const [mode, setMode] = useState<"day" | "week" | "month" | "map">("day");
  const [timeZone, setTimeZone] = useState(getCompanyTimeZone);
  const [anchor, setAnchor] = useState(() => todayKey(getCompanyTimeZone()));
  const [filters, setFilters] = useState({ team: "all", skill: "all", service_area: "all", status: "all", service_type: "all" });
  const [choices, setChoices] = useState({ teams: [] as Array<{ value: string; label: string }>, skills: [] as Array<{ value: string; label: string }>, areas: [] as Array<{ value: string; label: string }>, types: [] as Array<{ value: string; label: string }> });
  const [board, setBoard] = useState<BoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<BoardVisit | null>(null);
  const dragging = useRef<string | null>(null);

  const query = useMemo(() => {
    if (mode === "week" || mode === "map") {
      const startKey = mode === "week" ? startOfWeekKey(anchor, timeZone) : anchor;
      const endKey = mode === "week" ? addDaysKey(startKey, 6, timeZone) : anchor;
      return { start: `${startKey} 00:00:00`, end: `${endKey} 23:59:59`, startKey, endKey };
    }
    if (mode === "month") {
      const startKey = `${anchor.slice(0, 7)}-01`;
      const nextMonth = addDaysKey(startKey, 32, timeZone).slice(0, 7) + "-01";
      const endKey = addDaysKey(nextMonth, -1, timeZone);
      return { start: `${startKey} 00:00:00`, end: `${endKey} 23:59:59`, startKey, endKey };
    }
    return { start: `${anchor} 00:00:00`, end: `${anchor} 23:59:59`, startKey: anchor, endKey: anchor };
  }, [anchor, mode, timeZone]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await fetchBoard({
        start: query.start,
        end: query.end,
        team: filters.team !== "all" ? filters.team : undefined,
        skill: filters.skill !== "all" ? filters.skill : undefined,
        service_area: filters.service_area !== "all" ? filters.service_area : undefined,
        status: filters.status !== "all" ? filters.status : undefined,
        service_type: filters.service_type !== "all" ? filters.service_type : undefined,
      });
      setBoard(payload);
      if (payload.time_zone) setTimeZone(payload.time_zone);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filters, query.end, query.start]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      const [teams, skills, areas, types] = await Promise.all([
        fetchBoardOptions("Service Team", ["name", "team_name"]),
        fetchBoardOptions("Service Technician Skill", ["name", "skill"]),
        fetchBoardOptions("Service Area", ["name"]),
        fetchBoardOptions("Service Type", ["name"]),
      ]);
      setChoices({
        teams: teams.map((row) => ({ value: row.name, label: row.team_name || row.name })),
        skills: skills.map((row) => ({ value: row.name, label: row.skill || row.name })),
        areas: areas.map((row) => ({ value: row.name, label: row.name })),
        types: types.map((row) => ({ value: row.name, label: row.name })),
      });
    })();
  }, []);

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let hour = DAY_START; hour < DAY_END; hour += 1) list.push(hour);
    return list;
  }, []);

  const dayWidth = hours.length * HOUR_W;

  const saveMove = async (name: string, startWall: string, finishWall: string, technician?: string) => {
    try {
      await assignVisit({
        name,
        scheduled_start_datetime: startWall,
        scheduled_finish_datetime: finishWall,
        service_technician: technician,
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
      await load();
    }
  };

  const dropOnRow = (technician: string, clientX: number, rowEl: HTMLElement, dayKey: string) => {
    const name = dragging.current;
    dragging.current = null;
    if (!name || !board) return;
    const visit = [...board.visits, ...board.unassigned].find((row) => row.name === name);
    if (!visit) return;
    const rect = rowEl.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left);
    const minutes = snapMinutes(DAY_START * 60 + (x / HOUR_W) * 60);
    const startH = String(Math.floor(minutes / 60)).padStart(2, "0");
    const startM = String(minutes % 60).padStart(2, "0");
    const duration = visitDurationMin(visit);
    const endTotal = minutes + duration;
    const endH = String(Math.floor(endTotal / 60)).padStart(2, "0");
    const endM = String(endTotal % 60).padStart(2, "0");
    void saveMove(name, `${dayKey} ${startH}:${startM}:00`, `${dayKey} ${endH}:${endM}:00`, technician);
  };

  const heading =
    mode === "week"
      ? `${formatShortDay(query.startKey, timeZone)} – ${formatShortDay(query.endKey, timeZone)}`
      : mode === "month"
        ? anchor.slice(0, 7)
        : formatDayHeading(anchor, timeZone);

  const step = (dir: -1 | 1) => {
    if (mode === "month") {
      const [y, m] = anchor.split("-").map(Number);
      const next = m + dir;
      const year = next < 1 ? y - 1 : next > 12 ? y + 1 : y;
      const month = next < 1 ? 12 : next > 12 ? 1 : next;
      setAnchor(`${year}-${String(month).padStart(2, "0")}-01`);
      return;
    }
    setAnchor((current) => addDaysKey(current, dir * (mode === "week" ? 7 : 1), timeZone));
  };

  const weekDays = useMemo(() => {
    const start = startOfWeekKey(anchor, timeZone);
    return Array.from({ length: 7 }, (_, i) => addDaysKey(start, i, timeZone));
  }, [anchor, timeZone]);

  const monthDays = useMemo(() => {
    const startKey = `${anchor.slice(0, 7)}-01`;
    const days: string[] = [];
    let cursor = startKey;
    while (cursor.slice(0, 7) === anchor.slice(0, 7)) {
      days.push(cursor);
      cursor = addDaysKey(cursor, 1, timeZone);
    }
    return days;
  }, [anchor, timeZone]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex rounded-lg border border-slate-200 p-0.5">
          {(["day", "week", "month", "map"] as const).map((value) => (
            <Button key={value} size="sm" variant={mode === value ? "default" : "ghost"} onClick={() => setMode(value)}>
              {value === "map" ? <MapIcon className="mr-1 h-4 w-4" /> : null}
              {value[0].toUpperCase() + value.slice(1)}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label="Previous">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => setAnchor(todayKey(timeZone))}>
          Today
        </Button>
        <Button variant="outline" size="icon" onClick={() => step(1)} aria-label="Next">
          <ChevronRight className="h-4 w-4" />
        </Button>
        <h2 className="text-lg font-semibold">{heading}</h2>
        {loading ? <span className="text-sm text-slate-500">Loading…</span> : null}
        <div className="ml-auto flex flex-wrap gap-2">
          <Filter label="Team" value={filters.team} options={choices.teams} onChange={(team) => setFilters((c) => ({ ...c, team }))} />
          <Filter label="Skill" value={filters.skill} options={choices.skills} onChange={(skill) => setFilters((c) => ({ ...c, skill }))} />
          <Filter label="Area" value={filters.service_area} options={choices.areas} onChange={(service_area) => setFilters((c) => ({ ...c, service_area }))} />
          <Filter
            label="Status"
            value={filters.status}
            options={["Unassigned", "Scheduled", "Dispatched", "En route", "On site", "Paused", "Completed"].map((value) => ({ value, label: value }))}
            onChange={(status) => setFilters((c) => ({ ...c, status }))}
          />
          <Filter label="Type" value={filters.service_type} options={choices.types} onChange={(service_type) => setFilters((c) => ({ ...c, service_type }))} />
        </div>
      </header>
      {error ? <p className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</p> : null}

      {mode === "map" ? (
        <div className="min-h-0 flex-1">
          <MapsView
            selectedDate={new Date(`${anchor}T12:00:00`)}
            durationFilter="date"
            onAppointmentClick={(appointment) => {
              const visit = [...(board?.visits || []), ...(board?.unassigned || [])].find((row) => row.name === appointment.name);
              if (visit) setSelected(visit);
            }}
          />
        </div>
      ) : mode === "month" ? (
        <MonthLoad days={monthDays} visits={[...(board?.visits || []), ...(board?.unassigned || [])]} onPick={(day) => { setAnchor(day); setMode("day"); }} />
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Unassigned</p>
                <p className="text-xs text-slate-500">Drag onto a technician and time</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{board?.unassigned.length || 0}</span>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-4">
              {(board?.unassigned || []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-500">Nothing waiting in this window.</p>
              ) : null}
              {(board?.unassigned || []).map((visit) => (
                <button
                  key={visit.name}
                  type="button"
                  draggable
                  onDragStart={(event) => {
                    dragging.current = visit.name;
                    event.dataTransfer.setData("text/plain", visit.name);
                  }}
                  onClick={() => setSelected(visit)}
                  className="w-full cursor-grab rounded-xl border border-slate-200 bg-[#f8f5ef] p-3 text-left"
                >
                  <p className="truncate text-sm font-semibold">{visit.customer_name || visit.customer || visit.name}</p>
                  <p className="truncate text-xs text-slate-500">{[visit.service_type, visit.service_area].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 text-xs">
                    {formatTime(visit.scheduled_start_datetime, timeZone)} – {formatTime(visit.scheduled_finish_datetime, timeZone)}
                  </p>
                </button>
              ))}
            </div>
          </aside>

          <div className="min-w-0 flex-1 overflow-auto bg-white">
            {mode === "day" ? (
              <DayGrid
                hours={hours}
                dayWidth={dayWidth}
                technicians={board?.technicians || []}
                visits={board?.visits || []}
                dayKey={anchor}
                timeZone={timeZone}
                onDrop={dropOnRow}
                onOpen={setSelected}
                onMove={saveMove}
              />
            ) : (
              <WeekGrid
                days={weekDays}
                technicians={board?.technicians || []}
                visits={board?.visits || []}
                timeZone={timeZone}
                onOpen={setSelected}
                onDropDay={(tech, day, visitName) => {
                  const visit = [...(board?.visits || []), ...(board?.unassigned || [])].find((row) => row.name === visitName);
                  if (!visit) return;
                  const start = `${day} ${visit.scheduled_start_datetime.slice(11)}`;
                  const finish = `${day} ${visit.scheduled_finish_datetime.slice(11)}`;
                  void saveMove(visit.name, start, finish, tech);
                }}
                dragging={dragging}
              />
            )}
          </div>
        </div>
      )}

      {selected ? (
        <VisitDrawer
          visit={selected}
          timeZone={timeZone}
          technicians={board?.technicians || []}
          onClose={() => setSelected(null)}
          onChanged={async () => {
            setSelected(null);
            await load();
          }}
        />
      ) : null}
    </div>
  );
}

function DayGrid({
  hours,
  dayWidth,
  technicians,
  visits,
  dayKey,
  timeZone,
  onDrop,
  onOpen,
  onMove,
}: {
  hours: number[];
  dayWidth: number;
  technicians: BoardTechnician[];
  visits: BoardVisit[];
  dayKey: string;
  timeZone: string;
  onDrop: (technician: string, clientX: number, rowEl: HTMLElement, dayKey: string) => void;
  onOpen: (visit: BoardVisit) => void;
  onMove: (name: string, start: string, finish: string, technician?: string) => Promise<void>;
}) {
  return (
    <div className="min-w-max">
      <div className="sticky top-0 z-10 flex border-b border-slate-200 bg-slate-50">
        <div className="sticky left-0 z-20 w-48 shrink-0 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Technician</div>
        <div className="flex" style={{ width: dayWidth }}>
          {hours.map((hour) => (
            <div key={hour} className="border-l border-slate-200 px-2 py-2 text-xs text-slate-500" style={{ width: HOUR_W }}>
              {hour % 12 || 12}
              {hour < 12 ? " AM" : " PM"}
            </div>
          ))}
        </div>
      </div>
      {technicians.length === 0 ? <p className="p-8 text-sm text-slate-500">No active technicians match these filters.</p> : null}
      {technicians.map((tech) => {
        const rowVisits = visits.filter((visit) =>
          (visit.service_technicians || []).some((row) => row.service_technician === tech.name) || visit.primary_technician === tech.name
        );
        return (
          <div key={tech.name} className="flex border-b border-slate-100" style={{ height: ROW_H }}>
            <div className="sticky left-0 z-10 flex w-48 shrink-0 items-center gap-2 bg-white px-3">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: tech.color || "#16324f" }} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{tech.full_name || tech.name}</p>
                <p className="truncate text-[11px] text-slate-500">{tech.service_area || "Any area"}</p>
              </div>
            </div>
            <div
              className="relative"
              style={{ width: dayWidth, backgroundImage: "linear-gradient(to right, #e2e8f0 1px, transparent 1px)", backgroundSize: `${HOUR_W}px 100%` }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                onDrop(tech.name, event.clientX, event.currentTarget, dayKey);
              }}
            >
              {(tech.leaves || []).map((block, index) => (
                <Blocked key={`leave-${index}`} block={block} dayKey={dayKey} />
              ))}
              {rowVisits.map((visit) => {
                const startMin = Math.max(DAY_START * 60, minutesFromMidnight(visit.scheduled_start_datetime));
                const duration = visitDurationMin(visit);
                const left = ((startMin - DAY_START * 60) / 60) * HOUR_W;
                const width = Math.max(48, (duration / 60) * HOUR_W - 4);
                return (
                  <button
                    key={`${visit.name}-${tech.name}`}
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", visit.name);
                      (event.currentTarget.parentElement as HTMLElement).dataset.drag = visit.name;
                    }}
                    onClick={() => onOpen(visit)}
                    className="absolute top-2 overflow-hidden rounded-md px-2 py-1 text-left text-[11px] shadow-sm"
                    style={{
                      left,
                      width,
                      height: ROW_H - 16,
                      background: STATUS_COLOR[visit.status] || "#bfdbfe",
                      borderLeft: `4px solid ${tech.color || "#16324f"}`,
                    }}
                    onDragEnd={(event) => {
                      const row = event.currentTarget.parentElement;
                      if (!row) return;
                      const rect = row.getBoundingClientRect();
                      const x = Math.max(0, event.clientX - rect.left);
                      const minutes = snapMinutes(DAY_START * 60 + (x / HOUR_W) * 60);
                      const startH = String(Math.floor(minutes / 60)).padStart(2, "0");
                      const startM = String(minutes % 60).padStart(2, "0");
                      const endTotal = minutes + visitDurationMin(visit);
                      const endH = String(Math.floor(endTotal / 60)).padStart(2, "0");
                      const endM = String(endTotal % 60).padStart(2, "0");
                      void onMove(visit.name, `${dayKey} ${startH}:${startM}:00`, `${dayKey} ${endH}:${endM}:00`, tech.name);
                    }}
                  >
                    <span className="block truncate font-semibold">{visit.customer_name || visit.customer}</span>
                    <span className="block truncate opacity-80">{visit.service_type}</span>
                    <span className="block truncate opacity-70">
                      {formatTime(visit.scheduled_start_datetime, timeZone)}
                      {visit.arrival_window_start ? ` · Arrive ${formatTime(visit.arrival_window_start, timeZone)}` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Blocked({ block, dayKey }: { block: { start: string; end: string }; dayKey: string }) {
  if (block.start.slice(0, 10) > dayKey || block.end.slice(0, 10) < dayKey) return null;
  const startMin = block.start.slice(0, 10) < dayKey ? DAY_START * 60 : Math.max(DAY_START * 60, minutesFromMidnight(block.start));
  const endMin = block.end.slice(0, 10) > dayKey ? DAY_END * 60 : Math.min(DAY_END * 60, minutesFromMidnight(block.end) || DAY_END * 60);
  if (endMin <= startMin) return null;
  return (
    <div
      className="absolute inset-y-0 bg-[repeating-linear-gradient(-45deg,transparent,transparent_6px,rgba(100,116,139,0.12)_6px,rgba(100,116,139,0.12)_12px)]"
      style={{ left: ((startMin - DAY_START * 60) / 60) * HOUR_W, width: ((endMin - startMin) / 60) * HOUR_W }}
    />
  );
}

function WeekGrid({
  days,
  technicians,
  visits,
  timeZone,
  onOpen,
  onDropDay,
  dragging,
}: {
  days: string[];
  technicians: BoardTechnician[];
  visits: BoardVisit[];
  timeZone: string;
  onOpen: (visit: BoardVisit) => void;
  onDropDay: (tech: string, day: string, visitName: string) => void;
  dragging: React.MutableRefObject<string | null>;
}) {
  return (
    <div className="min-w-max">
      <div className="sticky top-0 z-10 flex border-b border-slate-200 bg-slate-50">
        <div className="sticky left-0 z-20 w-48 shrink-0 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase text-slate-500">Technician</div>
        {days.map((day) => (
          <div key={day} className="w-40 border-l border-slate-200 px-2 py-2 text-xs font-medium">
            {formatShortDay(day, timeZone)}
          </div>
        ))}
      </div>
      {technicians.map((tech) => (
        <div key={tech.name} className="flex border-b border-slate-100" style={{ minHeight: ROW_H }}>
          <div className="sticky left-0 z-10 flex w-48 shrink-0 items-center bg-white px-3 text-sm font-medium">{tech.full_name || tech.name}</div>
          {days.map((day) => {
            const cell = visits.filter(
              (visit) =>
                visit.scheduled_start_datetime.slice(0, 10) === day &&
                ((visit.service_technicians || []).some((row) => row.service_technician === tech.name) || visit.primary_technician === tech.name)
            );
            return (
              <div
                key={day}
                className="w-40 space-y-1 border-l border-slate-100 p-1"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const name = dragging.current || event.dataTransfer.getData("text/plain");
                  dragging.current = null;
                  if (name) onDropDay(tech.name, day, name);
                }}
              >
                {cell.map((visit) => (
                  <button
                    key={visit.name}
                    type="button"
                    draggable
                    onDragStart={() => {
                      dragging.current = visit.name;
                    }}
                    onClick={() => onOpen(visit)}
                    className="block w-full truncate rounded px-1.5 py-1 text-left text-[11px]"
                    style={{ background: STATUS_COLOR[visit.status] || "#bfdbfe" }}
                  >
                    {formatTime(visit.scheduled_start_datetime, timeZone)} {visit.customer_name || visit.customer}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function MonthLoad({
  days,
  visits,
  onPick,
}: {
  days: string[];
  visits: BoardVisit[];
  onPick: (day: string) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-2 overflow-auto p-4">
      {days.map((day) => {
        const count = visits.filter((visit) => visit.scheduled_start_datetime.slice(0, 10) === day).length;
        return (
          <button key={day} type="button" onClick={() => onPick(day)} className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-sky-300">
            <p className="text-sm font-medium">{day.slice(8)}</p>
            <p className="mt-2 text-2xl font-semibold">{count}</p>
            <p className="text-xs text-slate-500">visits</p>
          </button>
        );
      })}
    </div>
  );
}

function VisitDrawer({
  visit,
  timeZone,
  technicians,
  onClose,
  onChanged,
}: {
  visit: BoardVisit;
  timeZone: string;
  technicians: BoardTechnician[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [tech, setTech] = useState(visit.primary_technician || "");
  const [start, setStart] = useState(visit.scheduled_start_datetime.slice(0, 16).replace(" ", "T"));
  const [finish, setFinish] = useState(visit.scheduled_finish_datetime.slice(0, 16).replace(" ", "T"));
  const [error, setError] = useState("");

  const save = async () => {
    try {
      await assignVisit({
        name: visit.name,
        scheduled_start_datetime: start.replace("T", " ") + ":00",
        scheduled_finish_datetime: finish.replace("T", " ") + ":00",
        service_technician: tech || undefined,
      });
      await onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const mark = async (status: string) => {
    try {
      await setVisitStatus(visit.name, status);
      await onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
      <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">{visit.name}</p>
          <h3 className="text-lg font-semibold">{visit.customer_name || visit.customer}</h3>
          <div className="mt-1">
            <StatusBadge value={visit.status} />
          </div>
        </div>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
        {error ? <p className="rounded bg-rose-50 px-3 py-2 text-rose-800">{error}</p> : null}
        <p>{visit.service_type || "Service visit"}</p>
        <p className="text-slate-600">{visit.address_display || visit.service_area || "No service address"}</p>
        <label className="block">
          Start
          <input className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="block">
          Finish
          <input className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5" type="datetime-local" value={finish} onChange={(e) => setFinish(e.target.value)} />
        </label>
        <label className="block">
          Technician
          <select className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5" value={tech} onChange={(e) => setTech(e.target.value)}>
            <option value="">Unassigned</option>
            {technicians.map((row) => (
              <option key={row.name} value={row.name}>
                {row.full_name || row.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-slate-500">Times shown in {timeZone}. {formatTime(visit.scheduled_start_datetime, timeZone)}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void save()}>Save assignment</Button>
          <Button variant="outline" onClick={() => void mark("Dispatched")}>
            Dispatch
          </Button>
          <Button variant="outline" onClick={() => void mark("En route")}>
            En route
          </Button>
          <Button variant="outline" onClick={() => void mark("On site")}>
            On site
          </Button>
          <Button variant="outline" onClick={() => void mark("Completed")}>
            Complete
          </Button>
          <Button variant="destructive" onClick={() => void mark("Cancelled")}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-[140px] bg-white" aria-label={label}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All {label.toLowerCase()}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
