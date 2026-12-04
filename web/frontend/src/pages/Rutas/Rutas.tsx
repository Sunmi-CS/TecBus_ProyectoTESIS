import React, { useState, useEffect, useRef, useCallback } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import RouteMap from '../../components/maps/RouteMap';
import { showToast } from '../../components/common/Toast';
import { Ruta, Paradero, RouteStatus } from '../../types/admin';
import { postgresService, GeocodeResult, ParaderoFoto, RutaETA, ParaderoETA } from '../../lib/postgresService';
import {
  Map, MapPin, Navigation, Clock, Edit3, Plus, Bus as BusIcon, Trash2,
  Globe, Search, Camera, ExternalLink, Check, Eye, AlertCircle, ShieldCheck, RefreshCw,
  ArrowUp, ArrowDown
} from 'lucide-react';

// ─── Zona helpers ────────────────────────────────────────────────────────────
const ZONAS = ['Todas', 'norte', 'sur', 'este', 'oeste'];
const ZONA_LABELS: Record<string, string> = {
  norte: 'Norte', sur: 'Sur', este: 'Este', oeste: 'Oeste'
};
const ZONA_COLORS: Record<string, string> = {
  norte: '#00b4d8', sur: '#2ecc71', este: '#f39c12', oeste: '#9b59b6'
};

// ─── Días de operación ───────────────────────────────────────────────────────
const DIAS_SEMANA = [
  { id: 'Lun', label: 'Lun', full: 'Lunes' },
  { id: 'Mar', label: 'Mar', full: 'Martes' },
  { id: 'Mié', label: 'Mié', full: 'Miércoles' },
  { id: 'Jue', label: 'Jue', full: 'Jueves' },
  { id: 'Vie', label: 'Vie', full: 'Viernes' },
  { id: 'Sáb', label: 'Sáb', full: 'Sábado' },
  { id: 'Dom', label: 'Dom', full: 'Domingo' },
];

const defaultRouteForm = (id = '') => ({
  id,
  nombre: '',
  zona: 'norte',
  turno: 'mañana',
  dias: 'Lunes a Viernes',
  horaSalida: '07:00',
  estado: 'Activa' as RouteStatus,
  activa: true,
});

const generateSuggestedRouteId = (zona: string, existingRoutes: Ruta[]) => {
  const prefix = `RT-${(zona || 'NORTE').toUpperCase().slice(0, 3)}`;
  const matching = (existingRoutes || [])
    .map(r => r.id)
    .filter(id => id && id.toUpperCase().startsWith(prefix));
  let maxNum = 0;
  for (const id of matching) {
    const parts = id.split('-');
    const lastPart = parts[parts.length - 1];
    const num = parseInt(lastPart, 10);
    if (!isNaN(num) && num > maxNum) maxNum = num;
  }
  const nextNum = (maxNum + 1).toString().padStart(2, '0');
  return `${prefix}-${nextNum}`;
};

// ─── Component ───────────────────────────────────────────────────────────────
const Rutas = () => {
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [selectedRuta, setSelectedRuta] = useState<Ruta | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [zonaFilter, setZonaFilter] = useState('Todas');

  // ETA
  const [rutaETA, setRutaETA] = useState<RutaETA | null>(null);
  const [loadingETA, setLoadingETA] = useState(false);

  // Modales
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Paradero seleccionado para detalle / inspección
  const [selectedParadero, setSelectedParadero] = useState<Paradero | null>(null);
  const [paraderoFoto, setParaderoFoto] = useState<ParaderoFoto | null>(null);
  const [loadingFoto, setLoadingFoto] = useState(false);
  const [fotoRazon, setFotoRazon] = useState<string | null>(null);
  const activeParaderoReqRef = useRef<string | null>(null);

  // Formularios
  const [routeForm, setRouteForm] = useState(defaultRouteForm());

  // Paraderos en creación
  const [createStops, setCreateStops] = useState<Paradero[]>([]);
  const [activeCreateStopId, setActiveCreateStopId] = useState<string | null>(null);

  // Paraderos en edición
  const [editStops, setEditStops] = useState<Paradero[]>([]);
  const [activeEditStopId, setActiveEditStopId] = useState<string | null>(null);

  // Geocodificación — estado compartido para ambos modales de paradero
  const [geoSearchQuery, setGeoSearchQuery] = useState('');
  const [geoSearching, setGeoSearching] = useState(false);
  const [geoResults, setGeoResults] = useState<GeocodeResult[]>([]);
  const [selectedGeoResult, setSelectedGeoResult] = useState<GeocodeResult | null>(null);

  // ── ETA fetching ───────────────────────────────────────────────────────────
  const fetchRutaETA = useCallback(async (rutaId: string) => {
    setRutaETA(null);
    setLoadingETA(true);
    try {
      const data = await postgresService.getRutaETA(rutaId);
      setRutaETA(data);
    } catch {
      // ETA es opcional — no bloquea la vista principal
    } finally {
      setLoadingETA(false);
    }
  }, []);

  // ── Data fetching ──────────────────────────────────────────────────────────
  const fetchRutas = async () => {
    setLoading(true);
    try {
      const pgData = await postgresService.getRutas();
      if (pgData && pgData.length > 0) {
        setRutas(pgData);
        setSelectedRuta(prev =>
          prev ? (pgData.find(r => r.id === prev.id) as Ruta) || pgData[0] : pgData[0]
        );
      } else {
        setRutas([]);
        setSelectedRuta(null);
      }
    } catch (err) {
      console.error('Error cargando rutas:', err);
      showToast('Error al cargar las rutas', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRutas(); }, []);
  useEffect(() => {
    if (selectedRuta?.id) {
      fetchRutaETA(selectedRuta.id);
    }
  }, [selectedRuta?.id, fetchRutaETA]);

  // ── Geo helpers (reset state between modals) ───────────────────────────────
  const resetGeo = () => {
    setGeoSearchQuery('');
    setGeoResults([]);
    setSelectedGeoResult(null);
    setGeoSearching(false);
  };

  // ── Geocoding search ───────────────────────────────────────────────────────
  const handleSearchGeocoding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geoSearchQuery.trim() || geoSearchQuery.trim().length < 3) {
      showToast('Ingresa al menos 3 caracteres para buscar', 'info');
      return;
    }
    setGeoSearching(true);
    setGeoResults([]);
    setSelectedGeoResult(null);
    try {
      const results = await postgresService.searchGeolocation(geoSearchQuery);
      setGeoResults(results);
      if (results.length === 0) {
        showToast('No se encontraron ubicaciones con ese nombre', 'info');
      }
    } catch {
      showToast('Error al consultar el servicio de búsqueda geográfica', 'error');
    } finally {
      setGeoSearching(false);
    }
  };

  // Helper: Deducir turno automáticamente a partir de la hora (formato "HH:mm")
  const getTurnoFromHora = (horaStr: string): string => {
    if (!horaStr) return 'mañana';
    const hour = parseInt(horaStr.split(':')[0], 10);
    if (isNaN(hour)) return 'mañana';
    if (hour >= 5 && hour < 12) return 'mañana';
    if (hour >= 12 && hour < 18) return 'tarde';
    return 'noche';
  };

  // ── Create Route (Panel amplio / 3 columnas: Datos | Mapa interactivo | Timeline de Paraderos) ─
  const openCreateRoute = () => {
    const suggestedId = generateSuggestedRouteId('norte', rutas);
    setRouteForm({
      id: suggestedId,
      nombre: '',
      zona: 'norte',
      turno: 'mañana',
      dias: 'Lunes a Viernes',
      horaSalida: '07:00',
      estado: 'Activa',
      activa: true,
    });
    // Paradero inicial por defecto centrado en el campus/área metropolitana
    const initialStop: Paradero = {
      id: `create_${Date.now()}`,
      codigo: 'P1',
      orden: 1,
      nombre: 'Paradero 1 (Origen)',
      direccion: '',
      especificacion: '',
      referencia: '',
      lat: -12.04318,
      lng: -76.95350,
    };
    setCreateStops([initialStop]);
    setActiveCreateStopId(initialStop.id);
    resetGeo();
    setIsCreateOpen(true);
  };

  const handleMoveCreateStop = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= createStops.length) return;
    const newStops = [...createStops];
    const [moved] = newStops.splice(index, 1);
    newStops.splice(targetIndex, 0, moved);
    const reordered = newStops.map((s, idx) => ({
      ...s,
      orden: idx + 1,
      codigo: `P${idx + 1}`,
    }));
    setCreateStops(reordered);
    setActiveCreateStopId(moved.id);
  };

  const handleDeleteCreateStop = (index: number) => {
    if (createStops.length <= 1) {
      showToast('La ruta debe contener al menos un paradero', 'error');
      return;
    }
    const newStops = createStops.filter((_, idx) => idx !== index).map((s, idx) => ({
      ...s,
      orden: idx + 1,
      codigo: `P${idx + 1}`,
    }));
    setCreateStops(newStops);
    setActiveCreateStopId(newStops[0]?.id || null);
  };

  const handleAddStopToCreate = () => {
    const nextOrden = createStops.length + 1;
    const lastStop = createStops[createStops.length - 1];
    const newId = `create_${Date.now()}`;
    const newStop: Paradero = {
      id: newId,
      codigo: `P${nextOrden}`,
      orden: nextOrden,
      nombre: `Paradero ${nextOrden}`,
      direccion: '',
      especificacion: '',
      referencia: '',
      lat: lastStop?.lat ? Number((lastStop.lat + 0.003).toFixed(6)) : -12.0454,
      lng: lastStop?.lng ? Number((lastStop.lng + 0.003).toFixed(6)) : -76.9535,
    };
    setCreateStops(prev => [...prev, newStop]);
    setActiveCreateStopId(newId);
    setGeoSearchQuery('');
    setGeoResults([]);
    showToast(`Paradero #${nextOrden} añadido. Puedes buscar su ubicación en el buscador del mapa.`, 'info');
  };

  const handleUpdateCreateStopField = (id: string, field: keyof Paradero, value: any) => {
    setCreateStops(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSelectGeoInCreate = (r: GeocodeResult) => {
    const lat = parseFloat(r.lat.toFixed(6));
    const lng = parseFloat(r.lon.toFixed(6));
    const parts = r.display_name.split(',');
    const shortName = parts[0].trim();
    const cleanAddress = parts.slice(0, 3).join(',').trim();

    if (activeCreateStopId) {
      setCreateStops(prev => prev.map(s => {
        if (s.id !== activeCreateStopId) return s;
        const isDefault = !s.nombre || s.nombre.startsWith('Paradero') || s.nombre.startsWith('Nuevo Paradero');
        return {
          ...s,
          nombre: isDefault ? shortName : s.nombre,
          direccion: cleanAddress || r.display_name,
          especificacion: cleanAddress || r.display_name,
          lat,
          lng,
        };
      }));
      const target = createStops.find(s => s.id === activeCreateStopId);
      showToast(`Ubicación asignada a ${target?.nombre || 'paradero'}: [${lat}, ${lng}]`, 'success');
      setGeoResults([]);
    } else {
      const nextOrden = createStops.length + 1;
      const newId = `create_${Date.now()}`;
      const newStop: Paradero = {
        id: newId,
        codigo: `P${nextOrden}`,
        orden: nextOrden,
        nombre: shortName || `Paradero ${nextOrden}`,
        direccion: cleanAddress || r.display_name,
        especificacion: cleanAddress || r.display_name,
        referencia: '',
        lat,
        lng,
      };
      setCreateStops(prev => [...prev, newStop]);
      setActiveCreateStopId(newId);
      showToast(`Paradero #${nextOrden} añadido con ubicación: [${lat}, ${lng}]`, 'success');
      setGeoResults([]);
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    const codigoRuta = (routeForm.id || '').trim();
    if (!codigoRuta) {
      showToast('El código de la ruta es obligatorio (ej. RT-NOR-01)', 'error');
      return;
    }
    if (!routeForm.nombre.trim()) {
      showToast('El nombre de la ruta es obligatorio', 'error');
      return;
    }
    if (createStops.length === 0) {
      showToast('Debes configurar al menos un paradero para la ruta', 'error');
      return;
    }

    // Validar coordenadas de los paraderos
    for (const p of createStops) {
      if (p.lat == null || p.lng == null || isNaN(p.lat) || isNaN(p.lng) ||
          p.lat < -90 || p.lat > 90 || p.lng < -180 || p.lng > 180) {
        showToast(`Coordenadas inválidas en paradero #${p.orden} (${p.nombre})`, 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await postgresService.createRuta({
        id: codigoRuta,
        nombre: routeForm.nombre.trim(),
        zona: routeForm.zona,
        turno: routeForm.turno,
        dias: routeForm.dias,
        horaSalida: routeForm.horaSalida,
        activa: routeForm.activa,
        estado: routeForm.estado,
        paraderos: createStops.map((s, idx) => ({
          codigo: s.codigo || `P${idx + 1}`,
          orden: idx + 1,
          nombre: s.nombre.trim() || `Paradero ${idx + 1}`,
          especificacion: (s.referencia || s.direccion || '').trim(),
          referencia: (s.referencia || '').trim(),
          lat: s.lat,
          lng: s.lng,
        })),
      });

      if (res.ok) {
        showToast(`Ruta "${routeForm.nombre}" creada correctamente con ${createStops.length} paraderos`, 'success');
        setIsCreateOpen(false);
        const updatedList = await postgresService.getRutas();
        if (updatedList && updatedList.length > 0) {
          setRutas(updatedList);
          const newlyCreated = updatedList.find(r => r.id === codigoRuta) || updatedList[0];
          setSelectedRuta(newlyCreated);
        }
      } else {
        showToast(res.error || 'Error al crear la ruta. Revisa los datos ingresados.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al crear la ruta', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Edit Route (Panel amplio / 3 columnas: Datos | Mapa interactivo | Timeline de Paraderos) ─
  const openEditRoute = () => {
    if (!selectedRuta) return;
    const hora = selectedRuta.horaSalida || '07:00';
    setRouteForm({
      id: selectedRuta.id,
      nombre: selectedRuta.nombre || '',
      zona: selectedRuta.zona || 'norte',
      turno: selectedRuta.turno || getTurnoFromHora(hora),
      dias: selectedRuta.dias || 'Lunes a Viernes',
      horaSalida: hora,
      estado: selectedRuta.estado || 'Activa',
      activa: selectedRuta.activa !== false,
    });
    // Copia profunda de paraderos para edición interactiva
    const stopsCopy: Paradero[] = (selectedRuta.paraderos || []).map((p, idx) => ({
      ...p,
      orden: p.orden ?? idx + 1,
      direccion: p.direccion || p.especificacion || '',
      referencia: p.referencia || '',
    }));
    setEditStops(stopsCopy);
    setActiveEditStopId(stopsCopy[0]?.id || null);
    resetGeo();
    setIsEditOpen(true);
  };

  const handleMoveStop = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= editStops.length) return;
    const newStops = [...editStops];
    const [moved] = newStops.splice(index, 1);
    newStops.splice(targetIndex, 0, moved);
    // Reasignar orden secuencialmente
    const reordered = newStops.map((s, idx) => ({
      ...s,
      orden: idx + 1,
      codigo: s.codigo || `P${idx + 1}`,
    }));
    setEditStops(reordered);
    setActiveEditStopId(moved.id);
  };

  const handleDeleteEditStop = (index: number) => {
    if (editStops.length <= 1) {
      showToast('La ruta debe contener al menos un paradero', 'error');
      return;
    }
    const newStops = editStops.filter((_, idx) => idx !== index).map((s, idx) => ({
      ...s,
      orden: idx + 1,
      codigo: s.codigo || `P${idx + 1}`,
    }));
    setEditStops(newStops);
    setActiveEditStopId(newStops[0]?.id || null);
  };

  const handleAddStopToEdit = () => {
    const nextOrden = editStops.length + 1;
    const lastStop = editStops[editStops.length - 1];
    const newId = `temp_${Date.now()}`;
    const newStop: Paradero = {
      id: newId,
      codigo: `P${nextOrden}`,
      orden: nextOrden,
      nombre: `Paradero ${nextOrden}`,
      direccion: '',
      referencia: '',
      lat: lastStop?.lat ? Number((lastStop.lat + 0.003).toFixed(6)) : -12.0454,
      lng: lastStop?.lng ? Number((lastStop.lng + 0.003).toFixed(6)) : -76.9535,
    };
    setEditStops([...editStops, newStop]);
    setActiveEditStopId(newId);
    setGeoSearchQuery('');
    setGeoResults([]);
    showToast(`Paradero #${nextOrden} añadido. Puedes buscar su ubicación en el buscador del mapa.`, 'info');
  };

  const handleUpdateEditStopField = (id: string, field: keyof Paradero, value: any) => {
    setEditStops(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSelectGeoInEdit = (r: GeocodeResult) => {
    const lat = parseFloat(r.lat.toFixed(6));
    const lng = parseFloat(r.lon.toFixed(6));
    const parts = r.display_name.split(',');
    const shortName = parts[0].trim();
    const cleanAddress = parts.slice(0, 3).join(',').trim();

    if (activeEditStopId) {
      setEditStops(prev => prev.map(s => {
        if (s.id !== activeEditStopId) return s;
        const isDefault = !s.nombre || s.nombre.startsWith('Paradero') || s.nombre.startsWith('Nuevo Paradero');
        return {
          ...s,
          nombre: isDefault ? shortName : s.nombre,
          direccion: cleanAddress || r.display_name,
          especificacion: cleanAddress || r.display_name,
          lat,
          lng,
        };
      }));
      const target = editStops.find(s => s.id === activeEditStopId);
      showToast(`Ubicación asignada a ${target?.nombre || 'paradero'}: [${lat}, ${lng}]`, 'success');
      setGeoResults([]);
    } else {
      const nextOrden = editStops.length + 1;
      const newId = `temp_${Date.now()}`;
      const newStop: Paradero = {
        id: newId,
        codigo: `P${nextOrden}`,
        orden: nextOrden,
        nombre: shortName || `Paradero ${nextOrden}`,
        direccion: cleanAddress || r.display_name,
        especificacion: cleanAddress || r.display_name,
        referencia: '',
        lat,
        lng,
      };
      setEditStops(prev => [...prev, newStop]);
      setActiveEditStopId(newId);
      showToast(`Paradero #${nextOrden} añadido con ubicación: [${lat}, ${lng}]`, 'success');
      setGeoResults([]);
    }
  };

  const handleEditRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRuta) return;
    if (!routeForm.nombre.trim()) {
      showToast('El nombre de la ruta es obligatorio', 'error');
      return;
    }
    if (editStops.length === 0) {
      showToast('Debes mantener al menos un paradero en la ruta', 'error');
      return;
    }

    // Validar coordenadas de los paraderos
    for (const p of editStops) {
      if (p.lat == null || p.lng == null || isNaN(p.lat) || isNaN(p.lng) ||
          p.lat < -90 || p.lat > 90 || p.lng < -180 || p.lng > 180) {
        showToast(`Coordenadas inválidas en paradero #${p.orden} (${p.nombre})`, 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await postgresService.updateRuta(selectedRuta.id, {
        nombre: routeForm.nombre.trim(),
        zona: routeForm.zona,
        turno: routeForm.turno,
        dias: routeForm.dias,
        horaSalida: routeForm.horaSalida,
        activa: routeForm.activa,
        estado: routeForm.estado,
        paraderos: editStops.map((s, idx) => ({
          codigo: s.codigo || `P${idx + 1}`,
          orden: idx + 1,
          nombre: s.nombre.trim() || `Paradero ${idx + 1}`,
          direccion: (s.direccion || s.especificacion || '').trim(),
          referencia: (s.referencia || '').trim(),
          lat: s.lat,
          lng: s.lng,
        })),
      });

      if (res.ok) {
        showToast(`Ruta "${routeForm.nombre}" guardada correctamente`, 'success');
        setIsEditOpen(false);
        await fetchRutas();
        fetchRutaETA(selectedRuta.id);
      } else {
        showToast(res.error || 'No se pudo guardar. Revisa los datos e inténtalo de nuevo.', 'error');
      }
    } catch {
      showToast('Error al actualizar la ruta', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Delete route ───────────────────────────────────────────────────────────
  const handleDeleteRoute = async () => {
    if (!selectedRuta) return;
    setSaving(true);
    try {
      const ok = await postgresService.deleteRuta(selectedRuta.id);
      if (ok) {
        showToast(`Ruta "${selectedRuta.nombre}" eliminada correctamente`, 'success');
        setIsDeleteOpen(false);
        setSelectedRuta(null);
        await fetchRutas();
      } else {
        showToast('Error al eliminar la ruta', 'error');
      }
    } catch {
      showToast('Error al eliminar la ruta', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Paradero detail + Mapillary ────────────────────────────────────────────
  const handleOpenParaderoDetail = async (p: Paradero) => {
    setSelectedParadero(p);
    setIsDetailOpen(true);
    setParaderoFoto(null);
    setFotoRazon(null);
    setLoadingFoto(true);

    const requestId = `${p.id}_${p.lat}_${p.lng}_${Date.now()}`;
    activeParaderoReqRef.current = requestId;

    try {
      const resp = await postgresService.getParaderoFoto(p.id);
      if (activeParaderoReqRef.current !== requestId) return;
      if (resp?.foto) {
        setParaderoFoto(resp.foto);
      } else {
        setFotoRazon(
          resp?.razon || 'No se encontraron imágenes verificables de este paradero en la ubicación registrada'
        );
      }
    } catch {
      if (activeParaderoReqRef.current !== requestId) return;
      setFotoRazon('No se pudo conectar con el servicio de imágenes');
    } finally {
      if (activeParaderoReqRef.current === requestId) setLoadingFoto(false);
    }
  };

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filteredRutas = rutas.filter(r => {
    const matchesSearch =
      (r.nombre || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.origen || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.destino || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesZona = zonaFilter === 'Todas' || r.zona === zonaFilter;
    return matchesSearch && matchesZona;
  });

  const totalRutas = rutas.length;
  const totalParaderos = rutas.reduce((acc, r) => acc + (r.paraderos?.length || 0), 0);
  const rutasActivas = rutas.filter(r => r.activa !== false && r.estado !== 'Inactiva').length;
  const rutasProgramadas = rutas.filter(r => r.estado === 'Programada').length;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <AdminLayout>
      <PageHeader
        title="Rutas"
        subtitle="Gestiona los recorridos y paraderos de transporte institucional."
        buttonLabel="+ Nueva ruta"
        onButtonClick={openCreateRoute}
      />

      {/* STATS */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-title">TOTAL DE RUTAS</span>
          <div className="stat-content">
            <div className="stat-icon"><Map size={22} /></div>
            <div>
              <div className="stat-value">{totalRutas}</div>
              <div className="stat-subtitle">Rutas registradas</div>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-title">PARADEROS REGISTRADOS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(0,180,216,0.1)', color: 'var(--secondary-cyan)' }}>
              <MapPin size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--secondary-cyan)' }}>{totalParaderos}</div>
              <div className="stat-subtitle">Puntos georreferenciados</div>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-title">RUTAS ACTIVAS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(46,204,113,0.1)', color: 'var(--success)' }}>
              <Navigation size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{rutasActivas}</div>
              <div className="stat-subtitle">En operación</div>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-title">RUTAS PROGRAMADAS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(212,172,13,0.1)', color: '#d4ac0d' }}>
              <Clock size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: '#d4ac0d' }}>{rutasProgramadas}</div>
              <div className="stat-subtitle">Turno tarde / noche</div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '50px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ width: '28px', height: '28px', margin: '0 auto 10px', border: '3px solid rgba(0,180,216,0.2)', borderTopColor: 'var(--secondary-cyan)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
          {/* LEFT: ROUTE LIST */}
          <div className="card">
            {/* Search + Zone filter */}
            <div style={{ marginBottom: '15px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <input
                type="text"
                className="search-box"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', outline: 'none' }}
                placeholder="Buscar ruta..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {ZONAS.map(z => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZonaFilter(z)}
                    style={{
                      padding: '3px 10px',
                      borderRadius: '12px',
                      border: '1px solid',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      backgroundColor: zonaFilter === z
                        ? (ZONA_COLORS[z] || 'var(--secondary-cyan)')
                        : 'transparent',
                      color: zonaFilter === z ? '#fff' : (ZONA_COLORS[z] || 'var(--text-muted)'),
                      borderColor: ZONA_COLORS[z] || 'var(--border-color)',
                      transition: 'all 0.15s',
                    }}
                  >
                    {z === 'Todas' ? 'Todas' : ZONA_LABELS[z]}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredRutas.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No hay rutas que coincidan con los filtros.
                </div>
              ) : filteredRutas.map(ruta => {
                const isSelected = selectedRuta?.id === ruta.id;
                const zonaColor = ZONA_COLORS[ruta.zona || ''] || 'var(--secondary-cyan)';
                return (
                  <div
                    key={ruta.id}
                    onClick={() => setSelectedRuta(ruta)}
                    style={{
                      padding: '14px',
                      borderRadius: '8px',
                      border: isSelected ? `2px solid ${zonaColor}` : '1px solid var(--border-color)',
                      backgroundColor: isSelected ? `${zonaColor}0D` : 'var(--white)',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: zonaColor, display: 'inline-block', flexShrink: 0 }} />
                        <strong style={{ fontSize: '0.95rem', color: 'var(--primary-blue)' }}>{ruta.nombre}</strong>
                      </div>
                      <StatusBadge status={ruta.estado} />
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      {ruta.zona && (
                        <span style={{ fontWeight: 600, color: zonaColor, textTransform: 'capitalize' }}>
                          {ZONA_LABELS[ruta.zona] || ruta.zona}
                        </span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={12} /> {ruta.paraderos?.length || 0} paraderos
                      </span>
                      {ruta.turno && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', textTransform: 'capitalize' }}>
                          <Clock size={12} /> {ruta.turno}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: ROUTE DETAIL */}
          {selectedRuta && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Header & actions */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px', marginBottom: '15px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <h2 style={{ fontSize: '1.3rem', color: 'var(--primary-blue)', margin: 0 }}>{selectedRuta.nombre}</h2>
                      <StatusBadge status={selectedRuta.estado} />
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {selectedRuta.direccionRecorrido || `${selectedRuta.origen} → ${selectedRuta.destino}`}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button className="secondary-btn" onClick={openEditRoute}>
                      <Edit3 size={15} /> Editar
                    </button>
                    <button className="secondary-btn" style={{ color: 'var(--danger)', borderColor: 'rgba(231,76,60,0.3)' }} onClick={() => setIsDeleteOpen(true)}>
                      <Trash2 size={15} /> Eliminar
                    </button>
                  </div>
                </div>

                {/* Route metadata badges */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', backgroundColor: 'var(--bg-light)', padding: '12px', borderRadius: '6px', fontSize: '0.82rem' }}>
                  {selectedRuta.zona && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Zona</span>
                      <strong style={{ color: ZONA_COLORS[selectedRuta.zona] || 'var(--primary-blue)', textTransform: 'capitalize' }}>
                        {ZONA_LABELS[selectedRuta.zona] || selectedRuta.zona}
                      </strong>
                    </div>
                  )}
                  {selectedRuta.turno && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Turno</span>
                      <strong style={{ textTransform: 'capitalize' }}>{selectedRuta.turno}</strong>
                    </div>
                  )}
                  {selectedRuta.dias && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Días</span>
                      <strong>{selectedRuta.dias}</strong>
                    </div>
                  )}
                  {selectedRuta.horaSalida && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Horario habitual</span>
                      <strong>{selectedRuta.horaSalida}</strong>
                    </div>
                  )}
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Origen</span>
                    <strong>{selectedRuta.origen || '--'}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Destino</span>
                    <strong>{selectedRuta.destino || '--'}</strong>
                  </div>
                </div>
              </div>

              {/* Map */}
              <div className="card" style={{ padding: '16px' }}>
                <div className="card-header" style={{ marginBottom: '12px' }}>
                  <div className="card-title-group">
                    <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Globe size={18} color="var(--secondary-cyan)" /> Mapa de la ruta
                    </h3>
                    <p className="card-subtitle">Recorrido y paraderos georreferenciados</p>
                  </div>
                  <span className="badge badge-light-blue">{selectedRuta.paraderos?.length || 0} Paraderos</span>
                </div>
                <RouteMap
                  paraderos={selectedRuta.paraderos || []}
                  rutaNombre={selectedRuta.nombre}
                  busEnRuta={selectedRuta.busEnRutaActual}
                  puntos={selectedRuta.puntos}
                  color={selectedRuta.color || ZONA_COLORS[selectedRuta.zona || ''] || '#00b4d8'}
                  onSelectParadero={pMap => {
                    const full = selectedRuta.paraderos?.find(p => p.id === pMap.id);
                    if (full) handleOpenParaderoDetail(full);
                  }}
                />
              </div>

              {/* Stops table */}
              <div className="card" style={{ padding: 0 }}>
                <div style={{ padding: '15px 20px', borderBottom: '1px solid var(--border-color)', fontWeight: 700, color: 'var(--primary-blue)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Paraderos registrados ({selectedRuta.paraderos?.length || 0})</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Coordenadas georreferenciadas</span>
                </div>
                <table className="trips-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Paradero</th>
                      <th>Coordenadas</th>
                      <th>Hora estimada</th>
                      <th>Referencia</th>
                      <th style={{ textAlign: 'center' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRuta.paraderos?.map(p => {
                      const etaCalculado = rutaETA?.paraderos?.find(
                        pe => pe.id === p.id || pe.codigo === p.codigo || pe.orden === p.orden
                      )?.eta;

                      const referenciaText = p.referencia || p.especificacion;

                      return (
                        <tr key={p.id}>
                          <td><strong>#{p.orden}</strong></td>
                          <td><strong>{p.nombre}</strong></td>
                          <td>
                            <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: p.lat ? 'var(--secondary-cyan)' : 'var(--text-muted)' }}>
                              {p.lat ? `[${p.lat.toFixed(4)}, ${p.lng?.toFixed(4)}]` : 'Sin coordenadas'}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.85rem' }}>
                            {loadingETA ? (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Calculando...</span>
                            ) : etaCalculado ? (
                              <strong style={{ color: 'var(--primary-blue)', fontFamily: 'monospace' }}>
                                {etaCalculado}
                              </strong>
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Pendiente de cálculo
                              </span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.8rem', color: referenciaText ? 'var(--text-muted)' : 'var(--text-muted)', fontStyle: referenciaText ? 'normal' : 'italic' }}>
                            {referenciaText || 'No registrado'}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              style={{ background: 'rgba(0,180,216,0.12)', color: 'var(--secondary-cyan)', border: '1px solid rgba(0,180,216,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 600 }}
                              onClick={() => handleOpenParaderoDetail(p)}
                            >
                              <Eye size={13} /> Ver
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── CREATE ROUTE MODAL (3 COLUMNAS: Datos | Mapa | Paraderos) ────────── */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Crear Nueva Ruta de Transporte"
        maxWidth="95vw"
        footer={
          <>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginRight: 'auto' }}>
              {createStops.length} paraderos configurados · Persistencia atómica en PostgreSQL
            </span>
            <button className="secondary-btn" onClick={() => setIsCreateOpen(false)}>Cancelar</button>
            <button className="primary-btn" onClick={handleCreateRoute} disabled={saving}>
              {saving ? 'Guardando en BD...' : 'Guardar ruta'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr 320px', gap: '16px', height: '72vh', maxHeight: '72vh' }}>

          {/* ═══ COL 1: DATOS GENERALES ═══ */}
          <div style={{ overflowY: 'auto', paddingRight: '6px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '0.88rem', color: 'var(--primary-blue)', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Plus size={15} color="var(--secondary-cyan)" /> Datos generales
              </h4>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Código / ID de ruta</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. RT-NOR-01"
                    value={routeForm.id}
                    onChange={e => setRouteForm({ ...routeForm, id: e.target.value.toUpperCase() })}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: 600 }}
                  />
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '2px', display: 'block' }}>
                    Identificador único para la base de datos
                  </span>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Nombre de la ruta</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. CAMPUS - MEGA PLAZA"
                    value={routeForm.nombre}
                    onChange={e => setRouteForm({ ...routeForm, nombre: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Zona</label>
                  <select
                    value={routeForm.zona}
                    onChange={e => {
                      const newZona = e.target.value;
                      const currentPrefix = `RT-${routeForm.zona.toUpperCase().slice(0, 3)}`;
                      let newId = routeForm.id;
                      if (!routeForm.id || routeForm.id.startsWith(currentPrefix)) {
                        newId = generateSuggestedRouteId(newZona, rutas);
                      }
                      setRouteForm({ ...routeForm, zona: newZona, id: newId });
                    }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  >
                    <option value="norte">Norte</option>
                    <option value="sur">Sur</option>
                    <option value="este">Este</option>
                    <option value="oeste">Oeste</option>
                  </select>
                </div>

                {/* Información sobre programación de operación */}
                <div style={{ backgroundColor: 'var(--bg-light)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--primary-blue)', display: 'block', marginBottom: '2px' }}>Recorrido Geográfico</strong>
                  Los días y horarios recurrentes de salida se configuran centralizadamente en el módulo <strong>Viajes</strong>.
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Estado</label>
                  <select
                    value={routeForm.activa ? 'Activa' : 'Inactiva'}
                    onChange={e => setRouteForm({ ...routeForm, activa: e.target.value === 'Activa', estado: e.target.value as RouteStatus })}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  >
                    <option value="Activa">Activa</option>
                    <option value="Programada">Programada</option>
                    <option value="Inactiva">Inactiva</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* ═══ COL 2: MAPA INTERACTIVO + BUSCADOR ═══ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            {/* Buscador geográfico */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '10px 12px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--primary-blue)',
                  margin: 0
                }}>
                  <Search size={14} color="var(--secondary-cyan)" />
                  Buscador de direcciones (OpenStreetMap)
                </label>
                {activeCreateStopId && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--secondary-cyan)', fontWeight: 600 }}>
                    Asignando a: #{createStops.find(s => s.id === activeCreateStopId)?.orden ?? ''} {createStops.find(s => s.id === activeCreateStopId)?.nombre ?? ''}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  placeholder="Buscar calle, paradero, avenida..."
                  value={geoSearchQuery}
                  onChange={e => setGeoSearchQuery(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleSearchGeocoding(e); } }}
                  style={{ flex: 1, fontSize: '0.8rem', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
                />
                <button
                  type="button"
                  className="primary-btn"
                  style={{ padding: '6px 12px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                  onClick={handleSearchGeocoding}
                  disabled={geoSearching}
                >
                  {geoSearching ? '...' : 'Buscar'}
                </button>
              </div>
              {geoResults.length > 0 && (
                <div style={{ marginTop: '6px', maxHeight: '110px', overflowY: 'auto', background: '#fff', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                  {geoResults.map(r => (
                    <div
                      key={r.place_id}
                      onClick={() => handleSelectGeoInCreate(r)}
                      style={{
                        padding: '5px 10px',
                        borderBottom: '1px solid #f1f5f9',
                        cursor: 'pointer',
                        fontSize: '0.76rem',
                        transition: 'background 0.1s',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,180,216,0.08)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div style={{ fontWeight: 600, color: 'var(--primary-blue)' }}>{r.display_name.split(',')[0]}</div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.display_name}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mapa interactivo */}
            <div style={{
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              overflow: 'hidden',
              flex: 1,
              minHeight: '300px',
            }}>
              <RouteMap
                paraderos={createStops as any}
                rutaNombre={routeForm.nombre || 'Nueva Ruta'}
                selectedParaderoId={activeCreateStopId}
                color={ZONA_COLORS[routeForm.zona] || '#00b4d8'}
                height="100%"
                onSelectParadero={(pMap) => setActiveCreateStopId(pMap.id)}
              />
            </div>
          </div>

          {/* ═══ COL 3: TIMELINE DE PARADEROS ═══ */}
          <div style={{ overflowY: 'auto', paddingRight: '4px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: '#fff', zIndex: 2, paddingBottom: '6px', borderBottom: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--primary-blue)', margin: 0, display: 'flex', alignItems: 'center', gap: '5px' }}>
                <MapPin size={14} color="var(--secondary-cyan)" /> Paraderos ({createStops.length})
              </h4>
              <button
                type="button"
                onClick={handleAddStopToCreate}
                style={{
                  background: 'rgba(0,180,216,0.1)',
                  color: 'var(--secondary-cyan)',
                  border: '1px solid rgba(0,180,216,0.3)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Plus size={12} /> Agregar
              </button>
            </div>

            {createStops.map((stop, idx) => {
              const isActive = activeCreateStopId === stop.id;
              const hasCoords = stop.lat != null && stop.lng != null;
              return (
                <div
                  key={stop.id}
                  onClick={() => setActiveCreateStopId(stop.id)}
                  style={{
                    position: 'relative',
                    marginLeft: '12px',
                    borderLeft: `2px solid ${isActive ? 'var(--secondary-cyan)' : 'var(--border-color)'}`,
                    paddingLeft: '14px',
                    paddingBottom: idx < createStops.length - 1 ? '4px' : '0',
                    transition: 'all 0.15s ease',
                    cursor: 'pointer',
                  }}
                >
                  {/* Timeline dot */}
                  <div style={{
                    position: 'absolute',
                    left: '-8px',
                    top: '8px',
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    background: isActive ? 'var(--secondary-cyan)' : hasCoords ? 'var(--primary-blue)' : '#cbd5e1',
                    border: '2px solid #fff',
                    boxShadow: isActive ? '0 0 8px rgba(8,184,232,0.5)' : '0 1px 3px rgba(0,0,0,0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    color: '#fff',
                    zIndex: 1,
                  }}>
                    {idx + 1}
                  </div>

                  <div style={{
                    background: isActive ? '#ffffff' : '#f8fafc',
                    border: isActive ? '2px solid var(--secondary-cyan)' : '1px solid var(--border-color)',
                    boxShadow: isActive ? '0 3px 12px rgba(0, 180, 216, 0.15)' : 'none',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    transition: 'all 0.15s ease',
                  }}>
                    {/* Stop header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isActive ? '8px' : '4px' }}>
                      <div onClick={e => e.stopPropagation()} style={{ flex: 1, marginRight: '8px' }}>
                        <input
                          type="text"
                          placeholder="Nombre del paradero"
                          value={stop.nombre}
                          onChange={e => handleUpdateCreateStopField(stop.id, 'nombre', e.target.value)}
                          style={{
                            fontSize: '0.85rem',
                            fontWeight: 700,
                            color: 'var(--primary-blue)',
                            padding: '4px 6px',
                            border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
                            borderRadius: '4px',
                            background: isActive ? '#ffffff' : 'transparent',
                            width: '100%',
                            transition: 'border 0.15s',
                          }}
                          onFocus={e => (e.currentTarget.style.borderColor = 'var(--secondary-cyan)')}
                          onBlur={e => (e.currentTarget.style.borderColor = isActive ? 'var(--border-color)' : 'transparent')}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '3px' }} onClick={e => e.stopPropagation()}>
                        <button type="button" disabled={idx === 0} onClick={() => handleMoveCreateStop(idx, 'up')} title="Subir"
                          style={{ background: '#f1f5f9', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '3px 5px', cursor: idx === 0 ? 'not-allowed' : 'pointer', color: idx === 0 ? '#cbd5e1' : 'var(--primary-blue)' }}>
                          <ArrowUp size={12} />
                        </button>
                        <button type="button" disabled={idx === createStops.length - 1} onClick={() => handleMoveCreateStop(idx, 'down')} title="Bajar"
                          style={{ background: '#f1f5f9', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '3px 5px', cursor: idx === createStops.length - 1 ? 'not-allowed' : 'pointer', color: idx === createStops.length - 1 ? '#cbd5e1' : 'var(--primary-blue)' }}>
                          <ArrowDown size={12} />
                        </button>
                        <button type="button" onClick={() => handleDeleteCreateStop(idx)} title="Eliminar"
                          style={{ background: 'rgba(231,76,60,0.08)', border: '1px solid rgba(231,76,60,0.2)', borderRadius: '4px', padding: '3px 5px', cursor: 'pointer', color: 'var(--danger)' }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Active detailed stop fields */}
                    {isActive ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }} onClick={e => e.stopPropagation()}>
                        <div>
                          <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>
                            Referencia complementaria
                          </label>
                          <input
                            type="text"
                            placeholder="Ej. Frente a la estación o grifo"
                            value={stop.referencia || ''}
                            onChange={e => handleUpdateCreateStopField(stop.id, 'referencia', e.target.value)}
                            style={{
                              width: '100%',
                              fontSize: '0.78rem',
                              padding: '5px 8px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-color)',
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px', paddingTop: '4px', borderTop: '1px dashed var(--border-color)' }}>
                          <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: hasCoords ? 'var(--secondary-cyan)' : '#e67e22', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <MapPin size={11} />
                            {hasCoords ? `[${Number(stop.lat).toFixed(5)}, ${Number(stop.lng).toFixed(5)}]` : 'Sin coordenadas GPS'}
                          </span>
                          <span style={{ fontSize: '0.66rem', color: 'var(--secondary-cyan)', fontWeight: 600, background: 'rgba(0,180,216,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                            Paradero activo
                          </span>
                        </div>
                      </div>
                    ) : (
                      /* Compact view when inactive */
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                        <span style={{ color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '170px' }}>
                          {stop.referencia || stop.direccion || 'Sin referencia'}
                        </span>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.68rem', color: hasCoords ? 'var(--primary-blue)' : '#e67e22', fontWeight: 600 }}>
                          {hasCoords ? `${Number(stop.lat).toFixed(3)}, ${Number(stop.lng).toFixed(3)}` : 'Sin GPS'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </Modal>

      {/* ── EDIT ROUTE MODAL (3 COLUMNAS: Datos | Mapa | Paraderos) ────────── */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={`Editar recorrido: ${selectedRuta?.nombre}`}
        maxWidth="95vw"
        footer={
          <>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginRight: 'auto' }}>
              {editStops.length} paraderos secuenciados · Guardado atómico en PostgreSQL
            </span>
            <button className="secondary-btn" onClick={() => setIsEditOpen(false)}>Cancelar</button>
            <button className="primary-btn" onClick={handleEditRoute} disabled={saving}>
              {saving ? 'Guardando en BD...' : 'Guardar cambios'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr 320px', gap: '16px', height: '72vh', maxHeight: '72vh' }}>

          {/* ═══ COL 1: DATOS GENERALES ═══ */}
          <div style={{ overflowY: 'auto', paddingRight: '6px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '0.88rem', color: 'var(--primary-blue)', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Edit3 size={15} color="var(--secondary-cyan)" /> Datos generales
              </h4>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Código / ID</label>
                  <input
                    type="text"
                    disabled
                    value={selectedRuta?.id || ''}
                    style={{ width: '100%', background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Nombre de la ruta</label>
                  <input
                    type="text"
                    required
                    value={routeForm.nombre}
                    onChange={e => setRouteForm({ ...routeForm, nombre: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Zona</label>
                  <select
                    value={routeForm.zona}
                    onChange={e => setRouteForm({ ...routeForm, zona: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  >
                    <option value="norte">Norte</option>
                    <option value="sur">Sur</option>
                    <option value="este">Este</option>
                    <option value="oeste">Oeste</option>
                  </select>
                </div>

                {/* Información sobre programación de operación */}
                <div style={{ backgroundColor: 'var(--bg-light)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--primary-blue)', display: 'block', marginBottom: '2px' }}>Recorrido Geográfico</strong>
                  Los días y horarios recurrentes de salida se configuran centralizadamente en el módulo <strong>Viajes</strong>.
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Estado</label>
                  <select
                    value={routeForm.activa ? 'Activa' : 'Inactiva'}
                    onChange={e => setRouteForm({ ...routeForm, activa: e.target.value === 'Activa', estado: e.target.value as RouteStatus })}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}
                  >
                    <option value="Activa">Activa</option>
                    <option value="Programada">Programada</option>
                    <option value="Inactiva">Inactiva</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* ═══ COL 2: MAPA INTERACTIVO + BUSCADOR ═══ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            {/* Buscador geográfico */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '10px 12px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--primary-blue)',
                  margin: 0
                }}>
                  <Search size={14} color="var(--secondary-cyan)" />
                  Buscador de direcciones (OpenStreetMap)
                </label>
                {activeEditStopId && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--secondary-cyan)', fontWeight: 600 }}>
                    Asignando a: #{editStops.find(s => s.id === activeEditStopId)?.orden ?? ''} {editStops.find(s => s.id === activeEditStopId)?.nombre ?? ''}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  placeholder="Buscar calle, paradero..."
                  value={geoSearchQuery}
                  onChange={e => setGeoSearchQuery(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleSearchGeocoding(e); } }}
                  style={{ flex: 1, fontSize: '0.8rem', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}
                />
                <button
                  type="button"
                  className="primary-btn"
                  style={{ padding: '6px 12px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                  onClick={handleSearchGeocoding}
                  disabled={geoSearching}
                >
                  {geoSearching ? '...' : 'Buscar'}
                </button>
              </div>
              {geoResults.length > 0 && (
                <div style={{ marginTop: '6px', maxHeight: '110px', overflowY: 'auto', background: '#fff', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                  {geoResults.map(r => (
                    <div
                      key={r.place_id}
                      onClick={() => handleSelectGeoInEdit(r)}
                      style={{
                        padding: '5px 10px',
                        borderBottom: '1px solid #f1f5f9',
                        cursor: 'pointer',
                        fontSize: '0.76rem',
                        transition: 'background 0.1s',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,180,216,0.08)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div style={{ fontWeight: 600, color: 'var(--primary-blue)' }}>{r.display_name.split(',')[0]}</div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.display_name}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mapa interactivo */}
            <div style={{
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              overflow: 'hidden',
              flex: 1,
              minHeight: '300px',
            }}>
              <RouteMap
                paraderos={editStops as any}
                rutaNombre={routeForm.nombre}
                selectedParaderoId={activeEditStopId}
                color={ZONA_COLORS[routeForm.zona] || '#00b4d8'}
                height="100%"
                onSelectParadero={(pMap) => setActiveEditStopId(pMap.id)}
              />
            </div>
          </div>

          {/* ═══ COL 3: TIMELINE DE PARADEROS ═══ */}
          <div style={{ overflowY: 'auto', paddingRight: '4px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: '#fff', zIndex: 2, paddingBottom: '6px', borderBottom: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--primary-blue)', margin: 0, display: 'flex', alignItems: 'center', gap: '5px' }}>
                <MapPin size={14} color="var(--secondary-cyan)" /> Paraderos ({editStops.length})
              </h4>
              <button
                type="button"
                onClick={handleAddStopToEdit}
                style={{
                  background: 'rgba(0,180,216,0.1)',
                  color: 'var(--secondary-cyan)',
                  border: '1px solid rgba(0,180,216,0.3)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Plus size={12} /> Agregar
              </button>
            </div>

            {editStops.map((stop, idx) => {
              const isActive = activeEditStopId === stop.id;
              const hasCoords = stop.lat != null && stop.lng != null;
              return (
                <div
                  key={stop.id}
                  onClick={() => setActiveEditStopId(stop.id)}
                  style={{
                    position: 'relative',
                    marginLeft: '12px',
                    borderLeft: `2px solid ${isActive ? 'var(--secondary-cyan)' : 'var(--border-color)'}`,
                    paddingLeft: '14px',
                    paddingBottom: idx < editStops.length - 1 ? '4px' : '0',
                    transition: 'all 0.15s ease',
                    cursor: 'pointer',
                  }}
                >
                  {/* Timeline dot */}
                  <div style={{
                    position: 'absolute',
                    left: '-8px',
                    top: '8px',
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    background: isActive ? 'var(--secondary-cyan)' : hasCoords ? 'var(--primary-blue)' : '#cbd5e1',
                    border: '2px solid #fff',
                    boxShadow: isActive ? '0 0 8px rgba(8,184,232,0.5)' : '0 1px 3px rgba(0,0,0,0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    color: '#fff',
                    zIndex: 1,
                  }}>
                    {idx + 1}
                  </div>

                  <div style={{
                    background: isActive ? '#ffffff' : '#f8fafc',
                    border: isActive ? '2px solid var(--secondary-cyan)' : '1px solid var(--border-color)',
                    boxShadow: isActive ? '0 3px 12px rgba(0, 180, 216, 0.15)' : 'none',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    transition: 'all 0.15s ease',
                  }}>
                    {/* Stop header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isActive ? '8px' : '4px' }}>
                      <div onClick={e => e.stopPropagation()} style={{ flex: 1, marginRight: '8px' }}>
                        <input
                          type="text"
                          placeholder="Nombre del paradero"
                          value={stop.nombre}
                          onChange={e => handleUpdateEditStopField(stop.id, 'nombre', e.target.value)}
                          style={{
                            fontSize: '0.85rem',
                            fontWeight: 700,
                            color: 'var(--primary-blue)',
                            padding: '4px 6px',
                            border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
                            borderRadius: '4px',
                            background: isActive ? '#ffffff' : 'transparent',
                            width: '100%',
                            transition: 'border 0.15s',
                          }}
                          onFocus={e => (e.currentTarget.style.borderColor = 'var(--secondary-cyan)')}
                          onBlur={e => (e.currentTarget.style.borderColor = isActive ? 'var(--border-color)' : 'transparent')}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '3px' }} onClick={e => e.stopPropagation()}>
                        <button type="button" disabled={idx === 0} onClick={() => handleMoveStop(idx, 'up')} title="Subir"
                          style={{ background: '#f1f5f9', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '3px 5px', cursor: idx === 0 ? 'not-allowed' : 'pointer', color: idx === 0 ? '#cbd5e1' : 'var(--primary-blue)' }}>
                          <ArrowUp size={12} />
                        </button>
                        <button type="button" disabled={idx === editStops.length - 1} onClick={() => handleMoveStop(idx, 'down')} title="Bajar"
                          style={{ background: '#f1f5f9', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '3px 5px', cursor: idx === editStops.length - 1 ? 'not-allowed' : 'pointer', color: idx === editStops.length - 1 ? '#cbd5e1' : 'var(--primary-blue)' }}>
                          <ArrowDown size={12} />
                        </button>
                        <button type="button" onClick={() => handleDeleteEditStop(idx)} title="Eliminar"
                          style={{ background: 'rgba(231,76,60,0.08)', border: '1px solid rgba(231,76,60,0.2)', borderRadius: '4px', padding: '3px 5px', cursor: 'pointer', color: 'var(--danger)' }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Active detailed stop fields */}
                    {isActive ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }} onClick={e => e.stopPropagation()}>
                        <div>
                          <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>
                            Referencia complementaria
                          </label>
                          <input
                            type="text"
                            placeholder="Ej. Frente a la estación o grifo"
                            value={stop.referencia || ''}
                            onChange={e => handleUpdateEditStopField(stop.id, 'referencia', e.target.value)}
                            style={{
                              width: '100%',
                              fontSize: '0.78rem',
                              padding: '5px 8px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-color)',
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px', paddingTop: '4px', borderTop: '1px dashed var(--border-color)' }}>
                          <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: hasCoords ? 'var(--secondary-cyan)' : '#e67e22', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <MapPin size={11} />
                            {hasCoords ? `[${Number(stop.lat).toFixed(5)}, ${Number(stop.lng).toFixed(5)}]` : 'Sin coordenadas GPS'}
                          </span>
                          <span style={{ fontSize: '0.66rem', color: 'var(--secondary-cyan)', fontWeight: 600, background: 'rgba(0,180,216,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                            Paradero activo
                          </span>
                        </div>
                      </div>
                    ) : (
                      /* Compact view when inactive */
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                        <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          {stop.referencia || 'Sin referencia'}
                        </span>
                        <span style={{ fontFamily: 'monospace', color: hasCoords ? 'var(--secondary-cyan)' : '#94a3b8' }}>
                          {hasCoords ? `[${Number(stop.lat).toFixed(4)}, ${Number(stop.lng).toFixed(4)}]` : 'Sin GPS'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {editStops.length === 0 && (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                <MapPin size={28} color="var(--border-color)" style={{ marginBottom: '8px' }} />
                <div>Sin paraderos. Usa el botón «Agregar» y busca la ubicación en el buscador.</div>
              </div>
            )}
          </div>

        </div>
      </Modal>

      {/* ── PARADERO DETAIL MODAL ──────────────────────────────────────────── */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => { setIsDetailOpen(false); setSelectedParadero(null); setParaderoFoto(null); setFotoRazon(null); }}
        title={`Paradero: ${selectedParadero?.nombre || ''}`}
        footer={
          <button className="primary-btn" onClick={() => setIsDetailOpen(false)}>Cerrar</button>
        }
      >
        {selectedParadero && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>Nombre</span>
                <strong style={{ fontSize: '0.9rem', color: 'var(--primary-blue)' }}>{selectedParadero.nombre}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>Dirección</span>
                <strong style={{ fontSize: '0.85rem' }}>{selectedParadero.direccion || selectedParadero.especificacion || 'No registrado'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>Coordenadas GPS</span>
                <strong style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>
                  [{selectedParadero.lat?.toFixed(6) ?? '--'}, {selectedParadero.lng?.toFixed(6) ?? '--'}]
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>Orden / Hora estimada</span>
                <strong style={{ fontSize: '0.9rem' }}>
                  #{selectedParadero.orden} · {rutaETA?.paraderos?.find(pe => pe.id === selectedParadero.id || pe.orden === selectedParadero.orden)?.eta || 'Pendiente de cálculo'}
                </strong>
              </div>
            </div>

            {/* Mapillary photo */}
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden', background: '#fff' }}>
              <div style={{ padding: '10px 14px', background: 'rgba(0,180,216,0.08)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--primary-blue)' }}>
                  <Camera size={16} color="var(--secondary-cyan)" />
                  Fotografía referencial (Mapillary) · Radio: 20 m
                </span>
                {paraderoFoto && (
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{paraderoFoto.attribution}</span>
                )}
              </div>
              <div style={{ padding: '12px', minHeight: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {loadingFoto ? (
                  <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    <div style={{ width: '28px', height: '28px', margin: '0 auto 10px', border: '3px solid rgba(0,180,216,0.2)', borderTopColor: 'var(--secondary-cyan)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                  </div>
                ) : paraderoFoto ? (
                  <div style={{ width: '100%', textAlign: 'center' }}>
                    <img
                      src={paraderoFoto.url}
                      alt={`Fotografía próxima al paradero ${selectedParadero.nombre}`}
                      style={{ width: '100%', maxHeight: '280px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e2e8f0' }}
                    />
                    <div style={{ marginTop: '10px', padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: '#166534' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ShieldCheck size={16} color="#16a34a" />
                        <span><strong>Proximidad verificada:</strong> {paraderoFoto.distancia_metros} m del paradero</span>
                      </div>
                      <span style={{ fontSize: '0.7rem' }}>Radio máx: {paraderoFoto.radio_maximo}m</span>
                    </div>
                    <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>ID: {paraderoFoto.id}{paraderoFoto.capturada_en ? ` · ${new Date(paraderoFoto.capturada_en).toLocaleDateString()}` : ''}</span>
                      <a href={`https://www.mapillary.com/app/?pKey=${paraderoFoto.id}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--secondary-cyan)', textDecoration: 'none' }}>
                        Ver en Mapillary <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px 16px', color: 'var(--text-muted)' }}>
                    <AlertCircle size={32} style={{ opacity: 0.35, marginBottom: '8px' }} />
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-blue)' }}>
                      No hay imágenes disponibles para este paradero
                    </div>
                    {fotoRazon && (
                      <p style={{ fontSize: '0.75rem', marginTop: '6px', maxWidth: '380px', margin: '6px auto 0' }}>
                        {fotoRazon}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ── DELETE CONFIRM MODAL ────────────────────────────────────────────── */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Confirmar Eliminación"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setIsDeleteOpen(false)}>Cancelar</button>
            <button className="primary-btn" style={{ backgroundColor: 'var(--danger)' }} onClick={handleDeleteRoute} disabled={saving}>
              {saving ? 'Eliminando...' : 'Eliminar ruta'}
            </button>
          </>
        }
      >
        <p>¿Estás seguro de que deseas eliminar la ruta <strong>{selectedRuta?.nombre}</strong>?</p>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px' }}>
          Esta acción no se puede deshacer. Se eliminarán también todos sus paraderos.
        </p>
      </Modal>
    </AdminLayout>
  );
};

export default Rutas;
