frappe.provide("beveren_fsm");

function addFieldServiceAppLink() {
	if (document.getElementById("beveren-fsm-app-link")) {
		return;
	}

	const sidebar = document.querySelector(".body-sidebar");
	if (sidebar) {
		const link = document.createElement("a");
		link.id = "beveren-fsm-app-link";
		link.href = "/schedule";
		link.className = "item-anchor";
		link.title = "Open the Field Service staff app";
		link.textContent = "Field Service app";
		link.style.cssText =
			"display:flex;align-items:center;margin:8px 10px 4px;padding:8px 10px;border-radius:8px;background:#16324f;color:#fff;font-size:13px;font-weight:600;text-decoration:none;";
		sidebar.prepend(link);
		return;
	}

	const host =
		document.querySelector(".navbar .navbar-nav.ms-auto") ||
		document.querySelector(".navbar .navbar-nav.ml-auto") ||
		document.querySelector(".navbar-right") ||
		document.querySelector("header .navbar-nav");
	if (!host) {
		return;
	}
	const item = document.createElement("li");
	item.id = "beveren-fsm-app-link";
	item.className = "nav-item";
	item.innerHTML =
		'<a class="nav-link" href="/schedule" title="Open the Field Service staff app">Field Service app</a>';
	host.prepend(item);
}

$(document).on("app_ready", addFieldServiceAppLink);
$(document).on("page-change", addFieldServiceAppLink);
$(document).ready(addFieldServiceAppLink);
