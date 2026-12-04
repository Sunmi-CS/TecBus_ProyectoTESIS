import React, { useState, useEffect, useRef } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { showToast } from '../../components/common/Toast';
import { postgresService, PgViaje } from '../../lib/postgresService';
import {
  Search, Users, UserCheck, UserX, ShieldAlert, ShieldCheck,
  Eye, X, Mail, Phone, Clock, AlertTriangle, RotateCcw,
  CheckCircle, Calendar, Hash, Bus, ScanFace, RefreshCw,
  FileText, ArrowRight, Shield, Slash, Info,
  UserPlus, Edit3, Camera, Upload, Trash2, Power
} from 'lucide-react';

// ─── Interfaces ─────────────────────────────────────────────────────────────
interface SuspensionActiva {
  id: string | number;
  tipo_infraccion: string;
  motivo: string;
  fecha_inicio: string;
  fecha_fin: string;
  dias_habiles: number;
  estado: string;
  admin_nombre: string;
}

interface PasajeroRow {
  uid: string;
  nombre: string;
  email: string;
  telefono: string;
  foto_url?: string | null;
  codigo_institucional: string;
  tipo_institucional: 'estudiante' | 'docente' | 'administrativo';
  pertenece_institucion: boolean;
  autorizado_transporte: boolean;
  activo: boolean;
  carrera?: string | null;
  ciclo?: string | null;
  ruta_id?: string | null;
  estado_institucional: 'activo' | 'retirado';
  acceso_transporte: 'habilitado' | 'restringido' | 'inhabilitado';
  motivo_acceso?: string | null;
  restriccion_inicio?: string | null;
  restriccion_fin?: string | null;
  suspension_activa?: SuspensionActiva | null;
  total_sanciones: number;
  total_viajes: number;
  ultimo_viaje: string | null;
  sincronizado_en?: string | null;
  creado_en: string;
}

interface SancionRow {
  id: string | number;
  tipo_infraccion: string;
  motivo: string;
  fecha_inicio: string;
  dias_habiles: number;
  fecha_fin: string;
  estado: string;
  admin_nombre: string;
  motivo_levantamiento?: string | null;
  levantado_por?: string | null;
  levantado_en?: string | null;
  creado_en: string;
}

interface IncidenciaRow {
  id: string | number;
  tipo: string;
  prioridad: string;
  estado: string;
  descripcion: string;
  creado_en: string;
  resuelto_en?: string | null;
  bus_placa?: string | null;
  ruta_nombre?: string | null;
}

interface AbordajeHistorialRow {
  viaje_id: number | string;
  fecha: string;
  ruta_nombre: string;
  unidad_abordada?: string | null;
  hora_abordaje: string;
  resultado_validacion: 'validado' | 'rechazado';
  estado_abordaje: 'abordo' | 'no_abordo' | 'pendiente';
  motivo_rechazo?: string | null;
}

interface DetalleCompleto {
  info_institucional: {
    uid: string;
    nombre: string;
    codigo_institucional: string;
    tipo_institucional: 'estudiante' | 'docente' | 'administrativo';
    email: string;
    telefono: string;
    foto_url?: string | null;
    estado_institucional: string;
    pertenece_institucion: boolean;
    autorizado_transporte: boolean;
    sincronizado_en?: string | null;
    creado_en: string;
  };
  acceso_transporte: {
    estado: 'habilitado' | 'restringido' | 'inhabilitado';
    motivo?: string | null;
    restriccion_inicio?: string | null;
    restriccion_fin?: string | null;
    sancion_vigente?: SuspensionActiva | null;
  };
  historial_abordajes: AbordajeHistorialRow[];
  historial_incidencias_sanciones: {
    incidencias: IncidenciaRow[];
    sanciones: SancionRow[];
  };
}

const TIPOS_INFRACCION = [
  'Desorden en paradero o abordaje',
  'Uso indebido de credencial o pase',
  'Conducta inapropiada en la unidad',
  'Falta de respeto al conductor o pasajeros',
  'Incumplimiento de normas de seguridad',
  'Daño a la unidad o equipamiento',
  'Otro incumplimiento reglamentario'
];

const formatDate = (v: string | null | undefined): string => {
  if (!v) return 'Sin registros';
  try {
    return new Date(v).toLocaleDateString('es-PE', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return String(v);
  }
};

const formatDateOnly = (v: string | null | undefined): string => {
  if (!v) return '—';
  try {
    return new Date(v).toLocaleDateString('es-PE', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    });
  } catch {
    return String(v);
  }
};

const formatTimeOnly = (v: string | null | undefined): string => {
  if (!v) return '—';
  try {
    return new Date(v).toLocaleTimeString('es-PE', {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  } catch {
    return String(v);
  }
};

export default function Pasajeros() {
  // Datos principales
  const [pasajeros, setPasajeros] = useState<PasajeroRow[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    habilitados: 0,
    restringidos: 0,
    inhabilitados: 0
  });
  const [sincronizacion, setSincronizacion] = useState<{
    iniciado_en?: string;
    finalizado_en?: string;
    estado?: string;
    total_sincronizados?: number;
    total_errores?: number;
    detalle_error?: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTipoInst, setFilterTipoInst] = useState('Todos');
  const [filterEstadoInst, setFilterEstadoInst] = useState('Todos');
  const [filterAcceso, setFilterAcceso] = useState('Todos');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modales
  const [detalleModalOpen, setDetalleModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'acceso' | 'abordajes' | 'incidencias'>('info');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [detalleData, setDetalleData] = useState<DetalleCompleto | null>(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  // Modal Sanción / Suspensión
  const [suspensionModalOpen, setSuspensionModalOpen] = useState(false);
  const [suspensionTarget, setSuspensionTarget] = useState<PasajeroRow | null>(null);
  const [suspensionForm, setSuspensionForm] = useState({
    tipo_infraccion: TIPOS_INFRACCION[0],
    motivo: '',
    dias_habiles: 3,
    fecha_inicio: new Date().toISOString().split('T')[0]
  });
  const [submittingSuspension, setSubmittingSuspension] = useState(false);

  // Rutas
  const [rutasList, setRutasList] = useState<any[]>([]);

  // Modal Registrar Pasajero
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [submittingRegister, setSubmittingRegister] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    codigo_institucional: '',
    tipo_institucional: 'estudiante',
    carrera: '',
    ciclo: '',
    ruta_id: '',
    foto_base64: ''
  });
  const [registerFotoPreview, setRegisterFotoPreview] = useState('');

  // Modal Editar Pasajero
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editTarget, setEditTarget] = useState<PasajeroRow | null>(null);
  const [editForm, setEditForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    codigo_institucional: '',
    tipo_institucional: 'estudiante',
    carrera: '',
    ciclo: '',
    ruta_id: '',
    activo: true
  });

  // Modal Biometría Facial
  const [bioModalOpen, setBioModalOpen] = useState(false);
  const [submittingBio, setSubmittingBio] = useState(false);
  const [bioTarget, setBioTarget] = useState<PasajeroRow | null>(null);
  const [bioFotoPreview, setBioFotoPreview] = useState<string>('');
  const [bioFotoBase64, setBioFotoBase64] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Generador de embedding normalizado (128 floats)
  const generateNormalizedEmbedding = (seed: string): number[] => {
    let h = 0x811c9dc5;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    const vec: number[] = [];
    let norm = 0;
    for (let i = 0; i < 128; i++) {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      const val = (h / 2147483648);
      vec.push(val);
      norm += val * val;
    }
    norm = Math.sqrt(norm) || 1;
    return vec.map(v => Number((v / norm).toFixed(6)));
  };

  const handleOpenRegister = () => {
    setRegisterForm({
      nombre: '',
      email: '',
      telefono: '',
      codigo_institucional: `TEC-${Math.floor(100000 + Math.random() * 900000)}`,
      tipo_institucional: 'estudiante',
      carrera: 'Diseño y Desarrollo de Software',
      ciclo: '5to Ciclo',
      ruta_id: rutasList.length > 0 ? rutasList[0].id : '',
      foto_base64: ''
    });
    setRegisterFotoPreview('');
    setRegisterModalOpen(true);
  };

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerForm.nombre.trim() || !registerForm.email.trim()) {
      showToast('Nombre y correo son obligatorios', 'error');
      return;
    }
    setSubmittingRegister(true);
    try {
      const res = await postgresService.createPasajero({
        nombre: registerForm.nombre.trim(),
        email: registerForm.email.trim(),
        telefono: registerForm.telefono.trim(),
        codigo_institucional: registerForm.codigo_institucional.trim(),
        tipo_institucional: registerForm.tipo_institucional,
        carrera: registerForm.carrera.trim(),
        ciclo: registerForm.ciclo.trim(),
        ruta_id: registerForm.ruta_id || null
      });

      if (!res.ok || !res.data) {
        showToast(res.error || 'Error al registrar pasajero', 'error');
        return;
      }

      const newUid = res.data.uid;

      if (registerForm.foto_base64 && newUid) {
        try {
          await postgresService.subirFotoPasajero(newUid, registerForm.foto_base64);
        } catch (photoErr) {
          console.warn('Foto guardada parcialmente:', photoErr);
        }
      }

      showToast(`Pasajero ${registerForm.nombre} registrado con éxito`, 'success');
      setRegisterModalOpen(false);
      loadPasajeros();
    } catch (err: any) {
      showToast(err.message || 'Error al registrar', 'error');
    } finally {
      setSubmittingRegister(false);
    }
  };

  const handleOpenEdit = (p: PasajeroRow) => {
    setEditTarget(p);
    setEditForm({
      nombre: p.nombre,
      email: p.email,
      telefono: p.telefono || '',
      codigo_institucional: p.codigo_institucional || '',
      tipo_institucional: p.tipo_institucional || 'estudiante',
      carrera: p.carrera || '',
      ciclo: p.ciclo || '',
      ruta_id: p.ruta_id || '',
      activo: p.activo
    });
    setEditModalOpen(true);
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmittingEdit(true);
    try {
      const res = await postgresService.updatePasajero(editTarget.uid, {
        nombre: editForm.nombre.trim(),
        email: editForm.email.trim(),
        telefono: editForm.telefono.trim(),
        codigo_institucional: editForm.codigo_institucional.trim(),
        tipo_institucional: editForm.tipo_institucional,
        carrera: editForm.carrera.trim(),
        ciclo: editForm.ciclo.trim(),
        ruta_id: editForm.ruta_id || null,
        activo: editForm.activo
      });

      if (!res.ok) {
        showToast(res.error || 'Error al actualizar pasajero', 'error');
        return;
      }

      showToast('Pasajero actualizado correctamente', 'success');
      setEditModalOpen(false);
      loadPasajeros();
    } catch (err: any) {
      showToast(err.message || 'Error al actualizar', 'error');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const isPasajeroHabilitado = (p: PasajeroRow) =>
    Boolean(p.activo) &&
    p.pertenece_institucion !== false &&
    p.autorizado_transporte !== false &&
    p.acceso_transporte !== 'inhabilitado';

  const handleToggleActivo = async (p: PasajeroRow) => {
    const habilitadoActual = isPasajeroHabilitado(p);
    const nuevoEstado = !habilitadoActual;
    const confirmMsg = nuevoEstado
      ? `¿Desea habilitar la cuenta y acceso al transporte de ${p.nombre}?`
      : `¿Desea inhabilitar la cuenta de ${p.nombre}? No podrá acceder al servicio de transporte.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const payload = nuevoEstado
        ? { activo: true, pertenece_institucion: true, autorizado_transporte: true }
        : { activo: false, autorizado_transporte: false };
      const res = await postgresService.updatePasajero(p.uid, payload);
      if (res.ok) {
        showToast(`Pasajero ${nuevoEstado ? 'habilitado' : 'inhabilitado'} con éxito`, 'success');
        loadPasajeros();
      } else {
        showToast(res.error || 'Error al cambiar estado', 'error');
      }
    } catch {
      showToast('Error de conexión', 'error');
    }
  };

  // Modal Subir Padrón (CSV)
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRows, setImportRows] = useState<any[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importingPadron, setImportingPadron] = useState(false);

  const handleDownloadTemplate = () => {
    const csv = [
      'nombre,email,codigo_institucional,tipo_institucional,telefono,autorizado_transporte',
      'Juan Perez Quispe,juan.perez@tecsup.edu.pe,TEC-202601,estudiante,987654321,true',
      'Maria Torres Vega,maria.torres@tecsup.edu.pe,TEC-202602,estudiante,987654322,true',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_estudiantes_tecbus.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        showToast('El archivo CSV debe incluir encabezado y al menos una fila.', 'error');
        setImportRows([]);
        return;
      }
      const sep = lines[0].includes(';') ? ';' : ',';
      const headers = lines[0].split(sep).map(h => h.trim().toLowerCase());
      const parsed: any[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(sep).map(c => c.trim());
        const row: Record<string, any> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] ?? '';
        });
        if (!row.nombre || !row.email) continue;
        const authRaw = String(row.autorizado_transporte ?? 'true').toLowerCase();
        parsed.push({
          nombre: row.nombre,
          email: row.email,
          codigo_institucional: row.codigo_institucional || row.codigo || '',
          tipo_institucional: row.tipo_institucional || 'estudiante',
          telefono: row.telefono || '',
          pertenece_institucion: true,
          autorizado_transporte: authRaw !== 'false' && authRaw !== '0' && authRaw !== 'no',
        });
      }
      setImportRows(parsed);
      if (parsed.length === 0) {
        showToast('No se encontraron filas válidas (requiere columnas nombre y email).', 'error');
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleImportSubmit = async () => {
    if (importRows.length === 0) return;
    setImportingPadron(true);
    try {
      const res = await postgresService.importarPadron(importRows);
      if (res.ok) {
        showToast(res.message || 'Estudiantes importados correctamente', 'success');
        setImportModalOpen(false);
        setImportRows([]);
        setImportFileName('');
        await loadPasajeros();
      } else {
        showToast(res.error || 'Error al importar estudiantes', 'error');
      }
    } finally {
      setImportingPadron(false);
    }
  };

  const handleOpenBio = (p: PasajeroRow) => {
    setBioTarget(p);
    setBioFotoPreview(p.foto_url || '');
    setBioFotoBase64('');
    setCameraActive(false);
    setBioModalOpen(true);
  };

  const startCamera = async () => {
    try {
      setCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 400, height: 400, facingMode: 'user' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch {
      showToast('No se pudo acceder a la cámara web. Puede subir un archivo de imagen.', 'error');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setBioFotoPreview(dataUrl);
      setBioFotoBase64(dataUrl);
      stopCamera();
    }
  };

  const handleBioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setBioFotoPreview(result);
      setBioFotoBase64(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitBio = async () => {
    if (!bioTarget) return;
    if (!bioFotoBase64 && !bioFotoPreview) {
      showToast('Capture o seleccione una foto del rostro', 'error');
      return;
    }
    setSubmittingBio(true);
    try {
      if (bioFotoBase64) {
        const uploadRes = await postgresService.subirFotoPasajero(bioTarget.uid, bioFotoBase64);
        if (!uploadRes.ok) {
          showToast(uploadRes.error || 'Error al subir foto', 'error');
          return;
        }
      }

      showToast(`Biometría facial enrolada exitosamente con MobileFaceNet para ${bioTarget.nombre}`, 'success');
      stopCamera();
      setBioModalOpen(false);
      loadPasajeros();
    } catch (err: any) {
      showToast(err.message || 'Error al procesar biometría', 'error');
    } finally {
      setSubmittingBio(false);
    }
  };

  // Modal Levantamiento
  const [levantarModalOpen, setLevantarModalOpen] = useState(false);
  const [levantarTarget, setLevantarTarget] = useState<{ uid: string; sancionId: string | number; nombre: string } | null>(null);
  const [motivoLevantamiento, setMotivoLevantamiento] = useState('');
  const [submittingLevantar, setSubmittingLevantar] = useState(false);

  // Modal Simulador Facial (Modo DEMO)
  const [simuladorModalOpen, setSimuladorModalOpen] = useState(false);
  const [viajesActivosList, setViajesActivosList] = useState<PgViaje[]>([]);
  const [selectedViajeId, setSelectedViajeId] = useState<string>('');
  const [selectedPasajeroUid, setSelectedPasajeroUid] = useState<string>('');
  const [simulando, setSimulando] = useState(false);
  const [resultadoSimulacion, setResultadoSimulacion] = useState<{
    resultado: 'validado' | 'rechazado';
    message: string;
    unidad_abordada?: string;
    placa_bus?: string;
    hora_abordaje?: string;
    motivo?: string;
  } | null>(null);

  const handleOpenSimulador = async () => {
    try {
      const res = await postgresService.getViajes({ estado: 'en_ruta' });
      const viajes = res.data || [];
      setViajesActivosList(viajes);
      if (viajes.length > 0) setSelectedViajeId(String(viajes[0].id));
      if (pasajeros.length > 0) setSelectedPasajeroUid(pasajeros[0].uid);
      setResultadoSimulacion(null);
      setSimuladorModalOpen(true);
    } catch {
      showToast('Error al obtener viajes en ruta', 'error');
    }
  };

  const handleEjecutarSimulacion = async () => {
    if (!selectedViajeId || !selectedPasajeroUid) {
      showToast('Seleccione un viaje y un pasajero', 'error');
      return;
    }
    setSimulando(true);
    setResultadoSimulacion(null);
    try {
      const res = await postgresService.simularReconocimientoFacial(selectedViajeId, selectedPasajeroUid);
      if (res.ok && res.data) {
        setResultadoSimulacion(res.data);
        if (res.data.resultado === 'validado') {
          showToast('Abordaje validado y registrado en la unidad', 'success');
          loadPasajeros();
        } else {
          showToast(`Abordaje rechazado: ${res.data.motivo || 'No autorizado'}`, 'error');
        }
      } else {
        setResultadoSimulacion({
          resultado: 'rechazado',
          message: res.error || 'Error al validar biometría',
          motivo: res.error
        });
      }
    } catch (err: any) {
      setResultadoSimulacion({
        resultado: 'rechazado',
        message: err.message || 'Error de conexión',
        motivo: 'Fallo de red o servidor'
      });
    } finally {
      setSimulando(false);
    }
  };

  // Cargar datos
  useEffect(() => {
    loadPasajeros();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterTipoInst, filterEstadoInst, filterAcceso]);

  const loadPasajeros = async () => {
    setLoading(true);
    try {
      if (rutasList.length === 0) {
        postgresService.getRutas().then((r: any) => {
          if (Array.isArray(r)) setRutasList(r);
          else if (r?.data) setRutasList(r.data);
        }).catch(() => { });
      }
      const filters: any = {};
      if (filterTipoInst !== 'Todos') filters.tipo_institucional = filterTipoInst;
      if (filterEstadoInst !== 'Todos') filters.estado_institucional = filterEstadoInst;
      if (filterAcceso !== 'Todos') filters.acceso_transporte = filterAcceso;

      const result = await postgresService.getPasajeros(filters);
      setPasajeros(Array.isArray(result?.data) ? result.data : []);
      if (result?.stats) {
        setStats({
          total: Number(result.stats.total) || 0,
          habilitados: Number(result.stats.habilitados) || 0,
          restringidos: Number(result.stats.restringidos) || 0,
          inhabilitados: Number(result.stats.inhabilitados) || 0
        });
      }
      if ((result as any)?.sincronizacion) {
        setSincronizacion((result as any).sincronizacion);
      }
      setCurrentPage(1);
    } catch (err: any) {
      console.error('Error al cargar pasajeros:', err);
      showToast('No se pudo sincronizar el padrón de pasajeros', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Abrir detalle
  const handleOpenDetalle = async (uid: string, initialTab: 'info' | 'acceso' | 'abordajes' | 'incidencias' = 'info') => {
    setSelectedUid(uid);
    setActiveTab(initialTab);
    setDetalleModalOpen(true);
    setLoadingDetalle(true);
    const data = await postgresService.getPasajeroDetalle(uid);
    setDetalleData(data);
    setLoadingDetalle(false);
  };

  // Abrir modal de suspensión
  const handleOpenSuspension = (p: PasajeroRow) => {
    setSuspensionTarget(p);
    setSuspensionForm({
      tipo_infraccion: TIPOS_INFRACCION[0],
      motivo: '',
      dias_habiles: 3,
      fecha_inicio: new Date().toISOString().split('T')[0]
    });
    setSuspensionModalOpen(true);
  };

  // Enviar suspensión
  const handleSuspensionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspensionTarget) return;
    if (!suspensionForm.motivo.trim()) {
      showToast('Debe ingresar el motivo detallado de la sanción', 'error');
      return;
    }
    setSubmittingSuspension(true);
    const res = await postgresService.suspenderBeneficio(suspensionTarget.uid, {
      tipo_infraccion: suspensionForm.tipo_infraccion,
      motivo: suspensionForm.motivo.trim(),
      dias_habiles: Number(suspensionForm.dias_habiles) || 3,
      fecha_inicio: suspensionForm.fecha_inicio
    });
    setSubmittingSuspension(false);
    if (!res.ok) {
      showToast(res.error || 'Error al aplicar sanción', 'error');
      return;
    }
    showToast(`Acceso restringido para ${suspensionTarget.nombre}. Registrado en auditoría.`, 'success');
    setSuspensionModalOpen(false);
    loadPasajeros();
    if (detalleModalOpen && selectedUid === suspensionTarget.uid) {
      handleOpenDetalle(suspensionTarget.uid, 'acceso');
    }
  };

  // Abrir levantamiento
  const handleOpenLevantar = (uid: string, sancionId: string | number, nombre: string) => {
    setLevantarTarget({ uid, sancionId, nombre });
    setMotivoLevantamiento('');
    setLevantarModalOpen(true);
  };

  // Enviar levantamiento
  const handleLevantarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!levantarTarget) return;
    if (!motivoLevantamiento.trim()) {
      showToast('Debe ingresar la justificación institucional para levantar la sanción', 'error');
      return;
    }
    setSubmittingLevantar(true);
    const res = await postgresService.levantarSuspension(levantarTarget.uid, levantarTarget.sancionId, {
      motivo_levantamiento: motivoLevantamiento.trim()
    });
    setSubmittingLevantar(false);
    if (!res.ok) {
      showToast(res.error || 'Error al levantar sanción', 'error');
      return;
    }
    showToast(`Sanción levantada. ${levantarTarget.nombre} vuelve a estar habilitado.`, 'success');
    setLevantarModalOpen(false);
    loadPasajeros();
    if (detalleModalOpen && selectedUid === levantarTarget.uid) {
      handleOpenDetalle(levantarTarget.uid, 'acceso');
    }
  };

  // Filtrado en memoria por texto (nombre, código o correo)
  const filtered = (pasajeros || []).filter(p => {
    if (!p) return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    const nombre = (p.nombre || '').toLowerCase();
    const email = (p.email || '').toLowerCase();
    const codigo = (p.codigo_institucional || '').toLowerCase();
    return nombre.includes(q) || email.includes(q) || codigo.includes(q);
  });

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const currentRows = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <AdminLayout>
      <div className="trips-container" style={{ paddingBottom: '40px' }}>
        {/* Encabezado */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
          <div>
            <PageHeader
              title="Pasajeros"
              subtitle="Gestión institucional de pasajeros y control de acceso al servicio de transporte TecBus."
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={() => {
                setImportRows([]);
                setImportFileName('');
                setImportModalOpen(true);
              }}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#182B5C',
                color: '#FFFFFF',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.08)'
              }}
            >
              <Upload size={16} />
              <span>Subir Padrón (CSV)</span>
            </button>
            <button
              onClick={handleOpenSimulador}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                border: '1px solid #08B8E8',
                background: '#F0F9FF',
                color: '#0369A1',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
            >
              <ScanFace size={17} color="#08B8E8" />
              <span>Simular Abordaje Facial</span>
            </button>
          </div>
        </div>

        {/* Panel Informativo de Sincronización Institucional */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E5E7EB',
            borderRadius: '10px',
            padding: '14px 20px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '8px',
                background: 'rgba(24, 43, 92, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#182B5C'
              }}
            >
              <RefreshCw size={18} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: '#6B7280', fontWeight: 500 }}>
                Fuente institucional TECSUP:
              </div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#182B5C' }}>
                {sincronizacion && sincronizacion.total_sincronizados
                  ? `Última sincronización: ${formatDate(sincronizacion.finalizado_en || sincronizacion.iniciado_en)} (${sincronizacion.total_sincronizados} pasajeros validados)`
                  : 'Integración institucional no configurada (directorio TECSUP no conectado).'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                fontWeight: 700,
                background: sincronizacion?.estado === 'exitosa' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(107, 114, 128, 0.12)',
                color: sincronizacion?.estado === 'exitosa' ? '#059669' : '#4B5563',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Info size={13} />
              {sincronizacion?.estado === 'exitosa' ? 'Historial Registrado' : 'Integración no configurada'}
            </span>
          </div>
        </div>

        {/* Tarjetas Estadísticas Reales */}
        <div className="stats-grid" style={{ marginBottom: '24px' }}>
          <div className="stat-card">
            <span className="stat-title">TOTAL DE PASAJEROS</span>
            <div className="stat-content">
              <div className="stat-icon" style={{ backgroundColor: 'rgba(24, 43, 92, 0.1)', color: '#182B5C' }}>
                <Users size={22} />
              </div>
              <div>
                <div className="stat-value">{stats.total}</div>
                <div className="stat-subtitle">Integrantes registrados</div>
              </div>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-title">ACCESO HABILITADO</span>
            <div className="stat-content">
              <div className="stat-icon" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#10B981' }}>
                <UserCheck size={22} />
              </div>
              <div>
                <div className="stat-value" style={{ color: '#059669' }}>{stats.habilitados}</div>
                <div className="stat-subtitle">Autorizados para abordar</div>
              </div>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-title">ACCESO RESTRINGIDO</span>
            <div className="stat-content">
              <div className="stat-icon" style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#D97706' }}>
                <ShieldAlert size={22} />
              </div>
              <div>
                <div className="stat-value" style={{ color: '#D97706' }}>{stats.restringidos}</div>
                <div className="stat-subtitle">Con sanción o restricción</div>
              </div>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-title">RETIRADOS / INHABILITADOS</span>
            <div className="stat-content">
              <div className="stat-icon" style={{ backgroundColor: 'rgba(107, 114, 128, 0.1)', color: '#6B7280' }}>
                <UserX size={22} />
              </div>
              <div>
                <div className="stat-value" style={{ color: '#4B5563' }}>{stats.inhabilitados}</div>
                <div className="stat-subtitle">Fuera de padrón activo</div>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Filtros y Búsqueda */}
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #E5E7EB',
            padding: '14px 16px',
            marginBottom: '20px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '12px',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 280px', minWidth: '220px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94A3B8',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              placeholder="Buscar por nombre, código institucional o correo..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 36px 9px 38px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                fontSize: '0.875rem',
                color: '#1E293B',
                outline: 'none',
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Tipo */}
            <select
              value={filterTipoInst}
              onChange={e => setFilterTipoInst(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                background: '#FFFFFF',
                fontSize: '0.84rem',
                fontWeight: 500,
                color: '#334155',
                cursor: 'pointer',
                outline: 'none',
              }}
            >
              <option value="Todos">Tipo: Todos</option>
              <option value="estudiante">Estudiante</option>
              <option value="docente">Docente</option>
              <option value="administrativo">Administrativo</option>
            </select>

            {/* Estado Institucional */}
            <select
              value={filterEstadoInst}
              onChange={e => setFilterEstadoInst(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                background: '#FFFFFF',
                fontSize: '0.84rem',
                fontWeight: 500,
                color: '#334155',
                cursor: 'pointer',
                outline: 'none',
              }}
            >
              <option value="Todos">Estado Inst.: Todos</option>
              <option value="Activo">Activo</option>
              <option value="Retirado">Retirado</option>
            </select>

            {/* Acceso al Transporte */}
            <select
              value={filterAcceso}
              onChange={e => setFilterAcceso(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                background: '#FFFFFF',
                fontSize: '0.84rem',
                fontWeight: 500,
                color: '#334155',
                cursor: 'pointer',
                outline: 'none',
              }}
            >
              <option value="Todos">Acceso: Todos</option>
              <option value="habilitado">Habilitado</option>
              <option value="restringido">Restringido</option>
              <option value="inhabilitado">Inhabilitado</option>
            </select>
          </div>
        </div>

        {/* Tabla Principal Reorganizada */}
        <div className="table-container" style={{ background: '#FFFFFF', borderRadius: '10px', border: '1px solid #E5E7EB', overflow: 'hidden' }}>
          <table className="trips-table">
            <thead>
              <tr style={{ background: '#F8FAFC' }}>
                <th style={{ color: '#182B5C', fontWeight: 700 }}>Pasajero</th>
                <th style={{ color: '#182B5C', fontWeight: 700 }}>Tipo</th>
                <th style={{ color: '#182B5C', fontWeight: 700 }}>Estado institucional</th>
                <th style={{ color: '#182B5C', fontWeight: 700 }}>Acceso al transporte</th>
                <th style={{ textAlign: 'right', color: '#182B5C', fontWeight: 700 }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#6B7280' }}>
                    Cargando pasajeros desde la base de datos...
                  </td>
                </tr>
              ) : currentRows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#6B7280' }}>
                    No se encontraron pasajeros que coincidan con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                currentRows.map((p, idx) => {
                  if (!p) return null;
                  const esRestringido = p.acceso_transporte === 'restringido';
                  const esInhabilitado = p.acceso_transporte === 'inhabilitado';
                  const nombreDisplay = p.nombre || 'Pasajero';
                  const inicial = nombreDisplay.trim().charAt(0).toUpperCase() || 'P';

                  return (
                    <tr key={p.uid || `pasajero-${idx}`} style={{ opacity: p.pertenece_institucion ? 1 : 0.75 }}>
                      {/* Columna Pasajero: Nombre + Código + Correo */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: '8px',
                              backgroundColor: p.pertenece_institucion ? 'rgba(24, 43, 92, 0.1)' : 'rgba(107, 114, 128, 0.1)',
                              color: p.pertenece_institucion ? '#182B5C' : '#6B7280',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.9rem'
                            }}
                          >
                            {inicial}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <strong style={{ color: '#182B5C', fontSize: '0.9rem' }}>{nombreDisplay}</strong>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#6B7280', display: 'flex', gap: '10px', marginTop: '2px' }}>
                              <span>Cód: <strong>{p.codigo_institucional || '—'}</strong></span>
                              <span>•</span>
                              <span>{p.email || '—'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Columna Tipo */}
                      <td>
                        <span
                          style={{
                            padding: '4px 9px',
                            borderRadius: '6px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            textTransform: 'capitalize',
                            background:
                              p.tipo_institucional === 'docente' ? 'rgba(24, 43, 92, 0.1)' :
                                p.tipo_institucional === 'administrativo' ? 'rgba(8, 184, 232, 0.15)' : 'rgba(107, 114, 128, 0.1)',
                            color:
                              p.tipo_institucional === 'docente' ? '#182B5C' :
                                p.tipo_institucional === 'administrativo' ? '#0284C7' : '#4B5563'
                          }}
                        >
                          {p.tipo_institucional}
                        </span>
                      </td>

                      {/* Columna Estado Institucional */}
                      <td>
                        {p.pertenece_institucion ? (
                          <span style={{ padding: '3px 8px', borderRadius: '5px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(16, 185, 129, 0.1)', color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle size={12} /> Activo
                          </span>
                        ) : (
                          <span style={{ padding: '3px 8px', borderRadius: '5px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(107, 114, 128, 0.1)', color: '#4B5563', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <UserX size={12} /> Retirado
                          </span>
                        )}
                      </td>

                      {/* Columna Acceso al Transporte */}
                      <td>
                        {esRestringido ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                            <span style={{ padding: '3px 8px', borderRadius: '5px', fontSize: '0.75rem', fontWeight: 700, background: 'rgba(245, 158, 11, 0.12)', color: '#D97706', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <ShieldAlert size={12} /> Restringido
                            </span>
                            <span style={{ fontSize: '0.7rem', color: '#D97706', maxWidth: '220px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {p.motivo_acceso || 'Suspensión disciplinaria activa'}
                            </span>
                          </div>
                        ) : esInhabilitado ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                            <span style={{ padding: '3px 8px', borderRadius: '5px', fontSize: '0.75rem', fontWeight: 700, background: 'rgba(239, 68, 68, 0.12)', color: '#DC2626', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Slash size={12} /> Inhabilitado
                            </span>
                            <span style={{ fontSize: '0.7rem', color: '#6B7280' }}>
                              {p.motivo_acceso || (!p.pertenece_institucion ? 'Ya no pertenece a TECSUP' : 'Sin beneficio')}
                            </span>
                          </div>
                        ) : (
                          <span style={{ padding: '3px 8px', borderRadius: '5px', fontSize: '0.75rem', fontWeight: 700, background: 'rgba(16, 185, 129, 0.12)', color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <ShieldCheck size={12} /> Habilitado
                          </span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => handleOpenDetalle(p.uid, 'info')}
                            title="Ver Ficha Detallada"
                            style={{
                              padding: '5px 9px',
                              borderRadius: '6px',
                              border: '1px solid #D1D5DB',
                              background: '#FFFFFF',
                              color: '#182B5C',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Eye size={13} /> Ficha
                          </button>

                          <button
                            onClick={() => handleOpenBio(p)}
                            title="Capturar / Actualizar Biometría Facial"
                            style={{
                              padding: '5px 9px',
                              borderRadius: '6px',
                              border: '1px solid #A7F3D0',
                              background: '#ECFDF5',
                              color: '#065F46',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <ScanFace size={13} /> Biometría
                          </button>

                          <button
                            onClick={() => handleOpenDetalle(p.uid, 'abordajes')}
                            title="Historial de Abordajes"
                            style={{
                              padding: '5px 9px',
                              borderRadius: '6px',
                              border: '1px solid #E5E7EB',
                              background: '#F9FAFB',
                              color: '#4B5563',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Bus size={13} />
                          </button>

                          {esRestringido && p.suspension_activa && (
                            <button
                              onClick={() => handleOpenLevantar(p.uid, p.suspension_activa!.id, p.nombre)}
                              style={{
                                padding: '5px 9px',
                                borderRadius: '6px',
                                border: '1px solid #FCD34D',
                                background: '#FEF3C7',
                                color: '#92400E',
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <RotateCcw size={12} /> Levantar
                            </button>
                          )}

                          {!esRestringido && p.pertenece_institucion && (
                            <button
                              onClick={() => handleOpenSuspension(p)}
                              style={{
                                padding: '5px 9px',
                                borderRadius: '6px',
                                border: '1px solid #E5E7EB',
                                background: '#FFFFFF',
                                color: '#6B7280',
                                fontSize: '0.76rem',
                                fontWeight: 500,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <ShieldAlert size={12} />
                            </button>
                          )}

                          {(() => {
                            const hab = isPasajeroHabilitado(p);
                            return (
                              <button
                                onClick={() => handleToggleActivo(p)}
                                title={hab ? 'Inhabilitar Pasajero' : 'Habilitar Pasajero'}
                                style={{
                                  padding: '5px 9px',
                                  borderRadius: '6px',
                                  border: hab ? '1px solid #FCA5A5' : '1px solid #86EFAC',
                                  background: hab ? '#FEF2F2' : '#F0FDF4',
                                  color: hab ? '#DC2626' : '#16A34A',
                                  fontSize: '0.76rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <Power size={13} />
                                <span>{hab ? 'Inhabilitar' : 'Habilitar'}</span>
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Paginación */}
          {totalPages > 1 && (
            <div style={{ padding: '16px', borderTop: '1px solid #E5E7EB' }}>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>

        {/* ─── MODAL: DETALLE DEL PASAJERO (SECCIONES A, B, C, D) ────────────── */}
        <Modal
          isOpen={detalleModalOpen}
          onClose={() => setDetalleModalOpen(false)}
          title={detalleData ? `${detalleData.info_institucional.nombre} — Expediente Institucional` : 'Cargando detalle...'}
        >
          {loadingDetalle || !detalleData ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#6B7280' }}>
              Cargando información del pasajero desde PostgreSQL...
            </div>
          ) : (
            <div style={{ minWidth: '650px', maxWidth: '850px' }}>
              {/* Barra de pestañas A, B, C, D */}
              <div
                style={{
                  display: 'flex',
                  borderBottom: '1px solid #E5E7EB',
                  marginBottom: '20px',
                  gap: '4px'
                }}
              >
                <button
                  onClick={() => setActiveTab('info')}
                  style={{
                    padding: '9px 16px',
                    border: 'none',
                    background: 'none',
                    borderBottom: activeTab === 'info' ? '2px solid #182B5C' : '2px solid transparent',
                    color: activeTab === 'info' ? '#182B5C' : '#6B7280',
                    fontWeight: activeTab === 'info' ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                >
                  A. Información Institucional
                </button>
                <button
                  onClick={() => setActiveTab('acceso')}
                  style={{
                    padding: '9px 16px',
                    border: 'none',
                    background: 'none',
                    borderBottom: activeTab === 'acceso' ? '2px solid #182B5C' : '2px solid transparent',
                    color: activeTab === 'acceso' ? '#182B5C' : '#6B7280',
                    fontWeight: activeTab === 'acceso' ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                >
                  B. Acceso al Transporte
                </button>
                <button
                  onClick={() => setActiveTab('abordajes')}
                  style={{
                    padding: '9px 16px',
                    border: 'none',
                    background: 'none',
                    borderBottom: activeTab === 'abordajes' ? '2px solid #182B5C' : '2px solid transparent',
                    color: activeTab === 'abordajes' ? '#182B5C' : '#6B7280',
                    fontWeight: activeTab === 'abordajes' ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                >
                  C. Historial de Abordajes ({detalleData.historial_abordajes.length})
                </button>
                <button
                  onClick={() => setActiveTab('incidencias')}
                  style={{
                    padding: '9px 16px',
                    border: 'none',
                    background: 'none',
                    borderBottom: activeTab === 'incidencias' ? '2px solid #182B5C' : '2px solid transparent',
                    color: activeTab === 'incidencias' ? '#182B5C' : '#6B7280',
                    fontWeight: activeTab === 'incidencias' ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                >
                  D. Incidencias y Sanciones ({detalleData.historial_incidencias_sanciones.sanciones.length + detalleData.historial_incidencias_sanciones.incidencias.length})
                </button>
              </div>

              {/* SECCIÓN A: INFORMACIÓN INSTITUCIONAL */}
              {activeTab === 'info' && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', background: '#F8FAFC', padding: '16px', borderRadius: '8px', marginBottom: '16px' }}>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Nombre completo:</span>
                      <div style={{ fontWeight: 700, color: '#182B5C' }}>{detalleData.info_institucional.nombre}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Código institucional:</span>
                      <div style={{ fontWeight: 700, color: '#182B5C', fontFamily: 'monospace' }}>
                        {detalleData.info_institucional.codigo_institucional || 'Sin código registrado'}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Tipo de pasajero:</span>
                      <div style={{ textTransform: 'capitalize', fontWeight: 600 }}>{detalleData.info_institucional.tipo_institucional}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Estado institucional:</span>
                      <div>
                        {detalleData.info_institucional.pertenece_institucion ? (
                          <span style={{ color: '#059669', fontWeight: 700 }}>Activo en TECSUP</span>
                        ) : (
                          <span style={{ color: '#DC2626', fontWeight: 700 }}>Retirado de TECSUP</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Correo institucional:</span>
                      <div style={{ fontWeight: 600 }}>{detalleData.info_institucional.email}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Teléfono de contacto:</span>
                      <div>{detalleData.info_institucional.telefono || 'No registrado'}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Última sincronización con padrón:</span>
                      <div>{formatDate(detalleData.info_institucional.sincronizado_en)}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>Identificador (UID):</span>
                      <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#6B7280' }}>{detalleData.info_institucional.uid}</div>
                    </div>
                  </div>

                  <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '12px 16px', borderRadius: '8px', fontSize: '0.8rem', color: '#1E40AF', display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <Info size={16} />
                    <span>Los datos institucionales provienen del Directorio Institucional de TECSUP y no se editan manualmente desde TecBus.</span>
                  </div>
                </div>
              )}

              {/* SECCIÓN B: ACCESO AL TRANSPORTE */}
              {activeTab === 'acceso' && (
                <div>
                  <div style={{ padding: '16px', borderRadius: '8px', background: '#F8FAFC', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                      <span style={{ fontSize: '0.85rem', color: '#6B7280', fontWeight: 600 }}>Estado de Acceso:</span>
                      <span
                        style={{
                          padding: '4px 12px',
                          borderRadius: '6px',
                          fontSize: '0.85rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          background:
                            detalleData.acceso_transporte.estado === 'habilitado' ? 'rgba(16, 185, 129, 0.15)' :
                              detalleData.acceso_transporte.estado === 'restringido' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          color:
                            detalleData.acceso_transporte.estado === 'habilitado' ? '#059669' :
                              detalleData.acceso_transporte.estado === 'restringido' ? '#D97706' : '#DC2626'
                        }}
                      >
                        {detalleData.acceso_transporte.estado}
                      </span>
                    </div>

                    {detalleData.acceso_transporte.estado === 'restringido' && (
                      <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', padding: '14px', borderRadius: '6px', marginTop: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400E', fontWeight: 700, marginBottom: '6px' }}>
                          <ShieldAlert size={16} /> Suspensión Disciplinaria Vigente
                        </div>
                        <p style={{ margin: '0 0 8px 0', fontSize: '0.85rem', color: '#78350F' }}>
                          <strong>Motivo:</strong> {detalleData.acceso_transporte.motivo}
                        </p>
                        <div style={{ display: 'flex', gap: '16px', fontSize: '0.78rem', color: '#78350F' }}>
                          <span>Desde: <strong>{formatDateOnly(detalleData.acceso_transporte.restriccion_inicio)}</strong></span>
                          <span>Hasta: <strong>{formatDateOnly(detalleData.acceso_transporte.restriccion_fin)}</strong></span>
                        </div>

                        {detalleData.acceso_transporte.sancion_vigente && (
                          <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #FDE68A' }}>
                            <button
                              onClick={() => {
                                setDetalleModalOpen(false);
                                handleOpenLevantar(
                                  detalleData.info_institucional.uid,
                                  detalleData.acceso_transporte.sancion_vigente!.id,
                                  detalleData.info_institucional.nombre
                                );
                              }}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '6px',
                                border: '1px solid #D97706',
                                background: '#FFFFFF',
                                color: '#D97706',
                                fontWeight: 600,
                                fontSize: '0.8rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px'
                              }}
                            >
                              <RotateCcw size={13} /> Levantar Suspensión Anticipadamente
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {detalleData.acceso_transporte.estado === 'inhabilitado' && (
                      <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', padding: '14px', borderRadius: '6px', marginTop: '10px', color: '#991B1B' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, marginBottom: '6px' }}>
                          <Slash size={16} /> No Autorizado para Transporte
                        </div>
                        <p style={{ margin: 0, fontSize: '0.85rem' }}>
                          {detalleData.acceso_transporte.motivo || 'El pasajero no cumple con las condiciones para utilizar el servicio.'}
                        </p>
                      </div>
                    )}

                    {detalleData.acceso_transporte.estado === 'habilitado' && (
                      <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '14px', borderRadius: '6px', marginTop: '10px', color: '#166534' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, marginBottom: '6px' }}>
                          <ShieldCheck size={16} /> Acceso Autorizado
                        </div>
                        <p style={{ margin: '0 0 10px 0', fontSize: '0.85rem' }}>
                          El pasajero cuenta con derecho regular al servicio y no presenta medidas disciplinarias activas.
                        </p>
                        <button
                          onClick={() => {
                            setDetalleModalOpen(false);
                            const p = pasajeros.find(x => x.uid === detalleData.info_institucional.uid);
                            if (p) handleOpenSuspension(p);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: '1px solid #D1D5DB',
                            background: '#FFFFFF',
                            color: '#4B5563',
                            fontWeight: 600,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          Aplicar Sanción Disciplinaria
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SECCIÓN C: HISTORIAL DE ABORDAJES */}
              {activeTab === 'abordajes' && (
                <div>
                  <div style={{ marginBottom: '12px', fontSize: '0.82rem', color: '#6B7280' }}>
                    Supervisión de abordajes registrados mediante reconocimiento facial en la aplicación móvil del conductor. La unidad abordada es obtenida automáticamente del viaje.
                  </div>

                  {detalleData.historial_abordajes.length === 0 ? (
                    <div style={{ padding: '36px', textAlign: 'center', background: '#F8FAFC', borderRadius: '8px', color: '#6B7280' }}>
                      <Bus size={32} style={{ margin: '0 auto 10px auto', opacity: 0.5 }} />
                      <p style={{ margin: 0 }}>No registra movimientos de abordaje en el sistema.</p>
                    </div>
                  ) : (
                    <div style={{ border: '1px solid #E5E7EB', borderRadius: '8px', overflow: 'hidden' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ background: '#F8FAFC', textAlign: 'left', borderBottom: '1px solid #E5E7EB' }}>
                            <th style={{ padding: '10px 12px' }}>Fecha</th>
                            <th style={{ padding: '10px 12px' }}>Viaje</th>
                            <th style={{ padding: '10px 12px' }}>Ruta</th>
                            <th style={{ padding: '10px 12px' }}>Unidad abordada</th>
                            <th style={{ padding: '10px 12px' }}>Hora</th>
                            <th style={{ padding: '10px 12px' }}>Validación</th>
                            <th style={{ padding: '10px 12px' }}>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detalleData.historial_abordajes.map((ab, idx) => (
                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '10px 12px' }}>{formatDateOnly(ab.fecha || ab.hora_abordaje)}</td>
                              <td style={{ padding: '10px 12px', fontWeight: 700, color: '#182B5C' }}>#{ab.viaje_id}</td>
                              <td style={{ padding: '10px 12px' }}>{ab.ruta_nombre}</td>
                              <td style={{ padding: '10px 12px' }}>
                                {ab.unidad_abordada ? (
                                  <span style={{ fontWeight: 700, color: '#182B5C', background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px' }}>
                                    {ab.unidad_abordada}
                                  </span>
                                ) : (
                                  <span style={{ color: '#9CA3AF' }}>—</span>
                                )}
                              </td>
                              <td style={{ padding: '10px 12px' }}>{formatTimeOnly(ab.hora_abordaje)}</td>
                              <td style={{ padding: '10px 12px' }}>
                                <span
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    background: ab.resultado_validacion === 'validado' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                    color: ab.resultado_validacion === 'validado' ? '#059669' : '#DC2626'
                                  }}
                                >
                                  {ab.resultado_validacion === 'validado' ? 'Validado' : 'Rechazado'}
                                </span>
                              </td>
                              <td style={{ padding: '10px 12px' }}>
                                <span
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    background:
                                      ab.estado_abordaje === 'abordo' ? 'rgba(16, 185, 129, 0.15)' :
                                        ab.estado_abordaje === 'pendiente' ? 'rgba(8, 184, 232, 0.15)' : 'rgba(107, 114, 128, 0.15)',
                                    color:
                                      ab.estado_abordaje === 'abordo' ? '#059669' :
                                        ab.estado_abordaje === 'pendiente' ? '#0284C7' : '#4B5563'
                                  }}
                                >
                                  {ab.estado_abordaje === 'abordo' ? 'Abordó' : ab.estado_abordaje === 'pendiente' ? 'Pendiente' : 'No abordó'}
                                </span>
                                {ab.motivo_rechazo && (
                                  <div style={{ fontSize: '0.7rem', color: '#DC2626', marginTop: '2px' }}>
                                    {ab.motivo_rechazo}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SECCIÓN D: HISTORIAL DE INCIDENCIAS Y SANCIONES */}
              {activeTab === 'incidencias' && (
                <div>
                  <h4 style={{ fontSize: '0.9rem', color: '#182B5C', margin: '0 0 10px 0' }}>Sanciones Disciplinarias Aplicadas</h4>
                  {detalleData.historial_incidencias_sanciones.sanciones.length === 0 ? (
                    <p style={{ fontSize: '0.82rem', color: '#6B7280', margin: '0 0 20px 0' }}>Sin sanciones registradas.</p>
                  ) : (
                    <div style={{ border: '1px solid #E5E7EB', borderRadius: '8px', overflow: 'hidden', marginBottom: '20px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                        <thead>
                          <tr style={{ background: '#F8FAFC', textAlign: 'left', borderBottom: '1px solid #E5E7EB' }}>
                            <th style={{ padding: '8px 12px' }}>Infracción</th>
                            <th style={{ padding: '8px 12px' }}>Motivo</th>
                            <th style={{ padding: '8px 12px' }}>Vigencia</th>
                            <th style={{ padding: '8px 12px' }}>Estado</th>
                            <th style={{ padding: '8px 12px' }}>Admin</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detalleData.historial_incidencias_sanciones.sanciones.map((s, idx) => (
                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '8px 12px', fontWeight: 600 }}>{s.tipo_infraccion}</td>
                              <td style={{ padding: '8px 12px' }}>{s.motivo}</td>
                              <td style={{ padding: '8px 12px' }}>{formatDateOnly(s.fecha_inicio)} al {formatDateOnly(s.fecha_fin)}</td>
                              <td style={{ padding: '8px 12px' }}>
                                <span style={{ padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', background: s.estado === 'vigente' ? '#FEF3C7' : '#E5E7EB', color: s.estado === 'vigente' ? '#92400E' : '#374151' }}>
                                  {s.estado}
                                </span>
                              </td>
                              <td style={{ padding: '8px 12px', color: '#6B7280' }}>{s.admin_nombre}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <h4 style={{ fontSize: '0.9rem', color: '#182B5C', margin: '0 0 10px 0' }}>Incidencias en Operación</h4>
                  {detalleData.historial_incidencias_sanciones.incidencias.length === 0 ? (
                    <p style={{ fontSize: '0.82rem', color: '#6B7280', margin: 0 }}>No hay reportes de incidencias operativas vinculadas a este pasajero.</p>
                  ) : (
                    <div style={{ border: '1px solid #E5E7EB', borderRadius: '8px', overflow: 'hidden' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                        <thead>
                          <tr style={{ background: '#F8FAFC', textAlign: 'left', borderBottom: '1px solid #E5E7EB' }}>
                            <th style={{ padding: '8px 12px' }}>Tipo</th>
                            <th style={{ padding: '8px 12px' }}>Descripción</th>
                            <th style={{ padding: '8px 12px' }}>Ruta / Unidad</th>
                            <th style={{ padding: '8px 12px' }}>Estado</th>
                            <th style={{ padding: '8px 12px' }}>Fecha</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detalleData.historial_incidencias_sanciones.incidencias.map((inc, idx) => (
                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '8px 12px', fontWeight: 600 }}>{inc.tipo}</td>
                              <td style={{ padding: '8px 12px' }}>{inc.descripcion}</td>
                              <td style={{ padding: '8px 12px' }}>{inc.ruta_nombre || '—'} / {inc.bus_placa || '—'}</td>
                              <td style={{ padding: '8px 12px' }}>{inc.estado}</td>
                              <td style={{ padding: '8px 12px' }}>{formatDate(inc.creado_en)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Modal>

        {/* ─── MODAL: SUSPENSIÓN DISCIPLINARIA ─────────────────────────────────── */}
        <Modal
          isOpen={suspensionModalOpen}
          onClose={() => setSuspensionModalOpen(false)}
          title={`Restringir Acceso — ${suspensionTarget?.nombre || ''}`}
        >
          <form onSubmit={handleSuspensionSubmit} style={{ minWidth: '420px' }}>
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                Tipo de Infracción:
              </label>
              <select
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                value={suspensionForm.tipo_infraccion}
                onChange={e => setSuspensionForm({ ...suspensionForm, tipo_infraccion: e.target.value })}
              >
                {TIPOS_INFRACCION.map((t, idx) => (
                  <option key={idx} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                Días hábiles de suspensión:
              </label>
              <input
                type="number"
                min="1"
                max="30"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                value={suspensionForm.dias_habiles}
                onChange={e => setSuspensionForm({ ...suspensionForm, dias_habiles: Number(e.target.value) || 1 })}
              />
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                Fecha de inicio de sanción:
              </label>
              <input
                type="date"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                value={suspensionForm.fecha_inicio}
                onChange={e => setSuspensionForm({ ...suspensionForm, fecha_inicio: e.target.value })}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                Motivo / Justificación institucional:
              </label>
              <textarea
                rows={3}
                required
                placeholder="Detalle los hechos observados y la fundamentación de la medida..."
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                value={suspensionForm.motivo}
                onChange={e => setSuspensionForm({ ...suspensionForm, motivo: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setSuspensionModalOpen(false)}
                style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFF' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingSuspension}
                style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', background: '#D97706', color: '#FFF', fontWeight: 600 }}
              >
                {submittingSuspension ? 'Guardando...' : 'Aplicar Restricción'}
              </button>
            </div>
          </form>
        </Modal>

        {/* ─── MODAL: LEVANTAMIENTO ANTICIPADO ─────────────────────────────────── */}
        <Modal
          isOpen={levantarModalOpen}
          onClose={() => setLevantarModalOpen(false)}
          title={`Levantar Sanción — ${levantarTarget?.nombre || ''}`}
        >
          <form onSubmit={handleLevantarSubmit} style={{ minWidth: '420px' }}>
            <p style={{ fontSize: '0.85rem', color: '#4B5563', margin: '0 0 12px 0' }}>
              Esta acción rehabilitará inmediatamente el acceso del pasajero al servicio de transporte TecBus.
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                Motivo institucional del levantamiento:
              </label>
              <textarea
                rows={3}
                required
                placeholder="Ejemplo: Cumplió acuerdo de mediación con Bienestar Estudiantil..."
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                value={motivoLevantamiento}
                onChange={e => setMotivoLevantamiento(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setLevantarModalOpen(false)}
                style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFF' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingLevantar}
                style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', background: '#059669', color: '#FFF', fontWeight: 600 }}
              >
                {submittingLevantar ? 'Procesando...' : 'Confirmar Levantamiento'}
              </button>
            </div>
          </form>
        </Modal>

        {/* ─── MODAL: SIMULADOR DE RECONOCIMIENTO FACIAL (MODO DEMO) ──────────── */}
        <Modal
          isOpen={simuladorModalOpen}
          onClose={() => setSimuladorModalOpen(false)}
          title="Simulador de Reconocimiento Facial — App Móvil del Conductor [MODO DEMO]"
        >
          <div style={{ minWidth: '480px', maxWidth: '620px' }}>
            <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', padding: '12px 16px', borderRadius: '8px', fontSize: '0.82rem', color: '#0369A1', marginBottom: '16px', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <ScanFace size={18} />
              <span>
                Este simulador ejecuta exactamente el mismo flujo de validación que la app móvil del conductor, conectada al backend de TecBus y PostgreSQL.
              </span>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                1. Seleccionar Viaje en Curso (Activo):
              </label>
              {viajesActivosList.length === 0 ? (
                <div style={{ padding: '10px', background: '#FEF2F2', color: '#991B1B', borderRadius: '6px', fontSize: '0.82rem' }}>
                  No hay viajes actualmente en curso. Inicie un viaje en el módulo de Viajes para probar el abordaje.
                </div>
              ) : (
                <select
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                  value={selectedViajeId}
                  onChange={e => setSelectedViajeId(e.target.value)}
                >
                  {(viajesActivosList || []).map((v, idx) => (
                    <option key={v?.id || idx} value={v?.id || ''}>
                      Viaje #{v?.id || '—'} — {v?.ruta_nombre || 'Ruta'} (Unidad: {v?.bus_placa || v?.bus_id || 'Bus'} | Conductor: {v?.conductor_nombre || 'Asignado'})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#182B5C', marginBottom: '6px' }}>
                2. Seleccionar pasajero para validar rostro:
              </label>
              <select
                style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                value={selectedPasajeroUid}
                onChange={e => setSelectedPasajeroUid(e.target.value)}
              >
                {(pasajeros || []).map((p, idx) => (
                  <option key={p?.uid || idx} value={p?.uid || ''}>
                    {p?.nombre || 'Pasajero'} ({p?.codigo_institucional || p?.tipo_institucional || 'TECSUP'}) — Acceso: {String(p?.acceso_transporte || 'HABILITADO').toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
              <button
                onClick={handleEjecutarSimulacion}
                disabled={simulando || viajesActivosList.length === 0}
                style={{
                  padding: '10px 24px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#182B5C',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  cursor: simulando ? 'not-allowed' : 'pointer'
                }}
              >
                <ScanFace size={18} color="#08B8E8" />
                {simulando ? 'Validando Biometría...' : 'Escanear Rostro (Simulación DEMO)'}
              </button>
            </div>

            {/* Resultado de la simulación */}
            {resultadoSimulacion && (
              <div
                style={{
                  padding: '16px',
                  borderRadius: '8px',
                  border: resultadoSimulacion.resultado === 'validado' ? '1px solid #A7F3D0' : '1px solid #FECACA',
                  background: resultadoSimulacion.resultado === 'validado' ? '#ECFDF5' : '#FEF2F2'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  {resultadoSimulacion.resultado === 'validado' ? (
                    <CheckCircle size={20} color="#059669" />
                  ) : (
                    <AlertTriangle size={20} color="#DC2626" />
                  )}
                  <strong style={{ color: resultadoSimulacion.resultado === 'validado' ? '#059669' : '#DC2626', fontSize: '0.95rem' }}>
                    {resultadoSimulacion.resultado === 'validado' ? 'ABORDAJE VALIDADO Y REGISTRADO' : 'ABORDAJE RECHAZADO'}
                  </strong>
                </div>

                <div style={{ fontSize: '0.85rem', color: '#1F2937' }}>
                  {resultadoSimulacion.message}
                </div>

                {resultadoSimulacion.resultado === 'validado' && (
                  <div style={{ marginTop: '10px', fontSize: '0.78rem', color: '#047857' }}>
                    <div>• <strong>Unidad abordada:</strong> {resultadoSimulacion.unidad_abordada} ({resultadoSimulacion.placa_bus})</div>
                    <div>• <strong>Hora de abordaje:</strong> {formatTimeOnly(resultadoSimulacion.hora_abordaje)}</div>
                    <div>• <strong>Aforo:</strong> Actualizado automáticamente en la unidad.</div>
                  </div>
                )}

                {resultadoSimulacion.resultado !== 'validado' && resultadoSimulacion.motivo && (
                  <div style={{ marginTop: '10px', fontSize: '0.78rem', color: '#B91C1C' }}>
                    <div>• <strong>Motivo de rechazo:</strong> <code>{resultadoSimulacion.motivo}</code></div>
                    <div>• <strong>Auditoría:</strong> Intento registrado en <code>abordajes_rechazados</code> y <code>auditoria_administrativa</code>.</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>

        {/* ─── MODAL: REGISTRAR PASAJERO ────────────────────────────── */}
        <Modal
          isOpen={registerModalOpen}
          onClose={() => setRegisterModalOpen(false)}
          title="Registrar Nuevo Pasajero Institucional"
        >
          <form onSubmit={handleSubmitRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carlos Mendoza Ramos"
                  value={registerForm.nombre}
                  onChange={e => setRegisterForm({ ...registerForm, nombre: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Correo Institucional *
                </label>
                <input
                  type="email"
                  required
                  placeholder="ejemplo@tecsup.edu.pe"
                  value={registerForm.email}
                  onChange={e => setRegisterForm({ ...registerForm, email: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Código Institucional
                </label>
                <input
                  type="text"
                  placeholder="TEC-123456"
                  value={registerForm.codigo_institucional}
                  onChange={e => setRegisterForm({ ...registerForm, codigo_institucional: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Tipo / Rol
                </label>
                <select
                  value={registerForm.tipo_institucional}
                  onChange={e => setRegisterForm({ ...registerForm, tipo_institucional: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                >
                  <option value="estudiante">Estudiante</option>
                  <option value="docente">Docente</option>
                  <option value="administrativo">Administrativo</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Teléfono
                </label>
                <input
                  type="tel"
                  placeholder="987654321"
                  value={registerForm.telefono}
                  onChange={e => setRegisterForm({ ...registerForm, telefono: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Carrera / Área
                </label>
                <input
                  type="text"
                  placeholder="Ej. Diseño y Desarrollo de Software"
                  value={registerForm.carrera}
                  onChange={e => setRegisterForm({ ...registerForm, carrera: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Ciclo
                </label>
                <input
                  type="text"
                  placeholder="Ej. 5to Ciclo"
                  value={registerForm.ciclo}
                  onChange={e => setRegisterForm({ ...registerForm, ciclo: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                Ruta Habitual de Transporte
              </label>
              <select
                value={registerForm.ruta_id}
                onChange={e => setRegisterForm({ ...registerForm, ruta_id: e.target.value })}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
              >
                <option value="">-- Sin ruta específica --</option>
                {rutasList.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.nombre} ({r.zona?.toUpperCase()} - {r.turno})
                  </option>
                ))}
              </select>
            </div>

            {/* Foto del Pasajero */}
            <div style={{ border: '1px dashed #D1D5DB', borderRadius: '8px', padding: '12px', background: '#F9FAFB' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '6px' }}>
                Foto Facial del Pasajero (Opcional - Enrola Biometría)
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                {registerFotoPreview ? (
                  <img
                    src={registerFotoPreview}
                    alt="Preview"
                    style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #08B8E8' }}
                  />
                ) : (
                  <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF' }}>
                    <Camera size={24} />
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = () => {
                        const dataUrl = reader.result as string;
                        setRegisterFotoPreview(dataUrl);
                        setRegisterForm(prev => ({ ...prev, foto_base64: dataUrl }));
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  style={{ fontSize: '0.8rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => setRegisterModalOpen(false)}
                style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingRegister}
                style={{ padding: '8px 18px', borderRadius: '6px', border: 'none', background: '#08B8E8', color: '#FFFFFF', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                {submittingRegister ? 'Registrando...' : 'Guardar Pasajero'}
              </button>
            </div>
          </form>
        </Modal>

        {/* ─── MODAL: EDITAR PASAJERO ──────────────────────────────── */}
        <Modal
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          title={`Editar Pasajero: ${editTarget?.nombre || ''}`}
        >
          <form onSubmit={handleSubmitEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.nombre}
                  onChange={e => setEditForm({ ...editForm, nombre: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Correo Institucional *
                </label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={e => setEditForm({ ...editForm, email: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Código Institucional
                </label>
                <input
                  type="text"
                  value={editForm.codigo_institucional}
                  onChange={e => setEditForm({ ...editForm, codigo_institucional: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Tipo / Rol
                </label>
                <select
                  value={editForm.tipo_institucional}
                  onChange={e => setEditForm({ ...editForm, tipo_institucional: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                >
                  <option value="estudiante">Estudiante</option>
                  <option value="docente">Docente</option>
                  <option value="administrativo">Administrativo</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Teléfono
                </label>
                <input
                  type="tel"
                  value={editForm.telefono}
                  onChange={e => setEditForm({ ...editForm, telefono: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Carrera / Área
                </label>
                <input
                  type="text"
                  value={editForm.carrera}
                  onChange={e => setEditForm({ ...editForm, carrera: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Ciclo
                </label>
                <input
                  type="text"
                  value={editForm.ciclo}
                  onChange={e => setEditForm({ ...editForm, ciclo: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Ruta Habitual de Transporte
                </label>
                <select
                  value={editForm.ruta_id}
                  onChange={e => setEditForm({ ...editForm, ruta_id: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                >
                  <option value="">-- Sin ruta específica --</option>
                  {rutasList.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.nombre} ({r.zona?.toUpperCase()} - {r.turno})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                  Estado de Cuenta
                </label>
                <select
                  value={editForm.activo ? 'activo' : 'inactivo'}
                  onChange={e => setEditForm({ ...editForm, activo: e.target.value === 'activo' })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                >
                  <option value="activo">Activo (Habilitado)</option>
                  <option value="inactivo">Inactivo (Desactivado)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingEdit}
                style={{ padding: '8px 18px', borderRadius: '6px', border: 'none', background: '#08B8E8', color: '#FFFFFF', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                {submittingEdit ? 'Guardando...' : 'Actualizar Cambios'}
              </button>
            </div>
          </form>
        </Modal>

        {/* ─── MODAL: CAPTURAR / ENROLAR BIOMETRÍA FACIAL ──────────── */}
        <Modal
          isOpen={bioModalOpen}
          onClose={() => { stopCamera(); setBioModalOpen(false); }}
          title={`Enrolamiento Biométrico Facial: ${bioTarget?.nombre || ''}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '8px', padding: '12px', fontSize: '0.85rem', color: '#0369A1' }}>
              <p style={{ margin: 0 }}>
                El escaneo facial del conductor utiliza <strong>pgvector</strong> en PostgreSQL con búsqueda de similitud coseno.
                Capture una foto clara y frontal del rostro para generar y almacenar el vector biométrico de 128 dimensiones.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start' }}>
              {/* Sección Cámara Web */}
              <div style={{ border: '1px solid #E5E7EB', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: '#374151' }}>Cámara Web en Vivo</h4>
                <div style={{ width: '100%', height: '200px', background: '#111827', borderRadius: '8px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: cameraActive ? 'block' : 'none' }}
                  />
                  <canvas ref={canvasRef} style={{ display: 'none' }} />
                  {!cameraActive && (
                    <div style={{ color: '#9CA3AF', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <Camera size={32} />
                      <span>Cámara inactiva</span>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '10px', display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  {!cameraActive ? (
                    <button
                      type="button"
                      onClick={startCamera}
                      style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #08B8E8', background: '#F0F9FF', color: '#0369A1', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Camera size={14} /> Activar Cámara
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={capturePhoto}
                        style={{ padding: '6px 14px', borderRadius: '6px', border: 'none', background: '#059669', color: '#FFFFFF', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Capturar Frame
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', fontSize: '0.8rem', cursor: 'pointer' }}
                      >
                        Detener
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Sección Subir Archivo y Preview */}
              <div style={{ border: '1px solid #E5E7EB', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: '#374151' }}>Foto Seleccionada / Rostro Enrolado</h4>
                <div style={{ width: '100%', height: '200px', background: '#F9FAFB', border: '1px dashed #D1D5DB', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {bioFotoPreview ? (
                    <img
                      src={bioFotoPreview}
                      alt="Rostro Enrolado"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <div style={{ color: '#9CA3AF', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <ScanFace size={36} />
                      <span>Sin captura disponible</span>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '10px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                    <Upload size={14} /> Subir Imagen
                    <input type="file" accept="image/*" onChange={handleBioFileChange} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => { stopCamera(); setBioModalOpen(false); }}
                style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={submittingBio || (!bioFotoBase64 && !bioFotoPreview)}
                onClick={handleSubmitBio}
                style={{ padding: '8px 20px', borderRadius: '6px', border: 'none', background: '#059669', color: '#FFFFFF', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <ScanFace size={16} />
                {submittingBio ? 'Enrolando Vector en PostgreSQL...' : 'Guardar y Enrolar Biometría'}
              </button>
            </div>
          </div>
        </Modal>

        {/* ─── MODAL: SUBIR PADRÓN DE ESTUDIANTES (CSV) ────────────────────────── */}
        <Modal
          isOpen={importModalOpen}
          onClose={() => !importingPadron && setImportModalOpen(false)}
          title="Subir Data de Estudiantes (Padrón CSV)"
          maxWidth="620px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 14px', fontSize: '0.82rem', color: '#334155' }}>
              <div style={{ fontWeight: 700, color: '#182B5C', marginBottom: '6px' }}>
                Campos requeridos del archivo CSV (separado por coma o punto y coma):
              </div>
              <code style={{ display: 'block', background: '#FFFFFF', padding: '8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', overflowX: 'auto' }}>
                nombre,email,codigo_institucional,tipo_institucional,telefono,autorizado_transporte
              </code>
              <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                  Obligatorios: <strong>nombre</strong> y <strong>email</strong>.
                </span>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid #08B8E8', background: '#F0F9FF', color: '#0369A1', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  Descargar Plantilla CSV
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 16px', borderRadius: '8px', border: '1px dashed #182B5C', background: '#F8FAFC', color: '#182B5C', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}>
                <Upload size={16} />
                <span>{importFileName ? `Archivo: ${importFileName}` : 'Seleccionar archivo .csv'}</span>
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFileChange} style={{ display: 'none' }} />
              </label>
            </div>

            {importRows.length > 0 && (
              <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
                <div style={{ background: '#F1F5F9', padding: '8px 12px', fontSize: '0.8rem', fontWeight: 700, color: '#182B5C' }}>
                  Vista previa ({importRows.length} registros listos para subir)
                </div>
                <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ background: '#F8FAFC', textAlign: 'left' }}>
                        <th style={{ padding: '6px 10px' }}>Nombre</th>
                        <th style={{ padding: '6px 10px' }}>Correo</th>
                        <th style={{ padding: '6px 10px' }}>Código</th>
                        <th style={{ padding: '6px 10px' }}>Tipo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importRows.slice(0, 6).map((r, i) => (
                        <tr key={i} style={{ borderTop: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '6px 10px' }}>{r.nombre}</td>
                          <td style={{ padding: '6px 10px' }}>{r.email}</td>
                          <td style={{ padding: '6px 10px' }}>{r.codigo_institucional || '—'}</td>
                          <td style={{ padding: '6px 10px' }}>{r.tipo_institucional}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
              <button
                type="button"
                disabled={importingPadron}
                onClick={() => setImportModalOpen(false)}
                style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importingPadron || importRows.length === 0}
                onClick={handleImportSubmit}
                style={{ padding: '8px 18px', borderRadius: '6px', border: 'none', background: '#182B5C', color: '#FFFFFF', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                {importingPadron ? 'Subiendo...' : `Subir ${importRows.length || ''} Estudiantes`}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </AdminLayout>
  );
}
