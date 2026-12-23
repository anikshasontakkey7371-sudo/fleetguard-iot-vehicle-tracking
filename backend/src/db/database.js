const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config/env');

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;

  const dbDir = path.dirname(config.dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = new DatabaseSync(config.dbPath);
  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');

  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  dbInstance.exec(schemaSql);

  seedDatabase(dbInstance);
  return dbInstance;
}

function seedDatabase(db) {
  // Seed default operator user
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const hash = bcrypt.hashSync('Admin@1234', 10);
    db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
    ).run('Fleet Operator', 'admin@fleetguard.io', hash, 'admin');
  }

  // Seed default vehicles
  const vehicleCount = db.prepare('SELECT COUNT(*) AS count FROM vehicles').get().count;
  if (vehicleCount === 0) {
    const now = new Date().toISOString();
    const insertVehicle = db.prepare(`
      INSERT INTO vehicles (
        name, registration_number, device_id, vehicle_type, status,
        security_state, is_simulated, last_lat, last_lng, last_speed,
        last_heading, satellites, gps_valid, movement_status, battery_voltage, last_seen_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertVehicle.run(
      'Interceptor Van 01',
      'FG-1042-CA',
      'ESP32-SIM-001',
      'Cargo Van',
      'online',
      'DISARMED',
      1,
      37.7749,
      -122.4194,
      38.5,
      45,
      9,
      1,
      'moving',
      12.8,
      now
    );

    insertVehicle.run(
      'Patrol Sedan 02',
      'FG-2088-CA',
      'ESP32-SIM-002',
      'Sedan',
      'online',
      'ARMED',
      1,
      37.7897,
      -122.4014,
      0,
      120,
      11,
      1,
      'parked',
      12.5,
      now
    );

    insertVehicle.run(
      'Logistics Truck 03',
      'FG-3319-CA',
      'ESP32-SIM-003',
      'Box Truck',
      'online',
      'DISARMED',
      1,
      37.7599,
      -122.4148,
      52.1,
      180,
      8,
      1,
      'moving',
      13.1,
      now
    );

    insertVehicle.run(
      'Field Unit 04 (ESP32 Hardware)',
      'FG-4090-HW',
      'ESP32-HW-004',
      'SUV',
      'offline',
      'ARMED',
      0,
      37.7694,
      -122.4862,
      0,
      0,
      0,
      0,
      'parked',
      12.4,
      new Date(Date.now() - 3600 * 1000 * 3).toISOString()
    );
  }

  // Seed default geofences
  const geofenceCount = db.prepare('SELECT COUNT(*) AS count FROM geofences').get().count;
  if (geofenceCount === 0) {
    const insertGeofence = db.prepare(`
      INSERT INTO geofences (name, description, center_lat, center_lng, radius_meters, active, vehicle_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertGeofence.run(
      'Downtown Operations Hub',
      'Primary fleet depot & authorized downtown perimeter',
      37.7749,
      -122.4194,
      1800,
      1,
      null
    );
    insertGeofence.run(
      'Financial District Secure Zone',
      'High-security parking zone for armed patrol units',
      37.7897,
      -122.4014,
      700,
      1,
      2
    );
  }

  // Seed historical telemetry for Route History & Analytics
  const telemetryCount = db.prepare('SELECT COUNT(*) AS count FROM telemetry').get().count;
  if (telemetryCount === 0) {
    const insertTel = db.prepare(`
      INSERT INTO telemetry (
        vehicle_id, device_id, lat, lng, speed, heading, satellites, gps_valid, is_simulated, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const baseWaypoints = [
      [37.7749, -122.4194, 28],
      [37.7768, -122.4172, 34],
      [37.7791, -122.4148, 42],
      [37.7815, -122.4115, 48],
      [37.7842, -122.4082, 51],
      [37.7870, -122.4050, 44],
      [37.7897, -122.4014, 32],
      [37.7880, -122.3965, 39],
      [37.7845, -122.3940, 45],
      [37.7802, -122.3988, 53],
      [37.7770, -122.4060, 41],
      [37.7749, -122.4194, 25],
    ];

    // Generate routes across the last 5 days for vehicles 1, 2, 3
    for (let dayOffset = 4; dayOffset >= 0; dayOffset -= 1) {
      const dayBase = Date.now() - dayOffset * 24 * 3600 * 1000;
      baseWaypoints.forEach((pt, idx) => {
        const ts = new Date(dayBase - (baseWaypoints.length - idx) * 4 * 60 * 1000).toISOString();
        insertTel.run(1, 'ESP32-SIM-001', pt[0], pt[1], pt[2], (idx * 30) % 360, 9, 1, 1, ts);
        insertTel.run(
          3,
          'ESP32-SIM-003',
          pt[0] - 0.012,
          pt[1] + 0.006,
          pt[2] + 6,
          (idx * 25) % 360,
          8,
          1,
          1,
          ts
        );
      });
    }
  }

  // Seed initial alerts
  const alertCount = db.prepare('SELECT COUNT(*) AS count FROM alerts').get().count;
  if (alertCount === 0) {
    const insertAlert = db.prepare(`
      INSERT INTO alerts (
        vehicle_id, device_id, type, severity, message, lat, lng, speed, is_simulated, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAlert.run(
      4,
      'ESP32-HW-004',
      'DEVICE_OFFLINE',
      'warning',
      'Hardware unit ESP32-HW-004 has not reported heartbeat for over 3 hours.',
      37.7694,
      -122.4862,
      0,
      0,
      'active',
      new Date(Date.now() - 1800 * 1000).toISOString()
    );
    insertAlert.run(
      1,
      'ESP32-SIM-001',
      'GEOFENCE_ENTER',
      'info',
      '[SIMULATED] Interceptor Van 01 entered Downtown Operations Hub.',
      37.7749,
      -122.4194,
      32.4,
      1,
      'resolved',
      new Date(Date.now() - 3600 * 1000).toISOString()
    );
  }

  // Seed default application settings
  const settingsCount = db.prepare('SELECT COUNT(*) AS count FROM settings').get().count;
  if (settingsCount === 0) {
    const defaults = {
      mqttBrokerUrl: config.mqttBrokerUrl,
      mqttTopicPrefix: 'vehicle',
      overspeedThresholdKmh: 85,
      heartbeatTimeoutSec: 60,
      defaultGeofenceRadiusM: 1000,
      notifyOnGeofenceExit: true,
      notifyOnUnauthorizedMovement: true,
      notifyOnOverspeed: true,
      notifySoundEnabled: true,
      distanceUnit: 'km',
      mapTileTheme: 'dark',
    };
    const insertSetting = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?)'
    );
    Object.entries(defaults).forEach(([k, v]) => {
      insertSetting.run(k, JSON.stringify(v));
    });
  }
}

function getAllSettings() {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  for (const row of rows) {
    try {
      result[row.key] = JSON.parse(row.value);
    } catch {
      result[row.key] = row.value;
    }
  }
  return result;
}

module.exports = {
  getDb,
  getAllSettings,
};
