import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { StatusBadge } from "../../components/staff/status-badge";
import {
  convertQuotation,
  convertRequest,
  createVisit,
  fetchCustomerAddresses,
  fetchLookups,
  getRecord,
  listRecords,
  saveRecord,
  setVisitStatus,
  submitRecord,
  type StaffDoc,
  type StaffLookups,
} from "../../lib/staff-api";
import { todayKey } from "../../lib/company-time";

type FieldKind = "text" | "textarea" | "select" | "date" | "datetime" | "number" | "check" | "items" | "skills" | "members";
type LookupKey = keyof StaffLookups;

interface FieldSpec {
  key: string;
  label: string;
  kind?: FieldKind;
  options?: string[];
  lookup?: LookupKey;
  required?: boolean;
}

interface ModuleSpec {
  doctype: string;
  title: string;
  singular: string;
  columns: Array<{ key: string; label: string }>;
  fields: FieldSpec[];
  statuses?: string[];
  canSubmit?: boolean;
}

const MODULES: Record<string, ModuleSpec> = {
  requests: {
    doctype: "Service Request",
    title: "Requests",
    singular: "request",
    canSubmit: true,
    statuses: ["Open", "Quotation", "Converted", "Due Soon", "Overdue", "On Hold", "Closed"],
    columns: [
      { key: "name", label: "Request" },
      { key: "customer_name", label: "Customer" },
      { key: "subject", label: "Problem" },
      { key: "priority", label: "Priority" },
      { key: "status", label: "Status" },
      { key: "due_date", label: "Due" },
    ],
    fields: [
      { key: "customer", label: "Customer", kind: "select", lookup: "customers", required: true },
      { key: "subject", label: "Problem", required: true },
      { key: "description", label: "Details", kind: "textarea" },
      { key: "type", label: "Service type", kind: "select", lookup: "service_types", required: true },
      { key: "priority", label: "Priority", kind: "select", options: ["Low", "Medium", "High", "Critical"] },
      { key: "customer_address", label: "Service address", kind: "select", lookup: "addresses" },
      { key: "customer_contact", label: "Contact", kind: "select", lookup: "contacts" },
      { key: "item_code", label: "Service item", kind: "select", lookup: "items", required: true },
      { key: "preferred_date_1", label: "Preferred date", kind: "date" },
      { key: "preferred_time", label: "Preferred window", kind: "select", options: ["Anytime", "Morning", "Afternoon", "Evening"] },
      { key: "due_date", label: "Due date", kind: "date" },
    ],
  },
  quotations: {
    doctype: "Service Quotation",
    title: "Quotations",
    singular: "quotation",
    canSubmit: true,
    statuses: ["Open", "Ordered", "Converted", "On Hold", "Closed", "Lost"],
    columns: [
      { key: "name", label: "Quotation" },
      { key: "customer_name", label: "Customer" },
      { key: "type", label: "Type" },
      { key: "grand_total", label: "Total" },
      { key: "status", label: "Status" },
    ],
    fields: [
      { key: "party_name", label: "Customer", kind: "select", lookup: "customers", required: true },
      { key: "type", label: "Service type", kind: "select", lookup: "service_types" },
      { key: "priority", label: "Priority", kind: "select", options: ["Low", "Medium", "High", "Critical"] },
      { key: "service_address", label: "Service address", kind: "select", lookup: "addresses" },
      { key: "due_date", label: "Due date", kind: "date" },
      { key: "items", label: "Lines", kind: "items" },
    ],
  },
  orders: {
    doctype: "Service Order",
    title: "Orders",
    singular: "order",
    canSubmit: true,
    statuses: ["Open", "Scheduled", "Dispatched", "In Progress", "Review", "Completed"],
    columns: [
      { key: "name", label: "Order" },
      { key: "customer_name", label: "Customer" },
      { key: "type", label: "Type" },
      { key: "priority", label: "Priority" },
      { key: "status", label: "Status" },
      { key: "grand_total", label: "Total" },
    ],
    fields: [
      { key: "customer", label: "Customer", kind: "select", lookup: "customers", required: true },
      { key: "type", label: "Service type", kind: "select", lookup: "service_types" },
      { key: "priority", label: "Priority", kind: "select", options: ["Low", "Medium", "High", "Critical"] },
      { key: "service_area", label: "Service area", kind: "select", lookup: "service_areas" },
      { key: "customer_address", label: "Service address", kind: "select", lookup: "addresses" },
      { key: "due_date", label: "Due date", kind: "date" },
      { key: "preferred_date_1", label: "Preferred date", kind: "date" },
      { key: "items", label: "Lines", kind: "items" },
    ],
  },
  appointments: {
    doctype: "Service Appointment",
    title: "Appointments",
    singular: "appointment",
    canSubmit: true,
    statuses: ["Unassigned", "Scheduled", "Dispatched", "En route", "On site", "Paused", "Completed", "Cancelled"],
    columns: [
      { key: "name", label: "Visit" },
      { key: "customer_name", label: "Customer" },
      { key: "scheduled_start_datetime", label: "Start" },
      { key: "technician_name", label: "Technician" },
      { key: "status", label: "Status" },
    ],
    fields: [
      { key: "customer", label: "Customer", kind: "select", lookup: "customers", required: true },
      { key: "service_order", label: "Service order", kind: "select", lookup: "service_orders" },
      { key: "service_type", label: "Service type", kind: "select", lookup: "service_types" },
      { key: "scheduled_start_datetime", label: "Start", kind: "datetime", required: true },
      { key: "scheduled_finish_datetime", label: "Finish", kind: "datetime", required: true },
      { key: "arrival_window_start", label: "Arrival window start", kind: "datetime" },
      { key: "arrival_window_end", label: "Arrival window end", kind: "datetime" },
      { key: "service_team", label: "Team", kind: "select", lookup: "teams" },
      { key: "primary_technician", label: "Primary technician", kind: "select", lookup: "technicians" },
      { key: "description", label: "Notes", kind: "textarea" },
      { key: "items", label: "Lines", kind: "items" },
    ],
  },
  technicians: {
    doctype: "Service Technician",
    title: "Technicians",
    singular: "technician",
    columns: [
      { key: "name", label: "ID" },
      { key: "full_name", label: "Name" },
      { key: "service_area", label: "Area" },
      { key: "active", label: "Active" },
    ],
    fields: [
      { key: "full_name", label: "Name", required: true },
      { key: "employee", label: "Employee", kind: "select", lookup: "employees" },
      { key: "service_area", label: "Service area", kind: "select", lookup: "service_areas" },
      { key: "color", label: "Color" },
      { key: "active", label: "Active", kind: "check" },
      { key: "skills", label: "Skills", kind: "skills" },
    ],
  },
  teams: {
    doctype: "Service Team",
    title: "Teams",
    singular: "team",
    columns: [
      { key: "team_name", label: "Team" },
      { key: "service_area", label: "Area" },
    ],
    fields: [
      { key: "team_name", label: "Team name", required: true },
      { key: "service_area", label: "Service area", kind: "select", lookup: "service_areas" },
      { key: "color", label: "Color" },
      { key: "members", label: "Members", kind: "members" },
    ],
  },
  skills: {
    doctype: "Service Technician Skill",
    title: "Skills",
    singular: "skill",
    columns: [
      { key: "name", label: "ID" },
      { key: "skill", label: "Skill" },
    ],
    fields: [{ key: "skill", label: "Skill", required: true }],
  },
  areas: {
    doctype: "Service Area",
    title: "Service areas",
    singular: "service area",
    columns: [
      { key: "name", label: "Area" },
      { key: "service_area", label: "Name" },
    ],
    fields: [{ key: "service_area", label: "Area name", required: true }],
  },
  repairs: {
    doctype: "Repair Order",
    title: "Repairs",
    singular: "repair",
    canSubmit: true,
    statuses: ["Open", "Dispatched", "Returned"],
    columns: [
      { key: "name", label: "Repair" },
      { key: "customer", label: "Customer" },
      { key: "service_order", label: "Order" },
      { key: "repair_status", label: "Repair" },
      { key: "status", label: "Status" },
    ],
    fields: [
      { key: "service_order", label: "Service order", kind: "select", lookup: "service_orders", required: true },
      { key: "customer", label: "Customer", kind: "select", lookup: "customers" },
      { key: "supplier", label: "Repair vendor", kind: "select", lookup: "suppliers", required: true },
      { key: "item_code", label: "Item", kind: "select", lookup: "items", required: true },
      { key: "warranty_amc_status", label: "Warranty / AMC", kind: "select", options: ["Under Warranty", "Out of Warranty", "Under AMC", "Out of AMC"], required: true },
      { key: "repair_status", label: "Repair status", kind: "select", options: ["Pending", "Repaired", "Replaced", "Rejected"] },
    ],
  },
};

export function RecordsPage({ moduleKey }: { moduleKey: keyof typeof MODULES }) {
  const spec = MODULES[moduleKey];
  const [rows, setRows] = useState<StaffDoc[]>([]);
  const [lookups, setLookups] = useState<StaffLookups | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<StaffDoc | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [list, lookupData] = await Promise.all([listRecords(spec.doctype, search, status), lookups ? Promise.resolve(lookups) : fetchLookups()]);
      setRows(list);
      if (!lookups) setLookups(lookupData);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [lookups, search, spec.doctype, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openRow = async (name: string) => {
    try {
      setSelected(await getRecord(spec.doctype, name));
      setCreating(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-xl font-semibold">{spec.title}</h2>
            <p className="text-sm text-slate-500">Staff records stay in ERPNext. This desk is the working list.</p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${spec.title.toLowerCase()}`} className="w-56" />
            {spec.statuses ? (
              <select className="h-9 rounded-md border border-slate-200 px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">All statuses</option>
                {spec.statuses.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            ) : null}
            <Button
              onClick={() => {
                setCreating(true);
                setSelected(emptyDoc(spec, lookups));
              }}
            >
              New {spec.singular}
            </Button>
          </div>
        </header>
        {error ? <p className="bg-rose-50 px-5 py-2 text-sm text-rose-800">{error}</p> : null}
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {spec.columns.map((column) => (
                  <th key={column.key} className="px-4 py-2 font-medium">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-4 py-6 text-slate-500" colSpan={spec.columns.length}>
                    Loading…
                  </td>
                </tr>
              ) : null}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-slate-500" colSpan={spec.columns.length}>
                    No {spec.title.toLowerCase()} yet.
                  </td>
                </tr>
              ) : null}
              {rows.map((row) => (
                <tr key={String(row.name)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50" onClick={() => void openRow(String(row.name))}>
                  {spec.columns.map((column) => (
                    <td key={column.key} className="px-4 py-2">
                      {column.key === "status" || column.key === "priority" || column.key === "repair_status" ? (
                        <StatusBadge value={row[column.key]} />
                      ) : (
                        formatCell(row[column.key])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {selected ? (
        <RecordDrawer
          spec={spec}
          doc={selected}
          creating={creating}
          lookups={lookups}
          onClose={() => {
            setSelected(null);
            setCreating(false);
          }}
          onSaved={async (doc) => {
            setSelected(doc);
            setCreating(false);
            await load();
          }}
        />
      ) : null}
    </div>
  );
}

function emptyDoc(spec: ModuleSpec, lookups: StaffLookups | null): StaffDoc {
  const doc: StaffDoc = { doctype: spec.doctype };
  if (spec.doctype === "Service Request" || spec.doctype === "Service Order") {
    doc.priority = "Medium";
    doc.type = lookups?.service_types[0]?.name || "Service";
  }
  if (spec.doctype === "Service Quotation") {
    doc.priority = "Medium";
    doc.type = lookups?.service_types[0]?.name || "Service";
    doc.items = [{ item_code: lookups?.items[0]?.name || "", qty: 1, rate: lookups?.items[0]?.standard_rate || 0 }];
  }
  if (spec.doctype === "Service Order") {
    doc.items = [{ item_code: lookups?.items[0]?.name || "", qty: 1, rate: lookups?.items[0]?.standard_rate || 0 }];
  }
  if (spec.doctype === "Service Appointment") {
    const day = todayKey();
    doc.scheduled_start_datetime = `${day} 09:00:00`;
    doc.scheduled_finish_datetime = `${day} 11:00:00`;
    doc.items = [{ item_code: lookups?.items[0]?.name || "", qty: 1, rate: lookups?.items[0]?.standard_rate || 0 }];
  }
  if (spec.doctype === "Service Technician") doc.active = 1;
  if (spec.doctype === "Repair Order") {
    doc.warranty_amc_status = "Out of Warranty";
    doc.repair_status = "Pending";
    doc.service_order = lookups?.service_orders[0]?.name || "";
    doc.customer = lookups?.service_orders[0]?.customer || lookups?.customers[0]?.name || "";
    doc.supplier = lookups?.suppliers[0]?.name || "";
    doc.item_code = lookups?.items[0]?.name || "";
  }
  return doc;
}

function formatCell(value: unknown): string {
  if (value == null || value === "") return "—";
  if (typeof value === "number") return String(value);
  return String(value);
}

function RecordDrawer({
  spec,
  doc,
  creating,
  lookups,
  onClose,
  onSaved,
}: {
  spec: ModuleSpec;
  doc: StaffDoc;
  creating: boolean;
  lookups: StaffLookups | null;
  onClose: () => void;
  onSaved: (doc: StaffDoc) => Promise<void>;
}) {
  const [form, setForm] = useState<StaffDoc>(doc);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const addresses = useMemo(() => lookups?.addresses || [], [lookups]);

  useEffect(() => {
    setForm(doc);
  }, [doc]);

  useEffect(() => {
    const customer = String(form.customer || form.party_name || "");
    if (!customer) return;
    void fetchCustomerAddresses(customer).then((rows) => {
      if (rows.length && lookups) {
        lookups.addresses = rows;
      }
    });
  }, [form.customer, form.party_name, lookups]);

  const setField = (key: string, value: unknown) =>
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "service_order" && spec.doctype === "Repair Order") {
        const order = lookups?.service_orders.find((row) => row.name === value);
        if (order?.customer) next.customer = order.customer;
      }
      return next;
    });

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const saved = await saveRecord(spec.doctype, form);
      await onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      if (form.name) await onSaved(await getRecord(spec.doctype, String(form.name)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="flex w-[420px] shrink-0 flex-col border-l border-slate-200 bg-white">
      <div className="flex items-start justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">{creating ? `New ${spec.singular}` : String(form.name)}</p>
          <h3 className="text-lg font-semibold">{spec.singular}</h3>
        </div>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {error ? <p className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        {form.status ? <StatusBadge value={form.status} /> : null}
        {spec.fields.map((field) => (
          <FieldInput key={field.key} field={field} value={form[field.key]} lookups={lookups} addresses={addresses} onChange={(value) => setField(field.key, value)} />
        ))}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-slate-200 px-4 py-3">
        <Button disabled={busy} onClick={() => void save()}>
          Save
        </Button>
        {spec.canSubmit && form.name && form.docstatus === 0 ? (
          <Button variant="outline" disabled={busy} onClick={() => void run(() => submitRecord(spec.doctype, String(form.name)))}>
            Submit
          </Button>
        ) : null}
        {spec.doctype === "Service Request" && form.name && form.docstatus === 1 ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => convertRequest(String(form.name), "quotation"))}>
              Make quotation
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => convertRequest(String(form.name), "order"))}>
              Make order
            </Button>
          </>
        ) : null}
        {spec.doctype === "Service Quotation" && form.name ? (
          <Button variant="outline" disabled={busy} onClick={() => void run(() => convertQuotation(String(form.name)))}>
            Make order
          </Button>
        ) : null}
        {spec.doctype === "Service Order" && form.name ? (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              void run(() =>
                createVisit({
                  service_order: String(form.name),
                  scheduled_start_datetime: `${todayKey()} 09:00:00`,
                  scheduled_finish_datetime: `${todayKey()} 11:00:00`,
                })
              )
            }
          >
            Create visit
          </Button>
        ) : null}
        {spec.doctype === "Service Appointment" && form.name ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => setVisitStatus(String(form.name), "Dispatched"))}>
              Dispatch
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => setVisitStatus(String(form.name), "Completed"))}>
              Complete
            </Button>
          </>
        ) : null}
      </div>
    </aside>
  );
}

function FieldInput({
  field,
  value,
  lookups,
  addresses,
  onChange,
}: {
  field: FieldSpec;
  value: unknown;
  lookups: StaffLookups | null;
  addresses: StaffLookups["addresses"];
  onChange: (value: unknown) => void;
}) {
  const label = (
    <span className="mb-1 block text-xs font-medium text-slate-600">
      {field.label}
      {field.required ? " *" : ""}
    </span>
  );
  if (field.kind === "textarea") {
    return (
      <label className="block text-sm">
        {label}
        <textarea className="min-h-20 w-full rounded-md border border-slate-200 px-2 py-1.5" value={String(value || "")} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }
  if (field.kind === "check") {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} />
        {field.label}
      </label>
    );
  }
  if (field.kind === "select") {
    const options = field.options
      ? field.options.map((item) => ({ value: item, label: item }))
      : lookupOptions(field.lookup, lookups, addresses);
    return (
      <label className="block text-sm">
        {label}
        <select className="w-full rounded-md border border-slate-200 px-2 py-1.5" value={String(value || "")} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  if (field.kind === "items") {
    const items = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
    return (
      <div>
        {label}
        {items.map((item, index) => (
          <div key={index} className="mb-2 grid grid-cols-3 gap-2">
            <select
              className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={String(item.item_code || "")}
              onChange={(e) => {
                const next = [...items];
                const chosen = lookups?.items.find((row) => row.name === e.target.value);
                next[index] = { ...item, item_code: e.target.value, rate: chosen?.standard_rate || item.rate || 0 };
                onChange(next);
              }}
            >
              <option value="">Item</option>
              {(lookups?.items || []).map((row) => (
                <option key={row.name} value={row.name}>
                  {row.item_name || row.name}
                </option>
              ))}
            </select>
            <input
              className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              type="number"
              value={Number(item.qty || 1)}
              onChange={(e) => {
                const next = [...items];
                next[index] = { ...item, qty: Number(e.target.value) };
                onChange(next);
              }}
            />
            <input
              className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              type="number"
              value={Number(item.rate || 0)}
              onChange={(e) => {
                const next = [...items];
                next[index] = { ...item, rate: Number(e.target.value) };
                onChange(next);
              }}
            />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, { item_code: "", qty: 1, rate: 0 }])}>
          Add line
        </Button>
      </div>
    );
  }
  if (field.kind === "skills") {
    const rows = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
    const selected = new Set(rows.map((row) => String(row.skill || "")));
    return (
      <div>
        {label}
        <div className="space-y-1">
          {(lookups?.skills || []).map((skill) => (
            <label key={skill.name} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.has(skill.name)}
                onChange={(e) => {
                  if (e.target.checked) onChange([...rows, { skill: skill.name }]);
                  else onChange(rows.filter((row) => row.skill !== skill.name));
                }}
              />
              {skill.skill || skill.name}
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (field.kind === "members") {
    const rows = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
    return (
      <div>
        {label}
        {(lookups?.technicians || []).map((tech) => {
          const current = rows.find((row) => row.service_technician === tech.name);
          return (
            <label key={tech.name} className="mb-1 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(current)}
                onChange={(e) => {
                  if (e.target.checked) onChange([...rows, { service_technician: tech.name, is_lead: rows.length === 0 ? 1 : 0 }]);
                  else onChange(rows.filter((row) => row.service_technician !== tech.name));
                }}
              />
              {tech.full_name || tech.name}
            </label>
          );
        })}
      </div>
    );
  }
  const inputType = field.kind === "date" ? "date" : field.kind === "datetime" ? "datetime-local" : field.kind === "number" ? "number" : "text";
  const display = field.kind === "datetime" ? String(value || "").replace(" ", "T").slice(0, 16) : String(value || "");
  return (
    <label className="block text-sm">
      {label}
      <input
        className="w-full rounded-md border border-slate-200 px-2 py-1.5"
        type={inputType}
        value={display}
        onChange={(e) => onChange(field.kind === "datetime" ? e.target.value.replace("T", " ") + ":00" : e.target.value)}
      />
    </label>
  );
}

function lookupOptions(
  lookup: FieldSpec["lookup"],
  lookups: StaffLookups | null,
  addresses: StaffLookups["addresses"]
): Array<{ value: string; label: string }> {
  if (!lookup || !lookups) return [];
  if (lookup === "customers") return lookups.customers.map((row) => ({ value: row.name, label: row.customer_name || row.name }));
  if (lookup === "items") return lookups.items.map((row) => ({ value: row.name, label: row.item_name || row.name }));
  if (lookup === "addresses") return addresses.map((row) => ({ value: row.name, label: [row.address_line1, row.city].filter(Boolean).join(", ") || row.name }));
  if (lookup === "contacts") return lookups.contacts.map((row) => ({ value: row.name, label: [row.first_name, row.last_name].filter(Boolean).join(" ") || row.name }));
  if (lookup === "service_types") return lookups.service_types.map((row) => ({ value: row.name, label: row.name }));
  if (lookup === "service_areas") return lookups.service_areas.map((row) => ({ value: row.name, label: row.service_area || row.name }));
  if (lookup === "technicians") return lookups.technicians.map((row) => ({ value: row.name, label: row.full_name || row.name }));
  if (lookup === "teams") return lookups.teams.map((row) => ({ value: row.name, label: row.team_name || row.name }));
  if (lookup === "employees") return lookups.employees.map((row) => ({ value: row.name, label: row.employee_name || row.name }));
  if (lookup === "suppliers") return lookups.suppliers.map((row) => ({ value: row.name, label: row.supplier_name || row.name }));
  if (lookup === "service_orders") {
    return (lookups.service_orders || []).map((row) => ({
      value: row.name,
      label: row.customer ? `${row.name} · ${row.customer}` : row.name,
    }));
  }
  return [];
}
