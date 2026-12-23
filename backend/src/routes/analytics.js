const express = require('express');
const { getDb } = require('../db/database');
const { calculateRouteDistanceKm } = require('../utils/geo');

const router = express.Router();

// GET /api/analytics
router.get('/', (req, res) => {
  const db = getDb();
  const vehicles = db.prepare('SELECT * FROM vehicles').all();

  const totalVehicles = vehicles.length;
  const onlineVehicles = vehicles.filter((v) => v.status === 'online').length;
  const offlineVehicles = vehicles.filter((v) => v.status === 'offline').length;
  const alertVehicles = vehicles.filter((v) => v.status === 'alert').length;
  const armedVehicles = vehicles.filter((v) => v.security_state === 'ARMED').length;

  // Daily distance & speed stats for last 7 days
  const dailyMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { date: key, pointsByVehicle: new Map(), speeds: [], movements: 0 });
  }

  const sinceIso = new Date(Date.now() - 7 * 86400000).toISOString();
  const recentTelemetry = db
    .prepare(
      'SELECT vehicle_id, lat, lng, speed, recorded_at FROM telemetry WHERE recorded_at >= ? ORDER BY recorded_at ASC'
    )
    .all(sinceIso);

  for (const row of recentTelemetry) {
    const dayKey = row.recorded_at.slice(0, 10);
    const bucket = dailyMap.get(dayKey);
    if (!bucket) continue;

    if (!bucket.pointsByVehicle.has(row.vehicle_id)) {
      bucket.pointsByVehicle.set(row.vehicle_id, []);
    }
    bucket.pointsByVehicle.get(row.vehicle_id).push({ lat: row.lat, lng: row.lng });
    bucket.speeds.push(row.speed);
    if (row.speed > 5) bucket.movements += 1;
  }

  const dailyStats = Array.from(dailyMap.values()).map((bucket) => {
    let distanceKm = 0;
    for (const pts of bucket.pointsByVehicle.values()) {
      distanceKm += calculateRouteDistanceKm(pts);
    }
    const avgSpeed =
      bucket.speeds.length > 0
        ? Number((bucket.speeds.reduce((a, b) => a + b, 0) / bucket.speeds.length).toFixed(1))
        : 0;
    const maxSpeed =
      bucket.speeds.length > 0 ? Number(Math.max(...bucket.speeds).toFixed(1)) : 0;

    return {
      date: bucket.date.slice(5),
      fullDate: bucket.date,
      distanceKm: Number(distanceKm.toFixed(2)),
      avgSpeed,
      maxSpeed,
      movements: bucket.movements,
    };
  });

  // Recent speed history (last 30 telemetry records)
  const speedHistory = db
    .prepare(
      `SELECT t.speed, t.recorded_at, v.name AS vehicle_name
       FROM telemetry t
       JOIN vehicles v ON v.id = t.vehicle_id
       ORDER BY t.recorded_at DESC
       LIMIT 30`
    )
    .all()
    .reverse()
    .map((r) => ({
      time: new Date(r.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      speed: Number(r.speed.toFixed(1)),
      vehicle: r.vehicle_name,
    }));

  // Alert breakdown
  const alertCounts = db
    .prepare('SELECT type, COUNT(*) AS count FROM alerts GROUP BY type')
    .all();

  const weeklyDistanceKm = Number(
    dailyStats.reduce((sum, d) => sum + d.distanceKm, 0).toFixed(2)
  );
  const todayDistanceKm = dailyStats.length > 0 ? dailyStats[dailyStats.length - 1].distanceKm : 0;

  return res.json({
    summary: {
      totalVehicles,
      onlineVehicles,
      offlineVehicles,
      alertVehicles,
      armedVehicles,
      todayDistanceKm,
      weeklyDistanceKm,
      connectivityRate:
        totalVehicles > 0 ? Math.round(((onlineVehicles + alertVehicles) / totalVehicles) * 100) : 0,
    },
    dailyStats,
    speedHistory,
    alertCounts,
  });
});

module.exports = router;
