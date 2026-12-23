const mqtt = require('mqtt');
const config = require('../config/env');
const { getDb } = require('../db/database');

// Realistic San Francisco loop routes for simulated vehicles
const ROUTES = {
  'ESP32-SIM-001': [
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
  'ESP32-SIM-002': [
    [37.7897, -122.4014],
    [37.7908, -122.4002],
    [37.7920, -122.3988],
    [37.7935, -122.3972],
    [37.7918, -122.3990],
    [37.7902, -122.4008],
  ],
  'ESP32-SIM-003': [
    [37.7599, -122.4148],
    [37.7632, -122.4140],
    [37.7675, -122.4135],
    [37.7718, -122.4128],
    [37.7745, -122.4165],
    [37.7710, -122.4205],
    [37.7662, -122.4195],
    [37.7620, -122.4172],
  ],
};

class SimulatorManager {
  constructor(io) {
    this.io = io;
    this.running = false;
    this.timer = null;
    this.mqttClient = null;
    this.stepMap = new Map();
    this.offlineDevices = new Set();
    this.excursionDevices = new Set();
    this.tickCount = 0;
  }

  ensureMqttClient() {
    if (this.mqttClient && this.mqttClient.connected) return;
    this.mqttClient = mqtt.connect(config.mqttBrokerUrl);
    this.mqttClient.on('error', () => {});
  }

  start() {
    if (this.running) return this.getStatus();
    this.ensureMqttClient();
    this.running = true;

    this.timer = setInterval(() => this.tick(), config.simulatorIntervalMs);
    this.tick();
    if (this.io) this.io.emit('simulator:status', this.getStatus());
    return this.getStatus();
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.io) this.io.emit('simulator:status', this.getStatus());
    return this.getStatus();
  }

  triggerGeofenceExcursion(deviceId = 'ESP32-SIM-001') {
    if (this.excursionDevices.has(deviceId)) {
      this.excursionDevices.delete(deviceId);
    } else {
      this.excursionDevices.add(deviceId);
    }
    if (this.running) this.tick();
    return {
      deviceId,
      excursionActive: this.excursionDevices.has(deviceId),
      ...this.getStatus(),
    };
  }

  toggleVehicleOffline(deviceId = 'ESP32-SIM-003') {
    if (this.offlineDevices.has(deviceId)) {
      this.offlineDevices.delete(deviceId);
      if (this.mqttClient?.connected) {
        this.mqttClient.publish(
          `vehicle/${deviceId}/status`,
          JSON.stringify({ status: 'online', simulated: true })
        );
      }
    } else {
      this.offlineDevices.add(deviceId);
      if (this.mqttClient?.connected) {
        this.mqttClient.publish(
          `vehicle/${deviceId}/status`,
          JSON.stringify({ status: 'offline', simulated: true })
        );
      }
    }
    return {
      deviceId,
      offline: this.offlineDevices.has(deviceId),
      ...this.getStatus(),
    };
  }

  tick() {
    if (!this.mqttClient || !this.mqttClient.connected) return;
    this.tickCount += 1;

    const db = getDb();
    const simVehicles = db.prepare('SELECT * FROM vehicles WHERE is_simulated = 1').all();

    for (const v of simVehicles) {
      if (this.offlineDevices.has(v.device_id)) continue;

      const route = ROUTES[v.device_id] || ROUTES['ESP32-SIM-001'];
      const currentIdx = this.stepMap.get(v.device_id) || 0;
      const nextIdx = (currentIdx + 1) % route.length;
      this.stepMap.set(v.device_id, nextIdx);

      let [lat, lng] = route[nextIdx];
      // Add slight GPS jitter
      lat += (Math.random() - 0.5) * 0.0003;
      lng += (Math.random() - 0.5) * 0.0003;

      // If excursion triggered, move outside Downtown Operations Hub (37.7749, -122.4194, 1800m)
      if (this.excursionDevices.has(v.device_id)) {
        lat = 37.8045 + (Math.random() - 0.5) * 0.0008;
        lng = -122.4480 + (Math.random() - 0.5) * 0.0008;
      }

      // If ARMED and not in excursion, keep parked unless user wants to test unauthorized movement
      const isArmedParked = v.security_state === 'ARMED' && !this.excursionDevices.has(v.device_id);
      const speed = isArmedParked
        ? 0
        : Number((28 + Math.random() * 34).toFixed(1));
      const heading = (nextIdx * 42) % 360;

      const payload = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        speed,
        heading,
        satellites: 8 + (this.tickCount % 4),
        gps_valid: true,
        simulated: true,
        timestamp: new Date().toISOString(),
      };

      this.mqttClient.publish(`vehicle/${v.device_id}/location`, JSON.stringify(payload));

      if (this.tickCount % 3 === 0) {
        this.mqttClient.publish(
          `vehicle/${v.device_id}/heartbeat`,
          JSON.stringify({
            battery_voltage: Number((12.4 + Math.random() * 0.8).toFixed(2)),
            simulated: true,
            timestamp: new Date().toISOString(),
          })
        );
      }
    }

    if (this.io) {
      this.io.emit('simulator:status', this.getStatus());
    }
  }

  getStatus() {
    return {
      running: this.running,
      tickCount: this.tickCount,
      intervalMs: config.simulatorIntervalMs,
      offlineDevices: Array.from(this.offlineDevices),
      excursionDevices: Array.from(this.excursionDevices),
    };
  }
}

module.exports = SimulatorManager;
