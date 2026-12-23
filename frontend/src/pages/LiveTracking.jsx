import React, { useState } from 'react';
import { Navigation, Satellite, Gauge, Clock, Shield } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import LeafletMap from '../components/LeafletMap';

export default function LiveTracking() {
  const { vehicles, geofences } = useFleet();
  const [selectedId, setSelectedId] = useState(null);

  const selectedVehicle =
    vehicles.find((v) => v.id === selectedId) || vehicles[0] || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Live GPS Tracking</h1>
        <p className="text-sm text-slate-400">
          Real-time OpenStreetMap telemetry with automatic marker and signal updates
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Vehicle Selector List */}
        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Fleet Units ({vehicles.length})
          </h2>
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {vehicles.map((v) => {
              const active = selectedVehicle?.id === v.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setSelectedId(v.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-all ${
                    active
                      ? 'bg-blue-600/15 border-blue-500/40'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm text-white truncate">{v.name}</span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        v.status === 'alert'
                          ? 'bg-red-500 animate-ping'
                          : v.status === 'online'
                          ? 'bg-emerald-400'
                          : 'bg-slate-500'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-xs text-slate-400 font-mono">
                    <span>{v.device_id}</span>
                    <span>{Number(v.last_speed || 0).toFixed(0)} km/h</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Map & Selected Telemetry Panel */}
        <div className="lg:col-span-3 space-y-4">
          <LeafletMap
            vehicles={vehicles}
            geofences={geofences}
            selectedVehicleId={selectedVehicle?.id}
            onSelectVehicle={(v) => setSelectedId(v.id)}
            height="460px"
          />

          {selectedVehicle && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-blue-400" />
                  Coordinates
                </div>
                <div className="text-xs font-mono text-white mt-1.5">
                  {selectedVehicle.last_lat?.toFixed(5) ?? 'N/A'},{' '}
                  {selectedVehicle.last_lng?.toFixed(5) ?? 'N/A'}
                </div>
              </div>

              <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                  Speed &amp; Motion
                </div>
                <div className="text-sm font-semibold text-white mt-1">
                  {Number(selectedVehicle.last_speed || 0).toFixed(1)} km/h{' '}
                  <span className="text-xs font-normal text-slate-400 capitalize">
                    ({selectedVehicle.movement_status})
                  </span>
                </div>
              </div>

              <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Satellite className="w-3.5 h-3.5 text-emerald-400" />
                  GPS Signal
                </div>
                <div className="text-sm font-semibold text-white mt-1">
                  {selectedVehicle.gps_valid ? 'Valid Fix' : 'No Fix'}{' '}
                  <span className="text-xs font-mono text-slate-400">
                    ({selectedVehicle.satellites} sats)
                  </span>
                </div>
              </div>

              <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  Security
                </div>
                <div className="text-sm font-semibold text-white mt-1">
                  {selectedVehicle.security_state}
                  {selectedVehicle.is_simulated === 1 && (
                    <span className="ml-1.5 text-[10px] font-mono text-amber-400">[SIM]</span>
                  )}
                </div>
              </div>

              <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Last GPS Update
                </div>
                <div className="text-xs font-mono text-white mt-1.5">
                  {selectedVehicle.last_seen_at
                    ? new Date(selectedVehicle.last_seen_at).toLocaleTimeString()
                    : 'Never'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
