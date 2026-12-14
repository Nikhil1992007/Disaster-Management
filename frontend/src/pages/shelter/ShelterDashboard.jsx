import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import { 
  LifeBuoy, Users, CheckCircle, AlertCircle, Plus, 
  Sparkles, RefreshCw, LogOut, Settings, MapPin, Phone, Eye, AlertTriangle
} from 'lucide-react';

export default function ShelterDashboard() {
  const { user, API_BASE, BACKEND_URL, token } = useAuth();
  const [shelterData, setShelterData] = useState(null);
  const [nearbyDisasters, setNearbyDisasters] = useState([]);
  const [loading, setLoading] = useState(true);

  // Admit form
  const [admitDisasterId, setAdmitDisasterId] = useState(1);
  const [admitVictimId, setAdmitVictimId] = useState('');
  const [admitLoading, setAdmitLoading] = useState(false);
  const [admitMsg, setAdmitMsg] = useState('');
  const [admitError, setAdmitError] = useState('');

  // AI Recommender
  const [aiRec, setAiRec] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    fetchShelter(true);
    // 10-second polling for live updates
    const interval = setInterval(() => {
      fetchShelter(false);
    }, 10000);
    return () => clearInterval(interval);
  }, [API_BASE, token]);

  const fetchShelter = (showLoading = false) => {
    if (showLoading) setLoading(true);
    Promise.all([
      fetch(`${API_BASE}/shelter/my-shelter`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch(`${API_BASE}/shelter/nearby-disasters`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json())
    ])
      .then(([sData, nDisasters]) => {
        setShelterData(sData);
        setNearbyDisasters(Array.isArray(nDisasters) ? nDisasters : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const handleAdmit = async (e) => {
    e.preventDefault();
    if (!admitVictimId) return;
    setAdmitLoading(true);
    setAdmitMsg('');
    setAdmitError('');
    try {
      const res = await fetch(`${API_BASE}/shelter/admit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          disaster_id: Number(admitDisasterId),
          victim_id: Number(admitVictimId),
          shelter_id: shelterData?.shelter?.ShelterID
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Admission rejected.");
      setAdmitMsg(data.message || `Victim admitted successfully.`);
      setAdmitVictimId('');
      setAiRec(null);
      fetchShelter();
    } catch (err) {
      setAdmitError(err.message);
    } finally {
      setAdmitLoading(false);
    }
  };

  const handleDischarge = async (disasterId, victimId) => {
    if (!confirm("Are you sure you want to discharge this victim?")) return;
    try {
      const res = await fetch(`${API_BASE}/shelter/discharge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ disaster_id: disasterId, victim_id: victimId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Discharge failed");
      alert(data.message);
      fetchShelter();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRunAiRec = async () => {
    if (!admitVictimId) {
      alert("Please enter a Victim ID first.");
      return;
    }
    setAiLoading(true);
    setAiRec(null);
    try {
      const res = await fetch(`${API_BASE}/agents/shelter-allocation`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          disaster_id: Number(admitDisasterId),
          victim_id: Number(admitVictimId)
        })
      });
      const data = await res.json();
      setAiRec(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const shelter = shelterData?.shelter;
  const victims = shelterData?.victims || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase text-emerald-600 font-bold">Relief Shelter Operations</span>
              {shelter && <StatusBadge value={shelter.ShelterStatus} />}
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {shelter?.ShelterName || 'Relief Camp Facility'}
            </h1>
            <p className="text-xs text-slate-500">
              Location: <b>{shelter?.Location}, {shelter?.State}</b> | Manager: <b>{user?.Name}</b> (Phone: {shelter?.ContactPhone || '112'})
            </p>
          </div>

          <button onClick={fetchShelter} className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Capacity Meter Banner */}
        {shelter && (
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase text-slate-400">Live Occupancy Synchronization</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">{shelter.ComputedLiveOccupancy}</span>
                  <span className="text-sm font-semibold text-slate-500">/ {shelter.Capacity} Max Capacity</span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {shelter.AvailableSlots} Available Slots Remaining
                </span>
                <p className="text-xs text-slate-400">Real-time occupancy synchronization</p>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-slate-200 dark:bg-slate-700 h-3 rounded-full overflow-hidden">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${
                  shelter.OccupancyPercentage >= 90 ? 'bg-red-600' : shelter.OccupancyPercentage >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, shelter.OccupancyPercentage)}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Facilities On-Site:</span>
                <p className="text-slate-700 dark:text-slate-300">{shelter.Facilities}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Resources Stocked:</span>
                <p className="text-slate-700 dark:text-slate-300">{shelter.Resources}</p>
              </div>
            </div>
          </div>
        )}

        {/* Disasters Near This Shelter */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                <MapPin className="w-5 h-5 text-red-500" />
                <span>Disasters Near This Shelter ({nearbyDisasters.length})</span>
              </h2>
              <p className="text-xs text-slate-500">
                Sorted by proximity to your shelter's coordinates.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/20">
              10s Auto-Sync
            </span>
          </div>

          {nearbyDisasters.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-6 text-center">No active disasters reported in this sector.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {nearbyDisasters.map((d) => (
                <div
                  key={d.DisasterID}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-xs text-red-600">#{d.DisasterID}</span>
                          <StatusBadge value={d.Severity} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                          {d.DisasterType}
                        </h3>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        {d.DistanceKm !== null && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                            {d.DistanceKm} km away
                          </span>
                        )}
                        {d.PhotoPath && (
                          <a href={`${BACKEND_URL}${d.PhotoPath}`} target="_blank" rel="noreferrer">
                            <img
                              src={`${BACKEND_URL}${d.PhotoPath}`}
                              alt="Incident"
                              className="w-12 h-12 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shadow-sm hover:scale-105 transition-transform"
                            />
                          </a>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">{d.Description}</p>
                    <p className="text-[11px] text-slate-500 mt-2">
                      📍 <b>{d.Location}</b>, {d.State}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{d.ReportedByName || 'Reporter'}: <b>{d.ReportedByPhone || 'N/A'}</b></span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {d.ReportedAt ? new Date(d.ReportedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Admit Victim Form & AI Allocation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>Admit Victim to Shelter</span>
              </h3>
              <p className="text-xs text-slate-500">Atomic check ensures capacity limit cannot be violated.</p>
            </div>

            {admitMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                <span>{admitMsg}</span>
              </div>
            )}
            {admitError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{admitError}</span>
              </div>
            )}

            <form onSubmit={handleAdmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Disaster ID</label>
                  <input
                    type="number"
                    value={admitDisasterId}
                    onChange={(e) => setAdmitDisasterId(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Victim ID</label>
                  <input
                    type="number"
                    placeholder="e.g. 104, 108"
                    value={admitVictimId}
                    onChange={(e) => setAdmitVictimId(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRunAiRec}
                  disabled={aiLoading || !admitVictimId}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>AI Match Rationale</span>
                </button>

                <button
                  type="submit"
                  disabled={admitLoading || !admitVictimId}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>{admitLoading ? 'Admitting...' : 'Admit Victim (Transactional)'}</span>
                </button>
              </div>
            </form>

            {/* AI Recommendation Output */}
            {aiRec && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1.5">
                <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Grounded Shelter Evaluation:</span>
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                  {aiRec.reasoning}
                </p>
              </div>
            )}
          </div>

          {/* Sheltered Victims List */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                  Currently Sheltered Inmates ({victims.length})
                </h3>
                <p className="text-xs text-slate-500">Live roster of admitted residents.</p>
              </div>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {victims.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-6 text-center">No victims currently admitted in this facility.</p>
              ) : (
                victims.map((v) => (
                  <div key={v.VictimID} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{v.Name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">#{v.DisasterID}-{v.VictimID}</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-[10px]">{v.Age} yrs • {v.Gender}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">Condition: <b>{v.ConditionStatus}</b> | {v.Notes}</p>
                    </div>

                    <button
                      onClick={() => handleDischarge(v.DisasterID, v.VictimID)}
                      className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold text-[11px] flex items-center gap-1 transition-colors"
                      title="Discharge and free bed slot"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Discharge</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

