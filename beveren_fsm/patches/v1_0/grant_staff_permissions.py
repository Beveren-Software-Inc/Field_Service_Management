# Copyright (c) 2026, Beveren Software and contributors

import frappe
from frappe.permissions import add_permission, update_permission_property

STAFF_DOCTYPES = (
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
)

ROLE_PERMS = {
	"Dispatcher": {"read": 1, "write": 1, "create": 1, "submit": 1, "cancel": 1, "delete": 0},
	"CSR": {"read": 1, "write": 1, "create": 1, "submit": 1, "cancel": 0, "delete": 0},
	"Service Manager": {"read": 1, "write": 1, "create": 1, "submit": 1, "cancel": 1, "delete": 1},
	"Technician": {"read": 1, "write": 1, "create": 0, "submit": 0, "cancel": 0, "delete": 0},
}


def execute():
	"""Let dispatch, office, and technician roles open the staff desk."""
	for doctype in STAFF_DOCTYPES:
		if not frappe.db.exists("DocType", doctype):
			continue
		for role, perms in ROLE_PERMS.items():
			if not frappe.db.exists("Role", role):
				continue
			add_permission(doctype, role, 0)
			for ptype, value in perms.items():
				update_permission_property(doctype, role, 0, ptype, value)
