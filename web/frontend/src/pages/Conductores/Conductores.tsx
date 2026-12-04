import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { showToast } from '../../components/common/Toast';
import { postgresService, PgConductor } from '../../lib/postgresService';
import { Ruta, Bus as BusType } from '../../types/admin';
import {
  Search, Contact, CheckCircle2, Navigation, AlertCircle, MoreVertical,
  Eye, Edit3, Route, Trash2, Phone, Mail, Award, Bus, Clock, ShieldCheck,
  RefreshCw, Check, X, Calendar
} from 'lucide-react';

const LICENCIAS_DISPONIBLES = ['A-IIa', 'A-IIb', 'A-IIIa', 'A-IIIb', 'A-IIIc'];

interface ConductorFormData {
  uid: string;
  nombre: string;
  email: string;
  telefono: string;
  licencia: string;
  ruta_id: string;
  bus_id: string;
  activo: boolean;
}

const defaultFormData = (suggestedUid = ''): ConductorFormData => ({
  uid: suggestedUid,
  nombre: '',
  email: '',
  telefono: '',
  licencia: 'A-IIIa',
  ruta_id: '',
  bus_id: '',
  activo: true,
});

const Conductores = () => {
  const [conductores, setConductores] = useState<PgConductor[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [buses, setBuses] = useState<BusType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filtros y bÃºsqueda
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [filterLicencia, setFilterLicencia] = useState('Todas');
  const [filterRuta, setFilterRuta] = useState('Todas');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modales
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [editingConductor, setEditingConductor] = useState<PgConductor | null>(null);
  const [detailConductor, setDetailConductor] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [routeTarget, setRouteTarget] = useState<PgConductor | null>(null);
  const [routeSelection, setRouteSelection] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<PgConductor | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Formularios
  const [formData, setFormData] = useState<ConductorFormData>(defaultFormData());
  const [formError, setFormError] = useState<string>('');

  // â”€â”€ Carga inicial desde PostgreSQL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const fetchData = async () => {
    setLoading(true);
    try {
      const [conductoresData, rutasData, busesData] = await Promise.all([
        postgresService.getConductores(),
        postgresService.getRutas(),
        postgresService.getBuses(),
      ]);
      setConductores(conductoresData);
      setRutas(rutasData);
      setBuses(busesData);
    } catch (err: any) {
      console.error('Error al cargar datos de conductores:', err);
      showToast('Error al conectar con la base de datos de conductores', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // â”€â”€ KPIs / Contadores reales â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const counts = useMemo(() => {
    const total = conductores.length;
    const available = conductores.filter(c => c.estado === 'Disponible').length;
    const serving = conductores.filter(c => c.estado === 'En servicio').length;
    const unavailable = conductores.filter(c => c.estado === 'No disponible').length;
    return { total, available, serving, unavailable };
  }, [conductores]);

  // â”€â”€ Filtros y paginaciÃ³n â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const filtered = useMemo(() => {
    return conductores.filter(c => {
      const term = searchTerm.trim().toLowerCase();
      const matchSearch =
        !term ||
        c.nombre.toLowerCase().includes(term) ||
        c.email.toLowerCase().includes(term) ||
        c.uid.toLowerCase().includes(term) ||
        c.licencia.toLowerCase().includes(term) ||
        (c.bus_placa && c.bus_placa.toLowerCase().includes(term));

      const matchEstado = filterEstado === 'Todos' || c.estado === filterEstado;
      const matchLicencia = filterLicencia === 'Todas' || c.licencia === filterLicencia;
      const matchRuta =
        filterRuta === 'Todas' ||
        (filterRuta === 'Sin asignar' && !c.ruta_id) ||
        c.ruta_id === filterRuta;

      return matchSearch && matchEstado && matchLicencia && matchRuta;
    });
  }, [conductores, searchTerm, filterEstado, filterLicencia, filterRuta]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const currentConductores = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // â”€â”€ Helper para generar UID sugerido â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const getSuggestedUid = () => {
    const existingNums = conductores
      .map(c => {
        const match = c.uid.match(/(\d+)$/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => !isNaN(n));
    const next = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
    return `COND-${next.toString().padStart(3, '0')}`;
  };

  // â”€â”€ C: Registrar Conductor â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openRegister = () => {
    setFormData(defaultFormData(getSuggestedUid()));
    setFormError('');
    setIsRegisterOpen(true);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const nombre = formData.nombre.trim();
    const email = formData.email.trim().toLowerCase();
    const uid = formData.uid.trim();

    if (!nombre || nombre.length < 3) {
      setFormError('El nombre completo debe tener al menos 3 caracteres.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setFormError('Ingresa un correo electrÃ³nico vÃ¡lido (ej. conductor@tecsup.edu.pe).');
      return;
    }
    if (!uid) {
      setFormError('El identificador/cÃ³digo es obligatorio.');
      return;
    }

    setSaving(true);
    try {
      const res = await postgresService.createConductor({
        uid,
        nombre,
        email,
        telefono: formData.telefono.trim(),
        licencia: formData.licencia,
        ruta_id: formData.ruta_id || null,
        bus_id: formData.bus_id || null,
      });

      if (res.ok) {
        showToast(`Conductor "${nombre}" registrado. Se ha enviado una invitación por correo.`, 'success');
        setIsRegisterOpen(false);
        await fetchData();
      } else {
        setFormError(res.error || 'Error al registrar conductor en PostgreSQL');
        showToast(res.error || 'Error al registrar conductor', 'error');
      }
    } catch (err: any) {
      setFormError(err.message || 'Error de conexiÃ³n con el servidor');
      showToast(err.message || 'Error de conexiÃ³n', 'error');
    } finally {
      setSaving(false);
    }
  };

  // â”€â”€ U: Editar Conductor â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openEdit = (conductor: PgConductor) => {
    setEditingConductor(conductor);
    setFormData({
      uid: conductor.uid,
      nombre: conductor.nombre,
      email: conductor.email,
      telefono: conductor.telefono || '',
      licencia: conductor.licencia || 'A-IIIa',
      ruta_id: conductor.ruta_id || '',
      bus_id: conductor.bus_id || '',
      activo: conductor.activo !== false,
    });
    setFormError('');
    setActiveMenuId(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConductor) return;
    setFormError('');

    const nombre = formData.nombre.trim();
    const email = formData.email.trim().toLowerCase();

    if (!nombre || nombre.length < 3) {
      setFormError('El nombre completo debe tener al menos 3 caracteres.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setFormError('Ingresa un correo electrÃ³nico vÃ¡lido.');
      return;
    }

    setSaving(true);
    try {
      const res = await postgresService.updateConductor(editingConductor.uid, {
        nombre,
        email,
        telefono: formData.telefono.trim(),
        licencia: formData.licencia,
        ruta_id: formData.ruta_id || null,
        bus_id: formData.bus_id !== undefined ? formData.bus_id : null,
        activo: formData.activo,
      });

      if (res.ok) {
        showToast(`Conductor "${nombre}" actualizado correctamente`, 'success');
        setEditingConductor(null);
        await fetchData();
      } else {
        setFormError(res.error || 'Error al actualizar conductor');
        showToast(res.error || 'Error al actualizar conductor', 'error');
      }
    } catch (err: any) {
      setFormError(err.message || 'Error de conexiÃ³n');
      showToast(err.message || 'Error de conexiÃ³n', 'error');
    } finally {
      setSaving(false);
    }
  };

  // â”€â”€ D: Eliminar o Desactivar Conductor â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await postgresService.deleteConductor(deleteTarget.uid);
      if (res.ok) {
        showToast(res.message || 'OperaciÃ³n completada en PostgreSQL', 'success');
        setDeleteTarget(null);
        setActiveMenuId(null);
        await fetchData();
      } else {
        showToast(res.error || 'No se pudo procesar la eliminaciÃ³n', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al eliminar conductor', 'error');
    } finally {
      setSaving(false);
    }
  };

  // â”€â”€ AsignaciÃ³n de Ruta (Modal Funcional â€” Requisito SecciÃ³n 3) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openRouteModal = (conductor: PgConductor) => {
    setRouteTarget(conductor);
    setRouteSelection(conductor.ruta_id || '');
    setActiveMenuId(null);
  };

  const handleSaveRouteAssignment = async () => {
    if (!routeTarget) return;
    setSaving(true);
    try {
      const targetRutaId = routeSelection ? routeSelection.trim() : null;
      const res = await postgresService.asignarRutaConductor(routeTarget.uid, targetRutaId);

      if (res.ok) {
        showToast(res.message || 'AsignaciÃ³n de ruta actualizada en PostgreSQL', 'success');
        setRouteTarget(null);
        await fetchData();
      } else {
        showToast(res.error || 'Error al asignar ruta', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al asignar ruta', 'error');
    } finally {
      setSaving(false);
    }
  };

  // â”€â”€ Detalle / Ficha completa de Conductor â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openDetail = async (conductor: PgConductor) => {
    setActiveMenuId(null);
    setDetailConductor(null);
    setLoadingDetail(true);
    try {
      const detail = await postgresService.getConductor(conductor.uid);
      if (detail?.data) {
        setDetailConductor(detail.data);
      } else {
        setDetailConductor(conductor);
      }
    } catch {
      setDetailConductor(conductor);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Conductores"
        subtitle="GestiÃ³n del personal de transporte institucional y asignaciÃ³n de rutas."
        buttonLabel="+ Registrar conductor"
        onButtonClick={openRegister}
      />

      {/* KPIS REALES DE POSTGRESQL */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-title">CONDUCTORES REGISTRADOS</span>
          <div className="stat-content">
            <div className="stat-icon"><Contact size={22} /></div>
            <div>
              <div className="stat-value">{counts.total}</div>
              <div className="stat-subtitle">Plantilla en PostgreSQL</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">DISPONIBLES</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 180, 216, 0.1)', color: 'var(--secondary-cyan)' }}>
              <CheckCircle2 size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--secondary-cyan)' }}>{counts.available}</div>
              <div className="stat-subtitle">Listos para asignaciÃ³n</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">EN SERVICIO</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(46, 204, 113, 0.1)', color: 'var(--success)' }}>
              <Navigation size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{counts.serving}</div>
              <div className="stat-subtitle">En viaje o turno activo</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">NO DISPONIBLES</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(231, 76, 60, 0.1)', color: 'var(--danger)' }}>
              <AlertCircle size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{counts.unavailable}</div>
              <div className="stat-subtitle">Inactivos o bus en taller</div>
            </div>
          </div>
        </div>
      </div>

      {/* BARRA DE HERRAMIENTAS / FILTROS */}
      <div className="toolbar-card">
        <div className="toolbar-left">
          <div className="search-box">
            <Search size={18} className="search-box-icon" />
            <input
              type="text"
              placeholder="Buscar por nombre, correo, UID o licencia..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            />
          </div>

          <select
            className="filter-select"
            value={filterEstado}
            onChange={(e) => { setFilterEstado(e.target.value); setCurrentPage(1); }}
          >
            <option value="Todos">Estado: Todos</option>
            <option value="En servicio">En servicio</option>
            <option value="Disponible">Disponible</option>
            <option value="No disponible">No disponible</option>
          </select>

          <select
            className="filter-select"
            value={filterLicencia}
            onChange={(e) => { setFilterLicencia(e.target.value); setCurrentPage(1); }}
          >
            <option value="Todas">Licencia: Todas</option>
            {LICENCIAS_DISPONIBLES.map(l => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={filterRuta}
            onChange={(e) => { setFilterRuta(e.target.value); setCurrentPage(1); }}
          >
            <option value="Todas">Ruta: Todas</option>
            <option value="Sin asignar">Sin asignar</option>
            {rutas.map(r => (
              <option key={r.id} value={r.id}>
                {r.id} - {r.nombre}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={fetchData}
            title="Recargar datos desde PostgreSQL"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>
      </div>

      {/* TABLA PRINCIPAL DE CONDUCTORES */}
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: '50px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ width: '28px', height: '28px', margin: '0 auto 10px', border: '3px solid rgba(0,180,216,0.2)', borderTopColor: 'var(--secondary-cyan)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            <p style={{ fontSize: '0.88rem' }}>Cargando conductores desde PostgreSQL...</p>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        ) : (
          <div className="trips-table-container">
            <table className="trips-table">
              <thead>
                <tr>
                  <th>Conductor</th>
                  <th>Identificador</th>
                  <th>Licencia</th>
                  <th>Bus asignado</th>
                  <th>Ruta asignada</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {currentConductores.map((c) => (
                  <tr key={c.uid}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {c.foto_url ? (
                          <img
                            src={c.foto_url}
                            alt={c.nombre}
                            style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div className="avatar" style={{ backgroundColor: 'var(--primary-blue)', color: 'white', fontWeight: 700 }}>
                            {c.nombre.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <strong>{c.nombre}</strong>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#64748b', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                        {c.uid}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-light-blue">{c.licencia || 'A-IIIa'}</span>
                    </td>
                    <td>
                      {c.bus_id ? (
                        <div>
                          <strong style={{ color: 'var(--primary-blue)', fontSize: '0.85rem' }}>{c.bus_id}</strong>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Placa: {c.bus_placa || 'N/A'}</div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem', fontStyle: 'italic' }}>Sin asignar</span>
                      )}
                    </td>
                    <td>
                      {c.ruta_id ? (
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span className="route-dot" />
                            <strong style={{ fontSize: '0.82rem', color: 'var(--primary-blue)' }}>{c.ruta_id}</strong>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {c.ruta_nombre}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem', fontStyle: 'italic' }}>Sin asignar</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={c.estado} />
                    </td>
                    <td style={{ textAlign: 'right', position: 'relative' }}>
                      <button
                        className="action-btn"
                        aria-label={`Acciones de ${c.nombre}`}
                        onClick={() => setActiveMenuId(activeMenuId === c.uid ? null : c.uid)}
                      >
                        <MoreVertical size={18} />
                      </button>

                      {activeMenuId === c.uid && (
                        <div style={{
                          position: 'absolute',
                          right: '15px',
                          top: '40px',
                          backgroundColor: 'white',
                          borderRadius: '8px',
                          boxShadow: '0 4px 15px rgba(0,0,0,0.15)',
                          border: '1px solid var(--border-color)',
                          zIndex: 100,
                          minWidth: '180px',
                          textAlign: 'left',
                          padding: '6px 0',
                        }}>
                          <button
                            style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => openDetail(c)}
                          >
                            <Eye size={15} color="var(--primary-blue)" /> Ver perfil
                          </button>
                          <button
                            style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => openEdit(c)}
                          >
                            <Edit3 size={15} color="var(--secondary-cyan)" /> Editar
                          </button>
                          <button
                            style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => openRouteModal(c)}
                          >
                            <Route size={15} color="#f39c12" /> Asignar ruta
                          </button>
                          <button
                            style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)' }}
                            onClick={() => { setDeleteTarget(c); setActiveMenuId(null); }}
                          >
                            <Trash2 size={15} /> Eliminar / Desactivar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length === 0 && (
              <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Contact size={36} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                <p style={{ margin: 0, fontWeight: 500 }}>No se encontraron conductores con los criterios de bÃºsqueda.</p>
              </div>
            )}
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* â”€â”€ MODAL 1: REGISTRAR CONDUCTOR (C) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Modal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        title="Registrar Nuevo Conductor"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setIsRegisterOpen(false)}>Cancelar</button>
            <button className="primary-btn" onClick={handleRegisterSubmit} disabled={saving}>
              {saving ? 'Guardando en BD...' : 'Registrar conductor'}
            </button>
          </>
        }
      >
        <form onSubmit={handleRegisterSubmit} className="form-grid">
          <div style={{ gridColumn: 'span 2', padding: '10px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', color: '#1e40af', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} style={{ flexShrink: 0 }} />
            <span>El conductor recibirá un correo de invitación para definir su contraseña de forma segura. El panel nunca almacena contraseñas.</span>
          </div>

          <div className="form-group full-width">
            <label>Nombre completo *</label>
            <input
              type="text"
              required
              placeholder="Ej. Carlos Mendoza Torres"
              value={formData.nombre}
              onChange={e => setFormData({ ...formData, nombre: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Correo electrÃ³nico institucional *</label>
            <input
              type="email"
              required
              placeholder="conductor@tecsup.edu.pe"
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Identificador / UID *</label>
            <input
              type="text"
              required
              placeholder="COND-009"
              value={formData.uid}
              onChange={e => setFormData({ ...formData, uid: e.target.value.trim() })}
            />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>CÃ³digo Ãºnico para la base de datos</span>
          </div>

          <div className="form-group">
            <label>CategorÃ­a de licencia</label>
            <select
              value={formData.licencia}
              onChange={e => setFormData({ ...formData, licencia: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              {LICENCIAS_DISPONIBLES.map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Teléfono de contacto</label>
            <input
              type="tel"
              placeholder="Ej. 987 111 222"
              value={formData.telefono}
              onChange={e => setFormData({ ...formData, telefono: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Ruta asignada</label>
            <select
              value={formData.ruta_id}
              onChange={e => setFormData({ ...formData, ruta_id: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              <option value="">Sin asignar</option>
              {rutas.map(r => (
                <option key={r.id} value={r.id}>
                  [{r.id}] {r.nombre} ({r.zona?.toUpperCase() || 'GENERAL'} - {r.turno?.toUpperCase() || 'MAÑANA'})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Bus asignado</label>
            <select
              value={formData.bus_id}
              onChange={e => setFormData({ ...formData, bus_id: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              <option value="">Sin asignar</option>
              {buses.map(b => (
                <option key={b.id} value={b.id}>
                  {b.id} ({b.placa || 'Sin placa'}) - {b.modelo || 'Estándar'}
                </option>
              ))}
            </select>
          </div>


          {formError && (
            <div style={{ gridColumn: 'span 2', padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: 'var(--danger)', fontSize: '0.82rem' }}>
              {formError}
            </div>
          )}
        </form>
      </Modal>

      {/* â”€â”€ MODAL 2: EDITAR CONDUCTOR (U) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Modal
        isOpen={!!editingConductor}
        onClose={() => setEditingConductor(null)}
        title={`Editar conductor: ${editingConductor?.nombre}`}
        footer={
          <>
            <button className="secondary-btn" onClick={() => setEditingConductor(null)}>Cancelar</button>
            <button className="primary-btn" onClick={handleEditSubmit} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </>
        }
      >
        <form onSubmit={handleEditSubmit} className="form-grid">
          <div className="form-group full-width">
            <label>Nombre completo *</label>
            <input
              type="text"
              required
              value={formData.nombre}
              onChange={e => setFormData({ ...formData, nombre: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Correo electrÃ³nico *</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Identificador / UID</label>
            <input
              type="text"
              disabled
              value={formData.uid}
              style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b' }}
            />
          </div>

          <div className="form-group">
            <label>CategorÃ­a de licencia</label>
            <select
              value={formData.licencia}
              onChange={e => setFormData({ ...formData, licencia: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              {LICENCIAS_DISPONIBLES.map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Teléfono de contacto</label>
            <input
              type="tel"
              placeholder="Ej. 987 111 222"
              value={formData.telefono}
              onChange={e => setFormData({ ...formData, telefono: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Ruta asignada</label>
            <select
              value={formData.ruta_id}
              onChange={e => setFormData({ ...formData, ruta_id: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              <option value="">Sin asignar</option>
              {rutas.map(r => (
                <option key={r.id} value={r.id}>
                  [{r.id}] {r.nombre} ({r.zona?.toUpperCase() || 'GENERAL'} - {r.turno?.toUpperCase() || 'MAÑANA'})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Bus asignado</label>
            <select
              value={formData.bus_id}
              onChange={e => setFormData({ ...formData, bus_id: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              <option value="">Sin asignar</option>
              {buses.map(b => (
                <option key={b.id} value={b.id}>
                  {b.id} ({b.placa || 'Sin placa'}) - {b.modelo || 'Estándar'}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group full-width">
            <label>Estado del conductor</label>
            <select
              value={formData.activo ? 'true' : 'false'}
              onChange={e => setFormData({ ...formData, activo: e.target.value === 'true' })}
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
            >
              <option value="true">Activo en la plataforma</option>
              <option value="false">Desactivado lÃ³gicamente</option>
            </select>
          </div>

          {formError && (
            <div style={{ gridColumn: 'span 2', padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: 'var(--danger)', fontSize: '0.82rem' }}>
              {formError}
            </div>
          )}
        </form>
      </Modal>

      {/* â”€â”€ MODAL 3: ASIGNAR RUTA (Requisito SecciÃ³n 3) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Modal
        isOpen={!!routeTarget}
        onClose={() => setRouteTarget(null)}
        title="Asignar Ruta a Conductor"
        maxWidth="500px"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setRouteTarget(null)}>Cancelar</button>
            <button className="primary-btn" onClick={handleSaveRouteAssignment} disabled={saving}>
              {saving ? 'Guardando asignaciÃ³n...' : 'Guardar asignaciÃ³n'}
            </button>
          </>
        }
      >
        {routeTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* IdentificaciÃ³n del conductor */}
            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="avatar" style={{ backgroundColor: 'var(--primary-blue)', color: 'white', fontWeight: 700 }}>
                  {routeTarget.nombre.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--primary-blue)', fontSize: '0.92rem' }}>{routeTarget.nombre}</h4>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>UID: {routeTarget.uid} Â· {routeTarget.email}</span>
                </div>
              </div>
            </div>

            {/* Ruta actualmente asignada */}
            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                Ruta actualmente asignada:
              </label>
              <div style={{ padding: '8px 12px', background: routeTarget.ruta_id ? 'rgba(0,180,216,0.08)' : '#f1f5f9', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                {routeTarget.ruta_id ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className="route-dot" />
                    <strong>{routeTarget.ruta_id}</strong> â€” {routeTarget.ruta_nombre}
                  </div>
                ) : (
                  <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Sin ruta asignada</span>
                )}
              </div>
            </div>

            {/* Selector de rutas reales obtenidas de PostgreSQL */}
            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--primary-blue)', display: 'block', marginBottom: '6px' }}>
                Selecciona la nueva ruta:
              </label>
              <select
                value={routeSelection}
                onChange={e => setRouteSelection(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid var(--secondary-cyan)', fontSize: '0.84rem' }}
              >
                <option value="">Sin asignar (desvincular ruta del conductor)</option>
                {rutas.map(r => (
                  <option key={r.id} value={r.id}>
                    [{r.id}] {r.nombre} — Zona {r.zona ? r.zona.toUpperCase() : 'GENERAL'} ({r.turno})
                  </option>
                ))}
              </select>
            </div>

            {routeTarget.bus_id && (
              <div style={{ fontSize: '0.75rem', color: '#64748b', background: '#f8fafc', padding: '8px 10px', borderRadius: '6px', border: '1px dashed var(--border-color)' }}>
                <strong>Nota operativa:</strong> El conductor tiene asignado el bus <strong>{routeTarget.bus_id}</strong> ({routeTarget.bus_placa}). Al actualizar la ruta, esta tambiÃ©n se sincronizarÃ¡ con el vehÃ­culo en PostgreSQL.
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* â”€â”€ MODAL 4: FICHA COMPLETA / DETALLE DE CONDUCTOR (R) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Modal
        isOpen={!!detailConductor || loadingDetail}
        onClose={() => setDetailConductor(null)}
        title={detailConductor ? `Ficha de conductor: ${detailConductor.nombre}` : 'Cargando perfil...'}
        maxWidth="600px"
        footer={<button className="primary-btn" onClick={() => setDetailConductor(null)}>Cerrar</button>}
      >
        {loadingDetail ? (
          <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ width: '24px', height: '24px', margin: '0 auto 8px', border: '2px solid rgba(0,180,216,0.2)', borderTopColor: 'var(--secondary-cyan)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            Cargando historial y asignaciones...
          </div>
        ) : detailConductor && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Cabecera */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {detailConductor.foto_url ? (
                  <img
                    src={detailConductor.foto_url}
                    alt={detailConductor.nombre}
                    style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  <div className="avatar" style={{ width: '44px', height: '44px', fontSize: '1.2rem', backgroundColor: 'var(--primary-blue)', color: 'white', fontWeight: 700 }}>
                    {detailConductor.nombre.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 style={{ margin: 0, color: 'var(--primary-blue)', fontSize: '1.05rem' }}>{detailConductor.nombre}</h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>UID: {detailConductor.uid}</span>
                </div>
              </div>
              <StatusBadge status={detailConductor.estado} />
            </div>

            {/* Datos de contacto y credenciales */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.84rem' }}>
              <div><strong>Correo:</strong> {detailConductor.email}</div>
              <div><strong>TelÃ©fono:</strong> {detailConductor.telefono || 'No registrado'}</div>
              <div><strong>Licencia:</strong> <span className="badge badge-light-blue">{detailConductor.licencia || 'A-IIIa'}</span></div>
              <div><strong>Estado cuenta:</strong> {detailConductor.activo ? 'Activo' : 'Desactivado'}</div>
            </div>

            {/* Asignaciones activas */}
            <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.85rem', color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Bus size={15} color="var(--secondary-cyan)" /> AsignaciÃ³n de flota y recorrido
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.82rem' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block' }}>Bus asignado:</span>
                  <strong>{detailConductor.bus_id ? `${detailConductor.bus_id} (${detailConductor.bus_placa})` : 'Sin bus asignado'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block' }}>Ruta asignada:</span>
                  <strong>{detailConductor.ruta_id ? `[${detailConductor.ruta_id}] ${detailConductor.ruta_nombre}` : 'Sin ruta asignada'}</strong>
                </div>
              </div>
            </div>

            {/* Historial de viajes recientes */}
            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.85rem', color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={15} color="var(--secondary-cyan)" /> Viajes recientes ({detailConductor.viajes?.length || detailConductor.total_viajes || 0})
              </h4>
              {detailConductor.viajes && detailConductor.viajes.length > 0 ? (
                <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                  <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse' }}>
                    <thead style={{ background: '#f1f5f9' }}>
                      <tr>
                        <th style={{ padding: '6px 8px', textAlign: 'left' }}>Fecha</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left' }}>Hora</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left' }}>Ruta</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left' }}>Bus</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left' }}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailConductor.viajes.map((v: any) => (
                        <tr key={v.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '5px 8px' }}>{v.fecha ? v.fecha.split('T')[0] : 'N/A'}</td>
                          <td style={{ padding: '5px 8px' }}>{v.hora_salida || 'N/A'}</td>
                          <td style={{ padding: '5px 8px' }}>{v.ruta_id}</td>
                          <td style={{ padding: '5px 8px' }}>{v.bus_id}</td>
                          <td style={{ padding: '5px 8px' }}>
                            <span style={{ textTransform: 'capitalize', fontWeight: 600, color: v.estado === 'en_ruta' ? 'var(--success)' : '#64748b' }}>
                              {v.estado}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '6px 0' }}>
                  No registra viajes histÃ³ricos en la base de datos.
                </div>
              )}
            </div>

            {/* Incidencias registradas */}
            {detailConductor.incidencias && detailConductor.incidencias.length > 0 && (
              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.85rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertCircle size={15} /> Incidencias reportadas ({detailConductor.incidencias.length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {detailConductor.incidencias.map((inc: any) => (
                    <div key={inc.id} style={{ padding: '6px 10px', background: '#fff5f5', border: '1px solid #fed7d7', borderRadius: '4px', fontSize: '0.78rem' }}>
                      <strong>{inc.tipo} ({inc.prioridad}):</strong> {inc.descripcion} â€” <span style={{ color: '#718096' }}>{inc.estado}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* â”€â”€ MODAL 5: CONFIRMACIÃ“N DE ELIMINACIÃ“N / DESACTIVACIÃ“N (D) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Eliminar o Desactivar Conductor"
        message={`Â¿EstÃ¡s seguro de que deseas eliminar a "${deleteTarget?.nombre}"? Si el conductor posee historial de viajes o incidencias registradas en PostgreSQL, el sistema aplicarÃ¡ desactivaciÃ³n lÃ³gica para preservar la integridad del historial.`}
        confirmText="Confirmar"
        isDanger
      />
    </AdminLayout>
  );
};

export default Conductores;
