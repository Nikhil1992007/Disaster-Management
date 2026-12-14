import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LiveMap from '../components/LiveMap';
import StatCard from '../components/StatCard';
import { 
  ShieldAlert, Activity, LifeBuoy, Users, 
  MapPin, Sparkles, AlertTriangle
} from 'lucide-react';

export default function LandingPage() {
  const { API_BASE } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/admin/overview`)
      .then(res => res.json())
      .then(data => {
        setOverview(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load overview:', err);
        setLoading(false);
      });
  }, [API_BASE]);

  const kpis = overview?.kpis || {
    active_disasters: 6,
    pending_requests: 6,
    total_requests: 32,
    available_rescue_teams: 6,
    open_shelters: 8
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white pt-16 pb-20 border-b border-slate-800">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-red-900/20 via-transparent to-transparent pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-950/80 border border-red-800/80 text-red-300 text-xs font-semibold mb-6 shadow-lg shadow-red-950/50">
            <Sparkles className="w-4 h-4 text-red-400" />
            <span>Emergency Operations Center • Real-Time Response Network</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight max-w-4xl mx-auto leading-tight">
            Smart Disaster Management & <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-orange-400 to-amber-400">
              Emergency Response System
            </span>
          </h1>

          <p className="text-slate-300 max-w-2xl mx-auto mt-5 text-sm sm:text-base leading-relaxed">
            Centralized disaster monitoring, rapid rescue coordination, citizen SOS management, 
            and relief shelter operations in real time.
          </p>

          {/* Primary Call to Actions */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/citizen"
              className="px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm tracking-wide shadow-xl shadow-red-600/30 transition-all flex items-center gap-2"
            >
              <AlertTriangle className="w-5 h-5 animate-bounce" />
              <span>Report an Emergency SOS</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Live System KPIs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-20">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard title="Active Disasters" value={kpis.active_disasters} subtitle="4 Indian States" icon={ShieldAlert} color="red" />
          <StatCard title="Pending Requests" value={kpis.pending_requests} subtitle="High Priority Triage" icon={AlertTriangle} color="amber" />
          <StatCard title="Total SOS Handled" value={kpis.total_requests} subtitle="Life Rescue Missions" icon={Activity} color="blue" />
          <StatCard title="Available Teams" value={kpis.available_rescue_teams} subtitle="NDRF / SDRF Units" icon={Users} color="emerald" />
          <StatCard title="Open Shelters" value={kpis.open_shelters} subtitle="Live Capacity Sync" icon={LifeBuoy} color="purple" />
        </div>
      </section>

      {/* Live Map Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-red-500" />
              <span>Live Disaster Operations Theater</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Real-time geospatial visualization of flood plains, landslide zones, open shelters, and rescue squads.</p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20">
            AUTO-SYNC 15s
          </span>
        </div>

        <LiveMap mapPoints={overview?.map_points} height="480px" />
      </section>
    </div>
  );
}

