import React, { useEffect, useState, useMemo } from 'react';
import { MoreVertical, CheckCircle2, Navigation, Clock, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { postgresService, PgViaje } from '../../lib/postgresService';

interface TripsTableProps {
  filterStatus?: string;
  onFilterChange?: (status: string) => void;
}

const TripsTable: React.FC<TripsTableProps> = ({ filterStatus = 'Todos', onFilterChange }) => {
  const [viajes, setViajes] = useState<PgViaje[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [internalFilter, setInternalFilter] = useState<string>('Todos');
  const navigate = useNavigate();

  const currentFilter = onFilterChange ? filterStatus : internalFilter;

  useEffect(() => {
    const loadTodayTrips = async () => {
      try {
        const res = await postgresService.getViajes({ fecha: 'hoy', limit: 50 });
        if (res && Array.isArray(res.data)) {
          setViajes(res.data);
        }
      } catch (err) {
        console.warn('Error cargando viajes de hoy en Dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    loadTodayTrips();
    const interval = setInterval(loadTodayTrips, 15000);
    return () => clearInterval(interval);
  }, []);

  const filteredTrips = useMemo(() => {
    if (currentFilter === 'Todos' || !currentFilter) return viajes;
    if (currentFilter === 'En ruta') return viajes.filter(v => v.estado === 'en_ruta');
    if (currentFilter === 'Programados') return viajes.filter(v => v.estado === 'programado');
    if (currentFilter === 'Completados') return viajes.filter(v => v.estado === 'finalizado');
    return viajes;
  }, [viajes, currentFilter]);

  const renderStatus = (estado: string) => {
    switch (estado) {
      case 'finalizado':
        return (
          <span className="badge badge-success">
            <CheckCircle2 size={12} style={{ marginRight: '4px' }} /> Completado
          </span>
        );
      case 'en_ruta':
        return (
          <span className="badge badge-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Navigation size={12} className="animate-pulse" /> En ruta
          </span>
        );
      case 'programado':
        return (
          <span className="badge badge-gray">
            <Clock size={12} style={{ marginRight: '4px' }} /> Programado
          </span>
        );
      case 'cancelado':
        return (
          <span className="badge badge-danger">
            <AlertCircle size={12} style={{ marginRight: '4px' }} /> Cancelado
          </span>
        );
      default:
        return <span className="badge badge-gray">{estado}</span>;
    }
  };

  const formatHora = (h: string) => {
    if (!h) return '--:--';
    return h.slice(0, 5);
  };

  if (loading && viajes.length === 0) {
    return (
      <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Cargando servicios de hoy desde PostgreSQL...
      </div>
    );
  }

  if (viajes.length === 0) {
    return (
      <div style={{ padding: '35px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        No hay servicios registrados para la jornada de hoy.
      </div>
    );
  }

  return (
    <div className="trips-table-container" style={{ marginTop: '15px' }}>
      <table className="trips-table">
        <thead>
          <tr>
            <th>Hora</th>
            <th>Ruta</th>
            <th>Bus</th>
            <th>Conductor</th>
            <th>Aforo</th>
            <th>Estado</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          {filteredTrips.map((trip) => {
            const currentAforo = trip.aforo_actual || 0;
            const capMax = trip.capacidad_maxima || 40;
            const pct = capMax > 0 ? Math.round((currentAforo / capMax) * 100) : 0;

            return (
              <tr key={trip.id}>
                <td style={{ fontWeight: '600' }}>{formatHora(trip.hora_salida)}</td>
                <td>
                  <span className="route-dot" style={{ backgroundColor: trip.estado === 'en_ruta' ? '#00e5ff' : '#2ecc71' }}></span>
                  {trip.ruta_nombre || `Ruta ${trip.ruta_id}`}
                </td>
                <td style={{ fontWeight: '600', color: 'var(--primary-blue)' }}>
                  {trip.bus_placa || trip.bus_id}
                </td>
                <td>{trip.conductor_nombre || 'Sin asignar'}</td>
                <td>
                  <span style={{ fontWeight: '500' }}>{currentAforo}/{capMax}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginLeft: '6px' }}>({pct}%)</span>
                </td>
                <td>{renderStatus(trip.estado)}</td>
                <td>
                  <button
                    className="action-btn"
                    title="Ver detalles en módulo Viajes"
                    onClick={() => navigate('/viajes')}
                    style={{ cursor: 'pointer' }}
                  >
                    <MoreVertical size={18} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default TripsTable;
