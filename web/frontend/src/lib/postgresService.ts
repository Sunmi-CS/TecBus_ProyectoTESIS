// web/frontend/src/lib/postgresService.ts
// Cliente REST completo para TecBus — abstrae TODA la base tecbus_db (PostgreSQL 18)
// Endpoints: /rutas /paraderos /buses /seguimiento /buses-activos
//            /viajes /incidencias /usuarios /historial /biometria /stats

import { Bus, Ruta } from '../types/admin';
import { auth } from './firebase';
import { supabase } from './supabase';

const API_BASE = import.meta.env.VITE_BACKEND_URL
  ? `${import.meta.env.VITE_BACKEND_URL}/api/pg`
  : 'http://localhost:3000/api/pg';

async function apiFetch(input: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  let token: string | undefined;
  try {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token;
  } catch {
    // Continuar con Firebase durante transición
  }
  if (!token && auth.currentUser) {
    try {
      token = await auth.currentUser.getIdToken();
    } catch {
      // Sin token disponible
    }
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, { ...options, headers });
}

// ─── Helper ───────────────────────────────────────────────────────────────────
export const isValidCoordinate = (lat: number, lng: number): boolean =>
  typeof lat === 'number' && typeof lng === 'number' &&
  !isNaN(lat) && !isNaN(lng) &&
  lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

async function pgFetch<T>(path: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await apiFetch(`${API_BASE}${path}`, options);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn(`[postgresService] ${path}:`, err);
    return null;
  }
}

// ─── Tipos ────────────────────────────────────────────────────────────────────
export interface PgStats {
  buses: { total: number; en_ruta: number; pasajerosTotales: number };
  rutas: { activas: number };
  viajes: { hoy: number };
  incidencias: { abiertas: number };
  usuarios: { total: number };
}

export interface PgSeguimiento {
  bus_id: string; ruta_id: string; ruta_nombre: string;
  zona: string; turno: string; hora_salida: string;
  patente_o_placa: string; conductor_nombre: string; conductor_uid: string;
  lat: number | null; lng: number | null;
  aforo_actual: number; capacidad_maxima: number;
  status: string; velocidad_kmh: number;
  ultimo_paradero_codigo: string; siguiente_paradero_codigo: string;
  last_update: string; viaje_activo_id: number; viaje_estado: string;
}

export interface PgViaje {
  id: number;
  ruta_id: string;
  ruta_nombre?: string;
  ruta_zona?: string;
  ruta_turno?: string;
  bus_id: string;
  bus_placa?: string;
  capacidad_maxima: number;
  aforo_actual?: number;
  conductor_uid: string;
  conductor_nombre?: string;
  conductor_licencia?: string;
  conductor_telefono?: string;
  fecha: string;
  hora_salida: string;
  estado: 'programado' | 'en_ruta' | 'finalizado' | 'cancelado';
  motivo_cancelacion?: string | null;
  iniciado_en: string | null;
  finalizado_en: string | null;
  creado_en: string;
  lat?: number | null;
  lng?: number | null;
  velocidad_kmh?: number;
  ultimo_paradero_codigo?: string;
  siguiente_paradero_codigo?: string;
  ultimo_paradero_nombre?: string | null;
  siguiente_paradero_nombre?: string | null;
  total_pasajeros_registrados: number;
  minutos_desviacion?: number | null;
  es_anomalia?: boolean;
}

export interface PgViajeStats {
  total: number;
  en_ruta: number;
  completados: number;
  programados: number;
  cancelados: number;
  pax_en_ruta: number;
  cap_en_ruta: number;
  ocupacion_en_ruta: number | null;
  cerca_al_limite: number;
  total_pasajeros: number;
  total_capacidad: number;
  ocupacion_global: number | null;
  anomalias_total: number;
}

export interface PgProgramacionRuta {
  id: number;
  ruta_id: string;
  ruta_nombre?: string;
  ruta_zona?: string;
  dias: string;
  hora_salida: string;
  turno: 'manana' | 'tarde' | 'noche';
  bus_id: string | null;
  bus_placa?: string | null;
  conductor_uid: string | null;
  conductor_nombre?: string | null;
  activa: boolean;
  creado_en?: string;
}

export interface PgProgramacionStats {
  total: number;
  rutas_cubiertas: number;
  activas: number;
  con_bus_titular: number;
}

export interface PgIncidencia {
  id: number; viaje_activo_id: number; bus_id: string; bus_placa: string;
  nombre_ruta: string; conductor_uid: string; conductor_nombre: string;
  tipo: string; prioridad: string; estado: string; descripcion: string;
  lat: number | null; lng: number | null;
  foto_base64?: string | null; foto_url?: string | null;
  resuelto_en: string | null; creado_en: string;
}

export interface GeocodeResult {
  place_id: number | string;
  display_name: string;
  lat: number;
  lon: number;
  class: string;
  type: string;
  address?: Record<string, string>;
}

export interface ParaderoFoto {
  id: string;
  url: string;
  capturada_en?: string;
  sequence_id?: string;
  distancia_metros: number;
  radio_maximo: number;
  fuente: string;
  attribution: string;
  paradero: string;
  paradero_id?: number | string;
  coords_paradero?: { lat: number; lng: number };
  coords_imagen?: { lat: number; lng: number };
}

// ── ETA (hora estimada de llegada por paradero) ───────────────────────────────
export interface ParaderoETA {
  id: string;
  codigo: string;
  orden: number;
  nombre: string;
  lat: number;
  lng: number;
  eta: string;               // "HH:MM"
  duracion_tramo_seg: number;
  distancia_tramo_m: number;
  metodo_tramo: 'osrm' | 'fallback';
}

export interface RutaETA {
  ruta_id: string;
  ruta_nombre: string;
  hora_salida: string;       // "HH:MM"
  velocidad_fallback_kmh: number;
  parada_paradero_seg: number;
  metodo: 'osrm' | 'osrm_parcial_con_fallback' | 'fallback_haversine' | 'sin_hora_salida' | 'sin_paraderos';
  paraderos: ParaderoETA[];
  advertencia?: string;
}

export interface PgUsuario {
  uid: string; nombre: string; email: string;
  foto_url: string | null; rol: string;
  ultimo_login: string; creado_en: string;
}

export interface PgConductor {
  uid: string;
  id: string;
  nombre: string;
  email: string;
  foto_url: string | null;
  telefono: string;
  licencia: string;
  activo: boolean;
  estado: 'En servicio' | 'Disponible' | 'No disponible';
  bus_id: string | null;
  bus_placa: string | null;
  bus_status: string | null;
  ruta_id: string | null;
  ruta_nombre: string | null;
  ruta_zona: string | null;
  ruta_turno: string | null;
  total_viajes: number;
  tiene_viaje_activo: boolean;
  ultimo_login: string | null;
  creado_en: string;
}

export const postgresService = {

  // ── 1. RUTAS ──────────────────────────────────────────────────────────────
  async getRutas(): Promise<Ruta[]> {
    const json = await pgFetch<{ data: Ruta[] }>('/rutas');
    return json?.data ?? [];
  },

  async getRuta(id: string): Promise<any> {
    const json = await pgFetch<{ data: any }>(`/rutas/${id}`);
    return json?.data ?? null;
  },

  async createRuta(rutaData: any): Promise<{ ok: boolean; data?: any; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/rutas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rutaData)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: json?.error || json?.details || `Error al crear ruta (HTTP ${res.status})`
        };
      }
      return { ok: true, data: json?.data };
    } catch (err: any) {
      console.warn('[postgresService] createRuta:', err);
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async updateRuta(id: string, rutaData: any): Promise<{ ok: boolean; data?: any; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/rutas/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rutaData)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: json?.error || json?.details || `Error al actualizar ruta (HTTP ${res.status})`
        };
      }
      return { ok: true, data: json?.data };
    } catch (err: any) {
      console.warn('[postgresService] updateRuta:', err);
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async deleteRuta(id: string): Promise<boolean> {
    const json = await pgFetch(`/rutas/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    return json !== null;
  },

  // ── 2. PARADEROS ──────────────────────────────────────────────────────────
  async getParaderos(rutaId?: string): Promise<any[]> {
    const qs = rutaId ? `?ruta_id=${encodeURIComponent(rutaId)}` : '';
    const json = await pgFetch<{ data: any[] }>(`/paraderos${qs}`);
    return json?.data ?? [];
  },

  async saveParadero(p: { ruta_id: string; codigo: string; orden: number; nombre: string; especificacion?: string; lat: number; lng: number }): Promise<boolean> {
    if (!isValidCoordinate(p.lat, p.lng)) return false;
    const json = await pgFetch('/paraderos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p)
    });
    return json !== null;
  },

  async deleteParadero(id: string | number): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/paraderos/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || `Error al eliminar paradero #${id}` };
      }
      return { ok: true, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  // ── 3. BUSES ──────────────────────────────────────────────────────────────
  async getBuses(): Promise<Bus[]> {
    const json = await pgFetch<{ data: Bus[] }>('/buses');
    return json?.data ?? [];
  },

  async getBus(id: string): Promise<any> {
    const json = await pgFetch<{ data: any }>(`/buses/${id}`);
    return json?.data ?? null;
  },

  async createBus(busData: any): Promise<any> {
    const json = await pgFetch<{ data: any }>('/buses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(busData)
    });
    return json?.data ?? null;
  },

  async updateBus(id: string, busData: any): Promise<boolean> {
    const json = await pgFetch(`/buses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(busData)
    });
    return json !== null;
  },

  async deleteBus(id: string): Promise<boolean> {
    const json = await pgFetch(`/buses/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    return json !== null;
  },


  async updateBusLocation(id: string, lat: number, lng: number, aforo?: number, status?: string): Promise<boolean> {
    if (!isValidCoordinate(lat, lng)) {
      console.error('[postgresService] Coordenadas inválidas:', lat, lng);
      return false;
    }
    const json = await pgFetch(`/buses/${id}/location`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng, aforo_actual: aforo, status })
    });
    return json !== null;
  },

  // ── 4. SEGUIMIENTO EN TIEMPO REAL ─────────────────────────────────────────
  async getSeguimiento(): Promise<PgSeguimiento[]> {
    const json = await pgFetch<{ data: PgSeguimiento[] }>('/seguimiento');
    return json?.data ?? [];
  },

  // ── 5. BUSES ACTIVOS ──────────────────────────────────────────────────────
  async getBusesActivos(): Promise<any[]> {
    const json = await pgFetch<{ data: any[] }>('/buses-activos');
    return json?.data ?? [];
  },

  // ── 6. VIAJES ─────────────────────────────────────────────────────────────
  async getViajes(filters?: {
    ruta_id?: string;
    bus_id?: string;
    conductor_uid?: string;
    estado?: string;
    fecha?: string;
    fecha_desde?: string;
    fecha_hasta?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: PgViaje[]; stats: PgViajeStats; total: number }> {
    const qs = filters ? '?' + new URLSearchParams(Object.entries(filters).filter(([,v]) => v !== undefined && v !== null && v !== '') as any).toString() : '';
    const json = await pgFetch<{ data: PgViaje[]; stats: PgViajeStats; total: number }>(`/viajes${qs}`);
    return {
      data: json?.data ?? [],
      stats: json?.stats ?? {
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
      },
      total: json?.total ?? 0
    };
  },

  async getViaje(id: number | string): Promise<{ ok: boolean; data?: any; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/${encodeURIComponent(id)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.message || json?.error || `Error al obtener viaje #${id}` };
      }
      return { ok: true, data: json?.data };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async programarViaje(data: {
    ruta_id: string;
    bus_id: string;
    conductor_uid: string;
    fecha?: string;
    hora_salida: string;
    iniciar_inmediatamente?: boolean;
  }): Promise<{ ok: boolean; data?: PgViaje; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.message || json?.error || `Error al registrar viaje (HTTP ${res.status})` };
      }
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async iniciarViaje(id: number | string): Promise<{ ok: boolean; data?: PgViaje; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/${encodeURIComponent(id)}/iniciar`, {
        method: 'PUT',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.message || json?.error || `Error al iniciar viaje #${id}` };
      }
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async finalizarViaje(id: number | string): Promise<{ ok: boolean; data?: PgViaje; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/${encodeURIComponent(id)}/finalizar`, {
        method: 'PUT',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.message || json?.error || `Error al finalizar viaje #${id}` };
      }
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async cancelarViaje(id: number | string, motivo: string): Promise<{ ok: boolean; data?: PgViaje; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/${encodeURIComponent(id)}/cancelar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.message || json?.error || `Error al cancelar viaje #${id}` };
      }
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async registrarPasajeroViaje(id: number | string, pasajero_uid: string): Promise<{ ok: boolean; data?: any; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/${encodeURIComponent(id)}/pasajeros`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pasajero_uid })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.message || json?.error || `Error al registrar pasajero en viaje #${id}` };
      }
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  // ── 6.1 PROGRAMACIONES RECURRENTES ─────────────────────────────────────────
  async getProgramaciones(filters?: { ruta_id?: string; activa?: boolean }): Promise<{ data: PgProgramacionRuta[]; stats: PgProgramacionStats }> {
    const qs = filters ? '?' + new URLSearchParams(Object.entries(filters).filter(([,v]) => v !== undefined && v !== null && v !== 'Todas') as any).toString() : '';
    const json = await pgFetch<{ data: PgProgramacionRuta[]; stats: PgProgramacionStats }>(`/programaciones${qs}`);
    const rows = json?.data ?? [];
    const fallbackStats: PgProgramacionStats = {
      total: rows.length,
      rutas_cubiertas: new Set(rows.map(r => r.ruta_id)).size,
      activas: rows.filter(r => r.activa).length,
      con_bus_titular: rows.filter(r => Boolean(r.bus_id)).length
    };
    return {
      data: rows,
      stats: json?.stats ?? fallbackStats
    };
  },

  async createProgramacion(data: {
    ruta_id: string;
    dias?: string;
    hora_salida: string;
    turno?: string;
    bus_id?: string;
    conductor_uid?: string;
    activa?: boolean;
  }): Promise<{ ok: boolean; data?: PgProgramacionRuta; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/programaciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.message || json?.error || `Error al guardar programación (HTTP ${res.status})` };
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async updateProgramacion(id: number | string, data: any): Promise<{ ok: boolean; data?: PgProgramacionRuta; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/programaciones/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.message || json?.error || `Error al actualizar programación (HTTP ${res.status})` };
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async deleteProgramacion(id: number | string): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/programaciones/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.message || json?.error || `Error al eliminar programación` };
      return { ok: true, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async getGenerarJornadaPrevia(fecha?: string): Promise<{
    ok: boolean;
    data?: {
      fecha: string;
      dia_semana_dow: number;
      total_aplicables: number;
      listas_para_crear: any[];
      ya_existen: any[];
      pendientes_asignacion: any[];
    };
    error?: string;
  }> {
    try {
      const qs = fecha ? `?fecha=${encodeURIComponent(fecha)}` : '';
      const res = await apiFetch(`${API_BASE}/viajes/generar-jornada/previa${qs}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.message || json?.error || 'Error al obtener previa de jornada' };
      return { ok: true, data: json };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async generarViajesJornada(fecha?: string, asignaciones?: Array<{ programacion_id: number; bus_id: string; conductor_uid: string }>): Promise<{
    ok: boolean;
    creados: any[];
    omitidos: any[];
    message?: string;
    error?: string;
  }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/generar-jornada`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fecha, asignaciones })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, creados: [], omitidos: [], error: json?.message || json?.error || `Error al generar jornada` };
      return {
        ok: true,
        creados: json?.creados ?? [],
        omitidos: json?.omitidos ?? [],
        message: json?.message
      };
    } catch (err: any) {
      return { ok: false, creados: [], omitidos: [], error: err.message || 'Error de conexión' };
    }
  },

  // ── 7. INCIDENCIAS ────────────────────────────────────────────────────────
  async getIncidencias(filters?: { estado?: string; prioridad?: string }): Promise<PgIncidencia[]> {
    const qs = filters ? '?' + new URLSearchParams(Object.entries(filters).filter(([,v]) => v) as any).toString() : '';
    const json = await pgFetch<{ data: PgIncidencia[] }>(`/incidencias${qs}`);
    return json?.data ?? [];
  },

  async getIncidenciasWithStats(): Promise<{
    data: PgIncidencia[];
    stats: { total: number; abiertas: number; en_atencion: number; resueltas: number };
  }> {
    const json = await pgFetch<{
      data?: PgIncidencia[];
      stats?: { total: number; abiertas: number; en_atencion: number; resueltas: number };
    }>('/incidencias');
    return {
      data: json?.data ?? [],
      stats: json?.stats ?? { total: 0, abiertas: 0, en_atencion: 0, resueltas: 0 },
    };
  },

  async crearIncidencia(data: { viaje_activo_id?: number; bus_id: string; conductor_uid: string; tipo: string; prioridad?: string; descripcion: string; lat?: number; lng?: number }): Promise<PgIncidencia | null> {
    const json = await pgFetch<{ data: PgIncidencia }>('/incidencias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return json?.data ?? null;
  },

  async actualizarEstadoIncidencia(
    id: string | number,
    newEstado: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const path = newEstado === 'resolved' ? `/incidencias/${id}/resolver` : `/incidencias/${id}`;
      const res = await apiFetch(`${API_BASE}${path}`, {
        method: 'PUT',
        headers: newEstado !== 'resolved' ? { 'Content-Type': 'application/json' } : undefined,
        body: newEstado !== 'resolved' ? JSON.stringify({ estado: newEstado }) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json.error || `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión' };
    }
  },

  async resolverIncidencia(id: number): Promise<boolean> {
    const json = await pgFetch(`/incidencias/${id}/resolver`, { method: 'PUT' });
    return json !== null;
  },

  // ── 8. USUARIOS ───────────────────────────────────────────────────────────
  async getUsuarios(): Promise<PgUsuario[]> {
    const json = await pgFetch<{ data: PgUsuario[] }>('/usuarios');
    return json?.data ?? [];
  },

  async getUsuario(uid: string): Promise<PgUsuario | null> {
    const json = await pgFetch<{ data: PgUsuario }>(`/usuarios/${uid}`);
    return json?.data ?? null;
  },

  async upsertUsuario(u: { uid: string; nombre: string; email: string; foto_url?: string; rol?: string }): Promise<PgUsuario | null> {
    const json = await pgFetch<{ data: PgUsuario }>('/usuarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(u)
    });
    return json?.data ?? null;
  },

  // ── 8.1 CONDUCTORES ───────────────────────────────────────────────────────
  async getConductores(): Promise<PgConductor[]> {
    const json = await pgFetch<{ data: PgConductor[] }>('/conductores');
    return json?.data ?? [];
  },

  async getConductor(uid: string): Promise<any> {
    const json = await pgFetch<{ data: any }>(`/conductores/${encodeURIComponent(uid)}`);
    return json?.data ?? null;
  },

  async createConductor(data: { uid?: string; nombre: string; email: string; telefono?: string; licencia?: string; ruta_id?: string | null; bus_id?: string | null }): Promise<{ ok: boolean; data?: any; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/conductores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || json?.details || `Error HTTP ${res.status}` };
      }
      return { ok: true, data: json?.data };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async updateConductor(uid: string, data: any): Promise<{ ok: boolean; data?: any; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/conductores/${encodeURIComponent(uid)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || json?.details || `Error HTTP ${res.status}` };
      }
      return { ok: true, data: json?.data };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async deleteConductor(uid: string): Promise<{ ok: boolean; action?: string; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/conductores/${encodeURIComponent(uid)}`, {
        method: 'DELETE'
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || json?.details || `Error HTTP ${res.status}` };
      }
      return { ok: true, action: json?.action, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async asignarRutaConductor(uid: string, ruta_id: string | null): Promise<{ ok: boolean; data?: any; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/conductores/${encodeURIComponent(uid)}/asignar-ruta`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ruta_id })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || json?.details || `Error HTTP ${res.status}` };
      }
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  // ── 9. HISTORIAL ──────────────────────────────────────────────────────────
  async getHistorial(filters?: { uid?: string; bus_id?: string; viaje_activo_id?: number }): Promise<any[]> {
    const qs = filters ? '?' + new URLSearchParams(Object.entries(filters).filter(([,v]) => v) as any).toString() : '';
    const json = await pgFetch<{ data: any[] }>(`/historial${qs}`);
    return json?.data ?? [];
  },

  // ── 10. BIOMETRÍA ─────────────────────────────────────────────────────────
  async getBiometria(uid: string): Promise<any> {
    const json = await pgFetch<{ data: any }>(`/biometria/${uid}`);
    return json?.data ?? null;
  },

  async setBiometriaActiva(uid: string, activo: boolean): Promise<boolean> {
    const json = await pgFetch(`/biometria/${uid}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo })
    });
    return json !== null;
  },

  // ── 11. ESTADÍSTICAS GLOBALES ─────────────────────────────────────────────
  async getStats(): Promise<PgStats | null> {
    const json = await pgFetch<{ data: PgStats }>('/stats');
    return json?.data ?? null;
  },

  // ── 12. GEOCODIFICACIÓN (Nominatim / OSM vía backend) ──────────────────────
  async searchGeolocation(queryText: string): Promise<GeocodeResult[]> {
    if (!queryText || queryText.trim().length < 3) return [];
    const qs = new URLSearchParams({ q: queryText.trim() });
    const json = await pgFetch<{ data: GeocodeResult[] }>(`/geocode?${qs}`);
    return json?.data ?? [];
  },

  // ── 13. ETA DE PARADEROS (OSRM + fallback Haversine) ─────────────────────
  async getRutaETA(
    rutaId: string,
    options?: { speedKmh?: number; dwellSecs?: number }
  ): Promise<RutaETA | null> {
    const qs = new URLSearchParams();
    if (options?.speedKmh)  qs.set('speed', String(options.speedKmh));
    if (options?.dwellSecs) qs.set('dwell', String(options.dwellSecs));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    const json = await pgFetch<RutaETA>(`/rutas/${encodeURIComponent(rutaId)}/eta${query}`);
    return json;
  },

  // ── 14. FOTO REFERENCIAL (Mapillary vía backend) ──────────────────────────
  async getParaderoFoto(paraderoId: number | string): Promise<{ foto: ParaderoFoto | null; razon?: string }> {
    const json = await pgFetch<{ foto: ParaderoFoto | null; razon?: string }>(`/paraderos/${paraderoId}/foto`);
    return json ?? { foto: null, razon: 'No se pudo conectar con el servicio' };
  },

  // ── 15. PASAJEROS ─────────────────────────────────────────────────────────
  async getPasajeros(filters?: {
    ruta_id?: string;
    estado?: string;
    tipo_institucional?: string;
    pertenece?: string;
    autorizacion?: string;
    suspension?: string;
  }): Promise<{ data: any[]; stats: any; total: number }> {
    const qs = filters ? '?' + new URLSearchParams(Object.entries(filters).filter(([,v]) => v && v !== 'Todos' && v !== 'Todas') as any).toString() : '';
    const json = await pgFetch<{ data: any[]; stats: any; total: number }>(`/pasajeros${qs}`);
    return json ?? { data: [], stats: { total: 0, activos: 0, inactivos: 0, autorizados: 0, no_pertenecen: 0, suspendidos: 0, con_biometria: 0 }, total: 0 };
  },

  async createPasajero(payload: {
    uid?: string;
    nombre: string;
    email: string;
    telefono?: string;
    ruta_id?: string | null;
    codigo_institucional?: string;
    tipo_institucional?: string;
    carrera?: string;
    ciclo?: string;
  }): Promise<{ ok: boolean; data?: any; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async updatePasajero(uid: string, payload: {
    nombre?: string;
    email?: string;
    telefono?: string;
    ruta_id?: string | null;
    activo?: boolean;
    codigo_institucional?: string;
    tipo_institucional?: string;
    pertenece_institucion?: boolean;
    autorizado_transporte?: boolean;
    carrera?: string;
    ciclo?: string;
  }): Promise<{ ok: boolean; data?: any; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/${encodeURIComponent(uid)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, data: json?.data };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async subirFotoPasajero(uid: string, fotoBase64: string, mimeType?: string): Promise<{ ok: boolean; foto_url?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/${encodeURIComponent(uid)}/foto`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ foto_base64: fotoBase64, mime_type: mimeType || 'image/jpeg' })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, foto_url: json?.foto_url || json?.data?.foto_url };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error al subir foto' };
    }
  },

  async guardarBiometriaPasajero(uid: string, embedding: number[]): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/${encodeURIComponent(uid)}/biometria`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embedding })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error al guardar biometría' };
    }
  },

  async validarRostroPasajero(payload: {
    embedding: number[];
    viaje_activo_id?: number | string;
    bus_id?: string;
    threshold?: number;
  }): Promise<{ ok: boolean; data?: any; error?: string; message?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/validar-rostro`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || json?.message || `Error HTTP ${res.status}`, data: json };
      return { ok: true, data: json, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error al validar rostro' };
    }
  },

  async getPasajeroDetalle(uid: string): Promise<any | null> {
    const json = await pgFetch<{ data: any }>(`/pasajeros/${encodeURIComponent(uid)}/detalle`);
    return json?.data ?? null;
  },

  async ejecutarSincronizacionDemo(): Promise<{ ok: boolean; data?: any; error?: string; message?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/sincronizaciones/ejecutar-demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async getUltimaSincronizacion(): Promise<any | null> {
    const json = await pgFetch<{ data: any }>('/sincronizaciones/ultima');
    return json?.data ?? null;
  },

  async simularReconocimientoFacial(viajeId: string | number, pasajeroUid: string): Promise<{ ok: boolean; data?: any; error?: string; message?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/viajes/${encodeURIComponent(viajeId)}/simular-reconocimiento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pasajero_uid: pasajeroUid })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || json?.message || `Error HTTP ${res.status}`, data: json };
      return { ok: true, data: json, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión al simular reconocimiento' };
    }
  },

  async getHistorialPasajero(uid: string): Promise<any[]> {
    const json = await pgFetch<{ data: any[] }>(`/pasajeros/${encodeURIComponent(uid)}/historial`);
    return json?.data ?? [];
  },

  // Sanciones y medidas disciplinarias
  async suspenderBeneficio(uid: string, payload: {
    tipo_infraccion: string;
    motivo: string;
    dias_habiles: number;
    fecha_inicio?: string;
    admin_uid?: string;
    admin_nombre?: string;
  }): Promise<{ ok: boolean; data?: any; error?: string; message?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/${encodeURIComponent(uid)}/suspender`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async getSancionesPasajero(uid: string): Promise<any[]> {
    const json = await pgFetch<{ data: any[] }>(`/pasajeros/${encodeURIComponent(uid)}/sanciones`);
    return json?.data ?? [];
  },

  async levantarSuspension(uid: string, sancionId: number | string, payload: {
    motivo_levantamiento: string;
    levantado_por?: string;
  }): Promise<{ ok: boolean; data?: any; error?: string; message?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/${encodeURIComponent(uid)}/sanciones/${encodeURIComponent(sancionId)}/levantar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, data: json?.data, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  async importarPadron(registros: any[]): Promise<{ ok: boolean; resultado?: any; error?: string; message?: string }> {
    try {
      const res = await apiFetch(`${API_BASE}/pasajeros/importar-padron`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registros })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error || `Error HTTP ${res.status}` };
      return { ok: true, resultado: json?.resultado, message: json?.message };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  },

  // ── 16. REPORTES ──────────────────────────────────────────────────────────
  async getReportes(periodo: 'hoy' | 'semana' | 'mes'): Promise<any> {
    const json = await pgFetch<any>(`/reportes?periodo=${periodo}`);
    return json ?? null;
  },

  // ── 17. AFORO (ocupación por viaje) ───────────────────────────────────────
  async getAforo(viajeId: number | string): Promise<{
    capacidad: number;
    abordados: number;
    disponible: number;
    porcentaje: number;
  } | null> {
    return pgFetch<{ capacidad: number; abordados: number; disponible: number; porcentaje: number }>(
      `/aforo/${encodeURIComponent(viajeId)}`
    );
  },
};

export default postgresService;
