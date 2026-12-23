import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../services/api';

const FleetContext = createContext(null);

export function FleetProvider({ children }) {
  const [vehicles, setVehicles] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [geofences, setGeofences] = useState([]);
  const [mqttStatus, setMqttStatus] = useState({ connected: false, messagesProcessed: 0 });
  const [simulatorStatus, setSimulatorStatus] = useState({ running: false, tickCount: 0 });
  const [socketConnected, setSocketConnected] = useState(false);
  const [activityFeed, setActivityFeed] = useState([]);
  const [loading, setLoading] = useState(true);

  const pushActivity = useCallback((item) => {
    setActivityFeed((prev) => [
      { id: `${Date.now()}-${Math.random()}`, time: new Date().toISOString(), ...item },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [vRes, aRes, gRes, hRes] = await Promise.all([
        api.getVehicles(),
        api.getAlerts({ limit: 50 }),
        api.getGeofences(),
        api.health(),
      ]);
      setVehicles(vRes.vehicles || []);
      setAlerts(aRes.alerts || []);
      setGeofences(gRes.geofences || []);
      if (hRes.mqtt) setMqttStatus(hRes.mqtt);
      if (hRes.simulator) setSimulatorStatus(hRes.simulator);
    } catch (err) {
      console.error('Failed to load fleet data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();

    const socket = io('/', { transports: ['websocket', 'polling'] });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('system:mqtt', (status) => setMqttStatus(status));
    socket.on('simulator:status', (status) => setSimulatorStatus(status));

    socket.on('vehicle:updated', (updated) => {
      setVehicles((prev) => {
        const exists = prev.some((v) => v.id === updated.id);
        return exists ? prev.map((v) => (v.id === updated.id ? updated : v)) : [...prev, updated];
      });
    });

    socket.on('vehicle:created', (created) => {
      setVehicles((prev) => [...prev, created]);
      pushActivity({
        type: 'info',
        message: `Registered vehicle ${created.name} (${created.device_id})`,
      });
    });

    socket.on('vehicle:deleted', ({ id }) => {
      setVehicles((prev) => prev.filter((v) => v.id !== id));
    });

    socket.on('vehicle:location', (loc) => {
      pushActivity({
        type: 'telemetry',
        simulated: Boolean(loc.is_simulated),
        message: `${loc.deviceId}: ${loc.speed.toFixed(1)} km/h @ (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})`,
      });
    });

    socket.on('alert:new', (alert) => {
      setAlerts((prev) => [alert, ...prev]);
      pushActivity({
        type: alert.severity === 'critical' ? 'critical' : 'warning',
        simulated: Boolean(alert.is_simulated),
        message: alert.message,
      });
    });

    socket.on('alert:updated', (updated) => {
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    });

    return () => socket.disconnect();
  }, [refreshAll, pushActivity]);

  return (
    <FleetContext.Provider
      value={{
        vehicles,
        alerts,
        geofences,
        mqttStatus,
        simulatorStatus,
        socketConnected,
        activityFeed,
        loading,
        refreshAll,
      }}
    >
      {children}
    </FleetContext.Provider>
  );
}

export function useFleet() {
  return useContext(FleetContext);
}
