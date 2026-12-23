const express = require('express');
const { z } = require('zod');
const { getDb, getAllSettings } = require('../db/database');
const { requireAuth, requireOperator } = require('../middleware/auth');

const router = express.Router();

const settingsSchema = z
  .object({
    mqttBrokerUrl: z.string().min(1).max(200).optional(),
    mqttTopicPrefix: z.string().min(1).max(60).optional(),
    overspeedThresholdKmh: z.number().min(10).max(300).optional(),
    heartbeatTimeoutSec: z.number().min(10).max(3600).optional(),
    defaultGeofenceRadiusM: z.number().min(50).max(50000).optional(),
    notifyOnGeofenceExit: z.boolean().optional(),
    notifyOnUnauthorizedMovement: z.boolean().optional(),
    notifyOnOverspeed: z.boolean().optional(),
    notifySoundEnabled: z.boolean().optional(),
    distanceUnit: z.enum(['km', 'mi']).optional(),
    mapTileTheme: z.enum(['dark', 'light']).optional(),
  })
  .strict();

router.get('/', (req, res) => {
  return res.json({ settings: getAllSettings() });
});

router.put('/', requireAuth, requireOperator, (req, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid settings payload', details: parsed.error.flatten() });
  }

  const db = getDb();
  const updates = parsed.data;

  const upsert = db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);

  const now = new Date().toISOString();
  for (const [k, v] of Object.entries(updates)) {
    upsert.run(k, JSON.stringify(v), now);
  }

  return res.json({ settings: getAllSettings() });
});

module.exports = router;
