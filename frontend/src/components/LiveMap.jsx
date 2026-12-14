import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default Leaflet icon paths in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom custom HTML markers for emergency entities
const createHtmlIcon = (color, label) => L.divIcon({
  className: 'custom-map-pin',
  html: `<div style="background-color: ${color}; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: bold; border: 2px solid white; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);">${label}</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

export default function LiveMap({ mapPoints, height = '450px' }) {
  const center = [20.5937, 78.9629]; // Center of India

  const disasters = mapPoints?.disasters || [];
  const shelters = mapPoints?.shelters || [];
  const teams = mapPoints?.teams || [];

  return (
    <div className="w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm relative z-10" style={{ height }}>
      <MapContainer center={center} zoom={5} scrollWheelZoom={true} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Disaster Zones */}
        {disasters.map((d) => (
          <React.Fragment key={`disaster-${d.id}`}>
            <Circle
              center={[d.lat, d.lng]}
              radius={d.severity === 'critical' ? 35000 : 20000}
              pathOptions={{
                color: d.severity === 'critical' ? '#ef4444' : '#f97316',
                fillColor: d.severity === 'critical' ? '#ef4444' : '#f97316',
                fillOpacity: 0.25,
                weight: 2
              }}
            />
            <Marker position={[d.lat, d.lng]} icon={createHtmlIcon('#dc2626', '⚠️')}>
              <Popup>
                <div className="p-1 font-sans">
                  <div className="flex items-center gap-1.5 font-bold text-red-600 text-sm">
                    <span>{d.type}</span>
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-700">{d.severity}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 mt-1">{d.location}, {d.state}</p>
                  <p className="text-[11px] text-slate-600 mt-1">Status: <span className="font-semibold">{d.status}</span></p>
                </div>
              </Popup>
            </Marker>
          </React.Fragment>
        ))}

        {/* Shelters */}
        {shelters.map((s) => (
          <Marker key={`shelter-${s.id}`} position={[s.lat, s.lng]} icon={createHtmlIcon('#059669', '🏥')}>
            <Popup>
              <div className="p-1 font-sans">
                <p className="font-bold text-emerald-700 text-sm">{s.name}</p>
                <p className="text-xs text-slate-700">{s.location}, {s.state}</p>
                <div className="mt-2 text-xs">
                  <div className="flex justify-between text-[11px] text-slate-600 font-medium">
                    <span>Occupancy: {s.occupancy} / {s.capacity}</span>
                    <span className="font-bold text-emerald-600">{s.available} free</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${s.occupancy >= s.capacity ? 'bg-red-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, (s.occupancy / s.capacity) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Rescue Teams */}
        {teams.map((t) => (
          <Marker key={`team-${t.id}`} position={[t.lat, t.lng]} icon={createHtmlIcon('#2563eb', '🚨')}>
            <Popup>
              <div className="p-1 font-sans">
                <p className="font-bold text-blue-700 text-sm">{t.name}</p>
                <p className="text-xs text-slate-600">Base: {t.base}</p>
                <div className="mt-1 flex items-center gap-1.5 text-xs">
                  <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-semibold">{t.specialization}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${t.status === 'available' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {t.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">Crew Strength: {t.members} personnel</p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Floating Legend */}
      <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-md text-xs flex items-center gap-4 z-[1000]">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-600 inline-block" />
          <span className="font-medium text-slate-700 dark:text-slate-300">Disaster Zone</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" />
          <span className="font-medium text-slate-700 dark:text-slate-300">Relief Shelter</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" />
          <span className="font-medium text-slate-700 dark:text-slate-300">Rescue Team</span>
        </div>
      </div>
    </div>
  );
}

