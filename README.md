# Hydro-Alert 2.0

Flood (baha) and class-suspension alerts for Mamburao, Occidental Mindoro.

## Files
    index.html   the page
    style.css    the blue and white design (sections are numbered at the top)
    script.js    all the logic, in 14 labeled sections (see the list at the top of the file)
    assets/      your logo (logo-full.png, logo-icon.png)

## How to open
Double-click `index.html` (Chrome or Edge, with internet on). No installation is needed.

## Demo accounts (Full name / Phone / Email / Password)
- Administrator: Maria Santos / 09170000001 / admin@hydroalert.ph / admin123
- Teacher: Ana Lopez / 09170000002 / teacher@hydroalert.ph / teacher123
- Student: Pedro Reyes / 09170000003 / student@hydroalert.ph / student123
- Parent: Rosa Reyes / 09170000004 / parent@hydroalert.ph / parent123
On the login page you can tap a demo chip to fill the form automatically.

## CRUD (create, read, update, delete)
| Data | Create | Read | Update | Delete |
|---|---|---|---|---|
| Users | Sign up, or admin "Add user" | Users page | Edit user, verify, reset password; My Profile | Admin delete; "Delete my account" |
| Announcements | Admin "New announcement" | Home feed | Edit, lift / make active | Delete |
| Comments | Post on an announcement | Under each announcement | Edit your own | Delete your own (admin: any) |
| Flood reports | Admin "New report" | Flood Reports page | Edit, resolve / reopen | Delete |
| Notifications | Automatic alerts | Notifications page | Mark as read | Delete one / clear all |
| History | Automatic records | History page | - | Delete one / clear all |

## Data sources
Open-Meteo Weather API (temperature, rain, hourly forecast) and Open-Meteo Flood API (river flow).
The temperature can be matched to Google or a thermometer on the Weather page, or read from a thermistor over USB.

## Limits
Everything is saved inside the browser (localStorage), so accounts and comments are not shared between different devices.
Flood risk is an estimate, not a measured water level. Always follow MDRRMO, PDRRMO and PAGASA advisories.
