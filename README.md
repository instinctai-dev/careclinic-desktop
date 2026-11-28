# CareClinic - نظام إدارة العيادات الطبية

نظام مكتبي (Windows) لإدارة العيادة بالكامل، بواجهة عربية من اليمين لليسار. يعمل بدون إنترنت، والبيانات محفوظة محليا في SQLite.

Offline Arabic (RTL) clinic-management desktop app. Electron + React + Vite + TypeScript + better-sqlite3.

## Screenshots
Real captures of the running app (Electron under Xvfb, demo data).

| | |
|---|---|
| ![dashboard](docs/screenshots/dashboard.png) | ![appointments](docs/screenshots/appointments.png) |
| ![patients](docs/screenshots/patients.png) | ![doctors](docs/screenshots/doctors.png) |
| ![records](docs/screenshots/records.png) | ![notes](docs/screenshots/notes.png) |
| ![medicines](docs/screenshots/medicines.png) | ![lab](docs/screenshots/lab.png) |
| ![reports](docs/screenshots/reports.png) | ![settings](docs/screenshots/settings.png) |
| ![login](docs/screenshots/login.png) | |

## Features
- Dashboard: stats, area chart (week/month/year), latest appointments, quick actions, today's notes, calendar, upcoming patients.
- Appointments with double-booking and doctor-on-leave checks.
- Patients with full patient file; doctors; medical records with printable prescription.
- Medicines stock (low stock / expiry alerts), lab tests, daily notes.
- Reports for any date range, with PDF / Excel / CSV / JSON export and print.
- Global search, notifications, users and roles (admin / manager / staff), backup and restore, demo data load / clear.
- Local SQLite, scrypt password hashing, Arabic validation messages.

## Download
Windows installer (.exe) from [Releases](../../releases/latest). First login: `admin` / `admin123` (you must change the password).

## Build from source
```
npm ci
npm run dev        # development
npm test           # vitest (run `npm rebuild better-sqlite3` first for plain node)
npm run dist       # builds the Windows installer into release/
```
Pushing a `v*` tag runs the GitHub Actions release workflow and publishes the installer.
