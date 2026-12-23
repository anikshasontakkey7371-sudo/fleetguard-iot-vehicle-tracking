const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const { getDb } = require('./db/database');
const { getMqttStatus } = require('./services/mqttService');

const authRoutes = require('./routes/auth');
const vehicleRoutes = require('./routes/vehicles');
const alertRoutes = require('./routes/alerts');
const geofenceRoutes = require('./routes/geofences');
const analyticsRoutes = require('./routes/analytics');
const settingsRoutes = require('./routes/settings');
const createSimulatorRouter = require('./routes/simulator');

function createApp(simulatorManager) {
  // Ensure database & seed data are initialized
  getDb();

  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: config.clientOrigin === '*' ? true : [config.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'FleetGuard IoT Vehicle Tracking Backend',
      mqtt: getMqttStatus(),
      simulator: simulatorManager ? simulatorManager.getStatus() : null,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/vehicles', vehicleRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/geofences', geofenceRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/settings', settingsRoutes);
  if (simulatorManager) {
    app.use('/api/simulator', createSimulatorRouter(simulatorManager));
  }

  // Centralized error handler
  app.use((err, req, res, next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

module.exports = { createApp };
