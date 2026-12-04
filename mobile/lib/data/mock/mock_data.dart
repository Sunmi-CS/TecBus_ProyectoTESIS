// lib/data/mock/mock_data.dart
// Datos simulados — Top On App Conductor

import 'package:flutter/foundation.dart';
import '../models/models.dart';

class MockData {
  MockData._();

  static final ValueNotifier<int> passengerCount = ValueNotifier(0);
  static final ValueNotifier<List<Map<String, dynamic>>> scanHistory = ValueNotifier([]);

  // ─────────────────────────────────────────
  // CONDUCTOR AUTENTICADO
  // ─────────────────────────────────────────
  static final DriverModel currentDriver = DriverModel(
    id: 'DRV-001',
    name: 'Carlos Mendoza Torres',
    code: 'COND-2024-001',
    email: 'c.mendoza@tecsup.edu.pe',
    phone: '+51 987 654 321',
    photoUrl: 'https://i.pravatar.cc/150?img=33',
    busPlate: 'ABC-789',
    busRoute: 'Ruta Norte — Campus',
    busCapacity: 40,
    licenseNumber: 'Q15-234567',
    licenseCategory: 'A-IIIb',
    status: 'on_route',
    totalTrips: 1284,
    rating: 4.9,
    joinedDate: DateTime(2021, 3, 15),
  );

  // ─────────────────────────────────────────
  // RUTAS ASIGNADAS AL CONDUCTOR
  // ─────────────────────────────────────────
  static final List<RouteModel> routes = [
    RouteModel(
      id: 'RT-001',
      name: 'Ruta Norte',
      code: 'RN-01',
      description: 'Recorrido desde Puente Nuevo hasta Campus Central',
      startTime: '07:00',
      endTime: '08:30',
      totalDistance: 18.4,
      estimatedMinutes: 75,
      status: 'active',
      stops: [
        StopModel(id: 'S01', name: 'Puente Nuevo', address: 'Grifo Repsol, Av. Perú', lat: -12.020, lng: -77.058, order: 1, isCompleted: true, isCurrent: false, estimatedArrival: '7:00 AM'),
        StopModel(id: 'S02', name: 'Av. Aviación', address: 'Altura Cine Star Aviación', lat: -12.027, lng: -77.050, order: 2, isCompleted: true, isCurrent: false, estimatedArrival: '7:15 AM'),
        StopModel(id: 'S03', name: 'Puente Trujillo', address: 'Av. Caquetá cdra. 8', lat: -12.035, lng: -77.043, order: 3, isCompleted: false, isCurrent: true, estimatedArrival: '7:30 AM'),
        StopModel(id: 'S04', name: 'Caquetá', address: 'Jr. Caquetá 204', lat: -12.038, lng: -77.040, order: 4, isCompleted: false, isCurrent: false, estimatedArrival: '7:40 AM'),
        StopModel(id: 'S05', name: 'Habich', address: 'Av. Eduardo de Habich', lat: -12.041, lng: -77.042, order: 5, isCompleted: false, isCurrent: false, estimatedArrival: '7:50 AM'),
        StopModel(id: 'S06', name: '20A de Palao', address: 'Paradero 20A', lat: -12.044, lng: -77.044, order: 6, isCompleted: false, isCurrent: false, estimatedArrival: '8:00 AM'),
        StopModel(id: 'S07', name: 'Campus Tecsup', address: 'Av. Universitaria 1234', lat: -12.046, lng: -77.042, order: 7, isCompleted: false, isCurrent: false, estimatedArrival: '8:20 AM'),
      ],
    ),
  ];

  // ─────────────────────────────────────────
  // PASAJEROS ABORDADOS HOY
  // ─────────────────────────────────────────
  static final List<PasajeroModel> students = [
    PasajeroModel(uid: 'STU-001', nombre: 'Valeria Castro Espinoza', email: 'valeria.castro@tecsup.edu.pe', fotoUrl: 'https://i.pravatar.cc/150?img=47'),
    PasajeroModel(uid: 'STU-002', nombre: 'Diego Fernández Cruz', email: 'diego.fernandez@tecsup.edu.pe', fotoUrl: 'https://i.pravatar.cc/150?img=12'),
    PasajeroModel(uid: 'STU-003', nombre: 'Lucía Torres Vega', email: 'lucia.torres@tecsup.edu.pe', fotoUrl: 'https://i.pravatar.cc/150?img=41'),
    PasajeroModel(uid: 'STU-004', nombre: 'Rodrigo Castillo Mar', email: 'rodrigo.castillo@tecsup.edu.pe', fotoUrl: 'https://i.pravatar.cc/150?img=7'),
    PasajeroModel(uid: 'STU-005', nombre: 'Valentina Rojas Díaz', email: 'valentina.rojas@tecsup.edu.pe', fotoUrl: 'https://i.pravatar.cc/150?img=44'),
  ];

  // ─────────────────────────────────────────
  // INCIDENCIAS
  // ─────────────────────────────────────────
  static final List<IncidentModel> incidents = [
    IncidentModel(
      id: 1,
      conductorUid: 'qtYCrOD1z8P5lOhMSIexekqKn8o2',
      type: 'Tráfico',
      description: 'Alto congestionamiento en Av. Perú. Demora estimada 15 min.',
      priority: 'medium',
      status: 'in_progress',
      createdAt: DateTime.now().subtract(const Duration(hours: 1)),
      busId: 'BUS-001',
    ),
    IncidentModel(
      id: 2,
      conductorUid: 'qtYCrOD1z8P5lOhMSIexekqKn8o2',
      type: 'Otro',
      description: 'Retraso por lluvia. Condiciones climáticas adversas.',
      priority: 'low',
      status: 'resolved',
      createdAt: DateTime.now().subtract(const Duration(hours: 3)),
      busId: 'BUS-001',
    ),
  ];

  // ─────────────────────────────────────────
  // HISTORIAL DE VIAJES
  // ─────────────────────────────────────────
  static final List<TripHistoryModel> tripHistory = [
    TripHistoryModel(id: 'TRP-001', routeName: 'Ruta Norte', date: DateTime.now(), startTime: '07:00', endTime: '08:28', totalPassengers: 38, incidents: 1, status: 'completed', distance: 18.4),
    TripHistoryModel(id: 'TRP-002', routeName: 'Ruta Norte', date: DateTime.now().subtract(const Duration(days: 1)), startTime: '07:00', endTime: '08:25', totalPassengers: 35, incidents: 0, status: 'completed', distance: 18.4),
    TripHistoryModel(id: 'TRP-003', routeName: 'Ruta Norte', date: DateTime.now().subtract(const Duration(days: 2)), startTime: '07:00', endTime: '08:35', totalPassengers: 40, incidents: 2, status: 'completed', distance: 18.4),
    TripHistoryModel(id: 'TRP-004', routeName: 'Ruta Norte', date: DateTime.now().subtract(const Duration(days: 3)), startTime: '07:00', endTime: '08:20', totalPassengers: 32, incidents: 0, status: 'completed', distance: 18.4),
    TripHistoryModel(id: 'TRP-005', routeName: 'Ruta Norte', date: DateTime.now().subtract(const Duration(days: 4)), startTime: '07:00', endTime: '00:00', totalPassengers: 15, incidents: 1, status: 'cancelled', distance: 6.3),
  ];

  // ─────────────────────────────────────────
  // NOTIFICACIONES
  // ─────────────────────────────────────────
  static final List<NotificationModel> notifications = [
    NotificationModel(id: 'NOT-001', title: 'Cambio de ruta temporal', body: 'La Ruta Norte será desviada por Av. Canta Callao. Aplica desde hoy.', type: 'route_change', isRead: false, createdAt: DateTime.now().subtract(const Duration(minutes: 15))),
    NotificationModel(id: 'NOT-002', title: 'Reunión de conductores', body: 'Reunión mensual el viernes 26 a las 3:00 PM en sala de transportes.', type: 'admin', isRead: false, createdAt: DateTime.now().subtract(const Duration(hours: 2))),
    NotificationModel(id: 'NOT-003', title: 'Recorrido registrado', body: 'Tu recorrido de hoy 07:00 - 08:28 ha sido registrado exitosamente.', type: 'system', isRead: true, createdAt: DateTime.now().subtract(const Duration(hours: 3))),
    NotificationModel(id: 'NOT-004', title: 'Alerta de aforo', body: 'La unidad ABC-789 superó el 80% de capacidad en Ruta Norte.', type: 'alert', isRead: true, createdAt: DateTime.now().subtract(const Duration(hours: 5))),
    NotificationModel(id: 'NOT-005', title: 'Mantenimiento programado', body: 'Unidad ABC-789 tiene mantenimiento el sábado. Unidad de reemplazo: XYZ-321.', type: 'system', isRead: true, createdAt: DateTime.now().subtract(const Duration(days: 1))),
  ];

  // ─────────────────────────────────────────
  // ESTADÍSTICAS DEL DASHBOARD
  // ─────────────────────────────────────────
  static Map<String, dynamic> get dashboardStats => {
    'currentPassengers': 0,
    'busCapacity': 40,
    'occupancyPercent': 0.675,
    'currentRoute': routes.first,
    'gpsStatus': 'ONLINE',
    'currentSpeed': 42.5,
    'lat': -12.035,
    'lng': -77.043,
    'todayTrips': 2,
    'todayPassengers': 65,
    'weeklyTrips': 10,
  };

  // Compatibilidad BusCard
  static final List<BusCard> busCardsNorte = [];
  static final List<BusCard> busCardsSur = [];
  static final List<BusCard> busCardsEste = [];
}

// ─── Modelos adicionales ─────────────────────────────────────────────────────

class BusCard {
  final String id;
  final String type;
  final String turn;
  final String routePath;
  final String origin;
  final String destination;
  final String departureTime;
  final int etaMinutes;
  final String days;
  final int currentOccupancy;
  final int maxCapacity;
  final List<String> references;
  final String colorType;

  const BusCard({
    required this.id,
    required this.type,
    required this.turn,
    required this.routePath,
    required this.origin,
    required this.destination,
    required this.departureTime,
    required this.etaMinutes,
    required this.days,
    required this.currentOccupancy,
    required this.maxCapacity,
    required this.references,
    required this.colorType,
  });
}

class RouteStopDetail {
  final String number;
  final String name;
  final String time;
  final bool isCompleted;
  final bool isCurrent;
  final bool isBusHere;
  final String? estimatedLabel;

  const RouteStopDetail({
    required this.number,
    required this.name,
    required this.time,
    required this.isCompleted,
    required this.isCurrent,
    required this.isBusHere,
    this.estimatedLabel,
  });
}