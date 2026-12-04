import { useEffect, useState } from 'react';
import {
  StatItem,
  FleetStatusItem,
  OccupancyItem,
  IncidentItem,
  TripItem,
  BusCoordinates,
} from '../data/dashboardData';

export interface DashboardResponse {
  stats: {
    buses: number;
    busesEnRuta: number;
    viajes: number;
    pasajeros: number;
    incidencias: number;
  };
  fleetStatus: FleetStatusItem[];
  occupancy: OccupancyItem[];
  incidents: IncidentItem[];
  todayTrips: TripItem[];
  busCoordinates: BusCoordinates[];
}

export const useDashboard = () => {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const r = await fetch(`${import.meta.env.VITE_API_BASE}/dashboard`);
        const json = await r.json();
        if (json.status !== 'OK') throw new Error('Unexpected response');
        setData(json.data);
      } catch (e: any) {
        setError(e.message);
        console.warn('Dashboard load error:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, []);

  return { data, loading, error };
};
