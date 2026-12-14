import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  Database, Play, Copy, Check, Terminal, Sparkles, Filter, 
  Clock, BarChart2, Table, AlertCircle, RefreshCw, Eye, Activity, ArrowLeft
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  LineChart, Line, PieChart, Pie, Cell, Legend 
} from 'recharts';

const CATEGORIES = [
  "All",
  "Joins",
  "Aggregations",
  "Subqueries & Division",
  "CTEs & Recursion",
  "Window Functions",
  "Set Operations",
  "Operational Plans"
];

const PIE_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export default function SqlLabPage() {
  const { API_BASE, token, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [queries, setQueries] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeQuery, setActiveQuery] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [queryError, setQueryError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Custom Query Sandbox
  const [customSql, setCustomSql] = useState("SELECT DisasterType, Severity, State, COUNT(*) AS IncidentCount FROM DISASTER GROUP BY DisasterType, Severity, State;");
  const [customResults, setCustomResults] = useState(null);
  const [customError, setCustomError] = useState(null);
  const [customLoading, setCustomLoading] = useState(false);

  // Live SQL Buffer
  const [liveBuffer, setLiveBuffer] = useState([]);
  const [bufferLoading, setBufferLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.UserType !== 'admin') {
      navigate('/');
      return;
    }

    if (!token) return;

    fetch(`${API_BASE}/sql-lab/queries`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load SQL queries catalog");
        return res.json();
      })
      .then(data => {
        setQueries(data);
        if (data.length > 0) {
          selectAndRun(data[0]);
        }
      })
      .catch(err => {
        console.error("Failed to load queries:", err);
        setQueryError(err.message);
      });

    fetchLiveBuffer();
  }, [API_BASE, token, user, authLoading]);

  const fetchLiveBuffer = () => {
    if (!token) return;
    setBufferLoading(true);
    fetch(`${API_BASE}/sql-lab/live-buffer`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setLiveBuffer(data.slice().reverse());
        }
        setBufferLoading(false);
      })
      .catch(err => {
        console.error(err);
        setBufferLoading(false);
      });
  };

  const selectAndRun = async (queryItem) => {
    setActiveQuery(queryItem);
    setLoading(true);
    setQueryError(null);
    try {
      const res = await fetch(`${API_BASE}/sql-lab/run/${queryItem.id}`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        }
      });
      const data = await res.json();
      if (!res.ok) {
        setQueryError(data.detail || "Query execution failed.");
        setResults(null);
      } else {
        setResults(data);
      }
    } catch (err) {
      console.error(err);
      setQueryError(err.message || "Failed to execute query.");
      setResults(null);
    } finally {
      setLoading(false);
    }
  };

  const handleRunCustom = async () => {
    setCustomError(null);
    setCustomLoading(true);
    try {
      const res = await fetch(`${API_BASE}/sql-lab/custom`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ sql: customSql })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Query execution failed.");
      }
      setCustomResults(data);
    } catch (err) {
      setCustomError(err.message);
    } finally {
      setCustomLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const categories = ["All", ...Array.from(new Set(queries.map(q => q.category))).filter(Boolean)];

  const filteredQueries = selectedCategory === "All"
    ? queries
    : queries.filter(q => q.category === selectedCategory);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-mono text-slate-400">Loading SQL Laboratory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6 lg:p-8">
      {/* Page Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link 
                to="/admin" 
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-200 transition-colors mr-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Admin Operations</span>
              </Link>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 text-xs font-bold">
                <Database className="w-3.5 h-3.5" />
                <span>Database Analytics & Query Laboratory</span>
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Interactive SQL Laboratory
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
              28 prepared relational database queries demonstrating equijoins, non-equijoins, self joins, outer joins, 
              relational division, CTEs, recursive CTEs, window functions (RANK, DENSE_RANK, ROW_NUMBER, LAG, Running SUM), 
              and query plans.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchLiveBuffer}
              disabled={bufferLoading}
              className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${bufferLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Execution Log</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {cat === "All" ? `All (${queries.length})` : cat.length > 25 ? cat.substring(0, 24) + '...' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Query List & Execution Console */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Query Catalog (5 cols) */}
        <div className="lg:col-span-5 space-y-3 max-h-[850px] overflow-y-auto pr-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase px-1">
            <span>Query Catalog ({filteredQueries.length})</span>
            <span className="text-[10px] text-slate-400">Click to Inspect & Run</span>
          </div>

          {filteredQueries.map((q) => (
            <div
              key={q.id}
              onClick={() => selectAndRun(q)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                activeQuery?.id === q.id
                  ? 'bg-white dark:bg-slate-900 border-red-500 shadow-md ring-1 ring-red-500'
                  : 'bg-white/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  Query #{q.id < 10 ? `0${q.id}` : q.id}
                </span>
                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  {q.category}
                </span>
              </div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{q.title}</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{q.description}</p>
            </div>
          ))}
        </div>

        {/* Right Column: Execution Console & Results (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {activeQuery && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400">
                      #{activeQuery.id}
                    </span>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">{activeQuery.title}</h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeQuery.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(activeQuery.sql)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                    title="Copy SQL to Clipboard"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => selectAndRun(activeQuery)}
                    disabled={loading}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-red-600/20 transition-all"
                  >
                    <Play className={`w-3.5 h-3.5 fill-current ${loading ? 'animate-spin' : ''}`} />
                    <span>{loading ? 'Running...' : 'Execute'}</span>
                  </button>
                </div>
              </div>

              {/* Raw SQL Display Box */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Raw Parameterized SQL Statement
                </label>
                <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed overflow-x-auto border border-slate-800 max-h-48">
                  <code>{activeQuery.sql}</code>
                </pre>
              </div>

              {/* Query Execution Error Banner */}
              {queryError && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{queryError}</span>
                </div>
              )}

              {/* Results Metainfo */}
              {results && results.rows && (
                <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-semibold">
                      <Table className="w-3.5 h-3.5 text-blue-500" />
                      {results.row_count ?? results.rows.length} rows returned
                    </span>
                    <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-emerald-500" />
                      {results.duration_ms} ms
                    </span>
                  </div>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20">
                    Query Executed Successfully
                  </span>
                </div>
              )}

              {/* Chart Visualization if recommended */}
              {results && results.rows && results.rows.length > 0 && results.columns && results.columns.length >= 2 && results.recommended_chart && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-3 flex items-center gap-1.5">
                    <BarChart2 className="w-4 h-4 text-red-500" />
                    <span>Visual Analytics ({results.recommended_chart.toUpperCase()} Chart)</span>
                  </h4>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      {results.recommended_chart === 'line' ? (
                        <LineChart data={results.rows.slice(0, 12)}>
                          <XAxis dataKey={results.columns[0]} tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: '11px' }} />
                          <Line type="monotone" dataKey={results.columns[results.columns.length - 1]} stroke="#3b82f6" strokeWidth={2} />
                        </LineChart>
                      ) : results.recommended_chart === 'pie' ? (
                        <PieChart>
                          <Pie
                            data={results.rows.slice(0, 8)}
                            dataKey={results.columns[results.columns.length - 1]}
                            nameKey={results.columns[0]}
                            cx="50%"
                            cy="50%"
                            outerRadius={70}
                            label
                          >
                            {results.rows.slice(0, 8).map((_, index) => (
                              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: '11px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                        </PieChart>
                      ) : (
                        <BarChart data={results.rows.slice(0, 8)}>
                          <XAxis dataKey={results.columns[1] || results.columns[0]} tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: '11px' }} />
                          <Bar dataKey={results.columns[results.columns.length - 1]} fill="#ef4444" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Tabular Output */}
              {results && results.rows && results.columns && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto max-h-72">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 sticky top-0 font-bold text-[11px] uppercase tracking-wider">
                        <tr>
                          {results.columns.map((col, idx) => (
                            <th key={idx} className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-700">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {results.rows.length === 0 ? (
                          <tr>
                            <td colSpan={results.columns.length || 1} className="py-6 text-center text-slate-400 italic">
                              Zero rows returned.
                            </td>
                          </tr>
                        ) : (
                          results.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                              {results.columns.map((col, cIdx) => (
                                <td key={cIdx} className="py-2 px-3 text-[11px] text-slate-800 dark:text-slate-200 font-mono whitespace-nowrap">
                                  {row[col] !== null && row[col] !== undefined ? String(row[col]) : <span className="text-slate-400 italic">NULL</span>}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Custom SQL Sandbox */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Read-Only Custom Query Sandbox
                </h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-bold">
                SELECT / WITH Only • Limit 100
              </span>
            </div>

            <textarea
              rows={3}
              value={customSql}
              onChange={(e) => setCustomSql(e.target.value)}
              placeholder="SELECT * FROM DISASTER WHERE Severity = 'critical';"
              className="w-full p-3 rounded-xl bg-slate-950 text-slate-200 font-mono text-xs border border-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            {customError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{customError}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={handleRunCustom}
                disabled={customLoading || !customSql.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{customLoading ? 'Executing...' : 'Run Custom Query'}</span>
              </button>
            </div>

            {/* Custom Output */}
            {customResults && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mt-3">
                <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span>{customResults.row_count} rows returned</span>
                  <span>{customResults.duration_ms} ms</span>
                </div>
                <div className="overflow-x-auto max-h-48">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-[10px] uppercase font-bold text-slate-500">
                      <tr>
                        {customResults.columns.map((c, i) => (
                          <th key={i} className="py-2 px-3 border-b border-slate-200 dark:border-slate-700">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono text-[11px]">
                      {customResults.rows.map((r, i) => (
                        <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          {customResults.columns.map((c, ci) => (
                            <td key={ci} className="py-1.5 px-3 whitespace-nowrap">{String(r[c])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Live Execution Stream Buffer */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Real-time Database Execution Stream (Recent Queries Buffer)
                </h3>
              </div>
              <span className="text-[10px] text-slate-400">Circular Buffer: Last 100 ops</span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto font-mono text-[11px]">
              {liveBuffer.length === 0 ? (
                <p className="text-slate-400 italic text-xs py-2">Execution buffer empty.</p>
              ) : (
                liveBuffer.slice(0, 10).map((log, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                    <div className="overflow-hidden">
                      <p className="text-slate-900 dark:text-slate-200 font-semibold truncate">{log.sql}</p>
                      <p className="text-[10px] text-slate-500">Params: {log.params}</p>
                    </div>
                    <div className="text-right flex-shrink-0 text-[10px]">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{log.duration_ms} ms</span>
                      <p className="text-slate-400">{log.timestamp}</p>
                    </div>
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

