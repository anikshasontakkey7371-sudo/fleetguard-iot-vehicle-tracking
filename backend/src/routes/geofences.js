const express = require('express');
const { z } = require('zod');
const { getDb } = require('../db/database');
const { requireAuth, requireOperator } = require('../middleware/auth');

const router = express.Router();

const geofenceSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(250).optional().default(''),
  center_lat: z.number().min(-90).max(90),
  center_lng: z.number().min(-180).max(180),
  radius_meters: z.number().min(50).max(50000),
  vehicle_id: z.number().int().positive().nullable().optional(),
  active: z.boolean().optional().default(true),
});

router.get('/', (req, res) => {
  const db = getDb();
  const geofences = db.prepare('SELECT * FROM geofences ORDER BY id ASC').all();
  return res.json({ geofences });
});

router.post('/', requireAuth, requireOperator, (req, res) => {
  const parsed = geofenceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const db = getDb();
  const d = parsed.data;
  const result = db
    .prepare(
      `INSERT INTO geofences (name, description, center_lat, center_lng, radius_meters, active, vehicle_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.name,
      d.description,
      d.center_lat,
      d.center_lng,
      d.radius_meters,
      d.active ? 1 : 0,
      d.vehicle_id ?? null
    );

  const geofence = db.prepare('SELECT * FROM geofences WHERE id = ?').get(result.lastInsertRowid);
  const io = req.app.get('io');
  if (io) io.emit('geofence:updated', geofence);
  return res.status(201).json({ geofence });
});

router.patch('/:id', requireAuth, requireOperator, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM geofences WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Geofence not found' });

  const active = req.body.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
  const radius =
    req.body.radius_meters !== undefined ? Number(req.body.radius_meters) : existing.radius_meters;
  const name = req.body.name || existing.name;

  db.prepare('UPDATE geofences SET name = ?, radius_meters = ?, active = ? WHERE id = ?').run(
    name,
    radius,
    active,
    id
  );

  const geofence = db.prepare('SELECT * FROM geofences WHERE id = ?').get(id);
  return res.json({ geofence });
});

router.delete('/:id', requireAuth, requireOperator, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare('DELETE FROM geofences WHERE id = ?').run(id);
  return res.json({ message: 'Geofence deleted', id });
});

module.exports = router;
