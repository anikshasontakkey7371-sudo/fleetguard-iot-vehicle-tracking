const express = require('express');
const { z } = require('zod');
const { getDb } = require('../db/database');
const { requireAuth, requireOperator } = require('../middleware/auth');

const router = express.Router();

// GET /api/alerts
router.get('/', (req, res) => {
  const db = getDb();
  const { status, severity, limit = '100' } = req.query;
  const maxLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);

  let query = `
    SELECT a.*, v.name AS vehicle_name, v.registration_number
    FROM alerts a
    JOIN vehicles v ON v.id = a.vehicle_id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    query += ' AND a.status = ?';
    params.push(status);
  }
  if (severity) {
    query += ' AND a.severity = ?';
    params.push(severity);
  }

  query += ' ORDER BY a.created_at DESC LIMIT ?';
  params.push(maxLimit);

  const alerts = db.prepare(query).all(...params);
  return res.json({ alerts });
});

// PATCH /api/alerts/:id
router.patch('/:id', requireAuth, requireOperator, (req, res) => {
  const schema = z.object({
    status: z.enum(['active', 'acknowledged', 'resolved']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Alert not found' });

  const resolvedAt = parsed.data.status === 'resolved' ? new Date().toISOString() : null;
  db.prepare('UPDATE alerts SET status = ?, resolved_at = ? WHERE id = ?').run(
    parsed.data.status,
    resolvedAt,
    id
  );

  const updated = db
    .prepare(
      `SELECT a.*, v.name AS vehicle_name, v.registration_number
       FROM alerts a
       JOIN vehicles v ON v.id = a.vehicle_id
       WHERE a.id = ?`
    )
    .get(id);

  const io = req.app.get('io');
  if (io) io.emit('alert:updated', updated);
  return res.json({ alert: updated });
});

module.exports = router;
