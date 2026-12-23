import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api } from '../services/api';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAnalytics()
      .then((res) => setData(res))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="text-sm text-slate-400 py-12 text-center">Loading fleet analytics...</div>;
  }

  const { summary, dailyStats, speedHistory } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Fleet Analytics &amp; Insights</h1>
        <p className="text-sm text-slate-400">
          Daily &amp; weekly distance, speed trends, movement frequency, and connectivity metrics
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Today&apos;s Distance</div>
          <div className="text-2xl font-bold text-white mt-1">{summary.todayDistanceKm} km</div>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">7-Day Distance</div>
          <div className="text-2xl font-bold text-white mt-1">{summary.weeklyDistanceKm} km</div>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Device Connectivity</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{summary.connectivityRate}%</div>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Armed Units</div>
          <div className="text-2xl font-bold text-blue-400 mt-1">
            {summary.armedVehicles} / {summary.totalVehicles}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Daily Distance Traveled (km)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff' }}
                />
                <Bar dataKey="distanceKm" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Distance (km)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Recent Speed History (km/h)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={speedHistory}>
                <defs>
                  <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff' }}
                />
                <Area
                  type="monotone"
                  dataKey="speed"
                  stroke="#06b6d4"
                  fill="url(#speedGrad)"
                  strokeWidth={2}
                  name="Speed (km/h)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-2 bg-[#0b1120] border border-slate-800/80 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Daily Movement Frequency (Active Telemetry Events)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff' }}
                />
                <Bar dataKey="movements" fill="#10b981" radius={[6, 6, 0, 0]} name="Movements" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
