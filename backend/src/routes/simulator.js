const express = require('express');
const { requireAuth, requireOperator } = require('../middleware/auth');

function createSimulatorRouter(simulatorManager) {
  const router = express.Router();

  router.get('/status', (req, res) => {
    return res.json(simulatorManager.getStatus());
  });

  router.post('/start', requireAuth, requireOperator, (req, res) => {
    const status = simulatorManager.start();
    return res.json(status);
  });

  router.post('/stop', requireAuth, requireOperator, (req, res) => {
    const status = simulatorManager.stop();
    return res.json(status);
  });

  router.post('/trigger-geofence', requireAuth, requireOperator, (req, res) => {
    const result = simulatorManager.triggerGeofenceExcursion(req.body?.deviceId);
    return res.json(result);
  });

  router.post('/toggle-offline', requireAuth, requireOperator, (req, res) => {
    const result = simulatorManager.toggleVehicleOffline(req.body?.deviceId);
    return res.json(result);
  });

  return router;
}

module.exports = createSimulatorRouter;
