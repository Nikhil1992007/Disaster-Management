import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NearestShelterModal from './NearestShelterModal';
import { 
  ShieldAlert, Database, LogOut, Sun, Moon, 
  User, Activity, LifeBuoy, Home, Users, HeartHandshake, Truck
} from 'lucide-react';

export default function Navbar() {
  const { user, logout, darkMode, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [shelterModalOpen, setShelterModalOpen] = useState(false);

  const getDashboardPath = (role) => {
    switch (role) {
      case 'admin': return '/admin';
      case 'citizen': return '/citizen';
      case 'rescue_team': return '/rescue';
      case 'shelter_manager': return '/shelter';
      case 'volunteer': return '/volunteer';
      case 'ngo': return '/ngo';
      default: return '/';
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-800 text-white">
      {/* Emergency Alert Ticker */}
      <div className="bg-red-600/90 text-white text-xs font-semibold py-1 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap">
          <span className="flex h-2 w-2 rounded-full bg-white animate-ping" />
          <span className="font-bold tracking-wide">STATE DISASTER MONITOR:</span>
          <span className="text-red-100">Active Flood alert in Chiplun, MH (Level High) & Landslide warning in Wayanad, KL (Level Critical). National Emergency Helpline: 112</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3">
            <div className="p-2 bg-red-600 rounded-lg text-white shadow-lg shadow-red-600/30">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-black tracking-tight text-white flex items-center gap-1.5">
                SDMERS
              </span>
              <p className="text-[10px] text-slate-400 font-medium leading-none">Smart Disaster Management System</p>
            </div>
          </Link>

          {/* Navigation Items */}
          <nav className="flex items-center gap-3">
            {user ? (
              <>
                <Link
                  to={getDashboardPath(user.UserType)}
                  className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors flex items-center gap-1.5 border border-slate-700"
                >
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <span>My Dashboard</span>
                </Link>

                {/* Nearest Shelter Quick Access for All Logged-in Users */}
                <button
                  type="button"
                  onClick={() => setShelterModalOpen(true)}
                  className="text-xs font-semibold px-3 py-2 rounded-lg bg-purple-950/40 hover:bg-purple-900/60 text-purple-300 transition-colors flex items-center gap-1.5 border border-purple-800/60"
                  title="Find nearest relief shelters"
                >
                  <LifeBuoy className="w-4 h-4 text-purple-400" />
                  <span>Nearest Shelters</span>
                </button>

                {/* Role Switcher Pill */}
                <div className="relative">
                  <button
                    onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                    className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 hover:border-slate-500"
                  >
                    <User className="w-3.5 h-3.5 text-blue-400" />
                    <span>{user.Name.split(' ')[0]}</span>
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono">
                      {user.UserType}
                    </span>
                  </button>

                  {roleMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl py-2 z-50">
                      <div className="px-3 py-1.5 border-b border-slate-800 text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                        Account Settings
                      </div>
                      <Link
                        to="/login"
                        onClick={() => { setRoleMenuOpen(false); }}
                        className="block px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 flex items-center justify-between"
                      >
                        <span>Switch User / Role</span>
                      </Link>
                      <button
                        onClick={() => { setRoleMenuOpen(false); logout(); navigate('/'); }}
                        className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-red-950/40 flex items-center gap-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="text-xs font-bold px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/30 transition-all flex items-center gap-1.5"
                >
                  <span>Login</span>
                </Link>
              </div>
            )}

            {/* Dark / Light Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              title="Toggle Light / Dark Mode"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-300" />}
            </button>
          </nav>
        </div>
      </div>

      <NearestShelterModal
        isOpen={shelterModalOpen}
        onClose={() => setShelterModalOpen(false)}
      />
    </header>
  );
}

