import React, { useState } from 'react';
import {
  Shield,
  ShieldAlert,
  Lock,
  Unlock,
  CheckCircle2,
  MapPin,
  Plus,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function Security() {
  const { vehicles, alerts, geofences, refreshAll } = useFleet();
  const { user } = useAuth();
  const [gfForm, setGfForm] = useState({
    name: '',
    center_lat: '37.7749',
    center_lng: '-122.4194',
    radius_meters: '1200',
  });

  const handleToggleSecurity = async (vehicle) => {
    const nextState = vehicle.security_state === 'ARMED' ? 'DISARMED' : 'ARMED';
    try {
      await api.setSecurityState(vehicle.id, nextState);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAcknowledgeAlert = async (id, status) => {
    try {
      await api.updateAlertStatus(id, status);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreateGeofence = async (e) => {
    e.preventDefault();
    try {
      await api.createGeofence({
        name: gfForm.name,
        center_lat: Number(gfForm.center_lat),
        center_lng: Number(gfForm.center_lng),
        radius_meters: Number(gfForm.radius_meters),
        active: true,
      });
      setGfForm({ ...gfForm, name: '' });
      refreshAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteGeofence = async (id) => {
    try {
      await api.deleteGeofence(id);
      refreshAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleTestExcursion = async () => {
    try {
      await api.triggerGeofenceExcursion('ESP32-SIM-001');
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Security &amp; Geofence Monitoring
          </h1>
          <p className="text-sm text-slate-400">
            Simulated remote security-state management, geofence perimeters, and theft alerts
          </p>
        </div>
        {user && (
          <button
            onClick={handleTestExcursion}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold hover:bg-amber-500/25"
          >
            <AlertTriangle className="w-4 h-4" />
            Toggle Sim Geofence Excursion
          </button>
        )}
      </div>

      {/* Safety Notice */}
      <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/25 text-xs text-blue-200 flex items-center gap-2.5">
        <Shield className="w-4 h-4 text-blue-400 shrink-0" />
        <span>
          <strong>Simulated Security Mode:</strong> Arming/Disarming updates dashboard security
          state and sends MQTT status commands without interrupting any physical vehicle ignition.
        </span>
      </div>

      {/* Vehicle Security Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {vehicles.map((v) => {
          const armed = v.security_state === 'ARMED';
          return (
            <div
              key={v.id}
              className={`rounded-xl border p-4 space-y-3 ${
                armed
                  ? 'bg-red-500/5 border-red-500/30'
                  : 'bg-[#0b1120] border-slate-800/80'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold text-sm text-white">{v.name}</div>
                  <div className="text-xs font-mono text-slate-400">{v.device_id}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    armed
                      ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  {v.security_state}
                </span>
              </div>

              <button
                onClick={() => handleToggleSecurity(v)}
                disabled={!user}
                className={`w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-40 ${
                  armed
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    : 'bg-red-600/80 hover:bg-red-600 text-white'
                }`}
              >
                {armed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {armed ? 'Disarm Security' : 'Arm Security'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Alerts + Geofence Config */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Security Event History */}
        <div className="xl:col-span-2 bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-400" />
            Security Event &amp; Alert History
          </h2>
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No security alerts recorded.</p>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          a.severity === 'critical'
                            ? 'bg-red-500/20 text-red-300'
                            : a.severity === 'warning'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-blue-500/20 text-blue-300'
                        }`}
                      >
                        {a.type}
                      </span>
                      <span className="text-xs font-medium text-white">{a.vehicle_name}</span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{a.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {a.status !== 'resolved' ? (
                      <button
                        onClick={() => handleAcknowledgeAlert(a.id, 'resolved')}
                        disabled={!user}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium hover:bg-emerald-500/25 disabled:opacity-40 flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolve
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 font-mono">RESOLVED</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Geofence Manager */}
        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-400" />
            Active Geofences
          </h2>

          <div className="space-y-2 max-h-[200px] overflow-y-auto">
            {geofences.map((gf) => (
              <div
                key={gf.id}
                className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-white">{gf.name}</div>
                  <div className="text-[11px] font-mono text-slate-400">
                    ({gf.center_lat.toFixed(4)}, {gf.center_lng.toFixed(4)}) &bull; {gf.radius_meters}m
                  </div>
                </div>
                {user && (
                  <button
                    onClick={() => handleDeleteGeofence(gf.id)}
                    aria-label={`Delete geofence ${gf.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateGeofence} className="space-y-3 pt-3 border-t border-slate-800">
            <div className="text-xs font-medium text-slate-300">Add Geofence Zone</div>
            <input
              required
              placeholder="Zone Name (e.g. North Depot)"
              value={gfForm.name}
              onChange={(e) => setGfForm({ ...gfForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                type="number"
                step="any"
                placeholder="Lat"
                value={gfForm.center_lat}
                onChange={(e) => setGfForm({ ...gfForm, center_lat: e.target.value })}
                className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Lng"
                value={gfForm.center_lng}
                onChange={(e) => setGfForm({ ...gfForm, center_lng: e.target.value })}
                className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
              />
              <input
                required
                type="number"
                placeholder="Radius (m)"
                value={gfForm.radius_meters}
                onChange={(e) => setGfForm({ ...gfForm, radius_meters: e.target.value })}
                className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={!user}
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Geofence
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
