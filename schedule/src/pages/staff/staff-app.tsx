import { useEffect, useState } from "react";
import { StaffShell, type StaffRoute } from "../../components/layout/staff-shell";
import { Toaster } from "../../components/ui/toaster";
import { fetchBootstrap, type StaffBootstrap } from "../../lib/staff-api";
import { TodayPage } from "./today-page";
import { DispatchPage } from "./dispatch-page";
import { RecordsPage } from "./records-page";
import { SetupPage } from "./setup-page";

const ROUTES: StaffRoute[] = [
  "today",
  "dispatch",
  "requests",
  "quotations",
  "orders",
  "appointments",
  "technicians",
  "teams",
  "skills",
  "areas",
  "repairs",
  "setup",
];

function routeFromHash(): StaffRoute {
  const value = window.location.hash.replace(/^#\/?/, "") as StaffRoute;
  return ROUTES.includes(value) ? value : "today";
}

export default function StaffApp() {
  const [route, setRoute] = useState<StaffRoute>(routeFromHash);
  const [boot, setBoot] = useState<StaffBootstrap | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener("hashchange", onHash);
    if (!window.location.hash) window.location.hash = "#/today";
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    fetchBootstrap()
      .then(setBoot)
      .catch((err: Error) => setError(err.message));
  }, []);

  const navigate = (next: StaffRoute) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
  };

  return (
    <>
      <StaffShell route={route} boot={boot} onNavigate={navigate}>
        {error ? <p className="bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</p> : null}
        {route === "today" ? <TodayPage onNavigate={navigate} /> : null}
        {route === "dispatch" ? <DispatchPage /> : null}
        {route === "requests" ? <RecordsPage moduleKey="requests" /> : null}
        {route === "quotations" ? <RecordsPage moduleKey="quotations" /> : null}
        {route === "orders" ? <RecordsPage moduleKey="orders" /> : null}
        {route === "appointments" ? <RecordsPage moduleKey="appointments" /> : null}
        {route === "technicians" ? <RecordsPage moduleKey="technicians" /> : null}
        {route === "teams" ? <RecordsPage moduleKey="teams" /> : null}
        {route === "skills" ? <RecordsPage moduleKey="skills" /> : null}
        {route === "areas" ? <RecordsPage moduleKey="areas" /> : null}
        {route === "repairs" ? <RecordsPage moduleKey="repairs" /> : null}
        {route === "setup" ? <SetupPage /> : null}
      </StaffShell>
      <Toaster />
    </>
  );
}
