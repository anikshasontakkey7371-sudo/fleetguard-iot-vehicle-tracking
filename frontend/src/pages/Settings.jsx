import React, { useEffect, useState } from 'react';
import { Save, Check } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.getSettings().then((res) => setSettings(res.settings));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateSettings(settings);
      setSettings(res.settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      alert(err.message);
    }
  };

  if (!settings) {
    return <div className="text-sm text-slate-400 py-12 text-center">Loading settings...</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">System Settings</h1>
        <p className="text-sm text-slate-400">
          Configure MQTT broker, device thresholds, geofence defaults, and notifications
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* MQTT & Device Config */}
        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">MQTT &amp; Device Configuration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">MQTT Broker URL</label>
              <input
                value={settings.mqttBrokerUrl || ''}
                onChange={(e) => setSettings({ ...settings, mqttBrokerUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">MQTT Topic Prefix</label>
              <input
                value={settings.mqttTopicPrefix || 'vehicle'}
                onChange={(e) => setSettings({ ...settings, mqttTopicPrefix: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Overspeed Threshold (km/h)</label>
              <input
                type="number"
                value={settings.overspeedThresholdKmh ?? 85}
                onChange={(e) =>
                  setSettings({ ...settings, overspeedThresholdKmh: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Heartbeat Timeout (sec)</label>
              <input
                type="number"
                value={settings.heartbeatTimeoutSec ?? 60}
                onChange={(e) =>
                  setSettings({ ...settings, heartbeatTimeoutSec: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Alert &amp; Notification Preferences</h2>
          {[
            ['notifyOnGeofenceExit', 'Alert on Geofence Exit'],
            ['notifyOnUnauthorizedMovement', 'Alert on Unauthorized Movement while Armed'],
            ['notifyOnOverspeed', 'Alert on Overspeed Threshold Breach'],
            ['notifySoundEnabled', 'Enable Dashboard Alert Audio Cue'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between py-1.5 cursor-pointer">
              <span className="text-sm text-slate-300">{label}</span>
              <input
                type="checkbox"
                checked={Boolean(settings[key])}
                onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                className="w-4 h-4 rounded border-slate-700 bg-slate-900"
              />
            </label>
          ))}
        </div>

        {/* Operator Profile */}
        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-semibold text-white">Operator Profile</h2>
          {user ? (
            <div className="text-xs text-slate-300 space-y-1 font-mono">
              <div>Name: {user.name}</div>
              <div>Email: {user.email}</div>
              <div>Role: {user.role}</div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Sign in to modify and persist system settings.</p>
          )}
        </div>

        <button
          type="submit"
          disabled={!user}
          className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-40"
        >
          {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saved ? 'Settings Saved' : 'Save Configuration'}
        </button>
      </form>
    </div>
  );
}
