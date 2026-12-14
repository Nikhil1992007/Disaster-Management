import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import NearestShelterModal from '../../components/NearestShelterModal';
import { 
  AlertTriangle, MapPin, Sparkles, Send, Clock, 
  Search, ShieldAlert, LifeBuoy, CheckCircle, Navigation,
  Camera, Upload, FileText, RefreshCw, Eye
} from 'lucide-react';

export default function CitizenDashboard() {
  const { user, API_BASE, BACKEND_URL, token } = useAuth();
  const [activeTab, setActiveTab] = useState('report_disaster'); // 'report_disaster' | 'sos' | 'reports'

  // My Data
  const [myReports, setMyReports] = useState([]);
  const [requests, setRequests] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [disasters, setDisasters] = useState([]);
  const [shelterModalOpen, setShelterModalOpen] = useState(false);

  // Report Disaster Form State
  const [disasterType, setDisasterType] = useState('Flood');
  const [severity, setSeverity] = useState('high');
  const [disasterLocation, setDisasterLocation] = useState('');
  const [disasterState, setDisasterState] = useState('Maharashtra');
  const [disasterDescription, setDisasterDescription] = useState('');
  const [disasterLat, setDisasterLat] = useState(null);
  const [disasterLng, setDisasterLng] = useState(null);
  const [disasterPhoto, setDisasterPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSuccess, setReportSuccess] = useState('');
  const [reportError, setReportError] = useState('');

  // SOS Form State
  const [requestType, setRequestType] = useState('Search & Rescue');
  const [priority, setPriority] = useState('high');
  const [peopleCount, setPeopleCount] = useState(1);
  const [disasterId, setDisasterId] = useState(1);
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [formSuccess, setFormSuccess] = useState('');
  const [formError, setFormError] = useState('');

  // AI Triage State
  const [sosNarrative, setSosNarrative] = useState('');
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageReasoning, setTriageReasoning] = useState(null);

  // Missing person search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, [API_BASE, token]);

  const fetchData = () => {
    if (token) {
      // 1. My Reported Disasters
      fetch(`${API_BASE}/citizen/my-reports`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setMyReports(Array.isArray(data) ? data : []))
        .catch(err => console.error(err));

      // 2. My Requests
      fetch(`${API_BASE}/citizen/my-requests`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setRequests(Array.isArray(data) ? data : []))
        .catch(err => console.error(err));
    }

    // Shelters
    fetch(`${API_BASE}/citizen/nearby-shelters`)
      .then(res => res.json())
      .then(data => setShelters(Array.isArray(data) ? data : []))
      .catch(err => console.error(err));

    // Active Disasters for SOS dropdown
    fetch(`${API_BASE}/citizen/active-disasters`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setDisasters(data);
          if (data.length > 0 && !disasterId) {
            setDisasterId(data[0].DisasterID);
          }
        }
      })
      .catch(err => console.error(err));
  };

  // GPS for Report Disaster
  const detectDisasterLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setDisasterLat(lat);
          setDisasterLng(lng);
          setDisasterLocation(`GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        },
        (err) => alert("Could not fetch GPS. Please type the location manually.")
      );
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setDisasterPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleReportDisaster = async (e) => {
    e.preventDefault();
    setReportLoading(true);
    setReportSuccess('');
    setReportError('');

    try {
      const formData = new FormData();
      formData.append('disaster_type', disasterType);
      formData.append('severity', severity);
      formData.append('location', disasterLocation);
      formData.append('state', disasterState);
      formData.append('description', disasterDescription);
      if (disasterLat !== null) formData.append('latitude', disasterLat);
      if (disasterLng !== null) formData.append('longitude', disasterLng);
      if (disasterPhoto) formData.append('photo', disasterPhoto);

      const res = await fetch(`${API_BASE}/citizen/report-disaster`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to log disaster incident.");

      setReportSuccess(`Disaster #${data.disaster_id} registered and broadcasted to state response teams!`);
      setDisasterDescription('');
      setDisasterLocation('');
      setDisasterPhoto(null);
      setPhotoPreview(null);
      setDisasterLat(null);
      setDisasterLng(null);
      fetchData();
    } catch (err) {
      setReportError(err.message);
    } finally {
      setReportLoading(false);
    }
  };

  const handleAiTriage = async () => {
    if (!sosNarrative.trim()) return;
    setTriageLoading(true);
    setTriageReasoning(null);
    try {
      const res = await fetch(`${API_BASE}/agents/triage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: sosNarrative, location })
      });
      const data = await res.json();
      setRequestType(data.request_type);
      setPeopleCount(data.people_count);
      setPriority(data.priority);
      if (data.disaster_id) setDisasterId(data.disaster_id);
      setDescription(sosNarrative);
      setTriageReasoning({
        reasoning: data.reasoning,
        data_used: data.data_used
      });
    } catch (err) {
      console.error('Triage extraction failed:', err);
    } finally {
      setTriageLoading(false);
    }
  };

  const detectLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude);
          setLongitude(pos.coords.longitude);
          setLocation(`GPS Coordinates: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        },
        (err) => alert("Could not fetch GPS. Please type your location.")
      );
    }
  };

  const handleSubmitSos = async (e) => {
    e.preventDefault();
    setFormSuccess('');
    setFormError('');
    try {
      const res = await fetch(`${API_BASE}/citizen/sos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          request_type: requestType,
          priority,
          people_count: Number(peopleCount),
          disaster_id: Number(disasterId),
          location,
          description,
          latitude,
          longitude
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to submit SOS.");
      setFormSuccess(`Emergency SOS #${data.request_id} broadcasted! State response units dispatched.`);
      setDescription('');
      setSosNarrative('');
      setTriageReasoning(null);
      fetchData();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleSearchMissing = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    try {
      const res = await fetch(`${API_BASE}/citizen/missing-persons?name=${encodeURIComponent(searchQuery)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setSearchResults(data);
    } catch (err) {
      console.error(err);
    } finally {
      setSearchLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <span className="text-xs font-mono uppercase text-red-600 dark:text-red-400 font-bold tracking-wider">
              Citizen Emergency & Incident Portal
            </span>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              Welcome, {user?.Name || 'Citizen'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Emergency Contact: {user?.EmergencyContact || user?.Phone || 'Not Configured'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShelterModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-purple-600/20 transition-all"
            >
              <LifeBuoy className="w-4 h-4" />
              <span>Find Nearest Shelter</span>
            </button>
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>System Online</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto text-xs">
          <button
            onClick={() => setActiveTab('report_disaster')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'report_disaster'
                ? 'bg-red-600 text-white shadow-md shadow-red-600/20'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Report a Disaster</span>
          </button>

          <button
            onClick={() => setActiveTab('my_reports')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'my_reports'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>My Reported Disasters ({myReports.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('sos')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'sos'
                ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Broadcast Emergency SOS</span>
          </button>

          <button
            onClick={() => setActiveTab('missing')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'missing'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Missing Person Search</span>
          </button>
        </div>

        {/* TAB 1: REPORT A DISASTER */}
        {activeTab === 'report_disaster' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-red-600 text-white">
                    <AlertTriangle className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wide">
                      Report a Disaster Incident
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Instantly alerts State Emergency Operations, Rescue Teams, and Relief Shelters.
                    </p>
                  </div>
                </div>
              </div>

              {reportSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{reportSuccess}</span>
                </div>
              )}

              {reportError && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
                  {reportError}
                </div>
              )}

              <form onSubmit={handleReportDisaster} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Disaster Type</label>
                    <select
                      value={disasterType}
                      onChange={(e) => setDisasterType(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      <option value="Flood">Flood</option>
                      <option value="Landslide">Landslide</option>
                      <option value="Cyclone">Cyclone</option>
                      <option value="Earthquake">Earthquake</option>
                      <option value="Industrial Fire">Industrial Fire</option>
                      <option value="Urban Waterlogging">Urban Waterlogging</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Severity Level</label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      <option value="critical">Critical (Catastrophic / Life-Threatening)</option>
                      <option value="high">High (Severe Flooding / Blockages)</option>
                      <option value="medium">Medium (Moderate Inundation / Property Risk)</option>
                      <option value="low">Low (Precautionary / Monitoring)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-slate-700 dark:text-slate-300 font-semibold">Incident Location</label>
                      <button
                        type="button"
                        onClick={detectDisasterLocation}
                        className="text-red-600 dark:text-red-400 font-bold flex items-center gap-1 hover:underline text-[11px]"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Use My Location</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={disasterLocation}
                      onChange={(e) => setDisasterLocation(e.target.value)}
                      placeholder="e.g. Market Yard, Chiplun or GPS coordinates"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">State</label>
                    <select
                      value={disasterState}
                      onChange={(e) => setDisasterState(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      <option value="Maharashtra">Maharashtra</option>
                      <option value="Kerala">Kerala</option>
                      <option value="Assam">Assam</option>
                      <option value="Uttarakhand">Uttarakhand</option>
                      <option value="Gujarat">Gujarat</option>
                      <option value="Odisha">Odisha</option>
                    </select>
                  </div>
                </div>

                {disasterLat !== null && disasterLng !== null && (
                  <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>GPS Coordinates Attached: {disasterLat.toFixed(5)}, {disasterLng.toFixed(5)}</span>
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Situation Description
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={disasterDescription}
                    onChange={(e) => setDisasterDescription(e.target.value)}
                    placeholder="Describe water levels, building collapses, stranded individuals, road blockages..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  />
                </div>

                {/* Optional Photo Upload */}
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-slate-500" />
                    <span>Upload Incident Photo (Optional)</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-300 hover:file:bg-slate-200 cursor-pointer"
                    />
                    {photoPreview && (
                      <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 flex-shrink-0">
                        <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={reportLoading}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm tracking-wide shadow-lg shadow-red-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{reportLoading ? 'REGISTERING DISASTER...' : 'SUBMIT DISASTER REPORT'}</span>
                </button>
              </form>
            </div>

            {/* Quick Summary of Recent Reports */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-red-500" />
                    <span>My Reported Incidents ({myReports.length})</span>
                  </h3>
                  <button onClick={fetchData} className="text-xs text-red-600 hover:underline">Refresh</button>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {myReports.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-6 text-center">
                      You haven't reported any disaster incidents yet.
                    </p>
                  ) : (
                    myReports.slice(0, 4).map((r) => (
                      <div key={r.DisasterID} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">#{r.DisasterID} — {r.DisasterType}</span>
                          <StatusBadge value={r.Status} />
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">{r.Description}</p>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
                          <span>📍 {r.Location} ({r.State})</span>
                          <span className="font-semibold uppercase text-red-600">Severity: {r.Severity}</span>
                        </div>
                        {r.PhotoPath && (
                          <div className="pt-1">
                            <a
                              href={`${BACKEND_URL}${r.PhotoPath}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View Incident Photo</span>
                            </a>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY REPORTED DISASTERS (FULL VIEW) */}
        {activeTab === 'my_reports' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                  Live Status of Disasters You Reported
                </h2>
                <p className="text-xs text-slate-500">Real-time status updates from the State Disaster Management Operations Center</p>
              </div>
              <button onClick={fetchData} className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {myReports.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-8 text-center">No disasters reported under your account yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myReports.map((d) => (
                  <div key={d.DisasterID} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-red-600">Incident #{d.DisasterID}</span>
                          <StatusBadge value={d.Severity} />
                          <StatusBadge value={d.Status} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-1">{d.DisasterType} in {d.Location}</h3>
                      </div>
                      {d.PhotoPath && (
                        <a href={`${BACKEND_URL}${d.PhotoPath}`} target="_blank" rel="noreferrer" className="flex-shrink-0">
                          <img
                            src={`${BACKEND_URL}${d.PhotoPath}`}
                            alt="Incident"
                            className="w-16 h-16 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shadow-sm hover:scale-105 transition-transform"
                          />
                        </a>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">{d.Description}</p>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div>State: <b>{d.State}</b></div>
                      <div>Reported: <b>{new Date(d.ReportedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</b></div>
                      <div>Casualties Tracked: <b>{d.VictimCount}</b></div>
                      <div>Emergency SOSs: <b>{d.RequestCount}</b></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BROADCAST EMERGENCY SOS */}
        {activeTab === 'sos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-orange-600 text-white">
                    <Send className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wide">
                      Broadcast Emergency SOS
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Dispatches closest NDRF/SDRF rescue teams for immediate life-safety extraction.
                    </p>
                  </div>
                </div>
              </div>

              {/* AI Triage Assist */}
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-900 dark:text-red-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-red-600" />
                    <span>AI Fast Triage (Voice or Text Description)</span>
                  </span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-red-200 dark:bg-red-900 text-red-800 dark:text-red-200 font-bold">
                    NLP Extractor
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={sosNarrative}
                  onChange={(e) => setSosNarrative(e.target.value)}
                  placeholder="E.g. Flood water entered our 2nd floor in Chiplun, 4 people including 2 seniors trapped without food..."
                  className="w-full p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <button
                  type="button"
                  onClick={handleAiTriage}
                  disabled={triageLoading || !sosNarrative.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${triageLoading ? 'animate-spin' : ''}`} />
                  <span>{triageLoading ? 'Extracting Triage...' : 'Auto-Fill Form via AI'}</span>
                </button>

                {triageReasoning && (
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 border border-red-200 dark:border-red-900">
                    <p className="font-bold text-red-600 mb-0.5">AI Grounded Explanation:</p>
                    <p>{triageReasoning.reasoning}</p>
                  </div>
                )}
              </div>

              {formSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formSuccess}</span>
                </div>
              )}
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmitSos} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Request Type</label>
                    <select
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      <option value="Search & Rescue">Search & Rescue</option>
                      <option value="Evacuation">Evacuation</option>
                      <option value="Medical Emergency">Medical Emergency</option>
                      <option value="Food & Water">Food & Water</option>
                      <option value="Shelter Required">Shelter Required</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Disaster Incident</label>
                    <select
                      value={disasterId}
                      onChange={(e) => setDisasterId(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      {disasters.map((d) => (
                        <option key={d.DisasterID} value={d.DisasterID}>
                          {d.DisasterType} — {d.Location} ({d.State})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Priority Level</label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      <option value="critical">Critical (Immediate Danger to Life)</option>
                      <option value="high">High (Elderly / Children / Rapid Water)</option>
                      <option value="medium">Medium (Standard Assistance)</option>
                      <option value="low">Low (Non-urgent supplies)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Number of People Stranded</label>
                    <input
                      type="number"
                      min="1"
                      value={peopleCount}
                      onChange={(e) => setPeopleCount(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-700 dark:text-slate-300 font-semibold">Incident Exact Location</label>
                    <button
                      type="button"
                      onClick={detectLocation}
                      className="text-red-600 dark:text-red-400 font-bold flex items-center gap-1 hover:underline text-[11px]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Auto-detect GPS</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Street, Landmark, Near Shivaji Temple, Chiplun"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Situation Details</label>
                  <textarea
                    rows={3}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe surroundings, water depth, medical urgency, roof access..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black text-sm tracking-wide shadow-lg shadow-orange-600/30 transition-all flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>TRANSMIT EMERGENCY SOS</span>
                </button>
              </form>
            </div>

            {/* Timeline of Requests */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-500" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      My SOS History ({requests.length})
                    </h3>
                  </div>
                  <button onClick={fetchData} className="text-xs text-blue-600 hover:underline">Refresh</button>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {requests.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-4 text-center">No SOS requests recorded.</p>
                  ) : (
                    requests.map((r) => (
                      <div key={r.RequestID} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">#{r.RequestID} — {r.RequestType}</span>
                          <StatusBadge value={r.Status} />
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">{r.Location}</p>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                          <span>People: <b>{r.PeopleCount}</b> | Priority: <b>{r.Priority}</b></span>
                          <span>{r.TeamName ? `Team: ${r.TeamName}` : 'Assigning Team...'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: MISSING PERSON SEARCH */}
        {activeTab === 'missing' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <Search className="w-5 h-5 text-emerald-500" />
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Missing Person Register Search
                </h3>
                <p className="text-xs text-slate-500">Search officially rescued/sheltered individuals by name across all state disaster centers.</p>
              </div>
            </div>

            <form onSubmit={handleSearchMissing} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter relative's name (e.g. Deshmukh, Nair, Kalita)..."
                className="flex-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                disabled={searchLoading}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors"
              >
                {searchLoading ? 'Searching...' : 'Search'}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="space-y-2 mt-4">
                {searchResults.map((v, i) => (
                  <div key={i} className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">{v.Name} ({v.Age} yrs, {v.Gender})</span>
                      <StatusBadge value={v.RescueStatus} />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Condition: <span className="font-semibold">{v.ConditionStatus}</span> | Disaster: {v.DisasterType} ({v.State})
                    </p>
                    {v.ShelterName && (
                      <p className="text-[11px] text-slate-500 font-medium">
                        Sheltered at: <b>{v.ShelterName}</b> (Phone: {v.ShelterContactPhone || 'N/A'})
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Nearby Shelters Section */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-emerald-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Open Relief Shelters with Available Capacity
              </h3>
            </div>
            <button
              onClick={() => setShelterModalOpen(true)}
              className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline"
            >
              Calculate Nearest via GPS &rarr;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {shelters.slice(0, 4).map((s) => (
              <div key={s.ShelterID} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{s.ShelterName}</span>
                  <StatusBadge value={s.ShelterStatus} />
                </div>
                <p className="text-[11px] text-slate-500">{s.Location}, {s.State}</p>
                <div className="text-[11px] flex justify-between font-semibold pt-1">
                  <span>Occupancy: {s.RecordedOccupancy} / {s.Capacity}</span>
                  <span className="text-emerald-600 font-bold">{s.AvailableSlots} slots free</span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 h-1.5 rounded-full"
                    style={{ width: `${Math.min(100, s.OccupancyPercentage)}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400 truncate pt-1">Phone: {s.ContactPhone || '112'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <NearestShelterModal
        isOpen={shelterModalOpen}
        onClose={() => setShelterModalOpen(false)}
      />
    </div>
  );
}

