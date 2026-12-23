import React from 'react';
import {
  Car,
  CheckCircle2,
  WifiOff,
  AlertTriangle,
  Gauge,
  Activity,
  MapPin,
  Radio,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import LeafletMap from '../components/LeafletMap';

function StatCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  const accents = {
    blue: 'from-blue-500/15 to-cyan-500/5 border-blue-500/20 text-blue-400',
    emerald: 'from-emerald-500/15 to-emerald-500/5 border-emerald-500/20 text-emerald-400',
    slate: 'from-slate-500/15 to-slate-500/5 border-slate-700 text-slate-400',
    red: 'from-red-500/15 to-red-500/5 border-red-500/25 text-red-400',
  };

  return (
    <div className={`rounded-xl bg-gradient-to-br ${accents[accent]} border p-5`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{title}</p>
          <p className="text-3xl font-bold text-white mt-2">{value}</p>
          {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function Overview() {
  const { vehicles, alerts, geofences, activityFeed, mqttStatus, socketConnected } = useFleet();

  const total = vehicles.length;
  const online = vehicles.filter((v) => v.status === 'online').length;
  const offline = vehicles.filter((v) => v.status === 'offline').length;
  const attention =
    vehicles.filter((v) => v.status === 'alert').length +
    alerts.filter((a) => a.status === 'active').length;

  const movingVehicles = vehicles.filter((v) => v.last_speed > 0);
  const avgSpeed =
    movingVehicles.length > 0
      ? (movingVehicles.reduce((s, v) => s + v.last_speed, 0) / movingVehicles.length).toFixed(1)
      : '0.0';

  const latestVehicle = [...vehicles].sort(
    (a, b) => new Date(b.last_seen_at || 0) - new Date(a.last_seen_at || 0)
  )[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Fleet Operations Overview</h1>
          <p className="text-sm text-slate-400">
            Real-time telematics, GPS status, and theft-prevention monitoring
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
          <Radio className={`w-3.5 h-3.5 ${mqttStatus.connected ? 'text-emerald-400' : 'text-red-400'}`} />
          <span>MQTT: {mqttStatus.messagesProcessed || 0} msgs</span>
          <span className="text-slate-600">|</span>
          <span className={socketConnected ? 'text-emerald-400' : 'text-amber-400'}>
            WS: {socketConnected ? 'LIVE' : 'OFF'}
          </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Vehicles"
          value={total}
          subtitle={`${vehicles.filter((v) => v.is_simulated).length} simulated, ${
            vehicles.filter((v) => !v.is_simulated).length
          } hardware`}
          icon={Car}
          accent="blue"
        />
        <StatCard
          title="Online Units"
          value={online}
          subtitle="Reporting live GPS & heartbeat"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Offline Units"
          value={offline}
          subtitle="Awaiting device heartbeat"
          icon={WifiOff}
          accent="slate"
        />
        <StatCard
          title="Needs Attention"
          value={attention}
          subtitle="Active alerts & armed incidents"
          icon={AlertTriangle}
          accent="red"
        />
      </div>

      {/* Main Grid: Map + Telemetry Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-[#0b1120] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-400" />
              Live Fleet Map
            </h2>
            <span className="text-xs text-slate-400">
              {geofences.filter((g) => g.active).length} active geofences
            </span>
          </div>
          <LeafletMap vehicles={vehicles} geofences={geofences} height="380px" />
        </div>

        <div className="space-y-4">
          {/* Speed & Latest Location Card */}
          <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Gauge className="w-4 h-4 text-cyan-400" />
                Speed &amp; Latest Position
              </h2>
              <span className="text-xs font-mono text-cyan-400">{avgSpeed} km/h avg</span>
            </div>

            {latestVehicle ? (
              <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm text-white">{latestVehicle.name}</span>
                  {latestVehicle.is_simulated === 1 && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      SIMULATED
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  {latestVehicle.last_lat?.toFixed(5)}, {latestVehicle.last_lng?.toFixed(5)}
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/80">
                  <span className="text-slate-400">
                    Speed: <strong className="text-white">{latestVehicle.last_speed} km/h</strong>
                  </span>
                  <span className="text-slate-400">
                    {latestVehicle.last_seen_at
                      ? new Date(latestVehicle.last_seen_at).toLocaleTimeString()
                      : 'N/A'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No vehicle telemetry yet.</p>
            )}
          </div>

          {/* Real-time Activity Feed */}
          <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-emerald-400" />
              Real-Time Activity Feed
            </h2>
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {activityFeed.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Start the simulator or connect an ESP32 device to stream live events.
                </p>
              ) : (
                activityFeed.map((item) => (
                  <div
                    key={item.id}
                    className="text-xs p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-start justify-between gap-2"
                  >
                    <span
                      className={
                        item.type === 'critical'
                          ? 'text-red-300'
                          : item.type === 'warning'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }
                    >
                      {item.simulated && (
                        <span className="text-[10px] font-mono text-amber-400 mr-1.5">[SIM]</span>
                      )}
                      {item.message}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono shrink-0">
                      {new Date(item.time).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
