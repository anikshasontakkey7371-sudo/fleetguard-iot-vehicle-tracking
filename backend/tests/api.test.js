const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../src/app');
const { haversineDistanceMeters, isInsideGeofence, calculateRouteDistanceKm } = require('../src/utils/geo');
const { handleLocationUpdate } = require('../src/services/telemetryProcessor');

let server;
let baseUrl;

test.before(async () => {
  const app = createApp(null);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Geo utilities compute accurate Haversine distance and geofence containment', () => {
  const dist = haversineDistanceMeters(37.7749, -122.4194, 37.7749, -122.4194);
  assert.equal(dist, 0);

  const check = isInsideGeofence(37.7755, -122.4190, {
    center_lat: 37.7749,
    center_lng: -122.4194,
    radius_meters: 500,
  });
  assert.equal(check.inside, true);

  const routeKm = calculateRouteDistanceKm([
    { lat: 37.7749, lng: -122.4194 },
    { lat: 37.7849, lng: -122.4194 },
  ]);
  assert.ok(routeKm > 1.0 && routeKm < 1.2);
});

test('GET /api/health and /api/vehicles return seeded fleet data', async () => {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');

  const vehiclesRes = await fetch(`${baseUrl}/api/vehicles`);
  assert.equal(vehiclesRes.status, 200);
  const data = await vehiclesRes.json();
  assert.ok(Array.isArray(data.vehicles) && data.vehicles.length >= 4);
});

test('Authentication and protected vehicle CRUD & security state work end-to-end', async () => {
  // Unauthenticated POST should fail with 401
  const unauthRes = await fetch(`${baseUrl}/api/vehicles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test', registration_number: 'T-1', device_id: 'DEV-1' }),
  });
  assert.equal(unauthRes.status, 401);

  // Login as seeded operator
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@fleetguard.io', password: 'Admin@1234' }),
  });
  assert.equal(loginRes.status, 200);
  const { token } = await loginRes.json();
  assert.ok(token);

  // Create vehicle
  const uniqueId = `ESP32-TEST-${Date.now()}`;
  const createRes = await fetch(`${baseUrl}/api/vehicles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: 'Test Patrol Unit',
      registration_number: `REG-${Date.now()}`,
      device_id: uniqueId,
      vehicle_type: 'SUV',
      is_simulated: true,
    }),
  });
  assert.equal(createRes.status, 201);
  const { vehicle } = await createRes.json();

  // Arm security
  const secRes = await fetch(`${baseUrl}/api/vehicles/${vehicle.id}/security`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ security_state: 'ARMED' }),
  });
  assert.equal(secRes.status, 200);
  const secData = await secRes.json();
  assert.equal(secData.vehicle.security_state, 'ARMED');

  // Simulate telemetry movement while ARMED -> should trigger alert status
  const updated = handleLocationUpdate(
    uniqueId,
    { lat: 37.775, lng: -122.419, speed: 42.5, simulated: true },
    null
  );
  assert.equal(updated.status, 'alert');

  // Cleanup test vehicle
  const delRes = await fetch(`${baseUrl}/api/vehicles/${vehicle.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
});

test('GET /api/analytics and /api/vehicles/1/history return valid metrics', async () => {
  const analyticsRes = await fetch(`${baseUrl}/api/analytics`);
  assert.equal(analyticsRes.status, 200);
  const analytics = await analyticsRes.json();
  assert.ok(analytics.summary.totalVehicles >= 4);
  assert.ok(Array.isArray(analytics.dailyStats));

  const histRes = await fetch(`${baseUrl}/api/vehicles/1/history`);
  assert.equal(histRes.status, 200);
  const hist = await histRes.json();
  assert.ok(hist.points.length > 0);
  assert.ok(hist.summary.totalDistanceKm >= 0);
});
