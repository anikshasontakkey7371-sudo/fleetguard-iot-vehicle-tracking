const net = require('net');
const mqtt = require('mqtt');
const Aedes = require('aedes');
const config = require('../config/env');
const {
  handleLocationUpdate,
  handleStatusUpdate,
  handleHeartbeat,
  handleDeviceAlert,
} = require('./telemetryProcessor');

let aedesInstance = null;
let tcpServer = null;
let mqttClient = null;
let mqttStatus = {
  connected: false,
  brokerMode: config.mqttEmbedded ? 'embedded' : 'external',
  brokerUrl: config.mqttBrokerUrl,
  connectedClients: 0,
  messagesProcessed: 0,
};

function startMqttService(io) {
  return new Promise((resolve) => {
    let settled = false;
    const settleOnce = () => {
      if (!settled) {
        settled = true;
        resolve(mqttStatus);
      }
    };

    // Never block HTTP server startup if an external MQTT broker is unreachable
    const fallbackTimer = setTimeout(() => {
      if (!settled) {
        console.warn('[MQTT] Broker connection timed out during startup; continuing in degraded mode with auto-reconnect');
        settleOnce();
      }
    }, 3000);

    const connectClient = () => {
      const options = { reconnectPeriod: 3000 };
      if (config.mqttUsername) options.username = config.mqttUsername;
      if (config.mqttPassword) options.password = config.mqttPassword;

      mqttClient = mqtt.connect(config.mqttBrokerUrl, options);

      mqttClient.on('connect', () => {
        clearTimeout(fallbackTimer);
        mqttStatus.connected = true;
        mqttClient.subscribe('vehicle/+/location');
        mqttClient.subscribe('vehicle/+/status');
        mqttClient.subscribe('vehicle/+/heartbeat');
        mqttClient.subscribe('vehicle/+/alerts');
        if (io) io.emit('system:mqtt', mqttStatus);
        settleOnce();
      });

      mqttClient.on('message', (topic, messageBuffer) => {
        try {
          const parts = topic.split('/');
          if (parts.length !== 3 || parts[0] !== 'vehicle') return;
          const deviceId = parts[1];
          const channel = parts[2];
          const payload = JSON.parse(messageBuffer.toString('utf8'));
          mqttStatus.messagesProcessed += 1;

          if (channel === 'location') {
            handleLocationUpdate(deviceId, payload, io);
          } else if (channel === 'status') {
            handleStatusUpdate(deviceId, payload, io);
          } else if (channel === 'heartbeat') {
            handleHeartbeat(deviceId, payload, io);
          } else if (channel === 'alerts') {
            handleDeviceAlert(deviceId, payload, io);
          }
        } catch (err) {
          console.error('[MQTT] Failed to process message:', err.message);
        }
      });

      mqttClient.on('error', (err) => {
        console.error('[MQTT Client] Error:', err.message);
        mqttStatus.connected = false;
        if (io) io.emit('system:mqtt', mqttStatus);
      });

      mqttClient.on('close', () => {
        mqttStatus.connected = false;
        if (io) io.emit('system:mqtt', mqttStatus);
      });
    };

    if (config.mqttEmbedded) {
      aedesInstance = Aedes();
      tcpServer = net.createServer(aedesInstance.handle);

      aedesInstance.on('client', () => {
        mqttStatus.connectedClients += 1;
        if (io) io.emit('system:mqtt', mqttStatus);
      });

      aedesInstance.on('clientDisconnect', () => {
        mqttStatus.connectedClients = Math.max(0, mqttStatus.connectedClients - 1);
        if (io) io.emit('system:mqtt', mqttStatus);
      });

      tcpServer.listen(config.mqttBrokerPort, () => {
        console.log(`[MQTT] Embedded Aedes broker listening on port ${config.mqttBrokerPort}`);
        connectClient();
      });

      tcpServer.on('error', (err) => {
        console.error('[MQTT Broker] Error:', err.message);
        connectClient();
      });
    } else {
      connectClient();
    }
  });
}

function publishCommand(deviceId, commandObj) {
  if (!mqttClient || !mqttClient.connected) {
    return false;
  }
  const topic = `vehicle/${deviceId}/command`;
  mqttClient.publish(topic, JSON.stringify(commandObj), { qos: 1 });
  return true;
}

function getMqttStatus() {
  return { ...mqttStatus };
}

function stopMqttService() {
  if (mqttClient) mqttClient.end(true);
  if (tcpServer) tcpServer.close();
  if (aedesInstance) aedesInstance.close();
}

module.exports = {
  startMqttService,
  publishCommand,
  getMqttStatus,
  stopMqttService,
};
