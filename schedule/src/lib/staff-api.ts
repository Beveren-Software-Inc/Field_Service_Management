import { callMethod } from "./frappe";

export interface StaffBootstrap {
  user: string;
  full_name: string;
  company: string;
  currency: string;
  time_zone: string;
  today: string;
}

export interface DashboardCounts {
  unassigned: number;
  today_visits: number;
  open_requests: number;
  open_orders: number;
  open_quotes: number;
}

export interface LookupCustomer {
  name: string;
  customer_name?: string;
}

export interface LookupItem {
  name: string;
  item_name?: string;
  standard_rate?: number;
  stock_uom?: string;
}

export interface StaffLookups {
  company: string;
  currency: string;
  customers: LookupCustomer[];
  items: LookupItem[];
  addresses: Array<{ name: string; address_title?: string; address_line1?: string; city?: string }>;
  contacts: Array<{ name: string; first_name?: string; last_name?: string; phone?: string; mobile_no?: string }>;
  service_types: Array<{ name: string }>;
  service_areas: Array<{ name: string; service_area?: string }>;
  technicians: Array<{ name: string; full_name?: string; service_area?: string; active?: number; color?: string }>;
  teams: Array<{ name: string; team_name?: string; service_area?: string; color?: string }>;
  skills: Array<{ name: string; skill?: string }>;
  employees: Array<{ name: string; employee_name?: string }>;
  suppliers: Array<{ name: string; supplier_name?: string }>;
  service_orders: Array<{ name: string; customer?: string; status?: string }>;
}

export type StaffDoc = Record<string, unknown> & { name?: string; doctype?: string; docstatus?: number };

const STAFF = "beveren_fsm.field_service_management.api.staff";

export function fetchBootstrap() {
  return callMethod<StaffBootstrap>(`${STAFF}.bootstrap`);
}

export function fetchDashboard() {
  return callMethod<DashboardCounts>(`${STAFF}.dashboard`);
}

export function fetchLookups() {
  return callMethod<StaffLookups>(`${STAFF}.lookups`);
}

export function listRecords(doctype: string, search?: string, status?: string) {
  return callMethod<StaffDoc[]>(`${STAFF}.list_records`, { doctype, search, status, limit: 150 });
}

export function getRecord(doctype: string, name?: string) {
  return callMethod<StaffDoc>(`${STAFF}.get_record`, { doctype, name });
}

export function saveRecord(doctype: string, doc: StaffDoc) {
  return callMethod<StaffDoc>(`${STAFF}.save_record`, { doctype, doc }, true);
}

export function submitRecord(doctype: string, name: string) {
  return callMethod<StaffDoc>(`${STAFF}.submit_record`, { doctype, name }, true);
}

export function convertRequest(name: string, target: "quotation" | "order") {
  return callMethod<{ doctype: string; name: string }>(`${STAFF}.convert_request`, { name, target }, true);
}

export function convertQuotation(name: string) {
  return callMethod<{ doctype: string; name: string }>(`${STAFF}.convert_quotation`, { name }, true);
}

export function createVisit(params: {
  service_order: string;
  scheduled_start_datetime?: string;
  scheduled_finish_datetime?: string;
  service_technician?: string;
  service_team?: string;
}) {
  return callMethod<StaffDoc>(`${STAFF}.create_visit`, params, true);
}

export function setVisitStatus(name: string, status: string) {
  return callMethod<StaffDoc>(`${STAFF}.set_visit_status`, { name, status }, true);
}

export function fetchCustomerAddresses(customer: string) {
  return callMethod<Array<{ name: string; address_line1?: string; city?: string }>>(
    `${STAFF}.customer_addresses`,
    { customer }
  );
}
