export type BusStatus = 'En ruta' | 'Disponible' | 'En espera' | 'Mantenimiento';

export interface Bus {
  id: string;
  codigo: string;
  placa: string;
  modelo: string;
  capacidad: number;
  tipoVehiculo: string;
  rutaAsignada: string;
  estado: BusStatus;
  ultimaUbicacion: string;
  lat?: number;
  lng?: number;
  velocidad?: number;
  pasajerosActuales?: number;
}

export type RouteStatus = 'Activa' | 'Programada' | 'Inactiva';

export interface Paradero {
  id: string;
  codigo?: string;
  orden: number;
  nombre: string;
  direccion?: string;
  referencia?: string;
  especificacion?: string;
  horaEstimada?: string;
  estado?: 'Activo' | 'Siguiente' | 'Completado';
  lat?: number;
  lng?: number;
}

export interface Ruta {
  id: string;
  nombre: string;
  origen: string;
  destino: string;
  distancia: string;
  tiempoEstimado: string;
  paraderosCount: number;
  busesAsignadosCount: number;
  estado: RouteStatus;
  busEnRutaActual?: string;
  direccionRecorrido: string;
  paraderos: Paradero[];
  puntos?: [number, number][];
  color?: string;
  // Campos reales de PostgreSQL (tabla rutas)
  zona?: string;
  turno?: string;
  dias?: string;
  horaSalida?: string;
  activa?: boolean;
}

export type UserStatus = 'Activo' | 'Inactivo';

export interface Pasajero {
  id: string;
  foto?: string;
  nombre: string;
  dni: string;
  codigo: string;
  rutaAsignada: string;
  tipoUsuario: 'Estudiante' | 'Docente' | 'Personal';
  estado: UserStatus;
  ultimoViaje: string;
  correo: string;
  telefono: string;
  historialViajesCount: number;
}

export type DriverStatus = 'En servicio' | 'Disponible' | 'No disponible';

export interface Conductor {
  id: string;
  foto?: string;
  nombre: string;
  dni: string;
  licencia: string;
  busAsignado: string;
  ruta: string;
  estado: DriverStatus;
  telefono: string;
  experiencia: string;
  historialViajes: number;
}

export type TripStatus = 'En curso' | 'Completado' | 'Programado' | 'En ruta';

export interface Viaje {
  id: string;
  codigo: string;
  hora: string;
  fecha: string;
  ruta: string;
  bus: string;
  conductor: string;
  pasajerosActuales: number;
  capacidadTotal: number;
  porcentajeAforo: number;
  estado: TripStatus;
  inicio: string;
  paraderoActual: string;
  eta: string;
}

export type IncidentPriority = 'Alta' | 'Media' | 'Baja';
export type IncidentType = 'Retraso' | 'Avería' | 'Accidente' | 'Problema de ruta' | 'Problema de pasajero' | 'Otro';
export type IncidentStatus = 'Pendiente' | 'En atención' | 'Resuelto';

export interface IncidentTimeline {
  hora: string;
  texto: string;
}

export interface Incidencia {
  id: string;
  codigo: string;
  prioridad: IncidentPriority;
  tipo: IncidentType;
  descripcion: string;
  bus: string;
  ruta: string;
  conductor: string;
  fecha: string;
  estado: IncidentStatus;
  historial: IncidentTimeline[];
}

export interface AdminProfile {
  nombre: string;
  correo: string;
  telefono: string;
  rol: string;
  fechaRegistro: string;
  ultimoAcceso: string;
  dispositivo: string;
  ubicacion: string;
  actividades: { id: string; texto: string; fecha: string }[];
}
