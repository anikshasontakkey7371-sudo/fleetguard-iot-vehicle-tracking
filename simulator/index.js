const path = require('path');
const dotenv = require('dotenv');
const mqtt = require('mqtt');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const INTERVAL_MS = parseInt(process.env.SIMULATOR_INTERVAL_MS || '2500', 10);

const VEHICLES = [
  {
    deviceId: 'ESP32-SIM-001',
    name: 'Interceptor Van 01',
    route: [
      [37.7749, -122.4194],
      [37.7775, -122.4160],
      [37.7805, -122.4122],
      [37.7838, -122.4085],
      [37.7865, -122.4045],
      [37.7892, -122.4018],
      [37.7875, -122.3970],
      [37.7832, -122.3952],
      [37.7788, -122.3995],
      [37.7755, -122.4080],
    ],
    step: 0,
  },
  {
    deviceId: 'ESP32-SIM-003',
    name: 'Logistics Truck 03',
    route: [
      [37.7599, -122.4148],
      [37.7632, -122.4140],
      [37.7675, -122.4135],
      [37.7718, -122.4128],
      [37.7745, -122.4165],
      [37.7710, -122.4205],
      [37.7662, -122.4195],
      [37.7620, -122.4172],
    ],
    step: 0,
  },
];

console.log(`[Standalone Simulator] Connecting to MQTT broker at ${BROKER_URL}...`);
const client = mqtt.connect(BROKER_URL);
let ticks = 0;

client.on('connect', () => {
  console.log('[Standalone Simulator] Connected. Publishing simulated GPS telemetry...');

  setInterval(() => {
    ticks += 1;
    for (const v of VEHICLES) {
      v.step = (v.step + 1) % v.route.length;
      const [baseLat, baseLng] = v.route[v.step];
      const lat = Number((baseLat + (Math.random() - 0.5) * 0.0003).toFixed(6));
      const lng = Number((baseLng + (Math.random() - 0.5) * 0.0003).toFixed(6));
      const speed = Number((30 + Math.random() * 30).toFixed(1));

      const locationPayload = {
        lat,
        lng,
        speed,
        heading: (v.step * 40) % 360,
        satellites: 9,
        gps_valid: true,
        simulated: true,
        timestamp: new Date().toISOString(),
      };

      client.publish(`vehicle/${v.deviceId}/location`, JSON.stringify(locationPayload));

      if (ticks % 4 === 0) {
        client.publish(
          `vehicle/${v.deviceId}/heartbeat`,
          JSON.stringify({
            battery_voltage: 12.7,
            simulated: true,
            timestamp: new Date().toISOString(),
          })
        );
      }

      console.log(`[SIMULATED] ${v.deviceId} -> (${lat}, ${lng}) @ ${speed} km/h`);
    }
  }, INTERVAL_MS);
});

client.on('error', (err) => {
  console.error('[Standalone Simulator] MQTT Error:', err.message);
});
