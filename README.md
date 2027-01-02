<div align="center" markdown="1">

<h1>Beveren Field Service Management</h1>

<p><strong>Field service for US and Canadian shops that already run ERPNext</strong></p>

<p>
  <a href="https://beverensoftware.com/">Website</a> •
  <a href="https://github.com/Beveren-Software-Inc/Field_Service_Management">GitHub</a> •
  <a href="https://www.linkedin.com/company/beveren-software">LinkedIn</a>
</p>

</div>

## What this app does

Beveren Field Service Management is a Frappe / ERPNext app for HVAC, plumbing, electrical, and other field-service companies in the United States and Canada. The office logs the call, prices the work, books the visit, and puts a technician on the board. ERPNext stays the system of record for customers, items, tax, stock, and invoices.

Staff work in the Field Service app:

- **Requests** — capture the customer, site, problem, priority, and preferred window
- **Quotations** — price labor and parts, then convert an accepted quote to an order
- **Orders** — the job record that visits and repairs hang off
- **Appointments** — schedule the visit, assign a technician or team, and track status
- **Dispatch** — day, week, and month board; drag an unassigned visit onto a technician and time
- **Technicians, teams, skills, and service areas** — who can do the work and where
- **Repairs** — send equipment to a vendor and track the repair order
- **Setup** — service types and due-date defaults

The usual path is:

```
Request → Quotation → Order → Appointment → Dispatch
```

A request can also go straight to an order when the shop does not quote first.

## Screenshots

These are the staff screens from a sample shop with Toronto-area customers, technicians, and visits.

### Today

<img src="./docs/screenshots/staff-today.png" alt="Today dashboard with open work counts" width="100%" />

### Dispatch

<img src="./docs/screenshots/staff-dispatch.png" alt="Dispatch board with technicians and an unassigned visit" width="100%" />

### Requests

<img src="./docs/screenshots/staff-requests.png" alt="Service request list" width="100%" />

### Quotations

<img src="./docs/screenshots/staff-quotations.png" alt="Service quotation list" width="100%" />

### Orders

<img src="./docs/screenshots/staff-orders.png" alt="Service order list" width="100%" />

### Appointments

<img src="./docs/screenshots/staff-appointments.png" alt="Service appointment list" width="100%" />

### Technicians

<img src="./docs/screenshots/staff-technicians.png" alt="Technician list" width="100%" />

### Teams

<img src="./docs/screenshots/staff-teams.png" alt="Service team list" width="100%" />

### Skills

<img src="./docs/screenshots/staff-skills.png" alt="Technician skill list" width="100%" />

### Service areas

<img src="./docs/screenshots/staff-areas.png" alt="Service area list" width="100%" />

### Repairs

<img src="./docs/screenshots/staff-repairs.png" alt="Repair order list" width="100%" />

### Setup

<img src="./docs/screenshots/staff-setup.png" alt="Service types and due-date setup" width="100%" />

### Desk

<img src="./docs/screenshots/desk-service.png" alt="ERPNext Service workspace with Field Service app switch" width="100%" />

## Routes

| Surface | URL | Who uses it |
| --- | --- | --- |
| Field Service staff app | `/schedule` | Dispatchers and office staff |
| Today | `/schedule#/today` | Start of the day |
| Dispatch | `/schedule#/dispatch` | Assign and move visits |
| Requests | `/schedule#/requests` | Intake |
| Quotations | `/schedule#/quotations` | Pricing |
| Orders | `/schedule#/orders` | Job records |
| Appointments | `/schedule#/appointments` | Visits |
| Technicians | `/schedule#/technicians` | People |
| Teams | `/schedule#/teams` | Crews |
| Skills | `/schedule#/skills` | Qualifications |
| Service areas | `/schedule#/areas` | Territories |
| Repairs | `/schedule#/repairs` | Vendor repairs |
| Setup | `/schedule#/setup` | Types and due dates |
| ERPNext desk | `/desk` | Accounting, stock, customers, items |
| Service workspace | `/desk/service` | Desk home for this app |

A guest who opens `/schedule` is sent to `/login?redirect-to=/schedule`.

## Switch between the Field Service app and desk

The two surfaces stay one click apart:

- In the Field Service app, use **Open desk** at the bottom of the left sidebar. It opens `/desk/service`.
- In desk, use **Field Service app** in the Service sidebar, the Service workspace shortcut, or the dark **Field Service app** button at the top of the sidebar. Those open `/schedule`.

Use the staff app for intake, quoting, scheduling, and dispatch. Use desk for customers, items, stock, tax, invoices, and the rest of ERPNext.

## Requirements

- Frappe 16 and ERPNext 16
- Python 3.10 or newer (this branch was run on Python 3.14)
- Node.js and Yarn for the staff frontend
- A bench with Redis and MariaDB

## Install on Frappe 16 / ERPNext 16

From an existing bench that already has ERPNext 16:

```bash
cd $PATH_TO_YOUR_BENCH
bench get-app https://github.com/Beveren-Software-Inc/Field_Service_Management.git --branch version-16
bench --site <site> install-app beveren_fsm
bench --site <site> migrate
bench build --app beveren_fsm
bench restart
```

Then sign in and open `/schedule`.

If you are installing this Improvement branch instead of `version-16`, pass `--branch Improvement` to `bench get-app`.

Create the site Administrator password when you create the site. That password is a site login, not part of the sample dump.

## Build the staff frontend

The staff app lives in `schedule/`. Built files are written to `beveren_fsm/public/schedule` and `beveren_fsm/www/schedule.html`. Those build outputs are generated, not committed.

### Development

```bash
cd apps/beveren_fsm/schedule
yarn install
yarn dev
```

Vite serves the staff app on port 8080 and proxies API calls to the bench. Keep `bench start` running, then open the Vite URL. After a source change, reload that page.

You can also run the production bundle against the bench while developing the backend:

```bash
cd apps/beveren_fsm
yarn build
```

Then open `/schedule` on the bench site.

### Production

```bash
cd apps/beveren_fsm
yarn install
yarn build
# or, from the bench root:
bench build --app beveren_fsm
```

`yarn build` runs the Vite production build and copies the HTML entry to `beveren_fsm/www/schedule.html`. Restart the bench if the process was already running, then open `/schedule`.

### Rebuild assets after a pull

```bash
cd $PATH_TO_YOUR_BENCH
bench --site <site> migrate
bench build --app beveren_fsm
bench restart
```

If `bench build` is not available in your environment:

```bash
cd apps/beveren_fsm/schedule
yarn install
yarn build
```

## Sample data

`samples/field-service-sample.sql.gz` is a MariaDB dump of a sample shop:

- Customers Maple Leaf Bakery and Harbourview Dental
- Item HVAC-CALL
- Technicians Priya Shah, Marcus Chen, and Elena Rossi
- Team Downtown Crew
- Skills, service areas, requests, quotations, orders, appointments, and repair orders
- Repair vendor Great Lakes Parts

The dump is a full site database. Restore it onto a site that already has ERPNext 16 and this app installed. Restore replaces that site's database.

Password hashes and session rows were removed from the dump. The dump does not contain `site_config.json` or an encryption key. After restore, set the Administrator password yourself.

```bash
cd $PATH_TO_YOUR_BENCH
bench --site <site> restore /path/to/Field_Service_Management/samples/field-service-sample.sql.gz --force
bench --site <site> set-admin-password '<choose-a-password>'
bench --site <site> migrate
bench build --app beveren_fsm
```

Sign in with user `Administrator` and the password you just set. Open `/schedule` to check the staff screens, or `/desk/service` for the desk workspace.

To inspect the SQL first:

```bash
gunzip -c samples/field-service-sample.sql.gz | less
```

## Local development login

Site login is separate from the sample dump. On a site you created, use the Administrator password from `bench new-site` or from `bench --site <site> set-admin-password`. A local demo bench may use a throwaway password that exists only on that machine. Do not reuse a demo password on a shared or production site.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push the branch
5. Open a pull request

This app uses pre-commit for formatting and linting:

```bash
cd apps/beveren_fsm
pre-commit install
```

## Support

- Email: [info@beverensoftware.com](mailto:info@beverensoftware.com)
- Website: [beverensoftware.com](https://beverensoftware.com)
- Source: [github.com/Beveren-Software-Inc/Field_Service_Management](https://github.com/Beveren-Software-Inc/Field_Service_Management)

<div align="center">
  <a href="https://beverensoftware.com" target="_blank">
    <img src="./docs/screenshots/beveren-logo.png" alt="Beveren Software" height="28"/>
  </a>
  <p><sub>Built by Beveren Software</sub></p>
</div>
