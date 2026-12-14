import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import FloatingAssistant from './components/FloatingAssistant';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CitizenDashboard from './pages/citizen/CitizenDashboard';
import RescueDashboard from './pages/rescue/RescueDashboard';
import ShelterDashboard from './pages/shelter/ShelterDashboard';
import VolunteerDashboard from './pages/volunteer/VolunteerDashboard';
import NgoDashboard from './pages/ngo/NgoDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import SqlLabPage from './pages/admin/SqlLabPage';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-mono tracking-widest text-slate-400 uppercase">Initializing SDMERS Database Core...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/sql-lab" element={user?.UserType === 'admin' ? <SqlLabPage /> : <Navigate to="/" replace />} />
          
          {/* Role Dashboards */}
          <Route path="/citizen" element={<CitizenDashboard />} />
          <Route path="/rescue" element={<RescueDashboard />} />
          <Route path="/shelter" element={<ShelterDashboard />} />
          <Route path="/volunteer" element={<VolunteerDashboard />} />
          <Route path="/ngo" element={<NgoDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <FloatingAssistant />
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

