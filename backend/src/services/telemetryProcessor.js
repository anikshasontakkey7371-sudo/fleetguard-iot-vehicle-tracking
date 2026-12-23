const { getDb, getAllSettings } = require('../db/database');
const { isInsideGeofence } = require('../utils/geo');

// In-memory state for transition detection & alert debouncing
const geofenceState = new Map(); // `${vehicleId}:${geofenceId}` -> boolean (inside)
const lastAlertTime = new Map(); // `${vehicleId}:${type}` -> timestamp ms

const ALERT_COOLDOWN_MS = 25000;

function canEmitAlert(vehicleId, type) {
  const key = `${vehicleId}:${type}`;
  const prev = lastAlertTime.get(key) || 0;
  if (Date.now() - prev < ALERT_COOLDOWN_MS) return false;
  lastAlertTime.set(key, Date.now());
  return true;
}

function createAlert(db, io, data) {
  const prefix = data.isSimulated ? '[SIMULATED] ' : '';
  const message = data.message.startsWith('[SIMULATED]')
    ? data.message
    : `${prefix}${data.message}`;

  const result = db
    .prepare(
      `INSERT INTO alerts (
        vehicle_id, device_id, type, severity, message, lat, lng, speed, is_simulated, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    )
    .run(
      data.vehicleId,
      data.deviceId,
      data.type,
      data.severity,
      message,
      data.lat ?? null,
      data.lng ?? null,
      data.speed ?? null,
      data.isSimulated ? 1 : 0,
      new Date().toISOString()
    );

  const alert = db
    .prepare(
      `SELECT a.*, v.name AS vehicle_name, v.registration_number
       FROM alerts a
       JOIN vehicles v ON v.id = a.vehicle_id
       WHERE a.id = ?`
    )
    .get(result.lastInsertRowid);

  if (io && alert) {
    io.emit('alert:new', alert);
  }
  return alert;
}

function handleLocationUpdate(deviceId, payload, io) {
  if (
    !payload ||
    payload.lat === null ||
    payload.lat === undefined ||
    payload.lat === '' ||
    payload.lng === null ||
    payload.lng === undefined ||
    payload.lng === ''
  ) {
    return null;
  }

  const lat = Number(payload.lat);
  const lng = Number(payload.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  const speed = Number.isFinite(Number(payload.speed)) ? Number(payload.speed) : 0;
  const heading = Number.isFinite(Number(payload.heading)) ? Number(payload.heading) : 0;
  const satellites = Number.isFinite(Number(payload.satellites)) ? Number(payload.satellites) : 8;
  const gpsValid = payload.gps_valid === false || payload.gps_valid === 0 ? 0 : 1;
  const isSimulated = payload.simulated === true || payload.is_simulated === 1 || payload.is_simulated === true ? 1 : 0;
  const movementStatus = speed >= 5 ? 'moving' : speed > 0.5 ? 'idling' : 'parked';
  const now = new Date().toISOString();

  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE device_id = ?').get(deviceId);
  if (!vehicle) return null;

  const settings = getAllSettings();
  let nextStatus = 'online';

  // Unauthorized movement check when vehicle security is ARMED
  if (vehicle.security_state === 'ARMED' && speed > 3.5) {
    nextStatus = 'alert';
    if (canEmitAlert(vehicle.id, 'UNAUTHORIZED_MOVEMENT')) {
      createAlert(db, io, {
        vehicleId: vehicle.id,
        deviceId,
        type: 'UNAUTHORIZED_MOVEMENT',
        severity: 'critical',
        message: `Unauthorized movement detected on ${vehicle.name} (${vehicle.registration_number}) while ARMED at ${speed.toFixed(1)} km/h.`,
        lat,
        lng,
        speed,
        isSimulated: isSimulated === 1 || vehicle.is_simulated === 1,
      });
    }
  }

  // Overspeed check
  const overspeedLimit = Number(settings.overspeedThresholdKmh || 85);
  if (speed > overspeedLimit && canEmitAlert(vehicle.id, 'OVERSPEED')) {
    createAlert(db, io, {
      vehicleId: vehicle.id,
      deviceId,
      type: 'OVERSPEED',
      severity: 'warning',
      message: `${vehicle.name} exceeded speed threshold (${speed.toFixed(1)} km/h > ${overspeedLimit} km/h).`,
      lat,
      lng,
      speed,
      isSimulated: isSimulated === 1 || vehicle.is_simulated === 1,
    });
  }

  // Geofence evaluation
  const geofences = db
    .prepare('SELECT * FROM geofences WHERE active = 1 AND (vehicle_id IS NULL OR vehicle_id = ?)')
    .all(vehicle.id);

  for (const gf of geofences) {
    const { inside, distanceMeters } = isInsideGeofence(lat, lng, gf);
    const stateKey = `${vehicle.id}:${gf.id}`;
    const wasInside = geofenceState.get(stateKey);

    if (wasInside === true && !inside) {
      if (vehicle.security_state === 'ARMED') nextStatus = 'alert';
      if (canEmitAlert(vehicle.id, `GF_EXIT_${gf.id}`)) {
        createAlert(db, io, {
          vehicleId: vehicle.id,
          deviceId,
          type: 'GEOFENCE_EXIT',
          severity: vehicle.security_state === 'ARMED' ? 'critical' : 'warning',
          message: `${vehicle.name} exited geofence "${gf.name}" (${distanceMeters}m from center).`,
          lat,
          lng,
          speed,
          isSimulated: isSimulated === 1 || vehicle.is_simulated === 1,
        });
      }
    } else if (wasInside === false && inside) {
      if (canEmitAlert(vehicle.id, `GF_ENTER_${gf.id}`)) {
        createAlert(db, io, {
          vehicleId: vehicle.id,
          deviceId,
          type: 'GEOFENCE_ENTER',
          severity: 'info',
          message: `${vehicle.name} entered geofence "${gf.name}".`,
          lat,
          lng,
          speed,
          isSimulated: isSimulated === 1 || vehicle.is_simulated === 1,
        });
      }
    }

    geofenceState.set(stateKey, inside);
  }

  // Update vehicle current state
  db.prepare(
    `UPDATE vehicles SET
      status = ?,
      last_lat = ?,
      last_lng = ?,
      last_speed = ?,
      last_heading = ?,
      satellites = ?,
      gps_valid = ?,
      movement_status = ?,
      is_simulated = ?,
      last_seen_at = ?,
      updated_at = ?
    WHERE id = ?`
  ).run(
    nextStatus,
    lat,
    lng,
    speed,
    heading,
    satellites,
    gpsValid,
    movementStatus,
    isSimulated,
    now,
    now,
    vehicle.id
  );

  // Store telemetry point
  db.prepare(
    `INSERT INTO telemetry (
      vehicle_id, device_id, lat, lng, speed, heading, satellites, gps_valid, is_simulated, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(vehicle.id, deviceId, lat, lng, speed, heading, satellites, gpsValid, isSimulated, now);

  const updatedVehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id);

  if (io && updatedVehicle) {
    io.emit('vehicle:location', {
      vehicleId: updatedVehicle.id,
      deviceId,
      lat,
      lng,
      speed,
      heading,
      satellites,
      gps_valid: gpsValid,
      movement_status: movementStatus,
      status: updatedVehicle.status,
      security_state: updatedVehicle.security_state,
      is_simulated: updatedVehicle.is_simulated,
      recorded_at: now,
    });
    io.emit('vehicle:updated', updatedVehicle);
  }

  return updatedVehicle;
}

function handleStatusUpdate(deviceId, payload, io) {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE device_id = ?').get(deviceId);
  if (!vehicle) return null;

  const now = new Date().toISOString();
  const status = ['online', 'offline', 'alert'].includes(payload.status)
    ? payload.status
    : vehicle.status;
  const battery = Number.isFinite(Number(payload.battery_voltage))
    ? Number(payload.battery_voltage)
    : vehicle.battery_voltage;
  const securityState = ['ARMED', 'DISARMED'].includes(payload.security_state)
    ? payload.security_state
    : vehicle.security_state;

  db.prepare(
    `UPDATE vehicles SET
      status = ?,
      battery_voltage = ?,
      security_state = ?,
      last_seen_at = ?,
      updated_at = ?
    WHERE id = ?`
  ).run(status, battery, securityState, now, now, vehicle.id);

  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id);
  if (io && updated) {
    io.emit('vehicle:updated', updated);
  }
  return updated;
}

function handleHeartbeat(deviceId, payload, io) {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE device_id = ?').get(deviceId);
  if (!vehicle) return null;

  const now = new Date().toISOString();
  const nextStatus = vehicle.status === 'offline' ? 'online' : vehicle.status;

  db.prepare(
    `UPDATE vehicles SET
      status = ?,
      battery_voltage = COALESCE(?, battery_voltage),
      last_seen_at = ?,
      updated_at = ?
    WHERE id = ?`
  ).run(
    nextStatus,
    Number.isFinite(Number(payload.battery_voltage)) ? Number(payload.battery_voltage) : null,
    now,
    now,
    vehicle.id
  );

  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id);
  if (io && updated) {
    io.emit('vehicle:heartbeat', {
      vehicleId: updated.id,
      deviceId,
      status: updated.status,
      timestamp: now,
    });
  }
  return updated;
}

function handleDeviceAlert(deviceId, payload, io) {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE device_id = ?').get(deviceId);
  if (!vehicle) return null;

  return createAlert(db, io, {
    vehicleId: vehicle.id,
    deviceId,
    type: payload.type || 'SYSTEM',
    severity: payload.severity || 'warning',
    message: payload.message || `Device ${deviceId} reported an alert`,
    lat: payload.lat ?? vehicle.last_lat,
    lng: payload.lng ?? vehicle.last_lng,
    speed: payload.speed ?? vehicle.last_speed,
    isSimulated: Boolean(payload.simulated || vehicle.is_simulated),
  });
}

module.exports = {
  handleLocationUpdate,
  handleStatusUpdate,
  handleHeartbeat,
  handleDeviceAlert,
  createAlert,
};
