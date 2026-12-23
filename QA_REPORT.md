# FleetGuard IoT — Final Production Readiness & QA Audit Report

**Audit Date:** 2026-12-23  
**Target System:** FleetGuard IoT Vehicle Tracking & Theft Prevention System  
**Environment:** Windows, Node.js `v26.14.0`, Express `4.21.2`, Vite `6.4.6`, Embedded Aedes MQTT Broker (`1883`), SQLite (`node:sqlite`)

---

## 1. Executive Summary & Production Readiness Assessment

- **Backend, API, MQTT & Security Readiness:** **READY FOR DEMO / STAGING** (after fixing 4 discovered issues during this audit).
- **Live Browser Automation Status:** **BLOCKED** — Chrome DevTools remote debugging (`DevToolsActivePort` in `C:\Users\Asus\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`) was not enabled on the host, so live Chrome UI automation could not connect.
- **Hardware Telemetry Status:** **NOT TESTED ON PHYSICAL HARDWARE** — ESP32 + NEO-6M firmware was audited by static inspection; live telemetry was verified via the MQTT simulator.

---

## 2. Test Cases & Observed Results

| ID | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| TC-01 | Backend & Frontend Server Launch | Backend (`5000`), Embedded MQTT (`1883`), and Vite (`5173`) start cleanly | Backend & Aedes MQTT started on `5000`/`1883`; Vite started on `5173` in 284 ms | **PASS** |
| TC-02 | Live Browser Automation (Login, Maps, CRUD, Simulator, Mobile/Tablet) | Chrome DevTools connects to `http://localhost:5173/` and executes UI flows | Failed to connect: `ENOENT` on Chrome `DevToolsActivePort` | **BLOCKED** |
| TC-03 | Backend Unit & Integration Suite (`npm.cmd --prefix backend test`) | All 4 test suites pass (Geo, Health/Vehicles, Auth/CRUD/Security, Analytics/History) | `tests 4, pass 4, fail 0` (441 ms) | **PASS** |
| TC-04 | Frontend Production Build (`npm.cmd --prefix frontend run build`) | Zero TypeScript/Vite/CSS bundling errors | Built `dist/` (2,050 modules, 3.23 s, exit code 0) | **PASS** |
| TC-05 | Auth & Password Hashing Audit | Invalid credentials return `401`; passwords hashed with `bcryptjs` | Invalid password returned `401`; `bcryptjs` (cost 10) verified in `auth.js` & `database.js` | **PASS** |
| TC-06 | Authorization (RBAC & JWT) | Unauthenticated `POST/PUT` on `/vehicles`, `/settings`, `/geofences`, `/simulator/start` return `401` | All 4 probed endpoints returned `401` without Bearer JWT | **PASS** |
| TC-07 | Input Validation & SQLi Resilience | Empty vehicle payload returns `400`; SQLi query on `/api/alerts` does not leak or error | Empty vehicle payload returned `400`; SQLi query returned `200` with `alerts=0` | **PASS** |
| TC-08 | Invalid Date Query Param on `/api/vehicles/1/history?from=not-a-date` | Graceful `400` validation error | Initially returned `500` (`RangeError`); **fixed** to return `400` | **PASS (after fix)** |
| TC-09 | Missing / Malformed GPS Data over MQTT | Non-JSON, missing `lat`/`lng`, or `null` coordinates ignored safely | Handled safely without crashing backend or recording `(0, 0)` | **PASS (after fix)** |
| TC-10 | Simulated vs. Hardware Telemetry Separation | Simulated vehicles & alerts tagged with `is_simulated=1` and `[SIMULATED]` prefix | Verified in `telemetryProcessor.js`, `simulatorManager.js`, and UI badges | **PASS** |
| TC-11 | Simulated Security State (`ARMED`/`DISARMED`) | No physical ignition circuit; dashboard & MQTT status only | Verified in `vehicles.js` (`/security`) and `esp32_vehicle_tracker.ino` | **PASS** |

---

## 3. Bugs Discovered & Fixes Implemented

1. **Bug #1 — `500 Internal Server Error` on Invalid Route History Date Parameters**
   - **Location:** [vehicles.js](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/backend/src/routes/vehicles.js)
   - **Root Cause:** `new Date(from).toISOString()` threw an unhandled `RangeError: Invalid time value` when `from` or `to` was malformed.
   - **Fix:** Added `Number.isNaN(date.getTime())` validation returning HTTP `400` with a clear JSON error message.

2. **Bug #2 — `null` / Empty GPS Coordinates Coerced to `(0, 0)`**
   - **Location:** [telemetryProcessor.js](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/backend/src/services/telemetryProcessor.js)
   - **Root Cause:** `Number(null)` and `Number('')` evaluate to `0` (`Number.isFinite(0) === true`), which could record `(0, 0)` when a GPS payload had `null` or empty coordinates.
   - **Fix:** Added explicit `null`/`undefined`/`''` guards and geographic range bounds (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`).

3. **Bug #3 — External MQTT Outage Could Block Backend Startup**
   - **Location:** [mqttService.js](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/backend/src/services/mqttService.js)
   - **Root Cause:** `startMqttService()` only resolved its Promise on MQTT `'connect'`, which would hang HTTP server startup if `MQTT_EMBEDDED=false` and the external broker was offline.
   - **Fix:** Added a 3-second startup fallback timer with `reconnectPeriod: 3000` so the Express/Socket.IO server starts in degraded mode and auto-reconnects when MQTT recovers.

4. **Bug #4 — Unvalidated Settings Keys & Missing Icon Button `aria-label`s**
   - **Locations:** [settings.js](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/backend/src/routes/settings.js), [Layout.jsx](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/frontend/src/components/Layout.jsx), [AuthModal.jsx](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/frontend/src/components/AuthModal.jsx), [Vehicles.jsx](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/frontend/src/pages/Vehicles.jsx), [Security.jsx](file:///c:/Users/Asus/Desktop/IIP%20PROJECTS/IOT/vehicle%20tracking/frontend/src/pages/Security.jsx)
   - **Fix:** Added a strict Zod `settingsSchema` on `PUT /api/settings` and added `aria-label` / `title` attributes to icon-only buttons across the UI.

---

## 4. Remaining Limitations

- **Live Browser Automation:** Blocked by missing Chrome remote debugging (`DevToolsActivePort`). Once enabled via `chrome://inspect/#remote-debugging`, live UI, Leaflet rendering, and responsive viewport tests can be executed.
- **Physical Hardware:** No physical ESP32 or NEO-6M GPS module was connected or flashed during this audit.
- **MQTT Broker Auth:** Embedded Aedes broker currently accepts local unauthenticated connections by default for ease of simulation; production deployments should enable TLS (`mqtts://`) and broker-level ACLs.
