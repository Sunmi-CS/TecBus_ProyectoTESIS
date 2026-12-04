import React, { useState, useEffect } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { showToast } from '../../components/common/Toast';
import { Bus, BusStatus, Ruta } from '../../types/admin';
import { postgresService } from '../../lib/postgresService';
import BusLocationPicker from '../../components/maps/BusLocationPicker';
import { Search, Bus as BusIcon, MoreVertical, Eye, Edit3, MapPin, Route, RefreshCw, Trash2, Navigation } from 'lucide-react';

const Buses = () => {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [filterRuta, setFilterRuta] = useState('Todas');
  const [filterTipo, setFilterTipo] = useState('Todos');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [deletingBus, setDeletingBus] = useState<Bus | null>(null);
  const [selectedBusDetail, setSelectedBusDetail] = useState<Bus | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    codigo: '',
    placa: '',
    modelo: 'Hyundai County',
    capacidad: 40,
    tipoVehiculo: 'Minibús',
    rutaAsignada: 'Norte',
    estado: 'Disponible' as BusStatus,
    ultimaUbicacion: 'Terminal Central',
    lat: -12.0454,
    lng: -76.9535,
    velocidad: 0
  });

  const fetchBuses = async () => {
    setLoading(true);
    try {
      // Consultar directamente desde la base de datos
      const pgBuses = await postgresService.getBuses();
      if (pgBuses && pgBuses.length > 0) {
        setBuses(pgBuses);
      } else {
        setBuses([]);
      }
    } catch (err) {
      console.error('Error cargando buses:', err);
      showToast('Error al cargar la lista de buses', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuses();
    postgresService.getRutas().then((list) => {
      if (Array.isArray(list)) setRutas(list);
    }).catch(() => {});
  }, []);

  const resetForm = () => {
    setFormData({
      codigo: '',
      placa: '',
      modelo: 'Transporte Institucional',
      capacidad: 40,
      tipoVehiculo: 'Minibús',
      rutaAsignada: '',
      estado: 'Disponible',
      ultimaUbicacion: 'Campus TECSUP',
      lat: -12.0441,
      lng: -76.9529,
      velocidad: 0
    });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const newBusData = {
        codigo: formData.codigo || `BUS-00${buses.length + 1}`,
        placa: formData.placa.toUpperCase() || 'ABC-000',
        modelo: formData.modelo,
        capacidad: Number(formData.capacidad),
        tipoVehiculo: formData.tipoVehiculo,
        rutaAsignada: formData.rutaAsignada,
        estado: formData.estado,
        ultimaUbicacion: formData.ultimaUbicacion,
        lat: Number(formData.lat) || -12.0441,
        lng: Number(formData.lng) || -76.9529,
        velocidad: Number(formData.velocidad) || 0,
        pasajerosActuales: 0
      };

      const res = await postgresService.createBus(newBusData);
      if (res) {
        showToast(`Bus ${newBusData.codigo} registrado correctamente`, 'success');
        setIsCreateOpen(false);
        resetForm();
        await fetchBuses();
      } else {
        showToast('Error al registrar la unidad', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al registrar la unidad', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBus) return;
    setSaving(true);
    try {
      const ok = await postgresService.updateBus(editingBus.id, {
        ...formData,
        capacidad: Number(formData.capacidad),
        lat: Number(formData.lat),
        lng: Number(formData.lng),
        velocidad: Number(formData.velocidad)
      });
      if (ok) {
        showToast(`Bus ${formData.codigo} actualizado correctamente`, 'success');
        setEditingBus(null);
        await fetchBuses();
      } else {
        showToast('Error al actualizar la unidad', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al actualizar la unidad', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingBus) return;
    setSaving(true);
    try {
      const ok = await postgresService.deleteBus(deletingBus.id);
      if (ok) {
        showToast(`Bus ${deletingBus.codigo} eliminado correctamente`, 'success');
        setDeletingBus(null);
        await fetchBuses();
      } else {
        showToast('Error al eliminar la unidad', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al eliminar la unidad', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeEstado = async (busId: string, nextStatus: BusStatus) => {
    try {
      const ok = await postgresService.updateBus(busId, { estado: nextStatus });
      if (ok) {
        showToast(`Estado del bus actualizado a ${nextStatus}`, 'info');
        setActiveMenuId(null);
        await fetchBuses();
      }
    } catch (err) {
      console.error(err);
      showToast('Error al cambiar estado', 'error');
    }
  };


  const openEditModal = (bus: Bus) => {
    setEditingBus(bus);
    setFormData({
      codigo: bus.codigo,
      placa: bus.placa,
      modelo: bus.modelo,
      capacidad: bus.capacidad,
      tipoVehiculo: bus.tipoVehiculo,
      rutaAsignada: bus.rutaAsignada,
      estado: bus.estado,
      ultimaUbicacion: bus.ultimaUbicacion,
      lat: bus.lat || -12.0454,
      lng: bus.lng || -76.9535,
      velocidad: bus.velocidad || 0
    });
    setActiveMenuId(null);
  };

  // Filtered & Paginated
  const filteredBuses = buses.filter(bus => {
    const matchSearch = (bus.placa || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (bus.codigo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (bus.modelo || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchEstado = filterEstado === 'Todos' || bus.estado === filterEstado;
    const matchRuta = filterRuta === 'Todas' || bus.rutaAsignada === filterRuta;
    const matchTipo = filterTipo === 'Todos' || bus.tipoVehiculo === filterTipo;
    return matchSearch && matchEstado && matchRuta && matchTipo;
  });

  const totalPages = Math.ceil(filteredBuses.length / itemsPerPage) || 1;
  const currentBuses = filteredBuses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Indicators count direct from Firestore
  const totalCount = buses.length;
  const enRutaCount = buses.filter(b => b.estado === 'En ruta').length;
  const disponibleCount = buses.filter(b => b.estado === 'Disponible').length;
  const mantenimientoCount = buses.filter(b => b.estado === 'Mantenimiento').length;

  return (
    <AdminLayout>
      <PageHeader
        title="Buses"
        subtitle="Administra la flota y el estado operativo de las unidades."
        buttonLabel="+ Registrar bus"
        onButtonClick={() => { resetForm(); setIsCreateOpen(true); }}
      />

      {/* INDICATORS STAT CARDS */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-title">TOTAL DE BUSES</span>
          <div className="stat-content">
            <div className="stat-icon"><BusIcon size={22} /></div>
            <div>
              <div className="stat-value">{totalCount}</div>
              <div className="stat-subtitle">Unidades registradas</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">EN RUTA (GPS ACTIVO)</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(46, 204, 113, 0.1)', color: 'var(--success)' }}>
              <Navigation size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{enRutaCount}</div>
              <div className="stat-subtitle">Transmitiendo ubicación</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">DISPONIBLES</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 180, 216, 0.1)', color: 'var(--secondary-cyan)' }}>
              <BusIcon size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--secondary-cyan)' }}>{disponibleCount}</div>
              <div className="stat-subtitle">En terminales de reserva</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">MANTENIMIENTO</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(231, 76, 60, 0.1)', color: 'var(--danger)' }}>
              <BusIcon size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{mantenimientoCount}</div>
              <div className="stat-subtitle">En revisión técnica</div>
            </div>
          </div>
        </div>
      </div>

      {/* TOOLBAR SEARCH & FILTERS */}
      <div className="toolbar-card">
        <div className="toolbar-left">
          <div className="search-box">
            <Search size={18} className="search-box-icon" />
            <input
              type="text"
              placeholder="Buscar por placa, código o modelo en BD..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            />
          </div>

          <select className="filter-select" value={filterEstado} onChange={(e) => setFilterEstado(e.target.value)}>
            <option value="Todos">Estado: Todos</option>
            <option value="En ruta">En ruta</option>
            <option value="Disponible">Disponible</option>
            <option value="En espera">En espera</option>
            <option value="Mantenimiento">Mantenimiento</option>
          </select>

          <select className="filter-select" value={filterRuta} onChange={(e) => setFilterRuta(e.target.value)}>
            <option value="Todas">Ruta: Todas</option>
            <option value="Norte">Norte</option>
            <option value="Sur">Sur</option>
            <option value="Este">Este</option>
          </select>

          <select className="filter-select" value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)}>
            <option value="Todos">Tipo: Todos</option>
            <option value="Minibús">Minibús</option>
            <option value="Ómnibus Urbano">Ómnibus Urbano</option>
            <option value="Ómnibus Interurbano">Ómnibus Interurbano</option>
          </select>
        </div>
      </div>

      {/* TABLE */}
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Cargando unidades...
          </div>
        ) : (
          <div className="trips-table-container">
            <table className="trips-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Placa</th>
                  <th>Modelo</th>
                  <th>Capacidad</th>
                  <th>Ruta asignada</th>
                  <th>Estado</th>
                  <th>Ubicación / Coords</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {currentBuses.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                      No se encontraron buses que coincidan con los filtros.
                    </td>
                  </tr>
                ) : (
                  currentBuses.map((bus) => (
                    <tr key={bus.id}>
                      <td><strong style={{ color: 'var(--primary-blue)' }}>{bus.codigo}</strong></td>
                      <td><span style={{ fontFamily: 'monospace', fontWeight: 700, backgroundColor: 'var(--bg-light)', padding: '3px 8px', borderRadius: '4px' }}>{bus.placa}</span></td>
                      <td>{bus.modelo}</td>
                      <td>{bus.capacidad} pasajeros</td>
                      <td><span className="route-dot" />Ruta {bus.rutaAsignada}</td>
                      <td><StatusBadge status={bus.estado} /></td>
                      <td>
                        <div>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <MapPin size={14} color="var(--secondary-cyan)" /> {bus.ultimaUbicacion}
                          </span>
                          {bus.lat && bus.lng && (
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                              [{bus.lat.toFixed(4)}, {bus.lng.toFixed(4)}]
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', position: 'relative' }}>
                        <button className="action-btn" onClick={() => setActiveMenuId(activeMenuId === bus.id ? null : bus.id)}>
                          <MoreVertical size={18} />
                        </button>

                        {activeMenuId === bus.id && (
                          <div style={{
                            position: 'absolute',
                            right: '15px',
                            top: '40px',
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            boxShadow: '0 4px 15px rgba(0,0,0,0.15)',
                            border: '1px solid var(--border-color)',
                            zIndex: 100,
                            minWidth: '170px',
                            textAlign: 'left',
                            padding: '6px 0'
                          }}>
                            <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => { setSelectedBusDetail(bus); setActiveMenuId(null); }}>
                              <Eye size={15} /> Ver detalle
                            </button>
                            <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => openEditModal(bus)}>
                              <Edit3 size={15} /> Editar
                            </button>
                            <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--secondary-cyan)' }} onClick={() => handleChangeEstado(bus.id, bus.estado === 'En ruta' ? 'Disponible' : 'En ruta')}>
                              <RefreshCw size={15} /> Cambiar estado
                            </button>
                            <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
                            <button style={{ width: '100%', padding: '8px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger)' }} onClick={() => { setDeletingBus(bus); setActiveMenuId(null); }}>
                              <Trash2 size={15} /> Eliminar
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredBuses.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* CREATE MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Registrar nuevo bus"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setIsCreateOpen(false)}>Cancelar</button>
            <button className="primary-btn" onClick={handleCreateSubmit} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar bus'}
            </button>
          </>
        }
      >
        <form onSubmit={handleCreateSubmit} className="form-grid">
          <div className="form-group">
            <label>Código de unidad</label>
            <input
              type="text"
              required
              placeholder="Ej. BUS-007"
              value={formData.codigo}
              onChange={e => setFormData({ ...formData, codigo: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Placa del vehículo</label>
            <input
              type="text"
              required
              placeholder="Ej. EFG-654"
              value={formData.placa}
              onChange={e => setFormData({ ...formData, placa: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Modelo</label>
            <input
              type="text"
              required
              placeholder="Ej. Hyundai County / Mercedes Benz"
              value={formData.modelo}
              onChange={e => setFormData({ ...formData, modelo: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Capacidad (pasajeros)</label>
            <input
              type="number"
              required
              min="10"
              max="100"
              value={formData.capacidad}
              onChange={e => setFormData({ ...formData, capacidad: Number(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label>Ruta asignada</label>
            <select value={formData.rutaAsignada} onChange={e => setFormData({ ...formData, rutaAsignada: e.target.value })}>
              <option value="">Sin asignar ruta</option>
              {rutas.map((r) => (
                <option key={r.id} value={r.nombre}>
                  {r.nombre} ({r.id})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Estado inicial</label>
            <select value={formData.estado} onChange={e => setFormData({ ...formData, estado: e.target.value as BusStatus })}>
              <option value="Disponible">Disponible</option>
              <option value="En ruta">En ruta</option>
              <option value="En espera">En espera</option>
              <option value="Mantenimiento">Mantenimiento</option>
            </select>
          </div>

          <div className="form-group full-width">
            <label>Última ubicación / referencia</label>
            <input
              type="text"
              required
              value={formData.ultimaUbicacion}
              onChange={e => setFormData({ ...formData, ultimaUbicacion: e.target.value })}
            />
          </div>

          <div className="form-group full-width">
            <BusLocationPicker
              lat={formData.lat}
              lng={formData.lng}
              onChange={(lat, lng, label) =>
                setFormData((prev) => ({
                  ...prev,
                  lat,
                  lng,
                  ...(label ? { ultimaUbicacion: label } : {}),
                }))
              }
            />
          </div>

          <div className="form-group">
            <label>Latitud GPS (Ej. -12.0454)</label>
            <input
              type="number"
              step="0.000001"
              value={formData.lat}
              onChange={e => setFormData({ ...formData, lat: parseFloat(e.target.value) || 0 })}
            />
          </div>

          <div className="form-group">
            <label>Longitud GPS (Ej. -76.9535)</label>
            <input
              type="number"
              step="0.000001"
              value={formData.lng}
              onChange={e => setFormData({ ...formData, lng: parseFloat(e.target.value) || 0 })}
            />
          </div>
        </form>
      </Modal>

      {/* EDIT MODAL */}
      <Modal
        isOpen={!!editingBus}
        onClose={() => setEditingBus(null)}
        title={`Editar Bus ${editingBus?.codigo}`}
        footer={
          <>
            <button className="secondary-btn" onClick={() => setEditingBus(null)}>Cancelar</button>
            <button className="primary-btn" onClick={handleEditSubmit} disabled={saving}>
              {saving ? 'Guardando...' : 'Actualizar información'}
            </button>
          </>
        }
      >
        <form onSubmit={handleEditSubmit} className="form-grid">
          <div className="form-group">
            <label>Código</label>
            <input type="text" value={formData.codigo} onChange={e => setFormData({ ...formData, codigo: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Placa</label>
            <input type="text" value={formData.placa} onChange={e => setFormData({ ...formData, placa: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Modelo</label>
            <input type="text" value={formData.modelo} onChange={e => setFormData({ ...formData, modelo: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Capacidad</label>
            <input type="number" value={formData.capacidad} onChange={e => setFormData({ ...formData, capacidad: Number(e.target.value) })} />
          </div>
          <div className="form-group">
            <label>Ruta Asignada</label>
            <select value={formData.rutaAsignada} onChange={e => setFormData({ ...formData, rutaAsignada: e.target.value })}>
              <option value="">Sin asignar ruta</option>
              {rutas.map((r) => (
                <option key={r.id} value={r.nombre}>
                  {r.nombre} ({r.id})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Estado</label>
            <select value={formData.estado} onChange={e => setFormData({ ...formData, estado: e.target.value as BusStatus })}>
              <option value="En ruta">En ruta</option>
              <option value="Disponible">Disponible</option>
              <option value="En espera">En espera</option>
              <option value="Mantenimiento">Mantenimiento</option>
            </select>
          </div>
          <div className="form-group full-width">
            <label>Última Ubicación</label>
            <input type="text" value={formData.ultimaUbicacion} onChange={e => setFormData({ ...formData, ultimaUbicacion: e.target.value })} />
          </div>
          <div className="form-group full-width">
            <BusLocationPicker
              lat={formData.lat}
              lng={formData.lng}
              onChange={(lat, lng, label) =>
                setFormData((prev) => ({
                  ...prev,
                  lat,
                  lng,
                  ...(label ? { ultimaUbicacion: label } : {}),
                }))
              }
            />
          </div>
          <div className="form-group">
            <label>Latitud GPS</label>
            <input type="number" step="0.000001" value={formData.lat} onChange={e => setFormData({ ...formData, lat: parseFloat(e.target.value) || 0 })} />
          </div>
          <div className="form-group">
            <label>Longitud GPS</label>
            <input type="number" step="0.000001" value={formData.lng} onChange={e => setFormData({ ...formData, lng: parseFloat(e.target.value) || 0 })} />
          </div>
        </form>
      </Modal>

      {/* DETAIL MODAL */}
      <Modal
        isOpen={!!selectedBusDetail}
        onClose={() => setSelectedBusDetail(null)}
        title={`Detalle de Bus - ${selectedBusDetail?.codigo}`}
        maxWidth="500px"
        footer={
          <button className="primary-btn" onClick={() => setSelectedBusDetail(null)}>Cerrar</button>
        }
      >
        {selectedBusDetail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div>
                <h4 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)' }}>{selectedBusDetail.codigo}</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Placa: {selectedBusDetail.placa}</p>
              </div>
              <StatusBadge status={selectedBusDetail.estado} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.85rem' }}>
              <div><strong>Modelo:</strong> {selectedBusDetail.modelo}</div>
              <div><strong>Capacidad:</strong> {selectedBusDetail.capacidad} pasajeros</div>
              <div><strong>Tipo:</strong> {selectedBusDetail.tipoVehiculo}</div>
              <div><strong>Ruta actual:</strong> Ruta {selectedBusDetail.rutaAsignada}</div>
            </div>

            <div style={{ padding: '12px', backgroundColor: 'var(--bg-light)', borderRadius: '6px', fontSize: '0.85rem' }}>
              <strong><MapPin size={14} style={{ display: 'inline', marginRight: '4px' }} /> Última Ubicación GPS:</strong>
              <p style={{ marginTop: '4px', color: 'var(--primary-blue)', fontWeight: 600 }}>{selectedBusDetail.ultimaUbicacion}</p>
              {selectedBusDetail.lat && selectedBusDetail.lng && (
                <p style={{ fontSize: '0.8rem', color: 'var(--secondary-cyan)', fontFamily: 'monospace', margin: '4px 0 0 0' }}>
                  Coordenadas: [{selectedBusDetail.lat.toFixed(5)}, {selectedBusDetail.lng.toFixed(5)}]
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={!!deletingBus}
        onClose={() => setDeletingBus(null)}
        title="Confirmar Eliminación"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setDeletingBus(null)}>Cancelar</button>
            <button className="primary-btn" style={{ backgroundColor: 'var(--danger)' }} onClick={handleDeleteConfirm} disabled={saving}>
              {saving ? 'Eliminando...' : 'Eliminar Bus'}
            </button>
          </>
        }
      >
        <p>¿Estás seguro de que deseas eliminar la unidad <strong>{deletingBus?.codigo}</strong>?</p>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px' }}>Esta acción no se puede deshacer y retirará el vehículo del sistema.</p>
      </Modal>
    </AdminLayout>
  );
};

export default Buses;
