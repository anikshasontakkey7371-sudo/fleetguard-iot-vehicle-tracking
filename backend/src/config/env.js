const path = require('path');
const dotenv = require('dotenv');

// Load .env from workspace root or backend directory
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rootDir = path.resolve(__dirname, '../../..');

module.exports = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'fleetguard-dev-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbPath: process.env.DB_PATH
    ? path.resolve(rootDir, process.env.DB_PATH)
    : path.join(rootDir, 'database', 'fleetguard.db'),
  mqttEmbedded: process.env.MQTT_EMBEDDED !== 'false',
  mqttBrokerPort: parseInt(process.env.MQTT_BROKER_PORT || '1883', 10),
  mqttBrokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883',
  mqttUsername: process.env.MQTT_USERNAME || '',
  mqttPassword: process.env.MQTT_PASSWORD || '',
  simulatorAutoStart: process.env.SIMULATOR_AUTO_START === 'true',
  simulatorIntervalMs: parseInt(process.env.SIMULATOR_INTERVAL_MS || '2500', 10),
};
