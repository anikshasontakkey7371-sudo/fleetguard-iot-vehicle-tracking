# REST API Reference

Base URL: `http://localhost:5000/api`

Protected endpoints require `Authorization: Bearer <jwt_token>`.

## Authentication
- `POST /api/auth/login` — Sign in with `{ email, password }` (Demo: `admin@fleetguard.io` / `Admin@1234`)
- `POST /api/auth/register` — Register a new operator `{ name, email, password }`
- `GET /api/auth/me` — Get authenticated operator profile

## Vehicles
- `GET /api/vehicles` — List all registered vehicles
- `POST /api/vehicles` *(auth)* — Register a vehicle `{ name, registration_number, device_id, vehicle_type, is_simulated }`
- `GET /api/vehicles/:id` — Get vehicle details
- `PUT /api/vehicles/:id` *(auth)* — Update vehicle metadata
- `DELETE /api/vehicles/:id` *(auth)* — Delete vehicle and its telemetry
- `GET /api/vehicles/:id/location` — Get latest GPS coordinate, speed, and signal status
- `GET /api/vehicles/:id/history?from=&to=&limit=` — Get route waypoints and distance/speed summary
- `POST /api/vehicles/:id/security` *(auth)* — Set simulated security state `{ security_state: "ARMED" | "DISARMED" }`

## Alerts & Geofences
- `GET /api/alerts` — List security & system alerts
- `PATCH /api/alerts/:id` *(auth)* — Update alert status (`active` | `acknowledged` | `resolved`)
- `GET /api/geofences` — List geofence zones
- `POST /api/geofences` *(auth)* — Create circular geofence
- `DELETE /api/geofences/:id` *(auth)* — Delete geofence

## Analytics, Settings & Simulator
- `GET /api/analytics` — Fleet summary, 7-day daily distance/movements, and recent speed history
- `GET /api/settings` — Read system settings
- `PUT /api/settings` *(auth)* — Update system settings
- `GET /api/simulator/status` — Get simulator state
- `POST /api/simulator/start` *(auth)* — Start built-in MQTT GPS simulator
- `POST /api/simulator/stop` *(auth)* — Stop built-in MQTT GPS simulator
- `POST /api/simulator/trigger-geofence` *(auth)* — Toggle simulated geofence excursion
