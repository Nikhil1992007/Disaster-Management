import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LiveMap from '../../components/LiveMap';
import { 
  ShieldAlert, Activity, Users, LifeBuoy, AlertTriangle, 
  Send, FileText, Download, CheckCircle, Database, Sparkles, RefreshCw
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';

const PIE_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#3b82f6'];

export default function AdminDashboard() {
  const { API_BASE, token } = useAuth();
  const [overview, setOverview] = useState(null);
  const [charts, setCharts] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Dispatch state
  const [selectedReqId, setSelectedReqId] = useState(null);
  const [dispatchRec, setDispatchRec] = useState(null);
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSuccess, setAssignSuccess] = useState('');

  // SitRep State
  const [sitrep, setSitrep] = useState(null);
  const [sitrepLoading, setSitrepLoading] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, [API_BASE, token]);

  const fetchDashboardData = () => {
    setLoading(true);
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    Promise.all([
      fetch(`${API_BASE}/admin/overview`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/admin/analytics-charts`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/admin/audit-logs`, { headers }).then(r => r.json())
    ])
      .then(([ov, ch, al]) => {
        setOverview(ov && !ov.detail ? ov : null);
        setCharts(ch && !ch.detail ? ch : null);
        setAuditLogs(Array.isArray(al) ? al : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const handleGetDispatchRec = async (reqId) => {
    setSelectedReqId(reqId);
    setDispatchLoading(true);
    setDispatchRec(null);
    setAssignSuccess('');
    try {
      const res = await fetch(`${API_BASE}/agents/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ request_id: reqId })
      });
      const data = await res.json();
      setDispatchRec(data);
    } catch (err) {
      console.error(err);
    } finally {
      setDispatchLoading(false);
    }
  };

  const handleExecuteAssignment = async (reqId, teamId) => {
    setAssignLoading(true);
    setAssignSuccess('');
    try {
      const res = await fetch(`${API_BASE}/admin/assign-team`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ request_id: reqId, team_id: teamId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Assignment failed");
      setAssignSuccess(data.message || `Team #${teamId} successfully assigned.`);
      setDispatchRec(null);
      fetchDashboardData();
    } catch (err) {
      alert(`Assignment Error: ${err.message}`);
    } finally {
      setAssignLoading(false);
    }
  };

  const handleGenerateSitRep = async () => {
    setSitrepLoading(true);
    try {
      const res = await fetch(`${API_BASE}/agents/sitrep`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      setSitrep(data);
    } catch (err) {
      console.error(err);
    } finally {
      setSitrepLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const res = await fetch(`${API_BASE}/agents/sitrep/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error("Failed to download PDF SitRep");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = "NDRF_Situation_Report.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    }
  };

  const kpis = overview?.kpis || {};
  const pendingCritical = overview?.pending_critical || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase text-red-600 font-bold">State Command & Control</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                Stored Procs & Locks Active
              </span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              National Disaster Operations Desk
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleGenerateSitRep}
              disabled={sitrepLoading}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-colors border border-slate-700"
            >
              <FileText className="w-4 h-4 text-amber-400" />
              <span>{sitrepLoading ? 'Generating...' : 'Generate Daily SitRep'}</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-red-600/20 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF SitRep</span>
            </button>

            <button
              onClick={fetchDashboardData}
              className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* SitRep Modal / Preview */}
        {sitrep && (
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-red-600" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Executive Daily Situation Report (SitRep) — Generated {sitrep.timestamp}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadPdf}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Formal PDF</span>
                </button>
                <button onClick={() => setSitrep(null)} className="text-xs text-slate-400 hover:text-slate-200 px-2">Close</button>
              </div>
            </div>

            <pre className="p-4 rounded-xl bg-slate-950 text-slate-200 font-mono text-xs overflow-x-auto whitespace-pre-wrap max-h-72">
              {sitrep.markdown_report}
            </pre>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard title="Active Theaters" value={kpis.active_disasters || 0} icon={ShieldAlert} color="red" />
          <StatCard title="Pending SOS" value={kpis.pending_requests || 0} icon={AlertTriangle} color="amber" />
          <StatCard title="Total Missions" value={kpis.total_requests || 0} icon={Activity} color="blue" />
          <StatCard title="Available Teams" value={kpis.available_rescue_teams || 0} icon={Users} color="emerald" />
          <StatCard title="Total Teams" value={kpis.total_rescue_teams || 0} icon={Users} color="purple" />
          <StatCard title="Open Shelters" value={kpis.open_shelters || 0} icon={LifeBuoy} color="emerald" />
        </div>

        {/* Live Map */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              National Tactical Deployment Theater (Live Map)
            </h2>
            <span className="text-[11px] text-slate-400">Pulsing markers denote active critical zones</span>
          </div>
          <LiveMap mapPoints={overview?.map_points} height="420px" />
        </div>

        {/* Tactical Dispatch Desk */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <span>Tactical Dispatch & Team Assignment Queue</span>
              </h2>
              <p className="text-xs text-slate-500">
                Immediate tactical team dispatch for incoming critical SOS alerts.
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 font-bold">
              {pendingCritical.length} Critical Pending
            </span>
          </div>

          {assignSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              <span>{assignSuccess}</span>
            </div>
          )}

          {/* Table of pending critical requests */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">Req ID</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">People</th>
                  <th className="py-2.5 px-3">Incident Location</th>
                  <th className="py-2.5 px-3">Citizen Contact</th>
                  <th className="py-2.5 px-3 text-right">AI Recommendation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {pendingCritical.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400 italic">
                      Zero pending critical requests. All urgent incidents dispatched!
                    </td>
                  </tr>
                ) : (
                  pendingCritical.map((req) => (
                    <tr key={req.RequestID} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-mono font-bold text-red-600">#{req.RequestID}</td>
                      <td className="py-3 px-3 font-semibold">{req.RequestType}</td>
                      <td className="py-3 px-3"><StatusBadge value={req.Priority} /></td>
                      <td className="py-3 px-3 font-bold">{req.PeopleCount}</td>
                      <td className="py-3 px-3 max-w-xs truncate">{req.IncidentLocation}</td>
                      <td className="py-3 px-3 text-[11px]">{req.CitizenName} ({req.CitizenPhone})</td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleGetDispatchRec(req.RequestID)}
                          disabled={dispatchLoading && selectedReqId === req.RequestID}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] flex items-center gap-1.5 ml-auto"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Recommend Team</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* AI Dispatch Recommendation Card */}
          {dispatchRec && (
            <div className="p-5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>AI Tactical Dispatch Recommendation for Request #{dispatchRec.request_id}</span>
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-200 dark:bg-blue-900 text-blue-800 font-bold">
                  Recommended Unit
                </span>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                {dispatchRec.reasoning}
              </p>

              {dispatchRec.recommended_team && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{dispatchRec.recommended_team.TeamName} (Team #{dispatchRec.recommended_team.RescueTeamID})</span>
                      <StatusBadge value={dispatchRec.recommended_team.Status} />
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Spec: <b>{dispatchRec.recommended_team.Specialization}</b> | Crew: <b>{dispatchRec.recommended_team.MembersCount} personnel</b> | Base: {dispatchRec.recommended_team.CurrentBaseLocation}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Leader: {dispatchRec.recommended_team.LeaderName} ({dispatchRec.recommended_team.LeaderPhone})</p>
                  </div>

                  <button
                    onClick={() => handleExecuteAssignment(dispatchRec.request_id, dispatchRec.recommended_team.RescueTeamID)}
                    disabled={assignLoading}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-red-600/30 whitespace-nowrap"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>{assignLoading ? 'Dispatching...' : 'Assign Team'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Analytics Visualizations */}
        {charts && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-4">
                Emergency Requests by Priority Level
              </h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.requests_by_priority}>
                    <XAxis dataKey="Priority" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }} />
                    <Bar dataKey="count" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-4">
                Shelter Occupancy vs Total Capacity (Derived View)
              </h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.shelter_occupancy}>
                    <XAxis dataKey="ShelterName" tick={{ fontSize: 9 }} interval={0} angle={-15} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }} />
                    <Bar dataKey="Capacity" fill="#94a3b8" radius={[4, 4, 0, 0]} name="Max Capacity" />
                    <Bar dataKey="Occupancy" fill="#10b981" radius={[4, 4, 0, 0]} name="Current Occupancy" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Audit Log Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-purple-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                System Audit Log & Activity Trail
              </h3>
            </div>
            <span className="text-[10px] text-slate-400">Security & Activity Trail</span>
          </div>

          <div className="overflow-x-auto max-h-56">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] uppercase font-bold text-slate-600 dark:text-slate-300 sticky top-0">
                <tr>
                  <th className="py-2 px-3">LogID</th>
                  <th className="py-2 px-3">Table</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">RecordID</th>
                  <th className="py-2 px-3">Timestamp</th>
                  <th className="py-2 px-3">Changed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-[11px]">
                {auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.LogID} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-1.5 px-3 font-bold text-slate-500">#{log.LogID}</td>
                    <td className="py-1.5 px-3 font-semibold text-blue-600">{log.TableName}</td>
                    <td className="py-1.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${log.Action === 'INSERT' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {log.Action}
                      </span>
                    </td>
                    <td className="py-1.5 px-3">{log.RecordID}</td>
                    <td className="py-1.5 px-3 text-slate-400">{log.ChangedAt}</td>
                    <td className="py-1.5 px-3 text-slate-600 dark:text-slate-300 font-semibold">{log.ChangedBy}</td>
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

