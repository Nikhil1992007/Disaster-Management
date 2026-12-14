import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import { 
  HeartHandshake, CheckCircle, Clock, MapPin, 
  Sparkles, RefreshCw, UserCheck, ShieldAlert
} from 'lucide-react';

export default function VolunteerDashboard() {
  const { user, API_BASE, token } = useAuth();
  const [tasksData, setTasksData] = useState(null);
  const [myAssignments, setMyAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchTasks();
    fetchAssignments();
  }, [API_BASE, token]);

  const fetchTasks = () => {
    setLoading(true);
    fetch(`${API_BASE}/volunteer/tasks`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => {
        setTasksData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const fetchAssignments = () => {
    fetch(`${API_BASE}/volunteer/my-assignments`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setMyAssignments(data);
        }
      })
      .catch(err => console.error(err));
  };

  const handleStatusChange = async (newStatus) => {
    try {
      const res = await fetch(`${API_BASE}/volunteer/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      setMsg(data.message);
      fetchTasks();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSignUp = async (disasterId) => {
    try {
      const res = await fetch(`${API_BASE}/volunteer/sign-up`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ disaster_id: disasterId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Sign up failed');
      setMsg(data.message);
      fetchTasks();
      fetchAssignments();
    } catch (err) {
      alert(err.message);
    }
  };

  const tasks = tasksData?.tasks || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <span className="text-xs font-mono uppercase text-cyan-600 font-bold">Civil Defence Volunteer Desk</span>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {user?.Name || 'Volunteer'}
            </h1>
            <p className="text-xs text-slate-500">
              Registered Skills: <span className="font-bold text-slate-700 dark:text-slate-300">{tasksData?.skills || user?.Skills || 'First Aid'}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold mr-1">My Availability:</span>
            <button
              onClick={() => handleStatusChange('available')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tasksData?.status === 'available' ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Available for Deployment
            </button>
            <button
              onClick={() => handleStatusChange('deployed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tasksData?.status === 'deployed' ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              On Active Mission
            </button>
            <button
              onClick={() => handleStatusChange('unavailable')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tasksData?.status === 'unavailable' ? 'bg-slate-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Unavailable
            </button>
          </div>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4" />
            <span>{msg}</span>
          </div>
        )}

        {/* My Assignments Section */}
        {myAssignments.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-emerald-600" />
                <span>My Active Field Assignments</span>
              </h2>
              <p className="text-xs text-slate-500">Disasters you have officially registered and deployed to assist.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myAssignments.map((assign, idx) => (
                <div key={idx} className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {assign.DisasterType} Response
                    </span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                      {assign.AssignmentStatus}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    {assign.Location}, {assign.State}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Assigned: {new Date(assign.AssignedAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Matched Field Tasks */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-cyan-600" />
                <span>Open Disaster Relief Tasks (Skill-Matched)</span>
              </h2>
              <p className="text-xs text-slate-500">Tasks dynamically scored against your registered competencies.</p>
            </div>
            <button onClick={() => { fetchTasks(); fetchAssignments(); }} className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tasks.map((task) => (
              <div key={task.task_id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-slate-500">{task.task_id}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-200">
                      {task.matched_score}% Skill Fit
                    </span>
                  </div>
                  <h3 className="font-bold text-xs text-slate-900 dark:text-white mt-1">{task.disaster_title}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{task.state} • Severity: <span className="font-semibold uppercase">{task.severity}</span></p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Required Skills: <span className="text-slate-700 dark:text-slate-300 font-medium">{task.required_skills}</span></p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{task.description}</p>
                </div>

                {task.is_assigned ? (
                  <div className="w-full py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Already Enrolled</span>
                  </div>
                ) : (
                  <button
                    onClick={() => handleSignUp(task.disaster_id)}
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Accept Mission Assignment</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
