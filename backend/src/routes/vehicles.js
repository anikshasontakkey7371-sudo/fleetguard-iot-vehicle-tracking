const express = require('express');
const { z } = require('zod');
const { getDb } = require('../db/database');
const { calculateRouteDistanceKm } = require('../utils/geo');
const { requireAuth, requireOperator } = require('../middleware/auth');
const { publishCommand } = require('../services/mqttService');
const { createAlert } = require('../services/telemetryProcessor');

const router = express.Router();

const vehicleSchema = z.object({
  name: z.string().min(2).max(100),
  registration_number: z.string().min(2).max(40),
  device_id: z.string().min(2).max(60),
  vehicle_type: z.string().min(2).max(40).optional().default('Sedan'),
  is_simulated: z.boolean().optional().default(false),
});

const updateVehicleSchema = vehicleSchema.partial().extend({
  status: z.enum(['online', 'offline', 'alert']).optional(),
});

// GET /api/vehicles
router.get('/', (req, res) => {
  const db = getDb();
  const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY id ASC').all();
  return res.json({ vehicles });
});

// POST /api/vehicles
router.post('/', requireAuth, requireOperator, (req, res) => {
  const parsed = vehicleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const db = getDb();
  const { name, registration_number, device_id, vehicle_type, is_simulated } = parsed.data;

  try {
    const result = db
      .prepare(
        `INSERT INTO vehicles (name, registration_number, device_id, vehicle_type, is_simulated, status, security_state)
         VALUES (?, ?, ?, ?, ?, 'offline', 'DISARMED')`
      )
      .run(name, registration_number.toUpperCase(), device_id, vehicle_type, is_simulated ? 1 : 0);

    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(result.lastInsertRowid);
    const io = req.app.get('io');
    if (io) io.emit('vehicle:created', vehicle);

    return res.status(201).json({ vehicle });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Registration number or Device ID already exists' });
    }
    return res.status(500).json({ error: 'Failed to create vehicle' });
  }
});

// GET /api/vehicles/:id
router.get('/:id', (req, res) => {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(req.params.id));
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
  return res.json({ vehicle });
});

// PUT /api/vehicles/:id
router.put('/:id', requireAuth, requireOperator, (req, res) => {
  const parsed = updateVehicleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Vehicle not found' });

  const data = parsed.data;
  try {
    db.prepare(
      `UPDATE vehicles SET
        name = COALESCE(?, name),
        registration_number = COALESCE(?, registration_number),
        device_id = COALESCE(?, device_id),
        vehicle_type = COALESCE(?, vehicle_type),
        status = COALESCE(?, status),
        is_simulated = COALESCE(?, is_simulated),
        updated_at = ?
      WHERE id = ?`
    ).run(
      data.name ?? null,
      data.registration_number ? data.registration_number.toUpperCase() : null,
      data.device_id ?? null,
      data.vehicle_type ?? null,
      data.status ?? null,
      data.is_simulated !== undefined ? (data.is_simulated ? 1 : 0) : null,
      new Date().toISOString(),
      id
    );

    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
    const io = req.app.get('io');
    if (io) io.emit('vehicle:updated', vehicle);
    return res.json({ vehicle });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Registration number or Device ID already exists' });
    }
    return res.status(500).json({ error: 'Failed to update vehicle' });
  }
});

// DELETE /api/vehicles/:id
router.delete('/:id', requireAuth, requireOperator, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Vehicle not found' });

  db.prepare('DELETE FROM vehicles WHERE id = ?').run(id);
  const io = req.app.get('io');
  if (io) io.emit('vehicle:deleted', { id });
  return res.json({ message: 'Vehicle deleted', id });
});

// GET /api/vehicles/:id/location
router.get('/:id/location', (req, res) => {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(req.params.id));
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

  return res.json({
    vehicleId: vehicle.id,
    deviceId: vehicle.device_id,
    lat: vehicle.last_lat,
    lng: vehicle.last_lng,
    speed: vehicle.last_speed,
    heading: vehicle.last_heading,
    satellites: vehicle.satellites,
    gps_valid: Boolean(vehicle.gps_valid),
    movement_status: vehicle.movement_status,
    status: vehicle.status,
    security_state: vehicle.security_state,
    is_simulated: Boolean(vehicle.is_simulated),
    last_seen_at: vehicle.last_seen_at,
  });
});

// GET /api/vehicles/:id/history
router.get('/:id/history', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

  const { from, to, limit = '500' } = req.query;
  const maxLimit = Math.min(Math.max(parseInt(limit, 10) || 500, 1), 2000);

  let query = 'SELECT * FROM telemetry WHERE vehicle_id = ?';
  const params = [id];

  if (from) {
    const fromDate = new Date(from);
    if (Number.isNaN(fromDate.getTime())) {
      return res.status(400).json({ error: 'Invalid "from" date parameter' });
    }
    query += ' AND recorded_at >= ?';
    params.push(fromDate.toISOString());
  }
  if (to) {
    const toDate = new Date(to);
    if (Number.isNaN(toDate.getTime())) {
      return res.status(400).json({ error: 'Invalid "to" date parameter' });
    }
    query += ' AND recorded_at <= ?';
    params.push(toDate.toISOString());
  }

  query += ' ORDER BY recorded_at ASC LIMIT ?';
  params.push(maxLimit);

  const points = db.prepare(query).all(...params);
  const totalDistanceKm = calculateRouteDistanceKm(points);
  const movingPoints = points.filter((p) => p.speed > 0);
  const averageSpeedKmh =
    movingPoints.length > 0
      ? Number(
          (
            movingPoints.reduce((acc, p) => acc + p.speed, 0) / movingPoints.length
          ).toFixed(1)
        )
      : 0;
  const maxSpeedKmh =
    points.length > 0 ? Number(Math.max(...points.map((p) => p.speed)).toFixed(1)) : 0;

  return res.json({
    vehicle,
    points,
    summary: {
      pointCount: points.length,
      totalDistanceKm,
      averageSpeedKmh,
      maxSpeedKmh,
    },
  });
});

// POST /api/vehicles/:id/security (Simulated remote ARM/DISARM - no physical ignition cut)
router.post('/:id/security', requireAuth, requireOperator, (req, res) => {
  const schema = z.object({
    security_state: z.enum(['ARMED', 'DISARMED']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'security_state must be ARMED or DISARMED' });
  }

  const db = getDb();
  const id = Number(req.params.id);
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

  const nextState = parsed.data.security_state;
  const nextStatus = nextState === 'DISARMED' && vehicle.status === 'alert' ? 'online' : vehicle.status;

  db.prepare(
    'UPDATE vehicles SET security_state = ?, status = ?, updated_at = ? WHERE id = ?'
  ).run(nextState, nextStatus, new Date().toISOString(), id);

  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  const io = req.app.get('io');

  // Publish simulated security-state command over MQTT
  publishCommand(vehicle.device_id, {
    type: 'SECURITY_STATE',
    security_state: nextState,
    simulated: true,
    note: 'Simulated dashboard security state only - no physical ignition interruption',
    issued_by: req.user.email,
    timestamp: new Date().toISOString(),
  });

  createAlert(db, io, {
    vehicleId: vehicle.id,
    deviceId: vehicle.device_id,
    type: 'SYSTEM',
    severity: 'info',
    message: `Security state changed to ${nextState} by ${req.user.name} (simulated security mode).`,
    lat: vehicle.last_lat,
    lng: vehicle.last_lng,
    speed: vehicle.last_speed,
    isSimulated: Boolean(vehicle.is_simulated),
  });

  if (io) io.emit('vehicle:updated', updated);
  return res.json({ vehicle: updated });
});

module.exports = router;
