import React, { useEffect, useState } from 'react';
import { Route as RouteIcon, Calendar, Gauge, Compass } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { api } from '../services/api';
import LeafletMap from '../components/LeafletMap';

export default function RouteHistory() {
  const { vehicles } = useFleet();
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [history, setHistory] = useState({
    points: [],
    summary: { pointCount: 0, totalDistanceKm: 0, averageSpeedKmh: 0, maxSpeedKmh: 0 },
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedVehicleId && vehicles.length > 0) {
      setSelectedVehicleId(String(vehicles[0].id));
    }
  }, [vehicles, selectedVehicleId]);

  const loadHistory = async () => {
    if (!selectedVehicleId) return;
    setLoading(true);
    try {
      const params = {};
      if (fromDate) params.from = new Date(fromDate).toISOString();
      if (toDate) params.to = new Date(toDate).toISOString();
      const res = await api.getVehicleHistory(selectedVehicleId, params);
      setHistory(res);
    } catch (err) {
      console.error('History load failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [selectedVehicleId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Route History &amp; Journeys</h1>
        <p className="text-sm text-slate-400">
          Inspect historical GPS coordinates, distance traveled, and speed profiles
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Vehicle</label>
          <select
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.registration_number})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">From Date/Time</label>
          <input
            type="datetime-local"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">To Date/Time</label>
          <input
            type="datetime-local"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
          />
        </div>

        <button
          onClick={loadHistory}
          disabled={loading}
          className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white"
        >
          {loading ? 'Loading...' : 'Load Route'}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-blue-400" /> Total Distance
          </div>
          <div className="text-2xl font-bold text-white mt-1.5">
            {history.summary.totalDistanceKm} km
          </div>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-cyan-400" /> Average Speed
          </div>
          <div className="text-2xl font-bold text-white mt-1.5">
            {history.summary.averageSpeedKmh} km/h
          </div>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <RouteIcon className="w-3.5 h-3.5 text-emerald-400" /> Max Speed
          </div>
          <div className="text-2xl font-bold text-white mt-1.5">
            {history.summary.maxSpeedKmh} km/h
          </div>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-400" /> GPS Waypoints
          </div>
          <div className="text-2xl font-bold text-white mt-1.5">
            {history.summary.pointCount}
          </div>
        </div>
      </div>

      {/* Route Map + Journey Log */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <LeafletMap routePoints={history.points} height="420px" />
        </div>

        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">Journey Waypoints</h2>
          <div className="space-y-2 max-h-[370px] overflow-y-auto pr-1">
            {history.points.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No GPS points recorded for this filter.
              </p>
            ) : (
              history.points
                .slice()
                .reverse()
                .slice(0, 60)
                .map((pt) => (
                  <div
                    key={pt.id}
                    className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 text-xs flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono text-slate-200">
                        {pt.lat.toFixed(5)}, {pt.lng.toFixed(5)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(pt.recorded_at).toLocaleString()}
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-cyan-400">
                      {pt.speed.toFixed(1)} km/h
                    </span>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
