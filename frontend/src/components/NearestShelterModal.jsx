import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import LiveMap from './LiveMap';
import { 
  LifeBuoy, MapPin, Navigation, Phone, CheckCircle, 
  Sparkles, X, AlertTriangle, ArrowRight, Loader2, Bed
} from 'lucide-react';

export default function NearestShelterModal({ isOpen, onClose }) {
  const { API_BASE, token } = useAuth();
  const [city, setCity] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser. Please type a city name.");
      return;
    }
    setError('');
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setCity(`GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        executeSearch(lat, lng, null);
      },
      (err) => {
        setLoading(false);
        setError("Could not detect GPS location. Please enter a city name below.");
      },
      { timeout: 10000 }
    );
  };

  const handleSearchCity = (e) => {
    e.preventDefault();
    if (!city.trim()) return;
    setError('');
    setLatitude(null);
    setLongitude(null);
    executeSearch(null, null, city.trim());
  };

  const executeSearch = async (lat, lng, cityName) => {
    setLoading(true);
    setError('');
    try {
      const payload = {};
      if (lat !== null && lng !== null) {
        payload.latitude = lat;
        payload.longitude = lng;
      }
      if (cityName) {
        payload.city = cityName;
      }

      const res = await fetch(`${API_BASE}/agents/nearest-shelters`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to find nearest shelters.");
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Prepare map points if shelters exist
  const mapPoints = [];
  if (results?.origin?.latitude && results?.origin?.longitude) {
    mapPoints.push({
      type: 'user',
      title: 'Your Location',
      latitude: results.origin.latitude,
      longitude: results.origin.longitude,
      badge: 'You'
    });
  }
  if (results?.shelters) {
    results.shelters.forEach(s => {
      if (s.Latitude && s.Longitude) {
        mapPoints.push({
          type: 'shelter',
          title: s.ShelterName,
          latitude: s.Latitude,
          longitude: s.Longitude,
          capacity: s.Capacity,
          occupancy: s.Capacity - s.AvailableSlots,
          badge: `${s.DistanceKm} km`
        });
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-600 text-white shadow-md shadow-purple-600/20">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Nearest Open Relief Shelters</span>
              </h2>
              <p className="text-xs text-slate-500">
                Real-time distance calculation & available shelter capacity
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Search Controls */}
          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <button
                type="button"
                onClick={handleUseGps}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs tracking-wide transition-colors flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                <span>Use My Current Location</span>
              </button>

              <div className="text-xs text-slate-400 font-bold text-center sm:text-left">OR</div>

              <form onSubmit={handleSearchCity} className="flex-1 flex gap-2">
                <div className="relative flex-1">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Enter city (e.g. Chiplun, Ratnagiri, Wayanad)..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !city.trim()}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-700 dark:hover:bg-slate-600 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  Search
                </button>
              </form>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Loading indicator */}
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
              <p className="text-xs font-semibold">Locating nearest open shelters...</p>
            </div>
          )}

          {/* Results Display */}
          {!loading && results && (
            <div className="space-y-5">
              {/* Origin pill */}
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Origin: <b>{results.origin?.city || `${results.origin?.latitude?.toFixed(4)}, ${results.origin?.longitude?.toFixed(4)}`}</b>
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  {results.shelters?.length || 0} Open Shelters Found
                </span>
              </div>

              {/* Shelter Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {results.shelters?.map((shelter, idx) => (
                  <div
                    key={shelter.ShelterID || idx}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between hover:border-purple-500/50 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                          {shelter.ShelterName}
                        </span>
                        <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 whitespace-nowrap">
                          {shelter.DistanceKm} km
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 mb-2.5">
                        📍 {shelter.Location}, {shelter.State}
                      </p>

                      <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 mb-3">
                        <div className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          <Bed className="w-3.5 h-3.5" />
                          <span>{shelter.AvailableSlots} free beds ({shelter.Capacity} total)</span>
                        </div>
                        <div className="text-[10px] text-slate-500 line-clamp-2">
                          <b>Facilities:</b> {shelter.Facilities}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                      <div className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span className="font-semibold">{shelter.ContactPhone || '112'}</span>
                        <span className="text-[10px] text-slate-400">({shelter.ManagerName})</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Map Preview */}
              {mapPoints.length > 0 && (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                  <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800/80 text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-purple-500" />
                    <span>Live Geospatial Map View</span>
                  </div>
                  <LiveMap mapPoints={mapPoints} height="260px" />
                </div>
              )}

              {/* Assistant Message */}
              {results.message && (
                <div className="p-4 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/40 text-xs text-slate-700 dark:text-slate-300 space-y-2">
                  <div className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400 font-bold text-[11px] uppercase tracking-wide">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Relief Guidance</span>
                  </div>
                  <div className="whitespace-pre-line text-[11px] leading-relaxed">
                    {results.message}
                  </div>
                </div>
              )}
            </div>
          )}

          {!loading && !results && (
            <div className="py-8 text-center text-slate-400 space-y-1">
              <p className="text-xs font-semibold">Click "Use My Current Location" or type a city to find nearest relief shelters.</p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-500">
            Emergency Helpline: <b>112</b> / NDMA: <b>1078</b>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

