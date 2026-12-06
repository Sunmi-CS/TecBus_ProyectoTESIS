import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { showToast } from '../../components/common/Toast';
import { postgresService, PgIncidencia } from '../../lib/postgresService';
import { AlertTriangle, Clock, CheckCircle2, MoreVertical, Eye, RefreshCw, XCircle, Search, Image as ImageIcon } from 'lucide-react';

interface PgIncidenciaStats {
  total: number;
  abiertas: number;
  en_atencion: number;
  resueltas: number;
}

const TIPOS = ['Tráfico', 'Accidente', 'Falla mecánica', 'Emergencia', 'Desvío de ruta', 'Otro'] as const;
const PRIORIDADES = ['high', 'medium', 'low'] as const;

const getPrioLabel = (p: string) => {
  if (p === 'high') return 'Alta';
  if (p === 'medium') return 'Media';
  if (p === 'low') return 'Baja';
  return p;
};

const getEstadoLabel = (e: string) => {
  if (e === 'open') return 'Pendiente';
  if (e === 'in_progress') return 'En atención';
  if (e === 'resolved') return 'Resuelto';
  return e;
};

const Incidencias: React.FC = () => {
  const [incidencias, setIncidencias] = useState<PgIncidencia[]>([]);
  const [stats, setStats] = useState<PgIncidenciaStats>({ total: 0, abiertas: 0, en_atencion: 0, resueltas: 0 });
  const [filterTipo, setFilterTipo] = useState('Todos');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Catálogos
  const [buses, setBuses] = useState<{ id: string; placa: string }[]>([]);
  const [conductores, setConductores] = useState<{ uid: string; nombre: string; bus_id: string | null }[]>([]);

  // Modales
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<PgIncidencia | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Formulario de registro
  const [formData, setFormData] = useState({
    tipo: 'Falla mecánica',
    prioridad: 'high',
    bus_id: '',
    conductor_uid: '',
    descripcion: ''
  });
  const [formError, setFormError] = useState('');

  const fetchIncidencias = async () => {
    try {
      setLoading(true);
      const { data, stats: st } = await postgresService.getIncidenciasWithStats();
      setIncidencias(data);
      setStats(st);
    } catch (err) {
      console.error('Error al cargar incidencias:', err);
      showToast('Error al conectar con la base de datos de incidencias', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchCatalogos = async () => {
    try {
      const [busRes, condRes] = await Promise.all([
        postgresService.getBuses(),
        postgresService.getConductores()
      ]);
      const busList = (busRes || []).map((b: any) => ({ id: b.id, placa: b.placa }));
      setBuses(busList);
      const condList = (condRes || []).map((c: any) => ({ uid: c.uid, nombre: c.nombre, bus_id: c.bus_id }));
      setConductores(condList);
      if (busList.length > 0) setFormData(prev => ({ ...prev, bus_id: busList[0].id }));
      if (condList.length > 0) setFormData(prev => ({ ...prev, conductor_uid: condList[0].uid }));
    } catch (err) {
      console.warn('Error cargando catálogos:', err);
    }
  };

  useEffect(() => {
    fetchIncidencias();
    fetchCatalogos();
  }, []);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formData.descripcion.trim()) {
      setFormError('La descripción es obligatoria.');
      return;
    }
    if (!formData.bus_id) {
      setFormError('Selecciona el bus involucrado.');
      return;
    }
    if (!formData.conductor_uid) {
      setFormError('Selecciona el conductor que reporta.');
      return;
    }

    try {
      setSaving(true);
      const res = await postgresService.crearIncidencia({
        bus_id: formData.bus_id,
        conductor_uid: formData.conductor_uid,
        tipo: formData.tipo,
        prioridad: formData.prioridad,
        descripcion: formData.descripcion.trim()
      });
      if (res) {
        showToast(`Incidencia #${res.id} registrada en PostgreSQL`, 'success');
        setIsRegisterOpen(false);
        setFormData({ tipo: 'Falla mecánica', prioridad: 'high', bus_id: buses[0]?.id || '', conductor_uid: conductores[0]?.uid || '', descripcion: '' });
        await fetchIncidencias();
      } else {
        setFormError('No se pudo registrar la incidencia. Verifica los datos.');
      }
    } catch (err: any) {
      setFormError(err.message || 'Error al conectar con el servidor');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeStatus = async (id: string | number, newEstado: string) => {
    try {
      setSaving(true);
      const result = await postgresService.actualizarEstadoIncidencia(id, newEstado);
      if (!result.ok) {
        showToast(result.error || 'Error al actualizar estado', 'error');
        return;
      }
      showToast(`Incidencia actualizada a "${getEstadoLabel(newEstado)}"`, 'success');
      setSelectedIncident(null);
      setActiveMenuId(null);
      await fetchIncidencias();
    } catch (err: any) {
      showToast(err.message || 'Error de conexión', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return incidencias.filter(inc => {
      const matchTipo = filterTipo === 'Todos' || inc.tipo === filterTipo;
      const matchEstado = filterEstado === 'Todos' ||
        (filterEstado === 'Pendiente' && inc.estado === 'open') ||
        (filterEstado === 'En atención' && inc.estado === 'in_progress') ||
        (filterEstado === 'Resuelto' && inc.estado === 'resolved');
      const q = searchQuery.toLowerCase();
      const matchSearch = !q ||
        String(inc.id).includes(q) ||
        (inc.tipo || '').toLowerCase().includes(q) ||
        (inc.descripcion || '').toLowerCase().includes(q) ||
        (inc.bus_id || '').toLowerCase().includes(q) ||
        (inc.conductor_nombre || '').toLowerCase().includes(q) ||
        (inc.nombre_ruta || '').toLowerCase().includes(q);
      return matchTipo && matchEstado && matchSearch;
    });
  }, [incidencias, filterTipo, filterEstado, searchQuery]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const current = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <AdminLayout>
      <PageHeader
        title="Incidencias"
        subtitle="Registra, supervisa y gestiona eventos operativos desde PostgreSQL."
        buttonLabel="+ Registrar incidencia"
        onButtonClick={() => { setFormError(''); setIsRegisterOpen(true); }}
      />

      {/* INDICADORES EN TIEMPO REAL */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-title">TOTAL REGISTRADAS</span>
          <div className="stat-content">
            <div className="stat-icon"><AlertTriangle size={22} /></div>
            <div>
              <div className="stat-value">{stats.total}</div>
              <div className="stat-subtitle">En la base de datos</div>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-title">PENDIENTES / ABIERTAS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(231,76,60,0.1)', color: 'var(--danger)' }}>
              <Clock size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{stats.abiertas}</div>
              <div className="stat-subtitle">Sin atender</div>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-title">EN ATENCIÓN</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(241,196,15,0.1)', color: '#d4ac0d' }}>
              <RefreshCw size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: '#d4ac0d' }}>{stats.en_atencion}</div>
              <div className="stat-subtitle">En proceso de resolución</div>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-title">RESUELTAS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(46,204,113,0.1)', color: 'var(--success)' }}>
              <CheckCircle2 size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{stats.resueltas}</div>
              <div className="stat-subtitle">Cerradas correctamente</div>
            </div>
          </div>
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="toolbar-card" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
          <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Buscar por ID, tipo, conductor, ruta..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              style={{ width: '100%', padding: '9px 10px 9px 34px', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem' }}
            />
          </div>
          <select className="filter-select" value={filterTipo} onChange={e => { setFilterTipo(e.target.value); setCurrentPage(1); }}>
            <option value="Todos">Tipo: Todos</option>
            {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="filter-select" value={filterEstado} onChange={e => { setFilterEstado(e.target.value); setCurrentPage(1); }}>
            <option value="Todos">Estado: Todos</option>
            <option value="Pendiente">Pendiente</option>
            <option value="En atención">En atención</option>
            <option value="Resuelto">Resuelto</option>
          </select>
        </div>
        <button onClick={fetchIncidencias} className="secondary-btn" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* TABLA */}
      <div className="card" style={{ padding: 0 }}>
        <div className="trips-table-container">
          <table className="trips-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Prioridad</th>
                <th>Tipo</th>
                <th>Descripción</th>
                <th>Bus</th>
                <th>Conductor</th>
                <th>Ruta</th>
                <th>Registrado</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                  <RefreshCw size={20} className="animate-spin" style={{ margin: '0 auto 6px' }} />
                  Cargando incidencias desde PostgreSQL...
                </td></tr>
              ) : current.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                  No se encontraron incidencias con los filtros aplicados.
                </td></tr>
              ) : current.map(inc => (
                <tr key={inc.id}>
                  <td><strong style={{ color: 'var(--primary-blue)' }}>#{inc.id}</strong></td>
                  <td><StatusBadge status={getPrioLabel(inc.prioridad)} /></td>
                  <td><strong>{inc.tipo}</strong></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.83rem', display: 'inline-block', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {inc.descripcion}
                      </span>
                      {(inc.foto_base64 || inc.foto_url) && (
                        <span title="Incluye evidencia fotográfica" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 6px', borderRadius: '10px', background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 600 }}>
                          <ImageIcon size={12} /> Foto
                        </span>
                      )}
                    </div>
                  </td>
                  <td>{inc.bus_id}{inc.bus_placa ? ` (${inc.bus_placa})` : ''}</td>
                  <td>{inc.conductor_nombre || inc.conductor_uid}</td>
                  <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{inc.nombre_ruta || '—'}</td>
                  <td><span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{new Date(inc.creado_en).toLocaleString()}</span></td>
                  <td><StatusBadge status={getEstadoLabel(inc.estado)} /></td>
                  <td style={{ textAlign: 'right', position: 'relative' }}>
                    <button className="action-btn" onClick={() => setActiveMenuId(activeMenuId === String(inc.id) ? null : String(inc.id))}>
                      <MoreVertical size={18} />
                    </button>
                    {activeMenuId === String(inc.id) && (
                      <div style={{ position: 'absolute', right: '15px', top: '40px', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 4px 15px rgba(0,0,0,0.15)', border: '1px solid var(--border-color)', zIndex: 100, minWidth: '180px', padding: '6px 0' }}>
                        <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px' }}
                          onClick={() => { setSelectedIncident(inc); setActiveMenuId(null); }}>
                          <Eye size={15} /> Ver detalle
                        </button>
                        {inc.estado !== 'in_progress' && inc.estado !== 'resolved' && (
                          <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', color: '#d4ac0d' }}
                            onClick={() => handleChangeStatus(inc.id, 'in_progress')}>
                            <RefreshCw size={15} /> Marcar en atención
                          </button>
                        )}
                        {inc.estado !== 'resolved' && (
                          <>
                            <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
                            <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--success)' }}
                              onClick={() => handleChangeStatus(inc.id, 'resolved')}>
                              <CheckCircle2 size={15} /> Cerrar incidencia
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={filtered.length} itemsPerPage={itemsPerPage} onPageChange={setCurrentPage} />
      </div>

      {/* MODAL DETALLE */}
      <Modal
        isOpen={!!selectedIncident}
        onClose={() => setSelectedIncident(null)}
        title={`Incidencia #${selectedIncident?.id}`}
        maxWidth="520px"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setSelectedIncident(null)}>Cerrar</button>
            {selectedIncident?.estado !== 'resolved' && (
              <button className="primary-btn" disabled={saving} style={{ backgroundColor: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px' }}
                onClick={() => handleChangeStatus(selectedIncident!.id, 'resolved')}>
                <CheckCircle2 size={16} /> Cerrar incidencia
              </button>
            )}
          </>
        }
      >
        {selectedIncident && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ color: 'var(--primary-blue)' }}>{selectedIncident.tipo}</h3>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {new Date(selectedIncident.creado_en).toLocaleString()}
                </p>
              </div>
              <StatusBadge status={getEstadoLabel(selectedIncident.estado)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.85rem', backgroundColor: 'var(--bg-light)', padding: '12px', borderRadius: '6px' }}>
              <div><strong>Prioridad:</strong> <StatusBadge status={getPrioLabel(selectedIncident.prioridad)} /></div>
              <div><strong>Bus:</strong> {selectedIncident.bus_id} {selectedIncident.bus_placa ? `(${selectedIncident.bus_placa})` : ''}</div>
              <div><strong>Ruta:</strong> {selectedIncident.nombre_ruta || '—'}</div>
              <div><strong>Conductor:</strong> {selectedIncident.conductor_nombre || selectedIncident.conductor_uid}</div>
            </div>
            <div>
              <strong style={{ fontSize: '0.85rem', color: 'var(--primary-blue)' }}>Descripción:</strong>
              <p style={{ marginTop: '6px', fontSize: '0.85rem', background: '#fafafa', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                {selectedIncident.descripcion}
              </p>
            </div>
            {(selectedIncident.foto_base64 || selectedIncident.foto_url) && (() => {
              const rawImg = (selectedIncident.foto_url || selectedIncident.foto_base64 || '').trim();
              const imgSrc = rawImg.startsWith('http') || rawImg.startsWith('data:image')
                ? rawImg
                : `data:image/jpeg;base64,${rawImg}`;
              return (
                <div>
                  <strong style={{ fontSize: '0.85rem', color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={15} /> Evidencia fotográfica:
                  </strong>
                  <div style={{ marginTop: '8px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)', background: '#f8fafc', textAlign: 'center' }}>
                    <a href={imgSrc} target="_blank" rel="noopener noreferrer" title="Abrir imagen en tamaño completo">
                      <img
                        src={imgSrc}
                        alt={`Evidencia incidencia #${selectedIncident.id}`}
                        style={{ maxWidth: '100%', maxHeight: '280px', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                      />
                    </a>
                  </div>
                </div>
              );
            })()}
            {selectedIncident.estado !== 'resolved' && (
              <div style={{ display: 'flex', gap: '10px' }}>
                {selectedIncident.estado === 'open' && (
                  <button className="secondary-btn" disabled={saving} onClick={() => handleChangeStatus(selectedIncident.id, 'in_progress')}>
                    Marcar en atención
                  </button>
                )}
              </div>
            )}
            {selectedIncident.resuelto_en && (
              <div style={{ fontSize: '0.82rem', color: 'var(--success)', fontWeight: 600 }}>
                Resuelta el: {new Date(selectedIncident.resuelto_en).toLocaleString()}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* MODAL REGISTRAR */}
      <Modal
        isOpen={isRegisterOpen}
        onClose={() => !saving && setIsRegisterOpen(false)}
        title="Registrar Incidencia Operativa"
        footer={
          <>
            <button className="secondary-btn" disabled={saving} onClick={() => setIsRegisterOpen(false)}>Cancelar</button>
            <button className="primary-btn" disabled={saving} onClick={handleRegisterSubmit}>
              {saving ? 'Guardando...' : 'Guardar en PostgreSQL'}
            </button>
          </>
        }
      >
        <form onSubmit={handleRegisterSubmit} className="form-grid">
          {formError && (
            <div style={{ gridColumn: 'span 2', background: '#fee2e2', color: '#991b1b', padding: '10px 14px', borderRadius: '6px', fontSize: '0.85rem' }}>
              {formError}
            </div>
          )}
          <div className="form-group">
            <label>Tipo de Incidencia *</label>
            <select value={formData.tipo} onChange={e => setFormData({ ...formData, tipo: e.target.value })}>
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Prioridad *</label>
            <select value={formData.prioridad} onChange={e => setFormData({ ...formData, prioridad: e.target.value })}>
              <option value="high">Alta</option>
              <option value="medium">Media</option>
              <option value="low">Baja</option>
            </select>
          </div>
          <div className="form-group">
            <label>Bus Involucrado *</label>
            <select value={formData.bus_id} onChange={e => setFormData({ ...formData, bus_id: e.target.value })} required>
              {buses.map(b => <option key={b.id} value={b.id}>{b.id} ({b.placa})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Conductor que Reporta *</label>
            <select value={formData.conductor_uid} onChange={e => setFormData({ ...formData, conductor_uid: e.target.value })} required>
              {conductores.map(c => <option key={c.uid} value={c.uid}>{c.nombre}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label>Descripción detallada *</label>
            <textarea
              required
              rows={3}
              placeholder="Describe lo ocurrido con el mayor detalle posible..."
              value={formData.descripcion}
              onChange={e => setFormData({ ...formData, descripcion: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
};

export default Incidencias;
