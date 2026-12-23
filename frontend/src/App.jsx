import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { FleetProvider } from './context/FleetContext';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import LiveTracking from './pages/LiveTracking';
import Vehicles from './pages/Vehicles';
import Security from './pages/Security';
import RouteHistory from './pages/RouteHistory';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FleetProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/tracking" element={<LiveTracking />} />
              <Route path="/vehicles" element={<Vehicles />} />
              <Route path="/security" element={<Security />} />
              <Route path="/history" element={<RouteHistory />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </FleetProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
