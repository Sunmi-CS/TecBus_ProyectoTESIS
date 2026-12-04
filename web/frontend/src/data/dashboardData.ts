export interface StatItem {
  id: string;
  title: string;
  value: string;
  subtitle: string;
  type: 'bus' | 'trip' | 'users' | 'alert';
}

export interface FleetStatusItem {
  name: string;
  value: number;
  color: string;
}

export interface OccupancyItem {
  id: number;
  bus: string;
  route: string;
  current: number;
  capacity: number;
  percentage: number;
}

export interface IncidentItem {
  id: number;
  type: string;
  target: string;
  status: string;
  time: string;
}

export interface TripItem {
  id: number;
  time: string;
  route: string;
  bus: string;
  driver: string;
  occupancy: string;
  status: 'Completado' | 'En ruta' | 'Programado';
}

export interface BusCoordinates {
  id: string;
  lat: number;
  lng: number;
  route: string;
  occupancy: string;
  percentage: number;
  status: string;
}

export const dashboardStats: StatItem[] = [
  { id: 'buses', title: 'Buses', value: '12', subtitle: 'Activos', type: 'bus' },
  { id: 'viajes', title: 'Viajes', value: '8', subtitle: 'Activos', type: 'trip' },
  { id: 'pasajeros', title: 'Pasajeros', value: '248', subtitle: 'Registrados', type: 'users' },
  { id: 'incidencias', title: 'Incidencias', value: '3', subtitle: 'Pendientes', type: 'alert' }
];

export const fleetStatus: FleetStatusItem[] = [
  { name: 'En ruta', value: 8, color: '#2ecc71' },
  { name: 'Disponible', value: 2, color: '#00b4d8' },
  { name: 'En espera', value: 1, color: '#f1c40f' },
  { name: 'Mantenimiento', value: 1, color: '#e74c3c' }
];

export const occupancy: OccupancyItem[] = [
  { id: 1, bus: 'BUS01', route: 'Ruta Norte', current: 32, capacity: 40, percentage: 80 },
  { id: 2, bus: 'BUS04', route: 'Ruta Sur', current: 24, capacity: 40, percentage: 60 },
  { id: 3, bus: 'BUS07', route: 'Ruta Este', current: 30, capacity: 40, percentage: 75 },
  { id: 4, bus: 'BUS09', route: 'Ruta Sur', current: 38, capacity: 40, percentage: 95 }
];

export const incidents: IncidentItem[] = [
  { id: 1, type: 'Retraso de ruta', target: 'Bus 03 · Ruta Sur', status: 'Pendiente', time: 'Hace 8 minutos' },
  { id: 2, type: 'Avería de bus', target: 'Bus 07 · Ruta Norte', status: 'Pendiente', time: 'Hace 15 minutos' },
  { id: 3, type: 'Retraso de ruta', target: 'Bus 01 · Ruta Norte', status: 'Pendiente', time: 'Hace 20 minutos' }
];

export const todayTrips: TripItem[] = [
  { id: 1, time: '06:00', route: 'Norte', bus: 'BUS01', driver: 'Carlos R.', occupancy: '32/40', status: 'Completado' },
  { id: 2, time: '08:00', route: 'Sur', bus: 'BUS06', driver: 'Carlos R.', occupancy: '40/40', status: 'En ruta' },
  { id: 3, time: '08:00', route: 'Este', bus: 'BUS07', driver: 'Carlos R.', occupancy: '30/40', status: 'Programado' },
  { id: 4, time: '09:00', route: 'Oeste', bus: 'BUS01', driver: 'Carlos R.', occupancy: '32/40', status: 'Completado' }
];

export const activeBusesCoordinates: BusCoordinates[] = [
  { id: 'BUS04', lat: -12.046374, lng: -77.042793, route: 'Norte', occupancy: '32/40', percentage: 80, status: 'En ruta' },
  { id: 'BUS09', lat: -12.056374, lng: -77.032793, route: 'Sur', occupancy: '38/40', percentage: 95, status: 'En ruta' },
  { id: 'BUS07', lat: -12.036374, lng: -77.022793, route: 'Este', occupancy: '30/40', percentage: 75, status: 'En ruta' },
  { id: 'BUS06', lat: -12.066374, lng: -77.052793, route: 'Sur', occupancy: '40/40', percentage: 100, status: 'En ruta' }
];
