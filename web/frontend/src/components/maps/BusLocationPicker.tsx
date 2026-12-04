import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Search, MapPin, Loader2 } from 'lucide-react';

interface BusLocationPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number, label?: string) => void;
}

const pinIcon = L.divIcon({
  className: 'bus-picker-pin',
  html: `<div style="width:26px;height:26px;border-radius:50%;background:#182B5C;border:3px solid #00B4D8;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const MapRecenter = ({ lat, lng }: { lat: number; lng: number }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: true });
    setTimeout(() => map.invalidateSize(), 120);
  }, [lat, lng, map]);
  return null;
};

const MapClickHandler = ({ onPick }: { onPick: (lat: number, lng: number) => void }) => {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
};

const BusLocationPicker: React.FC<BusLocationPickerProps> = ({ lat, lng, onChange }) => {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);

  const safeLat = Number.isFinite(lat) && lat !== 0 ? lat : -12.0441;
  const safeLng = Number.isFinite(lng) && lng !== 0 ? lng : -76.9529;

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&countrycodes=pe&limit=5&q=${encodeURIComponent(q)}`,
        { headers: { 'Accept-Language': 'es' } }
      );
      if (res.ok) {
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      }
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--primary-blue)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <MapPin size={14} /> Selecciona ubicación en el mapa (haz clic) o busca una dirección
        </span>
        <button
          type="button"
          onClick={() => onChange(-12.0441, -76.9529, 'Campus TECSUP')}
          style={{
            fontSize: '0.73rem',
            padding: '4px 8px',
            borderRadius: '6px',
            border: '1px solid #CBD5E1',
            background: '#F8FAFC',
            color: '#182B5C',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Campus TECSUP
        </button>
      </div>

      {/* Buscador de dirección */}
      <div style={{ position: 'relative', display: 'flex', gap: '6px' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search
            size={14}
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}
          />
          <input
            type="text"
            placeholder="Buscar lugar o avenida (ej. MegaPlaza, Puente Nuevo, TECSUP)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            style={{
              width: '100%',
              padding: '7px 10px 7px 30px',
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
              fontSize: '0.82rem',
            }}
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching}
          className="secondary-btn"
          style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
        >
          {searching ? <Loader2 size={14} className="spin" /> : <Search size={14} />}
          <span>Buscar</span>
        </button>
      </div>

      {results.length > 0 && (
        <div
          style={{
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            background: '#FFFFFF',
            maxHeight: '130px',
            overflowY: 'auto',
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          }}
        >
          {results.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                const pickedLat = Number(parseFloat(item.lat).toFixed(6));
                const pickedLng = Number(parseFloat(item.lon).toFixed(6));
                const shortName = item.display_name.split(',').slice(0, 2).join(', ');
                onChange(pickedLat, pickedLng, shortName);
                setResults([]);
              }}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '7px 10px',
                borderBottom: '1px solid #F1F5F9',
                background: '#FFFFFF',
                fontSize: '0.78rem',
                color: '#1E293B',
                cursor: 'pointer',
              }}
            >
              {item.display_name}
            </button>
          ))}
        </div>
      )}

      {/* Mapa interactivo */}
      <div style={{ height: '210px', width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #CBD5E1' }}>
        <MapContainer
          center={[safeLat, safeLng]}
          zoom={14}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapRecenter lat={safeLat} lng={safeLng} />
          <MapClickHandler onPick={(newLat, newLng) => onChange(newLat, newLng)} />
          <Marker position={[safeLat, safeLng]} icon={pinIcon} />
        </MapContainer>
      </div>
    </div>
  );
};

export default BusLocationPicker;
