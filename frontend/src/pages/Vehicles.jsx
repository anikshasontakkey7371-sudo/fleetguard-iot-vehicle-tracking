import React, { useState } from 'react';
import { Plus, Pencil, Trash2, X, Car } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function Vehicles() {
  const { vehicles } = useFleet();
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    registration_number: '',
    device_id: '',
    vehicle_type: 'Sedan',
    is_simulated: false,
  });
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      registration_number: '',
      device_id: '',
      vehicle_type: 'Sedan',
      is_simulated: false,
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setForm({
      name: v.name,
      registration_number: v.registration_number,
      device_id: v.device_id,
      vehicle_type: v.vehicle_type || 'Sedan',
      is_simulated: Boolean(v.is_simulated),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await api.updateVehicle(editing.id, form);
      } else {
        await api.createVehicle(form);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this vehicle and its telemetry history?')) return;
    try {
      await api.deleteVehicle(id);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Vehicle Management</h1>
          <p className="text-sm text-slate-400">
            Register ESP32 tracking devices, manage fleet metadata, and monitor status
          </p>
        </div>
        <button
          onClick={openCreate}
          disabled={!user}
          title={!user ? 'Sign in as operator to add vehicles' : 'Add Vehicle'}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
          Add Vehicle
        </button>
      </div>

      {!user && (
        <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 text-xs text-blue-300">
          Sign in via <strong>Operator Login</strong> (top right) to add, edit, or remove vehicles.
        </div>
      )}

      <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900/80 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 py-3.5">Vehicle</th>
                <th className="px-4 py-3.5">Registration</th>
                <th className="px-4 py-3.5">Device ID</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Last Known Location</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {vehicles.map((v) => (
                <tr key={v.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <Car className="w-4 h-4 text-blue-400 shrink-0" />
                      <div>
                        <div className="font-medium text-white">{v.name}</div>
                        <div className="text-xs text-slate-400">
                          {v.vehicle_type}{' '}
                          {v.is_simulated === 1 && (
                            <span className="text-[10px] font-mono text-amber-400 ml-1">[SIM]</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-200">
                    {v.registration_number}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-cyan-300">{v.device_id}</td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        v.status === 'online'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : v.status === 'alert'
                          ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {v.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-400">
                    {v.last_lat != null
                      ? `${v.last_lat.toFixed(4)}, ${v.last_lng.toFixed(4)}`
                      : 'No GPS fix yet'}
                  </td>
                  <td className="px-4 py-3.5 text-right space-x-2">
                    <button
                      onClick={() => openEdit(v)}
                      disabled={!user}
                      aria-label={`Edit ${v.name}`}
                      title={!user ? 'Sign in to edit vehicle' : `Edit ${v.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(v.id)}
                      disabled={!user}
                      aria-label={`Delete ${v.name}`}
                      title={!user ? 'Sign in to delete vehicle' : `Delete ${v.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0f172a] border border-slate-800 rounded-2xl shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-semibold text-white">
                {editing ? 'Edit Vehicle' : 'Register New Vehicle'}
              </h3>
              <button aria-label="Close vehicle modal" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Vehicle Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                  placeholder="Rapid Response Van 05"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Registration #</label>
                  <input
                    required
                    value={form.registration_number}
                    onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono"
                    placeholder="FG-5501-CA"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Vehicle Type</label>
                  <select
                    value={form.vehicle_type}
                    onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                  >
                    <option>Sedan</option>
                    <option>Cargo Van</option>
                    <option>Box Truck</option>
                    <option>SUV</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">ESP32 Device ID</label>
                <input
                  required
                  value={form.device_id}
                  onChange={(e) => setForm({ ...form, device_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono"
                  placeholder="ESP32-HW-005"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_simulated}
                  onChange={(e) => setForm({ ...form, is_simulated: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-900"
                />
                Mark as simulated telemetry unit
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                >
                  {editing ? 'Save Changes' : 'Register Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
