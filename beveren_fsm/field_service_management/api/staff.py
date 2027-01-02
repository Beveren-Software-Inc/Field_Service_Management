"""Staff desk API for the Field Service SPA.

Reads and writes the existing service doctypes. ERPNext remains the system of
record for Customer, Item, Address, Stock, Tax, and Sales Invoice.
"""

from __future__ import annotations

import json

import frappe
from frappe import _
from frappe.utils import add_days, cint, flt, getdate, now_datetime, today

from beveren_fsm.field_service_management.selling import align_selling_price_list

STAFF_DOCTYPES = {
	"Service Request",
	"Service Quotation",
	"Service Order",
	"Service Appointment",
	"Service Report",
	"Service Technician",
	"Service Team",
	"Service Technician Skill",
	"Service Area",
	"Service Type",
	"Service Specialization",
	"Repair Order",
	"Repair Shipment",
	"AMC Contract",
	"Product Location",
	"Field Service Management Settings",
}

LIST_FIELDS = {
	"Service Request": [
		"name",
		"subject",
		"customer",
		"status",
		"priority",
		"type",
		"posting_date",
		"due_date",
		"customer_address",
		"docstatus",
	],
	"Service Quotation": [
		"name",
		"party_name",
		"status",
		"priority",
		"type",
		"posting_date",
		"due_date",
		"grand_total",
		"service_request",
		"docstatus",
	],
	"Service Order": [
		"name",
		"customer",
		"status",
		"priority",
		"type",
		"posting_date",
		"due_date",
		"grand_total",
		"service_request",
		"service_quotation",
		"service_area",
		"docstatus",
	],
	"Service Appointment": [
		"name",
		"customer",
		"status",
		"service_type",
		"service_order",
		"scheduled_start_datetime",
		"scheduled_finish_datetime",
		"primary_technician",
		"service_team",
		"docstatus",
	],
	"Service Report": ["name", "service_appointment", "customer", "posting_date", "docstatus"],
	"Service Technician": [
		"name",
		"full_name",
		"employee",
		"service_area",
		"specialization",
		"active",
		"color",
	],
	"Service Team": ["name", "team_name", "service_area", "color"],
	"Service Technician Skill": ["name", "skill", "proficiency"],
	"Service Area": ["name", "service_area"],
	"Service Type": ["name"],
	"Service Specialization": ["name"],
	"Repair Order": [
		"name",
		"service_order",
		"customer",
		"supplier",
		"status",
		"repair_status",
		"posting_date",
		"docstatus",
	],
	"Repair Shipment": ["name", "repair_order", "status", "posting_date", "docstatus"],
	"AMC Contract": ["name", "customer", "status", "start_date", "end_date", "docstatus"],
	"Product Location": ["name"],
}

SEARCH_FIELDS = {
	"Service Request": ["name", "subject", "customer"],
	"Service Quotation": ["name", "party_name"],
	"Service Order": ["name", "customer"],
	"Service Appointment": ["name", "customer", "service_order"],
	"Service Technician": ["name", "full_name"],
	"Service Team": ["name", "team_name"],
	"Service Technician Skill": ["name", "skill"],
	"Service Area": ["name", "service_area"],
	"Repair Order": ["name", "customer", "service_order"],
	"Repair Shipment": ["name", "repair_order"],
	"AMC Contract": ["name", "customer"],
}

SERIES = {
	"Service Request": "SR-.YYYY.-",
	"Service Quotation": "SQ-.YYYY.-",
	"Service Order": "SVC-ORD-.YYYY.-",
	"Service Appointment": "SVC-APP-.YYYY.-",
	"Repair Order": "REP-ORD-.YYYY.-",
	"Repair Shipment": "REP-SHP-.YYYY.-",
}


def _parse(value):
	if isinstance(value, str):
		try:
			return json.loads(value)
		except Exception:
			return value
	return value


def _require_login():
	if frappe.session.user == "Guest":
		frappe.throw(_("Sign in to open Field Service"), frappe.PermissionError)


def _check_doctype(doctype, ptype="read"):
	_require_login()
	if doctype not in STAFF_DOCTYPES:
		frappe.throw(_("This screen cannot open {0}").format(doctype))
	if not frappe.has_permission(doctype, ptype):
		frappe.throw(_("Not permitted to {0} {1}").format(ptype, doctype), frappe.PermissionError)


def _default_company():
	company = frappe.defaults.get_user_default("Company") or frappe.db.get_single_value(
		"Global Defaults", "default_company"
	)
	if company:
		return company
	return frappe.db.get_value("Company", {}, "name")


def _company_currency(company):
	if not company:
		return frappe.db.get_single_value("Global Defaults", "default_currency") or "USD"
	return frappe.get_cached_value("Company", company, "default_currency") or "USD"


def _due_date(posting=None):
	days = cint(
		frappe.db.get_single_value("Field Service Management Settings", "default_due_date_after") or 10
	)
	return add_days(posting or today(), days)


def _customer_name(customer):
	if not customer:
		return None
	return frappe.db.get_value("Customer", customer, "customer_name") or customer


def _apply_defaults(doctype, payload):
	company = payload.get("company") or _default_company()
	currency = payload.get("currency") or _company_currency(company)
	payload.setdefault("company", company)
	if doctype in SERIES and not payload.get("naming_series"):
		payload["naming_series"] = SERIES[doctype]
	if doctype in {
		"Service Request",
		"Service Quotation",
		"Service Order",
		"Service Appointment",
		"Repair Order",
	}:
		payload.setdefault("posting_date", today())
	if doctype in {"Service Request", "Service Quotation", "Service Order"}:
		payload.setdefault("due_date", _due_date(payload.get("posting_date")))
		payload.setdefault("priority", "Medium")
		payload.setdefault("currency", currency)
		payload.setdefault("type", payload.get("type") or "Service")
	if doctype == "Service Request":
		payload.setdefault("status", "Open")
	if doctype == "Service Quotation":
		payload.setdefault("quotation_to", "Customer")
		payload.setdefault("conversion_rate", 1)
		payload.setdefault("plc_conversion_rate", 1)
		payload.setdefault("status", "Open")
	if doctype == "Service Order":
		payload.setdefault("conversion_rate", 1)
		payload.setdefault("plc_conversion_rate", 1)
		payload.setdefault("status", "Open")
	if doctype == "Service Appointment":
		payload.setdefault("status", "Unassigned")
	if doctype == "Service Technician":
		payload.setdefault("active", 1)
	if doctype == "Repair Order":
		payload.setdefault("warranty_amc_status", "Out of Warranty")
		if payload.get("service_order") and not payload.get("customer"):
			payload["customer"] = frappe.db.get_value("Service Order", payload["service_order"], "customer")
	return payload


def _selling_ready(doc):
	if doc.doctype not in {"Service Quotation", "Service Order"}:
		return
	align_selling_price_list(doc)
	if not doc.get("selling_price_list"):
		price_list = frappe.db.get_value("Price List", {"selling": 1, "enabled": 1}, "name")
		if price_list:
			doc.selling_price_list = price_list
			doc.price_list_currency = frappe.db.get_value("Price List", price_list, "currency")
	if not flt(doc.get("conversion_rate")):
		doc.conversion_rate = 1
	if not flt(doc.get("plc_conversion_rate")):
		doc.plc_conversion_rate = 1
	if not doc.get("price_list_currency"):
		doc.price_list_currency = doc.get("currency")


def _enrich_list(doctype, rows):
	customers = []
	for row in rows:
		customers.append(row.get("customer") or row.get("party_name"))
	names = {name: _customer_name(name) for name in dict.fromkeys(customers) if name}
	for row in rows:
		party = row.get("customer") or row.get("party_name")
		if party:
			row["customer_name"] = names.get(party) or party
		if doctype == "Service Appointment" and row.get("primary_technician"):
			row["technician_name"] = frappe.db.get_value(
				"Service Technician", row.primary_technician, "full_name"
			)
	return rows


@frappe.whitelist()
def bootstrap():
	_require_login()
	company = _default_company()
	user = frappe.get_doc("User", frappe.session.user)
	return {
		"user": frappe.session.user,
		"full_name": user.full_name,
		"company": company,
		"currency": _company_currency(company),
		"time_zone": frappe.utils.get_system_timezone(),
		"today": today(),
	}


@frappe.whitelist()
def dashboard():
	_require_login()
	day = today()
	unassigned = frappe.db.count(
		"Service Appointment",
		{"status": "Unassigned", "docstatus": ["!=", 2]},
	)
	today_visits = frappe.db.count(
		"Service Appointment",
		{
			"scheduled_start_datetime": ["between", [f"{day} 00:00:00", f"{day} 23:59:59"]],
			"docstatus": ["!=", 2],
			"status": ["!=", "Cancelled"],
		},
	)
	open_requests = frappe.db.count(
		"Service Request",
		{"status": ["in", ["Open", "Due Soon", "Overdue"]], "docstatus": ["!=", 2]},
	)
	open_orders = frappe.db.count(
		"Service Order",
		{"status": ["not in", ["Completed", "Cancelled", "Closed"]], "docstatus": ["!=", 2]},
	)
	open_quotes = frappe.db.count(
		"Service Quotation",
		{"status": ["in", ["Open", "Due Soon", "Overdue"]], "docstatus": ["!=", 2]},
	)
	return {
		"unassigned": unassigned,
		"today_visits": today_visits,
		"open_requests": open_requests,
		"open_orders": open_orders,
		"open_quotes": open_quotes,
	}


@frappe.whitelist()
def lookups():
	_require_login()
	company = _default_company()
	return {
		"company": company,
		"currency": _company_currency(company),
		"customers": frappe.get_all(
			"Customer",
			fields=["name", "customer_name"],
			order_by="customer_name asc",
			limit_page_length=200,
		),
		"items": frappe.get_all(
			"Item",
			fields=["name", "item_name", "standard_rate", "stock_uom"],
			filters={"disabled": 0},
			order_by="item_name asc",
			limit_page_length=200,
		),
		"addresses": frappe.get_all(
			"Address",
			fields=["name", "address_title", "address_line1", "city"],
			limit_page_length=200,
		),
		"contacts": frappe.get_all(
			"Contact",
			fields=["name", "first_name", "last_name", "phone", "mobile_no"],
			limit_page_length=200,
		),
		"service_types": frappe.get_all("Service Type", fields=["name"], limit_page_length=0),
		"service_areas": frappe.get_all("Service Area", fields=["name", "service_area"], limit_page_length=0),
		"technicians": frappe.get_all(
			"Service Technician",
			fields=["name", "full_name", "service_area", "active", "color"],
			filters={"active": 1},
			order_by="full_name asc",
			limit_page_length=0,
		),
		"teams": frappe.get_all(
			"Service Team",
			fields=["name", "team_name", "service_area", "color"],
			limit_page_length=0,
		),
		"skills": frappe.get_all(
			"Service Technician Skill",
			fields=["name", "skill"],
			limit_page_length=0,
		),
		"employees": frappe.get_all(
			"Employee",
			fields=["name", "employee_name"],
			filters={"status": "Active"},
			limit_page_length=200,
		)
		if frappe.db.exists("DocType", "Employee")
		else [],
		"suppliers": frappe.get_all(
			"Supplier",
			fields=["name", "supplier_name"],
			limit_page_length=100,
		)
		if frappe.db.exists("DocType", "Supplier")
		else [],
		"service_orders": frappe.get_all(
			"Service Order",
			fields=["name", "customer", "status"],
			filters={"docstatus": ["!=", 2]},
			order_by="modified desc",
			limit_page_length=200,
		),
	}


@frappe.whitelist()
def list_records(doctype, search=None, status=None, limit=100):
	_check_doctype(doctype, "read")
	if doctype == "Field Service Management Settings":
		return [frappe.get_single(doctype).as_dict()]

	filters = {}
	meta = frappe.get_meta(doctype)
	if meta.is_submittable:
		filters["docstatus"] = ["!=", 2]
	if status and status != "all" and meta.has_field("status"):
		filters["status"] = status

	or_filters = []
	if search:
		term = f"%{search.strip()}%"
		for field in SEARCH_FIELDS.get(doctype, ["name"]):
			or_filters.append([doctype, field, "like", term])

	fields = LIST_FIELDS.get(doctype) or ["name"]
	rows = frappe.get_all(
		doctype,
		filters=filters,
		or_filters=or_filters,
		fields=fields,
		order_by="modified desc",
		limit_page_length=cint(limit) or 100,
	)
	return _enrich_list(doctype, rows)


@frappe.whitelist()
def get_record(doctype, name=None):
	_check_doctype(doctype, "read")
	if doctype == "Field Service Management Settings":
		return frappe.get_single(doctype).as_dict()
	if not name:
		frappe.throw(_("A record name is required"))
	doc = frappe.get_doc(doctype, name)
	data = doc.as_dict()
	party = data.get("customer") or data.get("party_name")
	if party:
		data["customer_name"] = _customer_name(party)
	return data


@frappe.whitelist()
def save_record(doctype, doc):
	payload = _parse(doc) or {}
	if not isinstance(payload, dict):
		frappe.throw(_("The record payload is not valid"))
	name = payload.get("name")
	is_new = not name or not frappe.db.exists(doctype, name)
	_check_doctype(doctype, "create" if is_new else "write")

	if doctype == "Field Service Management Settings":
		settings = frappe.get_single(doctype)
		settings.update(payload)
		settings.save()
		return settings.as_dict()

	payload = _apply_defaults(doctype, payload)
	if is_new:
		document = frappe.new_doc(doctype)
		document.update(payload)
		_selling_ready(document)
		document.insert()
	else:
		document = frappe.get_doc(doctype, name)
		if document.docstatus == 1:
			# Submitted visits and orders still accept schedule and status edits.
			for key, value in payload.items():
				if key in {"doctype", "name", "items", "service_technicians", "members", "skills"}:
					continue
				if document.meta.has_field(key):
					document.set(key, value)
			if "items" in payload and document.meta.has_field("items"):
				document.set("items", payload.get("items") or [])
			if "service_technicians" in payload:
				document.set("service_technicians", payload.get("service_technicians") or [])
			document.flags.ignore_validate_update_after_submit = True
			document.save()
		else:
			document.update(payload)
			_selling_ready(document)
			document.save()
	return get_record(doctype, document.name)


@frappe.whitelist()
def submit_record(doctype, name):
	_check_doctype(doctype, "submit")
	doc = frappe.get_doc(doctype, name)
	if doc.docstatus == 0:
		doc.submit()
	return get_record(doctype, name)


@frappe.whitelist()
def convert_request(name, target="quotation"):
	_check_doctype("Service Request", "read")
	request = frappe.get_doc("Service Request", name)
	if request.docstatus == 0:
		request.submit()

	if target == "order":
		_check_doctype("Service Order", "create")
		from beveren_fsm.field_service_management.doctype.service_order.service_order import (
			make_order_from_request,
		)

		mapped = make_order_from_request(name)
		_selling_ready(mapped)
		if not mapped.get("items"):
			frappe.throw(_("Add a service item before creating the order"))
		mapped.insert()
		return {"doctype": "Service Order", "name": mapped.name, "doc": mapped.as_dict()}

	_check_doctype("Service Quotation", "create")
	from beveren_fsm.field_service_management.doctype.service_quotation.service_quotation import (
		make_service_quotation,
	)

	mapped = make_service_quotation(name)
	_selling_ready(mapped)
	if not mapped.get("items"):
		item = request.get("item_code")
		if item:
			mapped.append(
				"items",
				{
					"item_code": item,
					"qty": 1,
					"rate": frappe.db.get_value("Item", item, "standard_rate") or 0,
				},
			)
	if not mapped.get("items"):
		frappe.throw(_("Add a service item on the request, or create the quotation with a line"))
	mapped.insert()
	return {"doctype": "Service Quotation", "name": mapped.name, "doc": mapped.as_dict()}


@frappe.whitelist()
def convert_quotation(name):
	_check_doctype("Service Quotation", "read")
	quote = frappe.get_doc("Service Quotation", name)
	if quote.docstatus == 0:
		quote.submit()
	_check_doctype("Service Order", "create")
	from beveren_fsm.field_service_management.doctype.service_order.service_order import (
		make_order_from_quote,
	)

	mapped = make_order_from_quote(name)
	_selling_ready(mapped)
	mapped.insert()
	return {"doctype": "Service Order", "name": mapped.name, "doc": mapped.as_dict()}


@frappe.whitelist()
def create_visit(
	service_order,
	scheduled_start_datetime=None,
	scheduled_finish_datetime=None,
	service_technician=None,
	service_team=None,
):
	_check_doctype("Service Appointment", "create")
	order = frappe.get_doc("Service Order", service_order)
	if order.docstatus == 0:
		order.submit()

	from beveren_fsm.field_service_management.doctype.service_appointment.service_appointment import (
		make_appointment_from_order,
	)

	visit = make_appointment_from_order(service_order)
	start = scheduled_start_datetime or now_datetime().replace(minute=0, second=0, microsecond=0)
	finish = scheduled_finish_datetime or frappe.utils.add_to_date(start, hours=2)
	visit.scheduled_start_datetime = start
	visit.scheduled_finish_datetime = finish
	visit.posting_date = getdate(start)
	visit.naming_series = SERIES["Service Appointment"]
	if service_team:
		visit.service_team = service_team
	elif service_technician:
		full_name = frappe.db.get_value("Service Technician", service_technician, "full_name")
		visit.append(
			"service_technicians",
			{"service_technician": service_technician, "full_name": full_name, "is_primary": 1},
		)
		visit.primary_technician = service_technician
	if not visit.get("items"):
		frappe.throw(_("The order needs at least one item before a visit can be created"))
	visit.insert()
	visit.submit()
	return get_record("Service Appointment", visit.name)


@frappe.whitelist()
def set_visit_status(name, status):
	_check_doctype("Service Appointment", "write")
	allowed = {
		"Unassigned",
		"Scheduled",
		"Dispatched",
		"En route",
		"On site",
		"Paused",
		"Completed",
		"Cancelled",
	}
	if status not in allowed:
		frappe.throw(_("Unknown visit status"))
	visit = frappe.get_doc("Service Appointment", name)
	if status == "Cancelled":
		if visit.docstatus == 1:
			visit.cancel()
		else:
			visit.status = "Cancelled"
			visit.save()
		return get_record("Service Appointment", name)

	now = now_datetime()
	if status == "On site" and not visit.actual_start_datetime:
		visit.actual_start_datetime = now
	if status == "Completed":
		if not visit.actual_start_datetime:
			visit.actual_start_datetime = now
		visit.actual_finish_datetime = now
	visit.status = status
	visit.flags.ignore_validate_update_after_submit = True
	visit.save()
	return get_record("Service Appointment", visit.name)


@frappe.whitelist()
def customer_addresses(customer):
	_require_login()
	if not customer:
		return []
	links = frappe.get_all(
		"Dynamic Link",
		filters={"link_doctype": "Customer", "link_name": customer, "parenttype": "Address"},
		pluck="parent",
	)
	if not links:
		return []
	return frappe.get_all(
		"Address",
		filters={"name": ["in", links]},
		fields=["name", "address_title", "address_line1", "city", "state"],
	)
