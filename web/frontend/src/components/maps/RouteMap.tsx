import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L, { LatLngExpression, LatLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { postgresService, ParaderoFoto } from '../../lib/postgresService';

// Fix para íconos de Leaflet con Vite/Webpack
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Ícono personalizado profesional para paraderos
const createStopIcon = (orden: number, color = '#00b7d8', isSelected = false) => new L.DivIcon({
  className: '',
  html: `<div style="
    width: ${isSelected ? '36px' : '30px'}; height: ${isSelected ? '36px' : '30px'}; border-radius: 50%;
    background: ${isSelected ? '#08B8E8' : '#182B5C'};
    border: ${isSelected ? '3px solid #FFFFFF' : `3px solid ${color}`};
    display: flex; align-items: center; justify-content: center;
    box-shadow: ${isSelected ? '0 0 16px rgba(8, 184, 232, 0.9)' : '0 0 10px rgba(8, 184, 232, 0.4)'};
    font-weight: 700; color: #ffffff; font-size: ${isSelected ? '13px' : '11px'};
    font-family: Inter, sans-serif;
    transition: all 0.2s ease;
  ">${orden}</div>`,
  iconSize: isSelected ? [36, 36] : [30, 30],
  iconAnchor: isSelected ? [18, 18] : [15, 15],
  popupAnchor: [0, -18],
});

// Ícono SVG profesional para el bus activo (sin emojis)
const busIcon = new L.DivIcon({
  className: '',
  html: `<div style="
    width: 38px; height: 38px; border-radius: 50%;
    background: linear-gradient(135deg, #182B5C, #22396F);
    border: 3px solid #08B8E8;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 0 16px rgba(8, 184, 232, 0.6);
    cursor: pointer;
  ">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#08B8E8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 6v6"/>
      <path d="M15 6v6"/>
      <path d="M2 12h19.6"/>
      <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
      <circle cx="7" cy="18" r="2"/>
      <path d="M9 18h5"/>
      <circle cx="16" cy="18" r="2"/>
    </svg>
  </div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
  popupAnchor: [0, -22],
});

export interface ParaderoMap {
  id: string;
  orden: number;
  nombre: string;
  horaEstimada?: string;
  estado?: string;
  lat?: number;
  lng?: number;
  referencia?: string;
  direccion?: string;
}

interface RouteMapProps {
  paraderos: ParaderoMap[];
  rutaNombre?: string;
  busEnRuta?: string;
  puntos?: [number, number][];
  color?: string;
  busCoords?: { lat: number; lng: number };
  onSelectParadero?: (p: ParaderoMap) => void;
  selectedParaderoId?: string | null;
  height?: string;
  onMapClick?: (lat: number, lng: number) => void;
}

// Subcomponente de marcador con carga contextual de imagen en el popup
const StopMarkerWithPhoto: React.FC<{
  p: ParaderoMap;
  rutaNombre?: string;
  color: string;
  onSelectParadero?: (p: ParaderoMap) => void;
  isSelected?: boolean;
}> = ({ p, rutaNombre, color, onSelectParadero, isSelected = false }) => {
  const [photo, setPhoto] = useState<ParaderoFoto | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const handlePopupOpen = async () => {
    if (hasLoaded) return;
    setLoading(true);
    setMessage(null);
    try {
      const resp = await postgresService.getParaderoFoto(p.id);
      if (resp && resp.foto) {
        setPhoto(resp.foto);
      } else {
        setMessage('No hay imágenes disponibles para este paradero');
      }
    } catch {
      setMessage('No se pudo cargar la imagen de referencia');
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  };

  return (
    <Marker
      ref={markerRef}
      position={[p.lat!, p.lng!]}
      icon={createStopIcon(p.orden, color, isSelected)}
      eventHandlers={{
        mouseover: (e) => {
          e.target.openPopup();
        },
        click: () => {
          if (onSelectParadero) onSelectParadero(p);
        }
      }}
    >
      <Popup minWidth={240} maxWidth={280} eventHandlers={{ add: handlePopupOpen }}>
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#182B5C' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {rutaNombre || 'Ruta'} · Paradero #{p.orden}
          </div>
          <strong style={{ display: 'block', margin: '3px 0 5px', fontSize: '0.95rem', color: '#182B5C' }}>
            {p.nombre}
          </strong>

          {/* FOTOGRAFÍA REFERENCIAL DIRECTAMENTE EN EL MAPA */}
          <div style={{
            margin: '8px 0',
            borderRadius: '6px',
            overflow: 'hidden',
            backgroundColor: '#F5F7FA',
            border: '1px solid #E5E7EB',
            minHeight: '120px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative'
          }}>
            {loading ? (
              <div style={{ padding: '16px', textAlign: 'center', color: '#6B7280', fontSize: '0.75rem' }}>
                <div style={{
                  width: '22px', height: '22px', margin: '0 auto 6px',
                  border: '2px solid rgba(8, 184, 232, 0.2)',
                  borderTopColor: '#08B8E8',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
                <span>Cargando imagen...</span>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
              </div>
            ) : photo ? (
              <div style={{ width: '100%' }}>
                <img
                  src={photo.url}
                  alt={`Referencia visual de ${p.nombre}`}
                  style={{
                    width: '100%',
                    height: '130px',
                    objectFit: 'cover',
                    display: 'block'
                  }}
                />
                <div style={{
                  padding: '4px 6px',
                  background: '#F0FDF4',
                  borderTop: '1px solid #BBF7D0',
                  fontSize: '0.68rem',
                  color: '#166534',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <span>Proximidad: {photo.distancia_metros} m</span>
                  <a
                    href={`https://www.mapillary.com/app/?pKey=${photo.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#08B8E8', textDecoration: 'none', fontWeight: 600 }}
                  >
                    Ver externa
                  </a>
                </div>
              </div>
            ) : (
              <div style={{ padding: '12px 8px', textAlign: 'center', color: '#6B7280', fontSize: '0.72rem' }}>
                {message || 'No hay imágenes disponibles para este paradero'}
              </div>
            )}
          </div>

          {p.horaEstimada && (
            <div style={{ color: '#4B5563', fontSize: '0.78rem', marginBottom: '4px' }}>
              Hora estimada: <strong>{p.horaEstimada}</strong>
            </div>
          )}
          {(p.direccion || p.referencia) && (
            <div style={{ fontSize: '0.74rem', color: '#6B7280', marginBottom: '6px' }}>
              {p.direccion || p.referencia}
            </div>
          )}

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '6px',
            paddingTop: '6px',
            borderTop: '1px solid #E5E7EB',
            fontSize: '0.7rem',
            color: '#6B7280'
          }}>
            <span>[{p.lat!.toFixed(4)}, {p.lng!.toFixed(4)}]</span>
            {p.estado && (
              <span style={{
                padding: '1px 6px', borderRadius: '4px',
                backgroundColor: p.estado === 'Completado' ? '#DCFCE7' : '#E0F2FE',
                color: p.estado === 'Completado' ? '#166534' : '#0369A1',
                fontWeight: 600
              }}>
                {p.estado}
              </span>
            )}
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

// Centrador automático del mapa
const AutoBounds: React.FC<{ coords: [number, number][] }> = ({ coords }) => {
  const map = useMap();
  useEffect(() => {
    if (coords.length > 0) {
      const bounds = new LatLngBounds(coords.map(c => [c[0], c[1]]));
      map.fitBounds(bounds, { padding: [35, 35], maxZoom: 15 });
    }
  }, [coords, map]);
  return null;
};

// Centra el mapa suavemente en el paradero seleccionado cuando cambia su posición o selección
const PanToSelectedStop: React.FC<{ selectedStop?: ParaderoMap }> = ({ selectedStop }) => {
  const map = useMap();
  useEffect(() => {
    if (selectedStop && typeof selectedStop.lat === 'number' && typeof selectedStop.lng === 'number') {
      map.setView([selectedStop.lat, selectedStop.lng], Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [selectedStop?.id, selectedStop?.lat, selectedStop?.lng, map]);
  return null;
};

const MapClickHandler: React.FC<{ onMapClick?: (lat: number, lng: number) => void }> = ({ onMapClick }) => {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
};

const LIMA_CENTER: [number, number] = [-12.0454, -76.9535];

const RouteMap: React.FC<RouteMapProps> = ({
  paraderos,
  rutaNombre,
  busEnRuta,
  puntos,
  color = '#00b7d8',
  busCoords,
  onSelectParadero,
  selectedParaderoId,
  height,
  onMapClick,
}) => {
  if ((!paraderos || paraderos.length === 0) && !onMapClick) {
    return (
      <div style={{
        height: height || '350px', background: '#182B5C', borderRadius: '10px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#08B8E8', fontFamily: 'Inter, sans-serif'
      }}>
        Sin paraderos definidos para esta ruta
      </div>
    );
  }

  const validStops = (paraderos || []).filter(p => typeof p.lat === 'number' && typeof p.lng === 'number');
  const stopCoords: [number, number][] = validStops.map(p => [p.lat!, p.lng!]);

  const polylineCoords: LatLngExpression[] = (puntos && puntos.length > 0)
    ? puntos.map(p => [p[0], p[1]] as LatLngExpression)
    : stopCoords.map(c => [c[0], c[1]] as LatLngExpression);

  const allCoordsForBounds: [number, number][] = [
    ...(puntos || []),
    ...stopCoords,
  ];

  const activeBusPosition: [number, number] | null = busCoords
    ? [busCoords.lat, busCoords.lng]
    : stopCoords.length > 1
      ? stopCoords[Math.floor(stopCoords.length / 2)]
      : stopCoords[0] || null;

  if (activeBusPosition) {
    allCoordsForBounds.push(activeBusPosition);
  }

  const center = stopCoords[0] || LIMA_CENTER;

  return (
    <div style={{ height: height || '380px', borderRadius: '10px', overflow: 'hidden', position: 'relative' }}>
      <MapContainer
        center={center}
        zoom={13}
        style={{ height: '100%', width: '100%', zIndex: 1 }}
        zoomControl={true}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

        {selectedParaderoId ? (
          <PanToSelectedStop selectedStop={validStops.find(p => p.id === selectedParaderoId)} />
        ) : (
          allCoordsForBounds.length > 0 && <AutoBounds coords={allCoordsForBounds} />
        )}

        {polylineCoords.length > 1 && (
          <Polyline
            positions={polylineCoords}
            pathOptions={{
              color: color,
              weight: 5,
              opacity: 0.85,
            }}
          />
        )}

        {/* Marcadores con fotografía referencial directa en popup */}
        {validStops.map((p) => (
          <StopMarkerWithPhoto
            key={p.id}
            p={p}
            rutaNombre={rutaNombre}
            color={color}
            onSelectParadero={onSelectParadero}
            isSelected={selectedParaderoId === p.id}
          />
        ))}

        {/* Marcador del bus en ruta sin emojis */}
        {busEnRuta && activeBusPosition && (
          <Marker
            position={activeBusPosition}
            icon={busIcon}
            eventHandlers={{
              mouseover: (e) => {
                e.target.openPopup();
              }
            }}
          >
            <Popup>
              <div style={{ fontFamily: 'Inter, sans-serif', minWidth: '160px', color: '#182B5C' }}>
                <strong style={{ color: '#08B8E8', fontSize: '0.95rem' }}>{busEnRuta}</strong>
                <div style={{ fontSize: '0.8rem', color: '#4B5563', margin: '4px 0' }}>
                  En recorrido por {rutaNombre || 'Ruta'}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>
                  Transmisión GPS activa
                </div>
                <div style={{ fontSize: '0.7rem', color: '#6B7280', marginTop: '4px' }}>
                  [{activeBusPosition[0].toFixed(4)}, {activeBusPosition[1].toFixed(4)}]
                </div>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
};

export default RouteMap;
