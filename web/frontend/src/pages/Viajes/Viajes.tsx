import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { showToast } from '../../components/common/Toast';
import {
  postgresService,
  PgViaje,
  PgViajeStats,
  PgProgramacionRuta,
  PgProgramacionStats,
  PgConductor
} from '../../lib/postgresService';
import { Ruta, Bus } from '../../types/admin';
import {
  Calendar,
  Clock,
  Search,
  RefreshCw,
  FileText,
  AlertCircle,
  Sliders,
  Plus,
  Edit2,
  Trash2,
  Route as RouteIcon,
  Bus as BusIcon,
  Users,
  Radio,
  Activity,
  TrendingUp,
  Ban,
  Zap,
  AlertTriangle,
  Layers,
  Play,
  CheckCircle2
} from 'lucide-react';

const DIAS_OPCIONES = [
  { id: 'Lunes a Viernes', label: 'Lun - Vie' },
  { id: 'Lunes a Sábado', label: 'Lun - Sáb' },
  { id: 'Todos los días', label: 'Lun - Dom' },
  { id: 'Fines de Semana', label: 'Sáb - Dom' }
];

// Helper: Formato de fecha en zona horaria America/Lima (YYYY-MM-DD)
const getLimaDateString = (offsetDays: number = 0): string => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
};

const Viajes: React.FC = () => {
  // ── PESTAÑA PRINCIPAL (SOLO 2: OPERACIÓN VS PLANIFICACIÓN) ──────────────────
  const [activeTab, setActiveTab] = useState<'viajes' | 'malla'>('viajes');

  // Fechas de referencia en zona horaria Lima
  const hoyStr = getLimaDateString(0);
  const ayerStr = getLimaDateString(-1);
  const hace7DiasStr = getLimaDateString(-7);

  // ── ESTADOS PESTAÑA 1: GESTIÓN DE VIAJES (HOY + HISTORIAL UNIFICADOS) ─────────
  const [periodoFiltro, setPeriodoFiltro] = useState<'hoy' | 'ayer' | 'semana' | 'rango'>('hoy');
  const [fechaDesde, setFechaDesde] = useState(hoyStr);
  const [fechaHasta, setFechaHasta] = useState(hoyStr);
  const [viajes, setViajes] = useState<PgViaje[]>([]);
  const [viajesStats, setViajesStats] = useState<PgViajeStats>({
    total: 0,
    en_ruta: 0,
    completados: 0,
    programados: 0,
    cancelados: 0,
    pax_en_ruta: 0,
    cap_en_ruta: 0,
    ocupacion_en_ruta: null,
    cerca_al_limite: 0,
    total_pasajeros: 0,
    total_capacidad: 0,
    ocupacion_global: null,
    anomalias_total: 0
  });
  const [loadingViajes, setLoadingViajes] = useState(false);
  const [errorViajes, setErrorViajes] = useState<string | null>(null);
  const [filterRuta, setFilterRuta] = useState('Todas');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [operatingId, setOperatingId] = useState<number | string | null>(null);

  // Modal Cancelación de Contingencia (Obligatorio Motivo)
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [viajeToCancel, setViajeToCancel] = useState<PgViaje | null>(null);
  const [motivoCancel, setMotivoCancel] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // ── ESTADOS PESTAÑA 2: MALLA HORARIA MAESTRA (REGLAS RECURRENTES) ─────────────
  const [programaciones, setProgramaciones] = useState<PgProgramacionRuta[]>([]);
  const [progStats, setProgStats] = useState<PgProgramacionStats>({
    total: 0,
    rutas_cubiertas: 0,
    activas: 0,
    con_bus_titular: 0
  });
  const [loadingProg, setLoadingProg] = useState(false);
  const [errorProg, setErrorProg] = useState<string | null>(null);
  const [filterRutaProg, setFilterRutaProg] = useState('Todas');
  const [searchQueryProg, setSearchQueryProg] = useState('');
  const [isProgModalOpen, setIsProgModalOpen] = useState(false);
  const [editingProg, setEditingProg] = useState<PgProgramacionRuta | null>(null);
  const [progForm, setProgForm] = useState({
    ruta_id: '',
    dias: 'Lunes a Viernes',
    hora_salida: '07:00',
    turno: 'manana' as 'manana' | 'tarde' | 'noche',
    bus_id: '',
    conductor_uid: '',
    activa: true
  });

  // Modal para Generación de Jornada (Asignación interactiva si falta titular)
  const [isGenerarModalOpen, setIsGenerarModalOpen] = useState(false);
  const [pendientesAsignacion, setPendientesAsignacion] = useState<any[]>([]);
  const [asignacionesManuales, setAsignacionesManuales] = useState<Record<number, { bus_id: string; conductor_uid: string }>>({});
  const [loadingPrevia, setLoadingPrevia] = useState(false);

  // Ficha de Auditoría / Detalle de Viaje (Modal compartido)
  const [fichaViaje, setFichaViaje] = useState<PgViaje | null>(null);
  const [fichaDetail, setFichaDetail] = useState<{
    paraderos?: any[];
    pasajeros?: any[];
    aforo?: { capacidad: number; abordados: number; disponible: number; porcentaje: number } | null;
  } | null>(null);
  const [loadingFicha, setLoadingFicha] = useState(false);
  const [isFichaOpen, setIsFichaOpen] = useState(false);

  // ── CATÁLOGOS COMPARTIDOS ───────────────────────────────────────────────────
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [conductores, setConductores] = useState<PgConductor[]>([]);
  const [saving, setSaving] = useState(false);

  // Modal para Salida Extraordinaria Puntual
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    ruta_id: '',
    bus_id: '',
    conductor_uid: '',
    fecha: hoyStr,
    hora_salida: '08:00',
    iniciar_inmediatamente: false
  });
  const [formError, setFormError] = useState('');

  // ── CARGA DE CATÁLOGOS ──────────────────────────────────────────────────────
  const fetchCatalogos = async () => {
    try {
      const [rutasData, busesData, condData] = await Promise.all([
        postgresService.getRutas(),
        postgresService.getBuses(),
        postgresService.getConductores()
      ]);

      setRutas(rutasData || []);
      setBuses(busesData || []);
      setConductores(condData || []);

      if (rutasData && rutasData.length > 0) {
        setScheduleForm(prev => ({ ...prev, ruta_id: prev.ruta_id || rutasData[0].id }));
        setProgForm(prev => ({ ...prev, ruta_id: prev.ruta_id || rutasData[0].id }));
      }
    } catch (err) {
      console.warn('Error al cargar catálogos desde PostgreSQL:', err);
    }
  };

  // ── CARGA UNIFICADA DE VIAJES (HOY O HISTÓRICOS SEGÚN FILTRO) ───────────────
  const fetchViajes = async (silent = false) => {
    try {
      if (!silent) setLoadingViajes(true);
      setErrorViajes(null);

      const params: any = {
        ruta_id: filterRuta !== 'Todas' ? filterRuta : undefined,
        estado: filterEstado !== 'Todos' ? filterEstado : undefined,
        limit: 300
      };

      if (periodoFiltro === 'hoy') {
        params.fecha = 'hoy';
      } else {
        params.fecha_desde = fechaDesde;
        params.fecha_hasta = fechaHasta;
      }

      const res = await postgresService.getViajes(params);
      setViajes(res.data || []);
      setViajesStats(res.stats);
      setLastUpdated(new Date());
    } catch (err: any) {
      console.error('Error al cargar viajes:', err);
      setErrorViajes(err.message || 'Error al conectar con la base de datos PostgreSQL');
      if (!silent) showToast(err.message || 'Error al consultar viajes desde PostgreSQL', 'error');
    } finally {
      if (!silent) setLoadingViajes(false);
    }
  };

  // ── CARGA DE MALLA HORARIA RECURRENTE ───────────────────────────────────────
  const fetchProgramaciones = async () => {
    try {
      setLoadingProg(true);
      setErrorProg(null);
      const res = await postgresService.getProgramaciones({
        ruta_id: filterRutaProg !== 'Todas' ? filterRutaProg : undefined
      });
      setProgramaciones(res.data || []);
      setProgStats(res.stats);
    } catch (err: any) {
      console.error('Error al cargar programaciones:', err);
      setErrorProg(err.message || 'Error al obtener la malla de horarios desde PostgreSQL');
      showToast(err.message || 'Error al obtener malla de horarios', 'error');
    } finally {
      setLoadingProg(false);
    }
  };

  // Cambio de periodo temporal rápido
  const handleSelectPeriodo = (p: 'hoy' | 'ayer' | 'semana' | 'rango') => {
    setPeriodoFiltro(p);
    if (p === 'hoy') {
      setFechaDesde(hoyStr);
      setFechaHasta(hoyStr);
    } else if (p === 'ayer') {
      setFechaDesde(ayerStr);
      setFechaHasta(ayerStr);
    } else if (p === 'semana') {
      setFechaDesde(hace7DiasStr);
      setFechaHasta(hoyStr);
    }
  };

  // Carga inicial de catálogos
  useEffect(() => {
    fetchCatalogos();
  }, []);

  // Efecto principal de carga y polling (15s en 'hoy', pausado si pestaña está oculta)
  useEffect(() => {
    if (activeTab === 'viajes') {
      fetchViajes();
      if (periodoFiltro === 'hoy') {
        const interval = setInterval(() => {
          if (document.visibilityState === 'visible') {
            fetchViajes(true);
          }
        }, 15000);

        const handleVisibilityChange = () => {
          if (document.visibilityState === 'visible') {
            fetchViajes(true);
          }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
          clearInterval(interval);
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
      }
    } else if (activeTab === 'malla') {
      fetchProgramaciones();
    }
  }, [activeTab, periodoFiltro, fechaDesde, fechaHasta, filterRuta, filterEstado, filterRutaProg]);

  // ── ACCIONES OPERATIVAS DE AUDITORÍA Y CONTINGENCIA ────────────────────────
  const handleOpenCancelModal = (viaje: PgViaje) => {
    setViajeToCancel(viaje);
    setMotivoCancel('');
    setCancelModalOpen(true);
  };

  const handleConfirmCancelViaje = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viajeToCancel) return;
    if (!motivoCancel.trim()) {
      showToast('Debe ingresar el motivo de cancelación obligatorio', 'error');
      return;
    }
    try {
      setCancelling(true);
      const res = await postgresService.cancelarViaje(viajeToCancel.id, motivoCancel.trim());
      if (res.ok) {
        showToast(res.message || `Servicio #${viajeToCancel.id} cancelado`, 'info');
        setCancelModalOpen(false);
        await fetchViajes(true);
      } else {
        showToast(res.error || 'Error al cancelar viaje', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión', 'error');
    } finally {
      setCancelling(false);
    }
  };

  // ── GENERAR SALIDAS DEL DÍA (SIN MOCKS NI ASIGNACIONES FALSAS) ──────────────
  const handleGenerarJornadaClick = async () => {
    try {
      setLoadingPrevia(true);
      const previa = await postgresService.getGenerarJornadaPrevia(hoyStr);
      if (!previa.ok || !previa.data) {
        showToast(previa.error || 'Error al consultar reglas aplicables de hoy', 'error');
        return;
      }

      const { pendientes_asignacion, listas_para_crear, ya_existen } = previa.data;

      if (pendientes_asignacion.length > 0) {
        setPendientesAsignacion(pendientes_asignacion);
        const map: Record<number, { bus_id: string; conductor_uid: string }> = {};
        pendientes_asignacion.forEach((p: any) => {
          map[p.regla_id] = {
            bus_id: p.bus_id || (buses[0]?.id ?? ''),
            conductor_uid: p.conductor_uid || (conductores[0]?.uid ?? '')
          };
        });
        setAsignacionesManuales(map);
        setIsGenerarModalOpen(true);
      } else if (listas_para_crear.length > 0) {
        if (!window.confirm(`Se generarán ${listas_para_crear.length} salida(s) para la jornada de hoy (${hoyStr}) con sus unidades titulares. ¿Deseas continuar?`)) return;
        await ejecutarGenerarJornada([]);
      } else {
        showToast(`Todas las reglas activas de hoy ya fueron programadas (${ya_existen.length} servicios registrados). No hay duplicados.`, 'info');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al preparar generación de jornada', 'error');
    } finally {
      setLoadingPrevia(false);
    }
  };

  const ejecutarGenerarJornada = async (asignaciones: Array<{ programacion_id: number; bus_id: string; conductor_uid: string }>) => {
    try {
      setSaving(true);
      const res = await postgresService.generarViajesJornada(hoyStr, asignaciones);
      if (res.ok) {
        showToast(res.message || `Jornada generada: ${res.creados.length} servicio(s) creados, ${res.omitidos.length} omitidos.`, 'success');
        setIsGenerarModalOpen(false);
        if (activeTab === 'viajes') await fetchViajes();
        else await fetchProgramaciones();
      } else {
        showToast(res.error || 'Error al generar salidas', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmGenerarModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const asigPayload = Object.entries(asignacionesManuales).map(([reglaId, val]) => ({
      programacion_id: Number(reglaId),
      bus_id: val.bus_id,
      conductor_uid: val.conductor_uid
    }));
    await ejecutarGenerarJornada(asigPayload);
  };

  // ── GESTIÓN DE REGLAS DE MALLA HORARIA ──────────────────────────────────────
  const handleOpenNewProgModal = () => {
    setEditingProg(null);
    setProgForm({
      ruta_id: rutas[0]?.id || '',
      dias: 'Lunes a Viernes',
      hora_salida: '07:00',
      turno: 'manana',
      bus_id: buses[0]?.id || '',
      conductor_uid: conductores[0]?.uid || '',
      activa: true
    });
    setIsProgModalOpen(true);
  };

  const handleOpenEditProgModal = (p: PgProgramacionRuta) => {
    setEditingProg(p);
    setProgForm({
      ruta_id: p.ruta_id,
      dias: p.dias || 'Lunes a Viernes',
      hora_salida: p.hora_salida ? p.hora_salida.slice(0, 5) : '07:00',
      turno: (p.turno as any) || 'manana',
      bus_id: p.bus_id || '',
      conductor_uid: p.conductor_uid || '',
      activa: p.activa !== false
    });
    setIsProgModalOpen(true);
  };

  const handleSaveProgramacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progForm.ruta_id || !progForm.hora_salida) {
      showToast('Selecciona una ruta y una hora válida', 'error');
      return;
    }

    try {
      setSaving(true);
      if (editingProg) {
        const res = await postgresService.updateProgramacion(editingProg.id, progForm);
        if (res.ok) {
          showToast('Regla de horario actualizada', 'success');
          setIsProgModalOpen(false);
          await fetchProgramaciones();
        } else {
          showToast(res.error || 'Error al actualizar regla', 'error');
        }
      } else {
        const res = await postgresService.createProgramacion(progForm);
        if (res.ok) {
          showToast('Nueva regla de horario guardada', 'success');
          setIsProgModalOpen(false);
          await fetchProgramaciones();
        } else {
          showToast(res.error || 'Error al crear regla', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProgramacion = async (p: PgProgramacionRuta) => {
    try {
      const res = await postgresService.updateProgramacion(p.id, { activa: !p.activa });
      if (res.ok) {
        showToast(`Regla ${!p.activa ? 'activada' : 'pausada'} correctamente`, 'info');
        await fetchProgramaciones();
      } else {
        showToast(res.error || 'No se pudo cambiar estado', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión', 'error');
    }
  };

  const handleDeleteProgramacion = async (id: number | string) => {
    if (!window.confirm('¿Eliminar esta regla de horario recurrente? (Los viajes históricos pasados se conservan intactos)')) return;
    try {
      const res = await postgresService.deleteProgramacion(id);
      if (res.ok) {
        showToast('Regla eliminada', 'info');
        await fetchProgramaciones();
      } else {
        showToast(res.error || 'Error al eliminar regla', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión', 'error');
    }
  };

  // ── DETALLE / FICHA DE VIAJE ────────────────────────────────────────────────
  const handleOpenFicha = async (viaje: PgViaje) => {
    setFichaViaje(viaje);
    setIsFichaOpen(true);
    setLoadingFicha(true);
    try {
      const [viajeRes, aforoRes] = await Promise.all([
        postgresService.getViaje(viaje.id),
        postgresService.getAforo(viaje.id)
      ]);
      if (viajeRes.ok && viajeRes.data) {
        setFichaDetail({
          paraderos: viajeRes.data.paraderos || [],
          pasajeros: viajeRes.data.pasajeros || [],
          aforo: aforoRes || viajeRes.data.aforo || null
        });
      } else {
        setFichaDetail(null);
      }
    } catch {
      setFichaDetail(null);
    } finally {
      setLoadingFicha(false);
    }
  };

  // ── REGISTRO DE SALIDA EXTRAORDINARIA PUNTUAL ───────────────────────────────
  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!scheduleForm.ruta_id) { setFormError('Selecciona una ruta.'); return; }
    if (!scheduleForm.bus_id) { setFormError('Selecciona un bus.'); return; }
    if (!scheduleForm.conductor_uid) { setFormError('Selecciona un conductor.'); return; }
    if (!scheduleForm.hora_salida) { setFormError('Indica la hora programada de salida.'); return; }

    try {
      setSaving(true);
      const res = await postgresService.programarViaje({
        ruta_id: scheduleForm.ruta_id,
        bus_id: scheduleForm.bus_id,
        conductor_uid: scheduleForm.conductor_uid,
        fecha: scheduleForm.fecha,
        hora_salida: scheduleForm.hora_salida,
        iniciar_inmediatamente: scheduleForm.iniciar_inmediatamente
      });

      if (res.ok && res.data) {
        showToast(res.message || 'Salida registrada exitosamente', 'success');
        setIsScheduleOpen(false);
        await fetchViajes();
      } else {
        setFormError(res.error || 'Error al registrar el viaje');
        showToast(res.error || 'Error al registrar viaje', 'error');
      }
    } catch (err: any) {
      setFormError(err.message || 'Error de conexión');
      showToast(err.message || 'Error de conexión', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── FILTRADO LOCAL SOLO POR TEXTO DE BÚSQUEDA ───────────────────────────────
  const filteredViajes = useMemo(() => {
    if (!searchQuery.trim()) return viajes;
    const q = searchQuery.toLowerCase().trim();
    return viajes.filter(v =>
      String(v.id).includes(q) ||
      (v.ruta_nombre && v.ruta_nombre.toLowerCase().includes(q)) ||
      (v.ruta_id && v.ruta_id.toLowerCase().includes(q)) ||
      (v.bus_id && v.bus_id.toLowerCase().includes(q)) ||
      (v.bus_placa && v.bus_placa.toLowerCase().includes(q)) ||
      (v.conductor_nombre && v.conductor_nombre.toLowerCase().includes(q))
    );
  }, [viajes, searchQuery]);

  const filteredProgramaciones = useMemo(() => {
    if (!searchQueryProg.trim()) return programaciones;
    const q = searchQueryProg.toLowerCase().trim();
    return programaciones.filter(p =>
      (p.ruta_nombre && p.ruta_nombre.toLowerCase().includes(q)) ||
      (p.ruta_id && p.ruta_id.toLowerCase().includes(q)) ||
      (p.bus_id && p.bus_id.toLowerCase().includes(q)) ||
      (p.conductor_nombre && p.conductor_nombre.toLowerCase().includes(q))
    );
  }, [programaciones, searchQueryProg]);

  const handleIniciarViaje = async (v: PgViaje) => {
    try {
      setOperatingId(v.id);
      const res = await postgresService.iniciarViaje(v.id);
      if (res.ok) {
        showToast(`Viaje #${v.id} iniciado (En ruta)`, 'success');
        await fetchViajes();
      } else {
        showToast(res.error || 'No se pudo iniciar el viaje', 'error');
      }
    } finally {
      setOperatingId(null);
    }
  };

  const handleFinalizarViaje = async (v: PgViaje) => {
    try {
      setOperatingId(v.id);
      const res = await postgresService.finalizarViaje(v.id);
      if (res.ok) {
        showToast(`Viaje #${v.id} finalizado`, 'success');
        await fetchViajes();
      } else {
        showToast(res.error || 'No se pudo finalizar el viaje', 'error');
      }
    } finally {
      setOperatingId(null);
    }
  };

  // Helpers
  const formatTime = (timeStr?: string | null) => {
    if (!timeStr) return '—';
    return timeStr.slice(0, 5);
  };

  const getEstadoLabel = (estado: string) => {
    if (estado === 'en_ruta' || estado === 'en_curso') return 'En ruta';
    if (estado === 'finalizado') return 'Finalizado';
    if (estado === 'programado') return 'Programado';
    if (estado === 'cancelado') return 'Cancelado';
    return estado;
  };

  const getTurnoLabel = (turno?: string) => {
    if (turno === 'manana') return 'Mañana';
    if (turno === 'tarde') return 'Tarde';
    if (turno === 'noche') return 'Noche';
    return turno || '—';
  };

  const renderPuntualidad = (v: PgViaje) => {
    if (v.estado === 'cancelado') {
      return <span style={{ color: '#dc2626', fontSize: '0.72rem', fontWeight: 700 }}>Cancelado</span>;
    }
    if (!v.iniciado_en) {
      return <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>Sin registro</span>;
    }
    const diff = v.minutos_desviacion;
    if (diff === null || diff === undefined || isNaN(diff)) {
      return <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>Sin registro</span>;
    }
    if (Math.abs(diff) <= 3) {
      return (
        <span style={{ color: '#16a34a', fontSize: '0.72rem', fontWeight: 700 }}>
          A tiempo ({diff > 0 ? `+${diff}m` : diff < 0 ? `${diff}m` : '0m'})
        </span>
      );
    }
    if (diff > 3) {
      return (
        <span style={{ color: diff <= 10 ? '#d97706' : '#dc2626', fontSize: '0.72rem', fontWeight: 700 }}>
          +{diff}m demora
        </span>
      );
    }
    return (
      <span style={{ color: '#2563eb', fontSize: '0.72rem', fontWeight: 600 }}>
        {diff}m anticipado
      </span>
    );
  };

  const isModoHoy = periodoFiltro === 'hoy';

  return (
    <AdminLayout>
      {/* ── HEADER DINÁMICO ──────────────────────────────────────────────────── */}
      <PageHeader
        title={
          activeTab === 'viajes'
            ? 'Control y Despacho de Viajes'
            : 'Malla Horaria y Frecuencias Maestras'
        }
        subtitle={
          activeTab === 'viajes'
            ? 'Supervisión en tiempo real de ocupación y aforo, despacho de flota y auditoría histórica consolidada.'
            : 'Configuración de reglas maestras semanales de horarios y asignación base de flota y conductores.'
        }
        buttonLabel={
          activeTab === 'viajes'
            ? '+ Salida Extraordinaria'
            : '+ Nueva Regla de Horario'
        }
        onButtonClick={
          activeTab === 'viajes'
            ? () => {
                setFormError('');
                setIsScheduleOpen(true);
              }
            : handleOpenNewProgModal
        }
      />

      {/* ── SELECTOR PRINCIPAL DE 2 PESTAÑAS ─────────────────────────────────── */}
      <div style={{
        display: 'flex',
        gap: '4px',
        borderBottom: '2px solid var(--border-color)',
        marginBottom: '22px'
      }}>
        <button
          onClick={() => setActiveTab('viajes')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 22px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'viajes' ? '3px solid var(--primary-blue)' : '3px solid transparent',
            color: activeTab === 'viajes' ? 'var(--primary-blue)' : 'var(--text-muted)',
            fontWeight: activeTab === 'viajes' ? 700 : 500,
            fontSize: '0.94rem',
            cursor: 'pointer',
            marginBottom: '-2px',
            transition: 'all 0.2s ease'
          }}
        >
          <Activity size={17} style={{ color: activeTab === 'viajes' ? '#0284c7' : 'inherit' }} />
          <span>Gestión y Despacho de Viajes</span>
          <span style={{
            backgroundColor: activeTab === 'viajes' ? 'rgba(2, 132, 199, 0.12)' : 'var(--bg-light)',
            color: activeTab === 'viajes' ? '#0284c7' : 'var(--text-muted)',
            padding: '2px 8px',
            borderRadius: '10px',
            fontSize: '0.75rem',
            fontWeight: 700
          }}>
            {viajesStats.total}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('malla')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 22px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'malla' ? '3px solid var(--primary-blue)' : '3px solid transparent',
            color: activeTab === 'malla' ? 'var(--primary-blue)' : 'var(--text-muted)',
            fontWeight: activeTab === 'malla' ? 700 : 500,
            fontSize: '0.94rem',
            cursor: 'pointer',
            marginBottom: '-2px',
            transition: 'all 0.2s ease'
          }}
        >
          <Layers size={17} />
          <span>Malla Horaria Maestra</span>
          <span style={{
            backgroundColor: activeTab === 'malla' ? 'rgba(24, 43, 92, 0.1)' : 'var(--bg-light)',
            color: activeTab === 'malla' ? 'var(--primary-blue)' : 'var(--text-muted)',
            padding: '2px 8px',
            borderRadius: '10px',
            fontSize: '0.75rem',
            fontWeight: 700
          }}>
            {progStats.total}
          </span>
        </button>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {/* ── TAB 1: GESTIÓN DE VIAJES (EN VIVO + HISTORIAL UNIFICADOS) ─────────── */}
      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'viajes' && (
        <>
          {/* Tarjetas KPI SQL (Cero cálculos locales) */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-title">{isModoHoy ? 'SERVICIOS DE HOY' : 'TOTAL DE SERVICIOS'}</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(24, 43, 92, 0.08)', color: 'var(--primary-blue)' }}>
                  <Calendar size={22} />
                </div>
                <div>
                  <div className="stat-value">{viajesStats.total}</div>
                  <div className="stat-subtitle">
                    {isModoHoy
                      ? `${viajesStats.en_ruta} en ruta · ${viajesStats.completados} completados`
                      : `${viajesStats.completados} completados · ${viajesStats.cancelados} cancelados`}
                  </div>
                </div>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-title">{isModoHoy ? 'UNIDADES EN RUTA' : 'PASAJEROS MOSTRADOS'}</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(46, 204, 113, 0.12)', color: '#2ecc71' }}>
                  {isModoHoy ? <Activity size={22} /> : <Users size={22} />}
                </div>
                <div>
                  <div className="stat-value" style={{ color: '#2ecc71' }}>
                    {isModoHoy ? viajesStats.en_ruta : viajesStats.total_pasajeros}
                  </div>
                  <div className="stat-subtitle">
                    {isModoHoy
                      ? `${viajesStats.pax_en_ruta} pasajeros a bordo ahora`
                      : 'Abordajes registrados en el periodo'}
                  </div>
                </div>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-title">{isModoHoy ? 'OCUPACIÓN EN RUTA' : 'OCUPACIÓN PROMEDIO'}</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 180, 216, 0.1)', color: 'var(--secondary-cyan)' }}>
                  <TrendingUp size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: 'var(--secondary-cyan)' }}>
                    {isModoHoy
                      ? (viajesStats.ocupacion_en_ruta !== null ? `${viajesStats.ocupacion_en_ruta}%` : '—')
                      : (viajesStats.ocupacion_global !== null ? `${viajesStats.ocupacion_global}%` : '—')}
                  </div>
                  <div className="stat-subtitle">
                    {isModoHoy
                      ? `${viajesStats.pax_en_ruta} / ${viajesStats.cap_en_ruta} plazas activas`
                      : 'Eficiencia de ocupación de flota'}
                  </div>
                </div>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-title">{isModoHoy ? 'AFORO CRÍTICO (>=90%)' : 'SERVICIOS CANCELADOS'}</span>
              <div className="stat-content">
                <div className="stat-icon" style={{
                  backgroundColor: (isModoHoy ? viajesStats.cerca_al_limite : viajesStats.cancelados) > 0 ? 'rgba(231, 76, 60, 0.15)' : 'rgba(100, 116, 139, 0.1)',
                  color: (isModoHoy ? viajesStats.cerca_al_limite : viajesStats.cancelados) > 0 ? '#e74c3c' : '#64748b'
                }}>
                  <AlertCircle size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: (isModoHoy ? viajesStats.cerca_al_limite : viajesStats.cancelados) > 0 ? '#e74c3c' : 'inherit' }}>
                    {isModoHoy ? viajesStats.cerca_al_limite : viajesStats.cancelados}
                  </div>
                  <div className="stat-subtitle">
                    {isModoHoy
                      ? (viajesStats.cerca_al_limite > 0 ? 'Unidad(es) al límite de aforo' : 'Ocupación normal')
                      : `${viajesStats.cancelados} viajes no completados`}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Banner de Aviso de Anomalías (Servicios pasados no cerrados) */}
          {viajesStats.anomalias_total > 0 && (
            <div style={{
              background: '#fef3c7',
              border: '1px solid #fde68a',
              borderRadius: '8px',
              padding: '12px 18px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#92400e', fontSize: '0.88rem' }}>
                <AlertTriangle size={20} color="#b45309" />
                <span>
                  <strong>Atención:</strong> Existen <strong>{viajesStats.anomalias_total} servicio(s)</strong> de fechas anteriores que permanecen en estado <em>programado</em> o <em>en ruta</em>. Puedes cerrarlos manualmente con la acción correspondiente.
                </span>
              </div>
              <button
                className="secondary-btn"
                style={{ padding: '6px 12px', fontSize: '0.78rem', borderColor: '#b45309', color: '#b45309', background: '#fffbeb' }}
                onClick={() => {
                  setPeriodoFiltro('rango');
                  setFechaDesde('2026-01-01');
                  setFechaHasta(hoyStr);
                }}
              >
                Ver anomalías en historial
              </button>
            </div>
          )}

          {/* ── BARRA DE HORIZONTE TEMPORAL + FILTROS ──────────────────────────── */}
          <div className="toolbar-card" style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'inline-flex', background: 'var(--bg-light)', padding: '4px', borderRadius: '8px', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => handleSelectPeriodo('hoy')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: periodoFiltro === 'hoy' ? '#FFFFFF' : 'transparent',
                    color: periodoFiltro === 'hoy' ? 'var(--primary-blue)' : 'var(--text-muted)',
                    fontWeight: periodoFiltro === 'hoy' ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    boxShadow: periodoFiltro === 'hoy' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Radio size={13} style={{ color: periodoFiltro === 'hoy' ? '#e74c3c' : 'inherit' }} />
                  <span>En Vivo - Hoy</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectPeriodo('ayer')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: periodoFiltro === 'ayer' ? '#FFFFFF' : 'transparent',
                    color: periodoFiltro === 'ayer' ? 'var(--primary-blue)' : 'var(--text-muted)',
                    fontWeight: periodoFiltro === 'ayer' ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    boxShadow: periodoFiltro === 'ayer' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                  }}
                >
                  Ayer
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectPeriodo('semana')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: periodoFiltro === 'semana' ? '#FFFFFF' : 'transparent',
                    color: periodoFiltro === 'semana' ? 'var(--primary-blue)' : 'var(--text-muted)',
                    fontWeight: periodoFiltro === 'semana' ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    boxShadow: periodoFiltro === 'semana' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                  }}
                >
                  Últimos 7 Días
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectPeriodo('rango')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: periodoFiltro === 'rango' ? '#FFFFFF' : 'transparent',
                    color: periodoFiltro === 'rango' ? 'var(--primary-blue)' : 'var(--text-muted)',
                    fontWeight: periodoFiltro === 'rango' ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    boxShadow: periodoFiltro === 'rango' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                  }}
                >
                  Rango Personalizado...
                </button>
              </div>

              {/* Indicador de Estado en Vivo / Polling */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {isModoHoy && (
                  <>
                    <span style={{
                      display: 'inline-block',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: '#2ecc71',
                      boxShadow: '0 0 6px #2ecc71'
                    }}></span>
                    <span style={{ fontWeight: 600, color: '#16a34a' }}>Auto-actualización (15s)</span>
                    <span>·</span>
                  </>
                )}
                <span>Actualizado: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>

                <button
                  onClick={() => fetchViajes()}
                  className="secondary-btn"
                  title="Actualizar datos"
                  style={{ padding: '6px 10px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <RefreshCw size={13} className={loadingViajes ? 'animate-spin' : ''} />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>

            {/* Fila 2: Inputs de Fecha y Filtros de Búsqueda */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end', flex: 1 }}>
                {periodoFiltro === 'rango' && (
                  <>
                    <div>
                      <label style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Desde</label>
                      <input
                        type="date"
                        value={fechaDesde}
                        onChange={e => setFechaDesde(e.target.value)}
                        style={{ padding: '7px 10px', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Hasta</label>
                      <input
                        type="date"
                        value={fechaHasta}
                        onChange={e => setFechaHasta(e.target.value)}
                        style={{ padding: '7px 10px', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.85rem' }}
                      />
                    </div>
                  </>
                )}

                <div style={{ flex: '1 1 220px', minWidth: '200px' }}>
                  <label style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Búsqueda rápida</label>
                  <div style={{ position: 'relative' }}>
                    <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      placeholder="Buscar por ruta, bus, conductor, ID..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px 7px 32px',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        fontSize: '0.85rem'
                      }}
                    />
                  </div>
                </div>

                <div style={{ minWidth: '170px' }}>
                  <label style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Ruta</label>
                  <select
                    className="filter-select"
                    value={filterRuta}
                    onChange={e => setFilterRuta(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="Todas">Todas las rutas</option>
                    {rutas.map(r => (
                      <option key={r.id} value={r.id}>{r.nombre}</option>
                    ))}
                  </select>
                </div>

                <div style={{ minWidth: '150px' }}>
                  <label style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>Estado</label>
                  <select
                    className="filter-select"
                    value={filterEstado}
                    onChange={e => setFilterEstado(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="Todos">Todos los estados</option>
                    <option value="en_ruta">En ruta (Activos)</option>
                    <option value="programado">Programados</option>
                    <option value="finalizado">Finalizados</option>
                    <option value="cancelado">Cancelados</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* ── TABLA ÚNICA DE VIAJES (OPERACIÓN + AUDITORÍA) ──────────────────── */}
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', fontWeight: 'bold', color: 'var(--primary-blue)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {isModoHoy ? (
                  <Radio size={17} style={{ color: '#e74c3c' }} />
                ) : (
                  <Calendar size={17} style={{ color: 'var(--primary-blue)' }} />
                )}
                {isModoHoy
                  ? `Servicios y Telemetría de Hoy (${new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Lima' })})`
                  : `Registro de Servicios — ${periodoFiltro === 'ayer' ? 'Jornada de Ayer' : `${fechaDesde} al ${fechaHasta}`}`}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {filteredViajes.length} servicio(s) encontrados
              </span>
            </div>

            <div className="trips-table-container">
              <table className="trips-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    {!isModoHoy && <th>Fecha</th>}
                    <th>Salida Prog.</th>
                    <th>Inicio Real</th>
                    <th>Puntualidad</th>
                    <th>Ruta Institucional</th>
                    <th>Bus Asignado</th>
                    <th>Conductor</th>
                    <th>Aforo</th>
                    <th>Estado</th>
                    <th style={{ textAlign: 'right' }}>Gestión / Auditoría</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingViajes ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '35px', color: 'var(--text-muted)' }}>
                        <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                        <p>Cargando información de viajes desde PostgreSQL...</p>
                      </td>
                    </tr>
                  ) : errorViajes ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '35px', color: '#dc2626' }}>
                        <AlertCircle size={26} style={{ margin: '0 auto 8px' }} />
                        <p style={{ fontWeight: 600 }}>Error al consultar viajes desde PostgreSQL</p>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}>{errorViajes}</p>
                        <button className="primary-btn" onClick={() => fetchViajes()} style={{ padding: '6px 14px', fontSize: '0.8rem' }}>
                          Reintentar conexión
                        </button>
                      </td>
                    </tr>
                  ) : filteredViajes.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                        <AlertCircle size={26} style={{ margin: '0 auto 6px', color: '#cbd5e1' }} />
                        <p style={{ fontWeight: 600 }}>No se encontraron servicios para el criterio seleccionado</p>
                        <p style={{ fontSize: '0.8rem' }}>
                          {isModoHoy
                            ? 'Usa «+ Salida Extraordinaria» o genera la jornada desde la «Malla Horaria Maestra».'
                            : 'Prueba ajustando el rango de fechas o los filtros de búsqueda.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredViajes.map(v => {
                      const abordados = v.total_pasajeros_registrados ?? 0;
                      const capacidad = v.capacidad_maxima ?? 40;
                      const disponible = Math.max(capacidad - abordados, 0);
                      const porcentaje = capacidad > 0 ? Math.round((abordados / capacidad) * 100) : 0;
                      const barColor = porcentaje >= 90 ? '#e74c3c' : porcentaje >= 70 ? '#f39c12' : '#2ecc71';
                      const esCercaLimite = porcentaje >= 90;
                      const isOperating = operatingId === v.id;
                      const esHoyViaje = v.fecha === hoyStr;

                      return (
                        <tr key={v.id} style={{ backgroundColor: v.es_anomalia ? 'rgba(254, 243, 199, 0.25)' : undefined }}>
                          <td>
                            <strong style={{ color: 'var(--primary-blue)' }}>#{v.id}</strong>
                            {v.es_anomalia && (
                              <span style={{
                                backgroundColor: '#fef3c7',
                                color: '#b45309',
                                border: '1px solid #fde68a',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                display: 'block',
                                marginTop: '2px'
                              }}>
                                ⚠️ Anomalía
                              </span>
                            )}
                          </td>

                          {!isModoHoy && (
                            <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                              {v.fecha}
                            </td>
                          )}

                          <td>
                            <span style={{ fontWeight: 700, color: 'var(--primary-blue)' }}>
                              {formatTime(v.hora_salida)}
                            </span>
                          </td>

                          <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {v.iniciado_en ? new Date(v.iniciado_en).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' }) : '—'}
                          </td>

                          {/* Puntualidad calculada en SQL */}
                          <td>
                            {renderPuntualidad(v)}
                          </td>

                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--primary-blue)' }}>
                              {v.ruta_nombre || v.ruta_id || '—'}
                            </div>
                            {v.ruta_zona && (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                Zona {v.ruta_zona.toUpperCase()}
                              </span>
                            )}
                          </td>

                          <td>
                            <div><strong>{v.bus_id || '—'}</strong></div>
                            {v.bus_placa && <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{v.bus_placa}</span>}
                          </td>

                          <td>
                            <div style={{ fontSize: '0.85rem' }}>{v.conductor_nombre || '—'}</div>
                          </td>

                          {/* ── COLUMNA DE AFORO (TIEMPO REAL / HISTÓRICO) ── */}
                          <td>
                            <div style={{ minWidth: '130px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                                <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                                  <span style={{ color: 'var(--primary-blue)' }}>{abordados}</span>
                                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}> / {capacidad}</span>
                                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: '3px' }}>pax</span>
                                </div>
                                {esCercaLimite && (
                                  <span style={{
                                    fontSize: '0.65rem',
                                    backgroundColor: 'rgba(231, 76, 60, 0.15)',
                                    color: '#e74c3c',
                                    padding: '1px 5px',
                                    borderRadius: '4px',
                                    fontWeight: 700
                                  }}>
                                    Límite
                                  </span>
                                )}
                              </div>
                              <div style={{ height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                                <div style={{
                                  height: '100%',
                                  width: `${Math.min(porcentaje, 100)}%`,
                                  backgroundColor: barColor,
                                  borderRadius: '3px',
                                  transition: 'width 0.4s ease'
                                }} />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                <span>{porcentaje}% ocupación</span>
                                {v.estado === 'en_ruta' && <span>{disponible} libres</span>}
                              </div>
                            </div>
                          </td>

                          <td>
                            <StatusBadge status={getEstadoLabel(v.estado)} />
                          </td>

                          {/* ── ACCIONES OPERATIVAS Y AUDITORÍA ── */}
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '5px', alignItems: 'center' }}>
                              {/* Iniciar: cuando está programado */}
                              {v.estado === 'programado' && (
                                <button
                                  className="secondary-btn"
                                  disabled={isOperating}
                                  style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#059669', borderColor: '#a7f3d0', background: '#ecfdf5', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  onClick={() => handleIniciarViaje(v)}
                                  title="Iniciar viaje (En ruta)"
                                >
                                  <Play size={12} />
                                  <span>Iniciar</span>
                                </button>
                              )}

                              {/* Finalizar: cuando está en_ruta */}
                              {v.estado === 'en_ruta' && (
                                <button
                                  className="secondary-btn"
                                  disabled={isOperating}
                                  style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#0284c7', borderColor: '#bae6fd', background: '#f0f9ff', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  onClick={() => handleFinalizarViaje(v)}
                                  title="Finalizar viaje"
                                >
                                  <CheckCircle2 size={12} />
                                  <span>Finalizar</span>
                                </button>
                              )}

                              {/* Cancelar: para programado o en_ruta (exige motivo) */}
                              {(v.estado === 'programado' || v.estado === 'en_ruta') && (
                                <button
                                  className="secondary-btn"
                                  disabled={isOperating}
                                  style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                                  onClick={() => handleOpenCancelModal(v)}
                                  title={v.es_anomalia ? 'Cancelar anomalía pendiente' : 'Cancelar por contingencia'}
                                >
                                  <Ban size={12} />
                                </button>
                              )}

                              {/* Ficha Forense / Detalle */}
                              <button
                                className="secondary-btn"
                                style={{ padding: '4px 10px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => handleOpenFicha(v)}
                                title="Ver ficha completa de abordajes y aforo"
                              >
                                <FileText size={12} />
                                <span>Ficha</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {/* ── TAB 2: MALLA HORARIA MAESTRA (REGLAS RECURRENTES) ─────────────────── */}
      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'malla' && (
        <>
          {/* Tarjetas de Indicadores SQL de la Malla */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-title">REGLAS PROGRAMADAS</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(24, 43, 92, 0.08)', color: 'var(--primary-blue)' }}>
                  <Calendar size={22} />
                </div>
                <div>
                  <div className="stat-value">{progStats.total}</div>
                  <div className="stat-subtitle">Horarios maestros de la semana</div>
                </div>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-title">RUTAS CUBIERTAS</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 180, 216, 0.1)', color: 'var(--secondary-cyan)' }}>
                  <RouteIcon size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: 'var(--secondary-cyan)' }}>
                    {progStats.rutas_cubiertas}
                  </div>
                  <div className="stat-subtitle">Rutas con servicio configurado</div>
                </div>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-title">SALIDAS ACTIVAS</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(46, 204, 113, 0.1)', color: 'var(--success)' }}>
                  <Clock size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: 'var(--success)' }}>
                    {progStats.activas}
                  </div>
                  <div className="stat-subtitle">En operación regular</div>
                </div>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-title">UNIDADES TITULARES</span>
              <div className="stat-content">
                <div className="stat-icon" style={{ backgroundColor: 'rgba(241, 196, 15, 0.1)', color: '#d4ac0d' }}>
                  <BusIcon size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: '#d4ac0d' }}>
                    {progStats.con_bus_titular}
                  </div>
                  <div className="stat-subtitle">Con bus titular asignado</div>
                </div>
              </div>
            </div>
          </div>

          {/* Barra de Filtros y Acciones de la Malla */}
          <div className="toolbar-card" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', flex: 1 }}>
              <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Buscar por ruta, bus, conductor..."
                  value={searchQueryProg}
                  onChange={e => setSearchQueryProg(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    fontSize: '0.85rem'
                  }}
                />
              </div>

              <select
                className="filter-select"
                value={filterRutaProg}
                onChange={e => setFilterRutaProg(e.target.value)}
                style={{ minWidth: '180px' }}
              >
                <option value="Todas">Todas las rutas</option>
                {rutas.map(r => (
                  <option key={r.id} value={r.id}>{r.nombre}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={handleGenerarJornadaClick}
                disabled={saving || loadingPrevia}
                className="secondary-btn"
                title="Generar instancias de viaje de hoy a partir de las reglas maestras activas"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', color: '#0369a1', borderColor: '#bae6fd', background: '#f0f9ff', fontWeight: 600 }}
              >
                {loadingPrevia ? <RefreshCw size={14} className="animate-spin" /> : <Zap size={14} />}
                <span>Generar Salidas de Hoy</span>
              </button>

              <button
                onClick={handleOpenNewProgModal}
                className="primary-btn"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px' }}
              >
                <Plus size={15} />
                <span>Nueva Regla de Horario</span>
              </button>

              <button
                onClick={fetchProgramaciones}
                className="secondary-btn"
                title="Actualizar reglas de programación"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px' }}
              >
                <RefreshCw size={14} className={loadingProg ? 'animate-spin' : ''} />
                <span>Actualizar</span>
              </button>
            </div>
          </div>

          {/* Tabla de Reglas de la Malla */}
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', fontWeight: 'bold', color: 'var(--primary-blue)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sliders size={17} style={{ color: 'var(--primary-blue)' }} />
                Malla de Horarios Semanales y Frecuencias Recurrentes
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {filteredProgramaciones.length} regla(s) configurada(s)
              </span>
            </div>

            <div className="trips-table-container">
              <table className="trips-table">
                <thead>
                  <tr>
                    <th>Ruta Institucional</th>
                    <th>Zona</th>
                    <th>Días de Salida</th>
                    <th>Hora Habitual</th>
                    <th>Turno</th>
                    <th>Bus Titular</th>
                    <th>Conductor Asignado</th>
                    <th>Estado</th>
                    <th style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingProg ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                        <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                        <p>Cargando malla de horarios maestros desde PostgreSQL...</p>
                      </td>
                    </tr>
                  ) : errorProg ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '30px', color: '#dc2626' }}>
                        <AlertCircle size={26} style={{ margin: '0 auto 8px' }} />
                        <p style={{ fontWeight: 600 }}>Error al cargar la malla de horarios</p>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}>{errorProg}</p>
                        <button className="primary-btn" onClick={() => fetchProgramaciones()} style={{ padding: '6px 14px', fontSize: '0.8rem' }}>
                          Reintentar
                        </button>
                      </td>
                    </tr>
                  ) : filteredProgramaciones.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '35px', color: 'var(--text-muted)' }}>
                        <AlertCircle size={26} style={{ margin: '0 auto 6px', color: '#cbd5e1' }} />
                        <p style={{ fontWeight: 600 }}>No hay reglas de horario configuradas</p>
                        <p style={{ fontSize: '0.8rem' }}>Usa «Nueva Regla de Horario» para definir las salidas de las rutas.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredProgramaciones.map(p => (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--primary-blue)' }}>
                            {p.ruta_nombre || p.ruta_id}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{p.ruta_id}</span>
                        </td>
                        <td>
                          <span style={{ textTransform: 'capitalize' }}>{p.ruta_zona || 'General'}</span>
                        </td>
                        <td>
                          <strong>{p.dias}</strong>
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: 'var(--primary-blue)' }}>
                            {formatTime(p.hora_salida)}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.82rem' }}>
                            {getTurnoLabel(p.turno)}
                          </span>
                        </td>
                        <td>
                          {p.bus_id ? (
                            <span><strong>{p.bus_id}</strong> {p.bus_placa ? `(${p.bus_placa})` : ''}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                          )}
                        </td>
                        <td>
                          {p.conductor_nombre ? (
                            <span>{p.conductor_nombre}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                          )}
                        </td>
                        <td>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            backgroundColor: p.activa ? 'rgba(46, 204, 113, 0.15)' : 'rgba(100, 116, 139, 0.15)',
                            color: p.activa ? '#16a34a' : '#64748b'
                          }}>
                            {p.activa ? 'Activa' : 'Pausada'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              className="secondary-btn"
                              style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                              onClick={() => handleOpenEditProgModal(p)}
                              title="Editar regla"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              className="secondary-btn"
                              style={{ padding: '4px 8px', fontSize: '0.75rem', color: p.activa ? '#d97706' : '#16a34a' }}
                              onClick={() => handleToggleProgramacion(p)}
                              title={p.activa ? 'Pausar regla' : 'Activar regla'}
                            >
                              {p.activa ? 'Pausar' : 'Activar'}
                            </button>
                            <button
                              className="secondary-btn"
                              style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#e74c3c' }}
                              onClick={() => handleDeleteProgramacion(p.id)}
                              title="Eliminar regla"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── MODAL: GENERACIÓN DE JORNADA CON ASIGNACIÓN DE BUS/CONDUCTOR ──────── */}
      <Modal
        isOpen={isGenerarModalOpen}
        onClose={() => !saving && setIsGenerarModalOpen(false)}
        title={`Asignación de Unidades y Conductores — Jornada de Hoy (${hoyStr})`}
        footer={
          <>
            <button className="secondary-btn" disabled={saving} onClick={() => setIsGenerarModalOpen(false)}>
              Cancelar
            </button>
            <button className="primary-btn" disabled={saving} onClick={handleConfirmGenerarModal}>
              {saving ? 'Generando salidas...' : 'Confirmar y Generar Salidas'}
            </button>
          </>
        }
      >
        <form onSubmit={handleConfirmGenerarModal}>
          <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '6px', padding: '12px 14px', marginBottom: '16px', color: '#0369a1', fontSize: '0.85rem' }}>
            <p style={{ margin: 0, fontWeight: 600 }}>
              Las siguientes reglas aplican a la jornada de hoy pero no tienen bus o conductor titular configurado en la malla horaria.
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#0c4a6e' }}>
              Selecciona la unidad y el conductor correspondiente para cada servicio antes de confirmar la programación en PostgreSQL.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '380px', overflowY: 'auto', paddingRight: '4px' }}>
            {pendientesAsignacion.map((item) => (
              <div
                key={item.regla_id}
                style={{
                  background: 'var(--bg-light)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '12px 14px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <strong style={{ color: 'var(--primary-blue)', fontSize: '0.9rem' }}>
                    {item.ruta_nombre || item.ruta_id}
                  </strong>
                  <span style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.85rem' }}>
                    Salida: {formatTime(item.hora_salida)}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      Bus a despachar *
                    </label>
                    <select
                      value={asignacionesManuales[item.regla_id]?.bus_id || ''}
                      onChange={e => {
                        const val = e.target.value;
                        setAsignacionesManuales(prev => ({
                          ...prev,
                          [item.regla_id]: { ...prev[item.regla_id], bus_id: val }
                        }));
                      }}
                      required
                      style={{ width: '100%', padding: '6px 8px', fontSize: '0.82rem', border: '1px solid var(--border-color)', borderRadius: '6px' }}
                    >
                      <option value="">Seleccione bus...</option>
                      {buses.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.id} ({b.placa}) - {b.estado}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      Conductor a cargo *
                    </label>
                    <select
                      value={asignacionesManuales[item.regla_id]?.conductor_uid || ''}
                      onChange={e => {
                        const val = e.target.value;
                        setAsignacionesManuales(prev => ({
                          ...prev,
                          [item.regla_id]: { ...prev[item.regla_id], conductor_uid: val }
                        }));
                      }}
                      required
                      style={{ width: '100%', padding: '6px 8px', fontSize: '0.82rem', border: '1px solid var(--border-color)', borderRadius: '6px' }}
                    >
                      <option value="">Seleccione conductor...</option>
                      {conductores.map(c => (
                        <option key={c.uid} value={c.uid}>
                          {c.nombre} (Brevete: {c.licencia})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      {/* ── MODAL: NUEVA / EDITAR REGLA DE MALLA HORARIA ──────────────────────── */}
      <Modal
        isOpen={isProgModalOpen}
        onClose={() => !saving && setIsProgModalOpen(false)}
        title={editingProg ? `Editar Regla de Malla — #${editingProg.id}` : 'Nueva Regla Maestra de Horario'}
        footer={
          <>
            <button className="secondary-btn" disabled={saving} onClick={() => setIsProgModalOpen(false)}>
              Cancelar
            </button>
            <button className="primary-btn" disabled={saving} onClick={handleSaveProgramacion}>
              {saving ? 'Guardando...' : editingProg ? 'Actualizar Regla' : 'Guardar Regla'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveProgramacion} className="form-grid">
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label>Ruta Institucional *</label>
            <select
              value={progForm.ruta_id}
              onChange={e => setProgForm({ ...progForm, ruta_id: e.target.value })}
              required
              disabled={Boolean(editingProg)}
            >
              {rutas.map(r => (
                <option key={r.id} value={r.id}>
                  {r.nombre} ({r.id})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Hora Habitual de Salida *</label>
            <input
              type="time"
              required
              value={progForm.hora_salida}
              onChange={e => {
                const val = e.target.value;
                const h = parseInt(val.split(':')[0], 10);
                const t: 'manana' | 'tarde' | 'noche' = h < 12 ? 'manana' : h < 19 ? 'tarde' : 'noche';
                setProgForm({ ...progForm, hora_salida: val, turno: t });
              }}
            />
          </div>

          <div className="form-group">
            <label>Turno Operativo</label>
            <select
              value={progForm.turno}
              onChange={e => setProgForm({ ...progForm, turno: e.target.value as any })}
            >
              <option value="manana">Mañana</option>
              <option value="tarde">Tarde</option>
              <option value="noche">Noche</option>
            </select>
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label>Días de Operación *</label>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
              {DIAS_OPCIONES.map(d => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setProgForm({ ...progForm, dias: d.id })}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '14px',
                    border: '1px solid',
                    borderColor: progForm.dias === d.id ? 'var(--secondary-cyan)' : 'var(--border-color)',
                    backgroundColor: progForm.dias === d.id ? 'rgba(0,180,216,0.12)' : 'white',
                    color: progForm.dias === d.id ? 'var(--primary-blue)' : 'var(--text-muted)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Ej. Lunes a Viernes"
              value={progForm.dias}
              onChange={e => setProgForm({ ...progForm, dias: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Bus Titular Asignado (Opcional)</label>
            <select
              value={progForm.bus_id}
              onChange={e => setProgForm({ ...progForm, bus_id: e.target.value })}
            >
              <option value="">Por asignar el día de la jornada</option>
              {buses.map(b => (
                <option key={b.id} value={b.id}>
                  {b.id} - Placa: {b.placa} ({b.estado})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Conductor Titular (Opcional)</label>
            <select
              value={progForm.conductor_uid}
              onChange={e => setProgForm({ ...progForm, conductor_uid: e.target.value })}
            >
              <option value="">Por asignar el día de la jornada</option>
              {conductores.map(c => (
                <option key={c.uid} value={c.uid}>
                  {c.nombre} (Brevete: {c.licencia})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              type="checkbox"
              id="prog_activa"
              checked={progForm.activa}
              onChange={e => setProgForm({ ...progForm, activa: e.target.checked })}
              style={{ width: '16px', height: '16px', cursor: 'pointer' }}
            />
            <label htmlFor="prog_activa" style={{ margin: 0, cursor: 'pointer', fontWeight: 600, color: 'var(--primary-blue)' }}>
              Regla activa (Participa en la generación de salidas operativas)
            </label>
          </div>
        </form>
      </Modal>

      {/* ── MODAL: REGISTRAR SALIDA EXTRAORDINARIA PUNTUAL ────────────────────── */}
      <Modal
        isOpen={isScheduleOpen}
        onClose={() => !saving && setIsScheduleOpen(false)}
        title="Registrar Salida de Viaje Extraordinaria"
        footer={
          <>
            <button className="secondary-btn" disabled={saving} onClick={() => setIsScheduleOpen(false)}>
              Cancelar
            </button>
            <button className="primary-btn" disabled={saving} onClick={handleScheduleSubmit}>
              {saving ? 'Guardando...' : scheduleForm.iniciar_inmediatamente ? 'Iniciar Salida de Inmediato' : 'Confirmar Registro'}
            </button>
          </>
        }
      >
        <form onSubmit={handleScheduleSubmit} className="form-grid">
          {formError && (
            <div style={{
              gridColumn: 'span 2',
              backgroundColor: '#fee2e2',
              color: '#991b1b',
              padding: '10px 14px',
              borderRadius: '6px',
              fontSize: '0.85rem'
            }}>
              {formError}
            </div>
          )}

          <div className="form-group">
            <label>Ruta *</label>
            <select
              value={scheduleForm.ruta_id}
              onChange={e => setScheduleForm({ ...scheduleForm, ruta_id: e.target.value })}
              required
            >
              {rutas.map(r => (
                <option key={r.id} value={r.id}>
                  {r.nombre} ({r.id})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Bus Asignado *</label>
            <select
              value={scheduleForm.bus_id}
              onChange={e => setScheduleForm({ ...scheduleForm, bus_id: e.target.value })}
              required
            >
              {buses.map(b => (
                <option key={b.id} value={b.id}>
                  {b.id} - Placa: {b.placa} ({b.estado})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Conductor Titular *</label>
            <select
              value={scheduleForm.conductor_uid}
              onChange={e => setScheduleForm({ ...scheduleForm, conductor_uid: e.target.value })}
              required
            >
              {conductores.map(c => (
                <option key={c.uid} value={c.uid}>
                  {c.nombre} (Brevete: {c.licencia}) {c.estado === 'En servicio' ? '· En servicio' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Fecha de Operación *</label>
            <input
              type="date"
              required
              value={scheduleForm.fecha}
              onChange={e => setScheduleForm({ ...scheduleForm, fecha: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Hora Programada de Salida *</label>
            <input
              type="time"
              required
              value={scheduleForm.hora_salida}
              onChange={e => setScheduleForm({ ...scheduleForm, hora_salida: e.target.value })}
            />
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px' }}>
            <input
              type="checkbox"
              id="iniciar_inmediatamente"
              checked={scheduleForm.iniciar_inmediatamente}
              onChange={e => setScheduleForm({ ...scheduleForm, iniciar_inmediatamente: e.target.checked })}
              style={{ width: '18px', height: '18px', cursor: 'pointer' }}
            />
            <label htmlFor="iniciar_inmediatamente" style={{ margin: 0, cursor: 'pointer', fontWeight: 600, color: 'var(--primary-blue)' }}>
              Iniciar viaje de inmediato (Poner unidad en ruta en PostgreSQL)
            </label>
          </div>
        </form>
      </Modal>

      {/* ── MODAL: FICHA COMPLETA DE VIAJE / AUDITORÍA FORENSE DE AFORO ────────── */}
      <Modal
        isOpen={isFichaOpen}
        onClose={() => setIsFichaOpen(false)}
        title={`Expediente y Auditoría de Servicio — Viaje #${fichaViaje?.id}`}
        footer={
          <button className="secondary-btn" onClick={() => setIsFichaOpen(false)}>
            Cerrar Expediente
          </button>
        }
      >
        {fichaViaje && (
          <div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px',
              backgroundColor: 'var(--bg-light)',
              padding: '14px',
              borderRadius: '8px',
              marginBottom: '16px'
            }}>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Ruta</span>
                <strong style={{ color: 'var(--primary-blue)', fontSize: '0.9rem' }}>{fichaViaje.ruta_nombre || fichaViaje.ruta_id}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Fecha de Operación</span>
                <strong style={{ fontSize: '0.9rem' }}>{fichaViaje.fecha}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Estado del Servicio</span>
                <StatusBadge status={getEstadoLabel(fichaViaje.estado)} />
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Unidad de Bus</span>
                <strong>{fichaViaje.bus_id} {fichaViaje.bus_placa ? `(${fichaViaje.bus_placa})` : ''}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Conductor Titular</span>
                <strong>{fichaViaje.conductor_nombre || '—'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Horarios Registrados</span>
                <span style={{ fontSize: '0.8rem', display: 'block' }}>Prog: {formatTime(fichaViaje.hora_salida)}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                  Real: {fichaViaje.iniciado_en ? new Date(fichaViaje.iniciado_en).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' }) : '—'} - {fichaViaje.finalizado_en ? new Date(fichaViaje.finalizado_en).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' }) : '—'}
                </span>
              </div>
            </div>

            {fichaViaje.estado === 'cancelado' && (
              <div style={{
                backgroundColor: '#fee2e2',
                border: '1px solid #fca5a5',
                borderRadius: '6px',
                padding: '10px 14px',
                marginBottom: '16px',
                fontSize: '0.85rem',
                color: '#991b1b'
              }}>
                <strong>Motivo de cancelación registrado:</strong> {fichaViaje.motivo_cancelacion || 'Cancelado por el administrador'}
              </div>
            )}

            {loadingFicha ? (
              <div style={{ padding: '25px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <RefreshCw size={20} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                <p>Cargando detalle completo de paraderos y abordajes...</p>
              </div>
            ) : (
              <>
                {fichaDetail?.aforo && (
                  <div style={{
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    marginBottom: '16px'
                  }}>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary-blue)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Users size={15} /> Supervisión y Auditoría de Ocupación
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '10px' }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--primary-blue)' }}>{fichaDetail.aforo.abordados}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Pasajeros abordados</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#475569' }}>{fichaDetail.aforo.capacidad}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Capacidad máxima</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: fichaDetail.aforo.disponible === 0 ? '#e74c3c' : '#2ecc71' }}>{fichaDetail.aforo.disponible}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Plazas disponibles</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: fichaDetail.aforo.porcentaje >= 90 ? '#e74c3c' : fichaDetail.aforo.porcentaje >= 70 ? '#f39c12' : '#2ecc71' }}>
                          {fichaDetail.aforo.porcentaje}%
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Ocupación final</div>
                      </div>
                    </div>
                    <div style={{ height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        width: `${Math.min(fichaDetail.aforo.porcentaje, 100)}%`,
                        backgroundColor: fichaDetail.aforo.porcentaje >= 90 ? '#e74c3c' : fichaDetail.aforo.porcentaje >= 70 ? '#f39c12' : '#2ecc71',
                        borderRadius: '4px',
                        transition: 'width 0.5s ease'
                      }} />
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', textAlign: 'right' }}>
                      {fichaDetail.aforo.abordados} / {fichaDetail.aforo.capacidad} pasajeros · {fichaDetail.aforo.porcentaje}% de ocupación
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary-blue)', marginBottom: '8px' }}>
                      Paraderos del Recorrido ({fichaDetail?.paraderos?.length || 0})
                    </h4>
                    <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {!fichaDetail?.paraderos || fichaDetail.paraderos.length === 0 ? (
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Sin paraderos configurados.</p>
                      ) : (
                        fichaDetail.paraderos.map((p, idx) => (
                          <div key={p.id || idx} style={{ padding: '6px 10px', background: 'var(--bg-light)', borderRadius: '4px', fontSize: '0.8rem', display: 'flex', gap: '8px' }}>
                            <span style={{ fontWeight: 700, color: 'var(--primary-blue)' }}>{p.orden || idx + 1}.</span>
                            <span>{p.nombre}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary-blue)', marginBottom: '8px' }}>
                      Pasajeros que Abordaron ({fichaDetail?.pasajeros?.length || 0})
                    </h4>
                    <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {!fichaDetail?.pasajeros || fichaDetail.pasajeros.length === 0 ? (
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No se registraron abordajes en este servicio.</p>
                      ) : (
                        fichaDetail.pasajeros.map((p, idx) => (
                          <div key={p.id || idx} style={{ padding: '6px 10px', background: 'white', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
                            <div>
                              <strong>{p.pasajero_nombre || p.pasajero_uid}</strong>
                            </div>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {new Date(p.timestamp || p.abordado_en).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* ── MODAL: CANCELACIÓN POR CONTINGENCIA OPERATIVA ───────────────────── */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => !cancelling && setCancelModalOpen(false)}
        title={`Cancelar Servicio #${viajeToCancel?.id} por Contingencia`}
        footer={
          <>
            <button className="secondary-btn" disabled={cancelling} onClick={() => setCancelModalOpen(false)}>
              Volver sin cancelar
            </button>
            <button
              className="primary-btn"
              disabled={cancelling}
              style={{ background: '#dc2626', borderColor: '#b91c1c' }}
              onClick={handleConfirmCancelViaje}
            >
              {cancelling ? 'Procesando...' : 'Confirmar Cancelación'}
            </button>
          </>
        }
      >
        <form onSubmit={handleConfirmCancelViaje}>
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '12px 14px', marginBottom: '14px', color: '#991b1b', fontSize: '0.85rem' }}>
            <div style={{ fontWeight: 700, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={16} /> Acción de Despacho de Contingencia
            </div>
            <span>Al cancelar el servicio, la unidad saldrá de ruta inmediatamente y el evento quedará registrado en la auditoría con el motivo especificado.</span>
          </div>

          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 600, fontSize: '0.85rem' }}>
              Motivo detallado de la cancelación *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Ej. Falla mecánica en unidad / Bloqueo en vía / Chofer indispuesto..."
              value={motivoCancel}
              onChange={e => setMotivoCancel(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.85rem' }}
            />
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
};

export default Viajes;
