-- IoT Vehicle Tracking & Theft Prevention System
-- Relational Database Schema (SQLite / PostgreSQL compatible)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'operator',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  registration_number TEXT UNIQUE NOT NULL,
  device_id TEXT UNIQUE NOT NULL,
  vehicle_type TEXT NOT NULL DEFAULT 'Sedan',
  status TEXT NOT NULL DEFAULT 'offline', -- online | offline | alert
  security_state TEXT NOT NULL DEFAULT 'DISARMED', -- ARMED | DISARMED (simulated)
  is_simulated INTEGER NOT NULL DEFAULT 1,
  last_lat REAL,
  last_lng REAL,
  last_speed REAL DEFAULT 0,
  last_heading REAL DEFAULT 0,
  satellites INTEGER DEFAULT 0,
  gps_valid INTEGER DEFAULT 0,
  movement_status TEXT DEFAULT 'parked', -- moving | idling | parked
  battery_voltage REAL DEFAULT 12.6,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS telemetry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  speed REAL NOT NULL DEFAULT 0,
  heading REAL DEFAULT 0,
  satellites INTEGER DEFAULT 0,
  gps_valid INTEGER DEFAULT 1,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_telemetry_vehicle_time ON telemetry(vehicle_id, recorded_at);

CREATE TABLE IF NOT EXISTS geofences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  center_lat REAL NOT NULL,
  center_lng REAL NOT NULL,
  radius_meters REAL NOT NULL DEFAULT 500,
  active INTEGER NOT NULL DEFAULT 1,
  vehicle_id INTEGER, -- NULL means applies to all vehicles
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  type TEXT NOT NULL, -- GEOFENCE_EXIT | GEOFENCE_ENTER | UNAUTHORIZED_MOVEMENT | OVERSPEED | DEVICE_OFFLINE | SYSTEM
  severity TEXT NOT NULL DEFAULT 'warning', -- info | warning | critical
  message TEXT NOT NULL,
  lat REAL,
  lng REAL,
  speed REAL,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active', -- active | acknowledged | resolved
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT,
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_alerts_status_time ON alerts(status, created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
