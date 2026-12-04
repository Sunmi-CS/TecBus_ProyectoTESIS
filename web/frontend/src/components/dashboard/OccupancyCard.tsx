import React, { useEffect, useState } from 'react';
import { postgresService, PgSeguimiento } from '../../lib/postgresService';
import { Bus } from '../../types/admin';

interface OccupancyItem {
  id: string;
  bus: string;
  route: string;
  current: number;
  capacity: number;
  percentage: number;
}

const OccupancyCard: React.FC = () => {
  const [items, setItems] = useState<OccupancyItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadOccupancyData = async () => {
      try {
        const [seguimiento, buses] = await Promise.all([
          postgresService.getSeguimiento(),
          postgresService.getBuses()
        ]);

        let list: OccupancyItem[] = [];

        // 1. Priorizar unidades en seguimiento (telemetría en vivo de vw_seguimiento_buses)
        if (seguimiento && seguimiento.length > 0) {
          list = seguimiento
            .filter(s => s.status === 'en_ruta' || (s.aforo_actual && s.aforo_actual > 0))
            .map(s => {
              const current = Number(s.aforo_actual || 0);
              const capacity = Number(s.capacidad_maxima || 40);
              const percentage = capacity > 0 ? Math.round((current / capacity) * 100) : 0;
              return {
                id: s.bus_id,
                bus: s.patente_o_placa || s.bus_id,
                route: s.ruta_nombre || `Ruta ${s.ruta_id}`,
                current,
                capacity,
                percentage
              };
            });
        }

        // 2. Si no hay suficientes en ruta activa, complementar con buses activos asignados
        if (list.length < 4 && buses && buses.length > 0) {
          const additional = buses
            .filter(b => !list.some(item => item.id === b.id || item.bus === b.codigo))
            .slice(0, 4 - list.length)
            .map(b => {
              const current = Number(b.pasajerosActuales || 0);
              const capacity = Number(b.capacidad || 40);
              const percentage = capacity > 0 ? Math.round((current / capacity) * 100) : 0;
              return {
                id: b.id,
                bus: b.placa || b.codigo,
                route: b.rutaAsignada || 'Ruta Institucional',
                current,
                capacity,
                percentage
              };
            });
          list = [...list, ...additional];
        }

        setItems(list.slice(0, 4));
      } catch (err) {
        console.warn('Error cargando aforo en tiempo real desde PostgreSQL:', err);
      } finally {
        setLoading(false);
      }
    };

    loadOccupancyData();
    const interval = setInterval(loadOccupancyData, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading && items.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Cargando aforo en tiempo real...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div style={{ padding: '25px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        No hay unidades en ruta en este momento.
      </div>
    );
  }

  return (
    <div className="occupancy-list" style={{ marginTop: '15px' }}>
      {items.map((item) => {
        let pctClass = '';
        if (item.percentage >= 90) pctClass = 'danger';
        else if (item.percentage >= 75) pctClass = 'warning';

        return (
          <div key={item.id} className="occupancy-item">
            <div className="occ-header">
              <div className="occ-bus-route">
                <span className="occ-bus">{item.bus}</span>
                <span className="occ-route">{item.route}</span>
              </div>
              <div className="occ-stats">
                <span style={{ color: 'var(--text-muted)' }}>{item.current}/{item.capacity} pax</span>
                <span className={`occ-percentage ${pctClass}`}>{item.percentage}%</span>
              </div>
            </div>
            <div className="progress-bar-bg">
              <div
                className="progress-bar-fill"
                style={{
                  width: `${Math.min(item.percentage, 100)}%`,
                  backgroundColor: pctClass === 'danger' ? 'var(--danger)' : pctClass === 'warning' ? 'var(--warning)' : 'var(--primary-blue)'
                }}
              ></div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default OccupancyCard;
