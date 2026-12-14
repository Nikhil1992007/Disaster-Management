import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import { 
  AlertTriangle, CheckCircle, Navigation, Users, Clock, 
  ShieldAlert, RefreshCw, Activity, ArrowRight, Phone, Eye, Camera
} from 'lucide-react';

export default function RescueDashboard() {
  const { user, API_BASE, BACKEND_URL, token } = useAuth();
  const [queue, setQueue] = useState([]);
  const [activeDisasters, setActiveDisasters] = useState([]);
  const [teamInfo, setTeamInfo] = useState(null);
  const [victims, setVictims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    fetchData(true);
    // Real-time near 10-second refresh interval
    const interval = setInterval(() => {
      fetchData(false);
    }, 10000);
    return () => clearInterval(interval);
  }, [API_BASE, token]);

  const fetchData = (showLoading = false) => {
    if (showLoading) setLoading(true);
    Promise.all([
      fetch(`${API_BASE}/rescue/queue`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch(`${API_BASE}/rescue/active-disasters`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch(`${API_BASE}/rescue/team-info`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch(`${API_BASE}/rescue/victims/1`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json())
    ])
      .then(([q, d, t, v]) => {
        setQueue(Array.isArray(q) ? q : []);
        setActiveDisasters(Array.isArray(d) ? d : []);
        setTeamInfo(t);
        setVictims(Array.isArray(v) ? v : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      const res = await fetch(`${API_BASE}/rescue/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      setActionMsg(data.message);
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateRequestStatus = async (requestId, newStatus) => {
    try {
      const res = await fetch(`${API_BASE}/rescue/update-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ request_id: requestId, status: newStatus })
      });
      const data = await res.json();
      setActionMsg(data.message || `Request marked as ${newStatus}`);
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header & Status Toggle */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase text-orange-600 font-bold">Tactical Rescue Command</span>
              {teamInfo && <StatusBadge value={teamInfo.Status} />}
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {teamInfo?.TeamName || 'Rescue Unit'}
            </h1>
            <p className="text-xs text-slate-500">
              Specialization: <b>{teamInfo?.Specialization}</b> | Crew: <b>{teamInfo?.MembersCount} Rescuers</b> | Base: {teamInfo?.CurrentBaseLocation}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold mr-1">Unit Status:</span>
            <button
              onClick={() => handleUpdateStatus('available')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                teamInfo?.Status === 'available' ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Available
            </button>
            <button
              onClick={() => handleUpdateStatus('busy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                teamInfo?.Status === 'busy' ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Deployed (Busy)
            </button>
            <button
              onClick={() => handleUpdateStatus('offline')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                teamInfo?.Status === 'offline' ? 'bg-slate-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Offline
            </button>
          </div>
        </div>

        {actionMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{actionMsg}</span>
          </div>
        )}

        {/* Live Auto-Refresh Ticker */}
        <div className="flex items-center justify-between text-xs px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-bold text-white">Near Real-Time Telemetry:</span>
            <span className="text-slate-400">Updating live every 10 seconds for newly logged disasters and SOS requests</span>
          </div>
          <button
            onClick={() => fetchData(true)}
            className="flex items-center gap-1 font-bold text-orange-400 hover:text-orange-300 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync Now</span>
          </button>
        </div>

        {/* Active Disasters Live Feed */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <span>Newly Reported Disasters ({activeDisasters.length})</span>
              </h2>
              <p className="text-xs text-slate-500">Live feed of reported emergency incidents across active sectors.</p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
              10s Auto-Sync
            </span>
          </div>

          {activeDisasters.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-6 text-center">No active disasters currently reported.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeDisasters.map((d) => (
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
                      {d.PhotoPath && (
                        <a href={`${BACKEND_URL}${d.PhotoPath}`} target="_blank" rel="noreferrer" className="flex-shrink-0">
                          <img
                            src={`${BACKEND_URL}${d.PhotoPath}`}
                            alt="Incident"
                            className="w-14 h-14 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shadow-sm hover:scale-105 transition-transform"
                          />
                        </a>
                      )}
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

        {/* Tactical Mission Queue */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                <Navigation className="w-5 h-5 text-orange-500" />
                <span>Assigned Tactical Mission Queue ({queue.length})</span>
              </h2>
              <p className="text-xs text-slate-500">Missions assigned to your team, sorted by priority. Click "Resolve" to mark request as completed.</p>
            </div>
            <button onClick={() => fetchData(true)} className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {queue.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-6 text-center">No pending missions currently assigned to your team. Standing by for state dispatch.</p>
            ) : (
              queue.map((req) => (
                <div key={req.RequestID} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {req.PhotoPath && (
                      <a href={`${BACKEND_URL}${req.PhotoPath}`} target="_blank" rel="noreferrer" className="flex-shrink-0">
                        <img
                          src={`${BACKEND_URL}${req.PhotoPath}`}
                          alt="Incident Photo"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-300 dark:border-slate-700 shadow-sm"
                        />
                      </a>
                    )}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-red-600">Request #{req.RequestID}</span>
                        <StatusBadge value={req.Priority} />
                        <StatusBadge value={req.Status} />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">• {req.RequestType}</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 font-semibold">{req.Description}</p>
                      <p className="text-[11px] text-slate-500">
                        📍 Location: <b>{req.Location}</b> | People Stranded: <b>{req.PeopleCount}</b> | Caller: <b>{req.CitizenName}</b> (Phone: <a href={`tel:${req.CitizenPhone}`} className="text-blue-600 dark:text-blue-400 font-bold hover:underline">{req.CitizenPhone}</a>)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {req.Status !== 'en_route' && (
                      <button
                        onClick={() => handleUpdateRequestStatus(req.RequestID, 'en_route')}
                        className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>En-Route</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleUpdateRequestStatus(req.RequestID, 'resolved')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Resolve & Free Team</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Disaster Victims Roster */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Disaster Casualty Tracking Roster (Weak Entity: DisasterID, VictimID)
              </h3>
              <p className="text-xs text-slate-500">Identified victims in active sector requiring extraction or shelter admission.</p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500">{victims.length} Records</span>
          </div>

          <div className="overflow-x-auto max-h-64 border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Victim ID</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Age / Gender</th>
                  <th className="py-2.5 px-3">Condition</th>
                  <th className="py-2.5 px-3">Rescue Status</th>
                  <th className="py-2.5 px-3">Shelter Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-[11px]">
                {victims.map((v) => (
                  <tr key={v.VictimID} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3 font-mono text-slate-500">#{v.DisasterID}-{v.VictimID}</td>
                    <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{v.Name}</td>
                    <td className="py-2 px-3">{v.Age} yrs • {v.Gender}</td>
                    <td className="py-2 px-3 font-semibold text-rose-600">{v.ConditionStatus}</td>
                    <td className="py-2 px-3"><StatusBadge value={v.RescueStatus} /></td>
                    <td className="py-2 px-3">{v.ShelterName ? <span className="font-semibold text-emerald-600">{v.ShelterName}</span> : <span className="text-slate-400 italic">Not sheltered</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

