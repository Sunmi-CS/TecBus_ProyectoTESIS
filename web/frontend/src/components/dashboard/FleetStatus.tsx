import React, { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { postgresService } from '../../lib/postgresService';
import { Bus } from '../../types/admin';

interface FleetStatusItem {
  name: string;
  value: number;
  color: string;
}

const DEFAULT_FLEET: FleetStatusItem[] = [
  { name: 'En ruta', value: 0, color: '#00e5ff' },
  { name: 'Disponible', value: 0, color: '#2ecc71' },
  { name: 'Mantenimiento', value: 0, color: '#f39c12' },
  { name: 'Fuera de servicio', value: 0, color: '#e74c3c' }
];

const FleetStatus: React.FC = () => {
  const [data, setData] = useState<FleetStatusItem[]>(DEFAULT_FLEET);
  const [totalBuses, setTotalBuses] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadFleetData = async () => {
      try {
        const buses: Bus[] = await postgresService.getBuses();
        if (buses && buses.length > 0) {
          const enRuta = buses.filter(b => b.estado === 'En ruta' || (b as any).status === 'en_ruta').length;
          const disponible = buses.filter(b => b.estado === 'Disponible' || (b as any).status === 'standby').length;
          const mantenimiento = buses.filter(b => b.estado === 'Mantenimiento' || (b as any).status === 'mantenimiento').length;
          const fuera = buses.filter(b => (b as any).status === 'fuera_de_servicio').length;

          const total = buses.length;
          setTotalBuses(total);

          setData([
            { name: 'En ruta', value: enRuta, color: '#00e5ff' },
            { name: 'Disponible', value: disponible, color: '#2ecc71' },
            { name: 'Mantenimiento', value: mantenimiento, color: '#f39c12' },
            { name: 'Fuera de servicio', value: fuera, color: '#e74c3c' }
          ]);
        }
      } catch (err) {
        console.warn('Error cargando estado de la flota desde PostgreSQL:', err);
      } finally {
        setLoading(false);
      }
    };

    loadFleetData();
    const interval = setInterval(loadFleetData, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="fleet-chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data.filter(d => d.value > 0)}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={2}
              dataKey="value"
              stroke="none"
            >
              {data.filter(d => d.value > 0).map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [value, name]}
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}
            />
          </PieChart>
        </ResponsiveContainer>

        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--primary-blue)', lineHeight: 1 }}>
            {totalBuses}
          </div>
          <div style={{ fontSize: '0.65rem', fontWeight: 'bold', color: 'var(--text-muted)', marginTop: '2px' }}>
            BUSES<br />TOTALES
          </div>
        </div>
      </div>

      <div className="fleet-legend">
        {data.map((status, index) => {
          const percentage = totalBuses > 0 ? Math.round((status.value / totalBuses) * 100) : 0;
          return (
            <div key={index} className="legend-item">
              <div className="legend-color">
                <div className="color-dot" style={{ backgroundColor: status.color }}></div>
                {status.name}
              </div>
              <div style={{ display: 'flex', gap: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>{percentage}%</span>
                <span className="legend-value">{status.value}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FleetStatus;
