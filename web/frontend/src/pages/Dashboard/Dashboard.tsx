import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AdminLayout from '../../components/layout/AdminLayout';
import StatCard from '../../components/dashboard/StatCard';
import LiveMap from '../../components/dashboard/LiveMap';
import FleetStatus from '../../components/dashboard/FleetStatus';
import OccupancyCard from '../../components/dashboard/OccupancyCard';
import IncidentsCard from '../../components/dashboard/IncidentsCard';
import TripsTable from '../../components/dashboard/TripsTable';
import { StatItem } from '../../data/dashboardData';
import { postgresService } from '../../lib/postgresService';
import { Map, Users } from 'lucide-react';

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<StatItem[]>([
    { id: 'buses', title: 'Buses', value: '0', subtitle: '0 en ruta', type: 'bus' },
    { id: 'rutas', title: 'Rutas', value: '0', subtitle: '0 activas', type: 'trip' },
    { id: 'pasajeros', title: 'Pasajeros', value: '0', subtitle: 'Registrados', type: 'users' },
    { id: 'incidencias', title: 'Incidencias', value: '0', subtitle: 'Pendientes', type: 'alert' }
  ]);
  const [unidadesEnRuta, setUnidadesEnRuta] = useState<number>(0);
  const [tripsFilter, setTripsFilter] = useState<string>('Todos');
  const navigate = useNavigate();

  useEffect(() => {
    const loadRealStats = async () => {
      try {
        const [pgStats, rutas, pasajerosRes] = await Promise.all([
          postgresService.getStats(),
          postgresService.getRutas(),
          postgresService.getPasajeros()
        ]);

        if (pgStats) {
          const totalRutas = rutas.length;
          const rutasActivas = rutas.filter(r => r.activa !== false && (r as any).estado !== 'Inactiva').length;
          const enRuta = pgStats.buses.en_ruta || 0;
          setUnidadesEnRuta(enRuta);

          const totalPasajeros = pasajerosRes?.stats?.total || pasajerosRes?.total || pgStats.usuarios.total || 0;

          setStats([
            { id: 'buses', title: 'Buses', value: String(pgStats.buses.total || 0), subtitle: `${enRuta} en ruta`, type: 'bus' },
            { id: 'rutas', title: 'Rutas', value: String(totalRutas), subtitle: `${rutasActivas} activas`, type: 'trip' },
            { id: 'pasajeros', title: 'Pasajeros', value: String(totalPasajeros), subtitle: 'Registrados en padrón', type: 'users' },
            { id: 'incidencias', title: 'Incidencias', value: String(pgStats.incidencias.abiertas || 0), subtitle: 'Abiertas', type: 'alert' }
          ]);
        }
      } catch (err) {
        console.warn('Error cargando estadísticas del dashboard desde PostgreSQL:', err);
      }
    };

    loadRealStats();
    const interval = setInterval(loadRealStats, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <AdminLayout>
      <div className="dashboard-header">
        <h1 className="dashboard-title">Bienvenido, Administrador</h1>
        <p className="dashboard-subtitle">Supervisión operativa y telemetría en tiempo real de TecBus.</p>
      </div>

      <div className="stats-grid">
        {stats.map((stat, index) => (
          <StatCard key={index} stat={stat} />
        ))}
      </div>

      <div className="middle-row">
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ padding: '20px 20px 0 20px' }}>
            <div className="card-title-group">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Map size={18} color="var(--secondary-cyan)" /> Viajes en tiempo real
              </h3>
              <p className="card-subtitle">Monitoreo GPS activo de rutas institucionales</p>
            </div>
          </div>
          <LiveMap />
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Estado de la Flota</h3>
              <p className="card-subtitle">Distribución operativa en tiempo real</p>
            </div>
          </div>
          <FleetStatus />
        </div>
      </div>

      <div className="bottom-row">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={18} color="var(--secondary-cyan)" /> Aforo actual
              </h3>
              <p className="card-subtitle">Capacidad pasaje monitoreada en tiempo real</p>
            </div>
            <span className="badge badge-light-blue">
              {unidadesEnRuta > 0 ? `${unidadesEnRuta} en ruta` : 'Monitoreo activo'}
            </span>
          </div>
          <OccupancyCard />
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Incidencias recientes</h3>
              <p className="card-subtitle">Reportes de la guardia de transportes</p>
            </div>
            <Link to="/incidencias" className="link-action" style={{ textDecoration: 'none', cursor: 'pointer' }}>
              Ver todas &rarr;
            </Link>
          </div>
          <IncidentsCard />
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div className="card-title-group">
            <h3 className="card-title">Viajes de Hoy</h3>
            <p className="card-subtitle">Registro cronológico y estatus del servicio al turno</p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {(['Todos', 'En ruta', 'Programados', 'Completados'] as const).map((filterOption) => (
              <span
                key={filterOption}
                onClick={() => setTripsFilter(filterOption)}
                className={`badge ${tripsFilter === filterOption ? 'badge-primary' : 'badge-gray'}`}
                style={{ cursor: 'pointer', transition: 'all 0.2s ease', userSelect: 'none' }}
              >
                {filterOption}
              </span>
            ))}
          </div>
        </div>
        <TripsTable filterStatus={tripsFilter} onFilterChange={setTripsFilter} />
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
