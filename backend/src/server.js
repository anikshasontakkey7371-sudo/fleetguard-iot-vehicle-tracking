const http = require('http');
const { Server } = require('socket.io');
const config = require('./config/env');
const { createApp } = require('./app');
const { startMqttService, getMqttStatus, stopMqttService } = require('./services/mqttService');
const SimulatorManager = require('./services/simulatorManager');

async function bootstrap() {
  const server = http.createServer();

  const io = new Server(server, {
    cors: {
      origin: [config.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  const simulatorManager = new SimulatorManager(io);
  const app = createApp(simulatorManager);
  app.set('io', io);

  server.on('request', app);

  io.on('connection', (socket) => {
    socket.emit('system:mqtt', getMqttStatus());
    socket.emit('simulator:status', simulatorManager.getStatus());
  });

  await startMqttService(io);

  if (config.simulatorAutoStart) {
    simulatorManager.start();
  }

  server.listen(config.port, () => {
    console.log(`[Backend] FleetGuard API + Socket.IO running at http://localhost:${config.port}`);
  });

  const shutdown = () => {
    simulatorManager.stop();
    stopMqttService();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
