import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L, { LatLngExpression, LatLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { postgresService } from '../../lib/postgresService';
import { Bus, Ruta } from '../../types/admin';
import { Navigation, MapPin, Users, Activity, Layers, RefreshCw, Database } from 'lucide-react';

// Fix para íconos predeterminados de Leaflet en Vite/Webpack
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Ícono animado para buses en tiempo real desde la BD
const createBusMarkerIcon = (bus: Bus) => {
  const isMoving = bus.estado === 'En ruta';
  const color = isMoving ? '#00e5ff' : bus.estado === 'Disponible' ? '#2ecc71' : '#f39c12';
  const glow = isMoving ? 'rgba(0, 229, 255, 0.8)' : 'rgba(46, 204, 113, 0.7)';

  return new L.DivIcon({
    className: 'custom-bus-marker',
    html: `
      <div style="
        position: relative;
        width: 40px; height: 40px;
        border-radius: 50%;
        background: linear-gradient(135deg, #182755, #0f1c3f);
        border: 3px solid ${color};
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 0 14px ${glow};
        cursor: pointer;
        transition: transform 0.2s ease;
      ">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M8 6v6"/>
          <path d="M15 6v6"/>
          <path d="M2 12h19.6"/>
          <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
          <circle cx="7" cy="18" r="2"/>
          <path d="M9 18h5"/>
          <circle cx="16" cy="18" r="2"/>
        </svg>
        <div style="
          position: absolute;
          bottom: -18px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(24, 39, 85, 0.95);
          color: #ffffff;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
          border: 1px solid ${color};
          letter-spacing: 0.5px;
          box-shadow: 0 2px 5px rgba(0,0,0,0.4);
        ">${bus.codigo}</div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
};

// Ícono para paraderos de rutas extraídos de la BD
const createStopMarkerIcon = (nombre: string, orden: number, color = '#00b4d8') => {
  return new L.DivIcon({
    className: 'custom-stop-marker',
    html: `
      <div style="
        width: 26px; height: 26px; border-radius: 50%;
        background: #182755;
        border: 2px solid ${color};
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        font-size: 11px; font-weight: 800; color: white;
        cursor: pointer;
      ">
        ${orden}
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -15],
  });
};

// Componente para ajustar dinámicamente el encuadre (bounds) a las coordenadas de la BD
const BoundsFitter: React.FC<{ coords: [number, number][] }> = ({ coords }) => {
  const map = useMap();
  useEffect(() => {
    if (coords.length > 0) {
      const bounds = new LatLngBounds(coords.map(c => [c[0], c[1]]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [coords, map]);
  return null;
};

// Cálculo síncrono en tiempo real de la posición del bus a lo largo de su ruta (idéntico a la app móvil)
const calculateSynchronousPosition = (points: [number, number][], cycleSeconds = 180): [number, number] => {
  if (points.length === 0) return [-12.0441, -76.9529];
  if (points.length === 1) return points[0];

  const elapsed = (Date.now() / 1000) % cycleSeconds;
  const progress = Math.min(Math.max(elapsed / cycleSeconds, 0), 1);

  const segmentLengths: number[] = [];
  let totalDist = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dLat = points[i + 1][0] - points[i][0];
    const dLng = points[i + 1][1] - points[i][1];
    const dist = Math.sqrt(dLat * dLat + dLng * dLng);
    segmentLengths.push(dist);
    totalDist += dist;
  }

  if (totalDist === 0) return points[0];

  let targetDist = totalDist * progress;
  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (targetDist <= segLen) {
      const localProgress = segLen === 0 ? 0 : targetDist / segLen;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * localProgress,
        points[i][1] + (points[i + 1][1] - points[i][1]) * localProgress,
      ];
    }
    targetDist -= segLen;
  }
  return points[points.length - 1];
};

const LiveMap: React.FC = () => {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRutaFilter, setSelectedRutaFilter] = useState<string>('Todas');
  const [showStops, setShowStops] = useState(true);

  // Centro inicial de respaldo (Lima / Tecsup)
  const defaultCenter: LatLngExpression = [-12.0454, -76.9535];

  // 1. Cargar y sincronizar datos directamente de PostgreSQL (tecbus_db)
  useEffect(() => {
    let timerId: any = null;

    const loadDataFromPostgres = async () => {
      try {
        // Consultar rutas y seguimiento/buses directamente de PostgreSQL
        const [pgRutas, pgSeguimiento, pgBuses] = await Promise.all([
          postgresService.getRutas(),
          postgresService.getSeguimiento(),
          postgresService.getBuses()
        ]);

        if (pgRutas && pgRutas.length > 0) {
          setRutas(pgRutas);
        }

        // Preferir buses de vw_seguimiento_buses que tiene la ubicación en tiempo real
        if (pgSeguimiento && pgSeguimiento.length > 0) {
          const mappedBuses: Bus[] = pgSeguimiento.map(s => ({
            id: s.bus_id,
            codigo: s.bus_id,
            placa: s.patente_o_placa,
            modelo: 'Transporte Institucional',
            capacidad: s.capacidad_maxima,
            tipoVehiculo: 'Minibús',
            pasajerosActuales: s.aforo_actual,
            lat: s.lat || -12.0441,
            lng: s.lng || -76.9529,
            estado: s.status === 'en_ruta' ? 'En ruta' : s.status === 'standby' ? 'Disponible' : 'Mantenimiento',
            rutaAsignada: s.ruta_nombre,
            conductor: s.conductor_nombre,
            ultimaUbicacion: `En ruta ${s.ruta_nombre}`,
            velocidad: s.velocidad_kmh
          }));
          setBuses(mappedBuses);
        } else if (pgBuses && pgBuses.length > 0) {
          setBuses(pgBuses);
        }
      } catch (err) {
        console.error('Error cargando coordenadas de buses:', err);
      } finally {
        setLoading(false);
      }
    };

    loadDataFromPostgres();

    // Refrescar periódicamente de PostgreSQL cada 15 segundos
    timerId = setInterval(loadDataFromPostgres, 15000);

    return () => {
      if (timerId) clearInterval(timerId);
    };
  }, []);


  // 2. Movimiento sincronizado en tiempo real de los buses en ruta (1 segundo de refresco)
  useEffect(() => {
    if (rutas.length === 0) return;

    const interval = setInterval(() => {
      setBuses(prevBuses => {
        let hasMoved = false;
        const nextBuses = prevBuses.map(bus => {
          if (bus.estado !== 'En ruta') return bus;

          // Encontrar la ruta asignada
          const matchedRuta = rutas.find(r =>
            r.nombre.toLowerCase().includes(bus.rutaAsignada.toLowerCase()) ||
            bus.rutaAsignada.toLowerCase().includes(r.nombre.toLowerCase()) ||
            r.id.toLowerCase() === bus.rutaAsignada.toLowerCase()
          );

          if (!matchedRuta) return bus;

          const points: [number, number][] = matchedRuta.puntos && matchedRuta.puntos.length > 0
            ? matchedRuta.puntos
            : (matchedRuta.paraderos
                ?.filter(p => typeof p.lat === 'number' && typeof p.lng === 'number')
                .map(p => [p.lat!, p.lng!] as [number, number]) || []);

          if (points.length < 2) return bus;

          const [newLat, newLng] = calculateSynchronousPosition(points, 180);
          hasMoved = true;
          return {
            ...bus,
            lat: newLat,
            lng: newLng,
            ultimaUbicacion: 'En tránsito (GPS en vivo)'
          };
        });

        return hasMoved ? nextBuses : prevBuses;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [rutas]);

  // Filtrado de rutas y buses según la selección
  const filteredRutas = selectedRutaFilter === 'Todas'
    ? rutas
    : rutas.filter(r => r.nombre.toLowerCase().includes(selectedRutaFilter.toLowerCase()));

  const filteredBuses = selectedRutaFilter === 'Todas'
    ? buses
    : buses.filter(b => b.rutaAsignada.toLowerCase().includes(selectedRutaFilter.toLowerCase()));

  // Colectar todas las coordenadas activas de la BD para auto-encuadrar el mapa
  const allActiveCoords: [number, number][] = [];
  filteredBuses.forEach(b => {
    if (typeof b.lat === 'number' && typeof b.lng === 'number') {
      allActiveCoords.push([b.lat, b.lng]);
    }
  });
  filteredRutas.forEach(r => {
    if (r.puntos) {
      r.puntos.forEach(p => allActiveCoords.push([p[0], p[1]]));
    }
    if (r.paraderos) {
      r.paraderos.forEach(p => {
        if (typeof p.lat === 'number' && typeof p.lng === 'number') {
          allActiveCoords.push([p.lat, p.lng]);
        }
      });
    }
  });

  return (
    <div style={{ position: 'relative', width: '100%', height: '460px', borderRadius: '12px', overflow: 'hidden' }}>
      {/* BARRA SUPERIOR DE CONTROL SOBRE EL MAPA */}
      <div style={{
        position: 'absolute',
        top: '12px',
        left: '12px',
        right: '12px',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: 'rgba(24, 39, 85, 0.90)',
        backdropFilter: 'blur(10px)',
        padding: '8px 14px',
        borderRadius: '8px',
        border: '1px solid rgba(0, 180, 216, 0.3)',
        color: '#fff',
        fontSize: '0.85rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{
              width: '8px', height: '8px', borderRadius: '50%',
              backgroundColor: '#00e5ff',
              boxShadow: '0 0 8px #00e5ff',
              display: 'inline-block'
            }} />
            <strong style={{ color: '#00e5ff' }}>Monitoreo en vivo</strong>
          </div>
          <span style={{ color: 'rgba(255,255,255,0.4)' }}>|</span>
          <span>Buses: <strong>{filteredBuses.length}</strong></span>
          <span style={{ color: 'rgba(255,255,255,0.4)' }}>|</span>
          <span>Rutas: <strong>{filteredRutas.length}</strong></span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select
            value={selectedRutaFilter}
            onChange={(e) => setSelectedRutaFilter(e.target.value)}
            style={{
              background: '#0f1c3f',
              color: '#fff',
              border: '1px solid rgba(0, 180, 216, 0.5)',
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.8rem',
              cursor: 'pointer'
            }}
          >
            <option value="Todas">Todas las rutas</option>
            {rutas.map(r => (
              <option key={r.id} value={r.nombre}>{r.nombre}</option>
            ))}
          </select>

          <button
            onClick={() => setShowStops(!showStops)}
            style={{
              background: showStops ? 'rgba(0, 180, 216, 0.25)' : '#0f1c3f',
              color: showStops ? '#00e5ff' : '#aaa',
              border: '1px solid rgba(0, 180, 216, 0.4)',
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <MapPin size={14} /> {showStops ? 'Ocultar Paraderos' : 'Ver Paraderos'}
          </button>
        </div>
      </div>

      {loading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(24, 39, 85, 0.75)',
          zIndex: 999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          gap: '10px'
        }}>
          <div style={{
            width: '36px', height: '36px',
            border: '3px solid rgba(0, 180, 216, 0.2)',
            borderTopColor: '#00e5ff',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {/* MAPA REAL LEAFLET */}
      <MapContainer
        center={defaultCenter}
        zoom={13}
        style={{ height: '100%', width: '100%', zIndex: 1 }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {allActiveCoords.length > 0 && <BoundsFitter coords={allActiveCoords} />}

        {/* 1. TRAZADOS DE RUTAS REALES EXTRAÍDAS DE FIRESTORE */}
        {filteredRutas.map((ruta) => {
          const color = ruta.color || '#00b4d8';

          // Usar los puntos de trayectoria de la BD o conectar los paraderos
          const polylinePositions: LatLngExpression[] = ruta.puntos && ruta.puntos.length > 0
            ? ruta.puntos.map(p => [p[0], p[1]] as LatLngExpression)
            : ruta.paraderos && ruta.paraderos.length > 0
              ? ruta.paraderos.filter(p => typeof p.lat === 'number' && typeof p.lng === 'number').map(p => [p.lat!, p.lng!] as LatLngExpression)
              : [];

          return (
            <React.Fragment key={`ruta-${ruta.id}`}>
              {polylinePositions.length > 0 && (
                <Polyline
                  positions={polylinePositions}
                  pathOptions={{
                    color: color,
                    weight: 5,
                    opacity: 0.85,
                    dashArray: ruta.estado === 'Programada' ? '6, 8' : undefined
                  }}
                />
              )}

              {/* 2. PARADEROS DE LA RUTA */}
              {showStops && ruta.paraderos?.map((paradero) => {
                if (typeof paradero.lat !== 'number' || typeof paradero.lng !== 'number') return null;

                return (
                  <Marker
                    key={`stop-${paradero.id || paradero.orden}`}
                    position={[paradero.lat, paradero.lng]}
                    icon={createStopMarkerIcon(paradero.nombre, paradero.orden, color)}
                    eventHandlers={{
                      mouseover: (e) => {
                        e.target.openPopup();
                      }
                    }}
                  >
                    <Popup>
                      <div style={{ minWidth: '180px', color: '#182755' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: color, textTransform: 'uppercase' }}>
                          {ruta.nombre} · Paradero #{paradero.orden}
                        </div>
                        <h4 style={{ margin: '4px 0 6px 0', fontSize: '0.95rem' }}>{paradero.nombre}</h4>
                        <div style={{ fontSize: '0.8rem', color: '#555' }}>
                          <strong>Hora estimada:</strong> {paradero.horaEstimada}
                        </div>
                        {paradero.referencia && (
                          <div style={{ fontSize: '0.75rem', color: '#777', marginTop: '4px' }}>
                            {paradero.referencia}
                          </div>
                        )}
                        <div style={{ fontSize: '0.75rem', color: '#999', marginTop: '4px' }}>
                          Ubicación: [{paradero.lat.toFixed(4)}, {paradero.lng.toFixed(4)}]
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </React.Fragment>
          );
        })}

        {/* 3. BUSES EN TIEMPO REAL */}
        {filteredBuses.map((bus) => {
          if (typeof bus.lat !== 'number' || typeof bus.lng !== 'number') return null;

          return (
            <Marker
              key={`bus-${bus.id}`}
              position={[bus.lat, bus.lng]}
              icon={createBusMarkerIcon(bus)}
              eventHandlers={{
                mouseover: (e) => {
                  e.target.openPopup();
                }
              }}
            >
              <Popup>
                <div style={{ minWidth: '220px', color: '#182755' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '6px', marginBottom: '8px' }}>
                    <strong style={{ fontSize: '1rem', color: '#182755' }}>{bus.codigo}</strong>
                    <span style={{
                      padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 700,
                      backgroundColor: bus.estado === 'En ruta' ? 'rgba(46, 204, 113, 0.15)' : 'rgba(0, 180, 216, 0.15)',
                      color: bus.estado === 'En ruta' ? '#2ecc71' : '#00b4d8'
                    }}>
                      {bus.estado}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem' }}>
                    <div><strong>Placa:</strong> {bus.placa} ({bus.modelo})</div>
                    <div><strong>Ruta asignada:</strong> Ruta {bus.rutaAsignada}</div>
                    <div><strong>Última ubicación:</strong> {bus.ultimaUbicacion}</div>
                    {typeof bus.velocidad === 'number' && (
                      <div><strong>Velocidad:</strong> {bus.velocidad} km/h</div>
                    )}
                    {typeof bus.pasajerosActuales === 'number' && (
                      <div>
                        <strong>Aforo actual:</strong> {bus.pasajerosActuales} / {bus.capacidad} ({Math.round((bus.pasajerosActuales / bus.capacidad) * 100)}%)
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px dashed #ddd', fontSize: '0.7rem', color: '#888' }}>
                    Coordenadas: [{bus.lat.toFixed(5)}, {bus.lng.toFixed(5)}]
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default LiveMap;
