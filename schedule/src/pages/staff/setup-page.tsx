import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { getRecord, listRecords, saveRecord, type StaffDoc } from "../../lib/staff-api";

export function SetupPage() {
  const [types, setTypes] = useState<StaffDoc[]>([]);
  const [settings, setSettings] = useState<StaffDoc>({});
  const [newType, setNewType] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = async () => {
    try {
      const [typeRows, settingDoc] = await Promise.all([
        listRecords("Service Type"),
        getRecord("Field Service Management Settings"),
      ]);
      setTypes(typeRows);
      setSettings(settingDoc);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="h-full overflow-auto p-6">
      <h2 className="text-2xl font-semibold">Setup</h2>
      <p className="mt-1 text-sm text-slate-600">
        Service types and due-date defaults live here. Customers, items, tax, stock, and invoices stay in ERPNext.
      </p>
      {error ? <p className="mt-4 rounded bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {saved ? <p className="mt-4 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{saved}</p> : null}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold">Service types</h3>
        <div className="mt-3 flex gap-2">
          <input className="rounded-md border border-slate-200 px-2 py-1.5 text-sm" value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="HVAC, Plumbing…" />
          <Button
            onClick={async () => {
              try {
                await saveRecord("Service Type", { name: newType, description: newType });
                setNewType("");
                await load();
              } catch (err) {
                setError((err as Error).message);
              }
            }}
          >
            Add type
          </Button>
        </div>
        <ul className="mt-4 divide-y divide-slate-100">
          {types.map((row) => (
            <li key={String(row.name)} className="py-2 text-sm">
              {String(row.name)}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold">Due dates</h3>
        <label className="mt-3 block text-sm">
          Default days until due
          <input
            className="mt-1 w-40 rounded-md border border-slate-200 px-2 py-1.5"
            type="number"
            value={Number(settings.default_due_date_after || 10)}
            onChange={(e) => setSettings((current) => ({ ...current, default_due_date_after: Number(e.target.value) }))}
          />
        </label>
        <Button
          className="mt-3"
          onClick={async () => {
            try {
              const doc = await saveRecord("Field Service Management Settings", settings);
              setSettings(doc);
              setSaved("Setup saved");
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          Save settings
        </Button>
      </section>
    </div>
  );
}
