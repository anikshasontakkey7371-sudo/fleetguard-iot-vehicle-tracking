import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Car,
  ShieldAlert,
  Route,
  BarChart3,
  Settings,
  Radio,
  Play,
  Square,
  Menu,
  X,
  LogIn,
  LogOut,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import AuthModal from './AuthModal';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/tracking', label: 'Live Tracking', icon: MapPin },
  { to: '/vehicles', label: 'Vehicles', icon: Car },
  { to: '/security', label: 'Security', icon: ShieldAlert },
  { to: '/history', label: 'Route History', icon: Route },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children }) {
  const { alerts, mqttStatus, simulatorStatus, socketConnected } = useFleet();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [simBusy, setSimBusy] = useState(false);

  const activeAlertsCount = alerts.filter((a) => a.status === 'active').length;

  const handleToggleSimulator = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSimBusy(true);
    try {
      if (simulatorStatus.running) {
        await api.stopSimulator();
      } else {
        await api.startSimulator();
      }
    } catch (err) {
      console.error('Simulator toggle error:', err.message);
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#0b1120] border-r border-slate-800/80 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Radio className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="font-semibold text-sm tracking-tight text-white">FleetGuard IoT</div>
              <div className="text-[11px] text-slate-400 font-mono">TELEMATICS OS</div>
            </div>
          </div>
          <button
            aria-label="Close navigation menu"
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4" />
                {label}
              </span>
              {label === 'Security' && activeAlertsCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                  {activeAlertsCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* System Status Footer */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 bg-[#090e1a]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">MQTT Broker</span>
            <span
              className={`flex items-center gap-1.5 font-medium ${
                mqttStatus.connected ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  mqttStatus.connected ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                }`}
              />
              {mqttStatus.connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">WebSocket</span>
            <span
              className={`flex items-center gap-1.5 font-medium ${
                socketConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {socketConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {socketConnected ? 'Live' : 'Reconnecting'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-[#0b1120]/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg bg-slate-800/60 text-slate-300 hover:text-white"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  simulatorStatus.running ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span className="text-slate-300">
                Simulator:{' '}
                <strong className={simulatorStatus.running ? 'text-amber-300' : 'text-slate-400'}>
                  {simulatorStatus.running ? 'ACTIVE (SIMULATED DATA)' : 'IDLE'}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleToggleSimulator}
              disabled={simBusy}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                simulatorStatus.running
                  ? 'bg-red-500/15 text-red-300 border-red-500/30 hover:bg-red-500/25'
                  : 'bg-blue-600/20 text-blue-300 border-blue-500/40 hover:bg-blue-600/30'
              }`}
            >
              {simulatorStatus.running ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop Sim
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Start Sim
                </>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2.5 pl-3 border-l border-slate-800">
                <div className="hidden md:block text-right">
                  <div className="text-xs font-medium text-slate-200">{user.name}</div>
                  <div className="text-[11px] text-slate-400 uppercase font-mono">{user.role}</div>
                </div>
                <div className="w-8 h-8 rounded-full bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-300">
                  <UserCheck className="w-4 h-4" />
                </div>
                <button
                  onClick={logout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
              >
                <LogIn className="w-3.5 h-3.5" />
                Operator Login
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">{children}</main>
      </div>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
