import React, { useEffect, useState } from 'react';
import { Clock, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { postgresService, PgIncidencia } from '../../lib/postgresService';

const formatIncidentTime = (dateStr: string): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const now = new Date();
  const diffMinutes = Math.floor((now.getTime() - d.getTime()) / 60000);

  if (diffMinutes < 1) return 'Hace un momento';
  if (diffMinutes < 60) return `Hace ${diffMinutes} min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Hace ${diffDays} d`;
};

const IncidentsCard: React.FC = () => {
  const [incidencias, setIncidencias] = useState<PgIncidencia[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadIncidencias = async () => {
      try {
        const list = await postgresService.getIncidencias();
        if (Array.isArray(list)) {
          setIncidencias(list.slice(0, 4));
        }
      } catch (err) {
        console.warn('Error cargando incidencias en Dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    loadIncidencias();
    const interval = setInterval(loadIncidencias, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading && incidencias.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Cargando reportes de incidencias...
      </div>
    );
  }

  if (incidencias.length === 0) {
    return (
      <div style={{ padding: '25px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        <CheckCircle size={24} color="#2ecc71" style={{ margin: '0 auto 8px auto', display: 'block' }} />
        Sin incidencias activas en este momento.
      </div>
    );
  }

  return (
    <div className="incidents-list" style={{ marginTop: '15px' }}>
      {incidencias.map((inc) => {
        const isOpen = inc.estado === 'open' || inc.estado === 'abierta';
        const isResolved = inc.estado === 'resolved' || inc.estado === 'resuelta';
        const badgeClass = isOpen ? 'badge-danger' : isResolved ? 'badge-success' : 'badge-light-blue';
        const statusLabel = isOpen ? 'Abierta' : isResolved ? 'Resuelta' : 'En proceso';

        return (
          <div key={inc.id} className="incident-item">
            <div className="incident-icon" style={{ backgroundColor: isOpen ? 'rgba(231, 76, 60, 0.15)' : 'rgba(0, 229, 255, 0.15)' }}>
              {isOpen ? <AlertTriangle size={18} color="#e74c3c" /> : <Clock size={18} color="#00e5ff" />}
            </div>
            <div className="incident-content">
              <div className="incident-title">{inc.tipo || 'Incidencia operativa'}</div>
              <div className="incident-target">
                {inc.bus_placa ? `Bus ${inc.bus_placa}` : inc.bus_id ? `Unidad ${inc.bus_id}` : ''}
                {inc.nombre_ruta ? ` • ${inc.nombre_ruta}` : ''}
                {inc.conductor_nombre ? ` (${inc.conductor_nombre})` : ''}
              </div>
              <div className="incident-time">{formatIncidentTime(inc.creado_en)}</div>
            </div>
            <div>
              <span className={`badge ${badgeClass}`} style={{ fontSize: '0.65rem' }}>
                {statusLabel}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default IncidentsCard;
