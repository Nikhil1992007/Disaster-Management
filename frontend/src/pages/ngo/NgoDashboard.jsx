import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  HeartHandshake, Plus, CheckCircle, Database, 
  Sparkles, RefreshCw, Layers, TrendingUp
} from 'lucide-react';

export default function NgoDashboard() {
  const { user, API_BASE, token, loading: authLoading } = useAuth();
  const [donations, setDonations] = useState([]);
  const [disasterNeeds, setDisasterNeeds] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [disasterId, setDisasterId] = useState(1);
  const [donationType, setDonationType] = useState('Rations & Food');
  const [resourceName, setResourceName] = useState('');
  const [quantity, setQuantity] = useState(100);
  const [unit, setUnit] = useState('Kits');
  const [purpose, setPurpose] = useState('');
  const [formMsg, setFormMsg] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (token) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [API_BASE, token, authLoading]);

  const fetchData = () => {
    setLoading(true);
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    Promise.all([
      fetch(`${API_BASE}/ngo/donations`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/ngo/disaster-needs`, { headers }).then(r => r.json())
    ])
      .then(([dtn, needs]) => {
        const safeDonations = Array.isArray(dtn) ? dtn : [];
        const safeNeeds = Array.isArray(needs) ? needs : [];
        setDonations(safeDonations);
        setDisasterNeeds(safeNeeds);
        if (safeNeeds.length > 0) {
          setDisasterId(prev => prev || safeNeeds[0].DisasterID);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setDonations([]);
        setDisasterNeeds([]);
        setLoading(false);
      });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!resourceName || quantity <= 0) return;
    setFormLoading(true);
    setFormMsg('');
    try {
      const res = await fetch(`${API_BASE}/ngo/record-donation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          disaster_id: Number(disasterId),
          donation_type: donationType,
          resource_name: resourceName,
          quantity: Number(quantity),
          unit,
          purpose: purpose || 'General disaster relief supplies distribution'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Donation failed.");
      setFormMsg(`Donation #${data.donation_id} recorded in national relief ledger!`);
      setResourceName('');
      setPurpose('');
      fetchData();
    } catch (err) {
      alert(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <span className="text-xs font-mono uppercase text-purple-600 font-bold">Humanitarian Aid & Relief Desk</span>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {user?.NGOName || user?.Name || 'NGO Relief Partner'}
            </h1>
            <p className="text-xs text-slate-500">
              Registration: <b>{user?.RegistrationNumber || 'NGO-NATIONAL-AUTH'}</b> | Headquarters: <b>{user?.HeadquartersLocation || 'India'}</b>
            </p>
          </div>

          <button onClick={fetchData} className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Relief Partners Highlight Box */}
        <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-900/20 via-indigo-900/10 to-transparent border border-purple-200 dark:border-purple-800/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-500" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-purple-900 dark:text-purple-300">
                Key Relief Partners
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
              Distinguished relief partners who have provided aid contributions across all active disaster theaters.
            </p>
          </div>
          <span className="text-[10px] font-mono px-3 py-1 rounded-full bg-purple-600 text-white font-bold whitespace-nowrap">
            Universal Relief Coverage
          </span>
        </div>

        {/* Record Donation & Disaster Needs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Record Donation Form */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-purple-600" />
                <span>Log Relief Supply Contribution</span>
              </h3>
              <p className="text-xs text-slate-500">Record relief materials and contributions for active disaster zones.</p>
            </div>

            {formMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Target Disaster</label>
                <select
                  value={disasterId}
                  onChange={(e) => setDisasterId(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                >
                  {disasterNeeds.map((d) => (
                    <option key={d.DisasterID} value={d.DisasterID}>
                      {d.DisasterType} — {d.Location} ({d.Severity.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Donation Category</label>
                <select
                  value={donationType}
                  onChange={(e) => setDonationType(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                >
                  <option value="Rations & Food">Rations & Food</option>
                  <option value="Medical Supplies">Medical Supplies</option>
                  <option value="Clean Water">Clean Water</option>
                  <option value="Blankets & Clothing">Blankets & Clothing</option>
                  <option value="Shelter Kits">Shelter Kits</option>
                  <option value="Cash Grant">Cash Grant</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Resource Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 500 Tarpaulin Waterproof Sheets (15x18 ft)"
                  value={resourceName}
                  onChange={(e) => setResourceName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Unit</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="Kits, Boxes, Liters"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Relief Purpose / Delivery Point</label>
                <textarea
                  rows={2}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Immediate distribution at Chiplun Municipal camp"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>

              <button
                type="submit"
                disabled={formLoading}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs tracking-wide shadow-md shadow-purple-600/20 transition-all flex items-center justify-center gap-1.5"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{formLoading ? 'Submitting...' : 'Record Donation in Ledger'}</span>
              </button>
            </form>
          </div>

          {/* Active Disaster Needs View */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-purple-600" />
                <span>Active Disaster Aid Distribution (View: v_active_disasters_summary)</span>
              </h3>
              <p className="text-xs text-slate-500">Live tally of supplies delivered vs casualties across active disaster theaters.</p>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Disaster</th>
                    <th className="py-2.5 px-3">Location</th>
                    <th className="py-2.5 px-3">Severity</th>
                    <th className="py-2.5 px-3">Victims</th>
                    <th className="py-2.5 px-3">Supplies Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-[11px]">
                  {disasterNeeds.map((d) => (
                    <tr key={d.DisasterID} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{d.DisasterType}</td>
                      <td className="py-2.5 px-3">{d.Location}, {d.State}</td>
                      <td className="py-2.5 px-3 font-semibold uppercase text-red-600">{d.Severity}</td>
                      <td className="py-2.5 px-3">{d.TotalVictims}</td>
                      <td className="py-2.5 px-3 font-bold text-emerald-600">{d.TotalAidUnitsReceived} units</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Donation History List */}
            <div className="pt-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">My Recent Recorded Contributions</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {donations.map((dtn) => (
                  <div key={dtn.DonationID} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{dtn.ResourceName}</p>
                      <p className="text-[11px] text-slate-500">For {dtn.DisasterType} ({dtn.DisasterLocation}) • {dtn.DonationDate}</p>
                    </div>
                    <span className="font-bold text-purple-600 px-2 py-1 rounded bg-purple-50 dark:bg-purple-950/60 font-mono text-[11px]">
                      {dtn.Quantity} {dtn.Unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

