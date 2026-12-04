// lib/data/mock/user_mock_data.dart
// Datos simulados para el módulo de Usuario (Pasajero)
// Incluye las 8 rutas institucionales reales de TecBus con todos sus paraderos
// y coordenadas lat/lng reales de Lima.

import '../models/user_model.dart';
import '../models/institution_route_model.dart';

class UserMockData {
  UserMockData._();

  // ─────────────────────────────────────────────────────────────────────────────
  // USUARIO AUTENTICADO (mock Google Sign-In @tecsup.edu.pe)
  // ─────────────────────────────────────────────────────────────────────────────
  static final UserModel currentUser = UserModel(
    id: 'USR-001',
    name: 'Sunmi Casaño Suarez',
    email: 'sunmi.casano@tecsup.edu.pe',
    studentCode: '74501236',
    photoUrl: null, // null = mostrar avatar "T" de TecBus
    role: 'pasajero',
    subscribedRouteIds: ['RT-T05'],
    language: 'es',
  );

  // ─────────────────────────────────────────────────────────────────────────────
  // NOTIFICACIONES DEL USUARIO
  // ─────────────────────────────────────────────────────────────────────────────
  static List<UserNotification> notifications = [
    UserNotification(
      id: 'UN-001',
      title: 'Bus CAMPUS → MEGA PLAZA',
      body: 'El bus llegará a Plaza Norte en 10 minutos.',
      type: 'bus_campus',
      isRead: false,
      createdAt: DateTime.now().subtract(const Duration(minutes: 5)),
    ),
    UserNotification(
      id: 'UN-002',
      title: 'Comunicado',
      body: 'La ruta de mañana saldrá 10 minutos antes de lo habitual.',
      type: 'comunicado',
      isRead: false,
      createdAt: DateTime.now().subtract(const Duration(minutes: 43)),
    ),
    UserNotification(
      id: 'UN-003',
      title: 'Biometría Facial Activa',
      body: 'Tu registro facial ha sido verificado con éxito. Ya puedes abordar los buses usando el escaneo facial.',
      type: 'acceso_facial',
      isRead: true,
      createdAt: DateTime.now().subtract(const Duration(hours: 1, minutes: 12)),
    ),
    UserNotification(
      id: 'UN-004',
      title: 'Bus CAMPUS → MEGA PLAZA',
      body: 'El bus llegará a Mega Plaza en 20 minutos.',
      type: 'bus_salida',
      isRead: true,
      createdAt: DateTime.now().subtract(const Duration(hours: 2, minutes: 50)),
    ),
    UserNotification(
      id: 'UN-005',
      title: 'Bus CAMPUS → MEGA PLAZA',
      body: 'El bus llegará a Jardines en 30 minutos.',
      type: 'bus_salida',
      isRead: true,
      createdAt: DateTime.now().subtract(const Duration(hours: 3, minutes: 10)),
    ),
  ];

  // ─────────────────────────────────────────────────────────────────────────────
  // TODAS LAS RUTAS INSTITUCIONALES
  // ─────────────────────────────────────────────────────────────────────────────
  static final List<InstitutionRouteModel> allRoutes = [
    ..._morningRoutes,
    ..._afternoonRoutes,
    ..._nightRoutes,
  ];

  static List<InstitutionRouteModel> routesByZone(String zone) =>
      allRoutes.where((r) => r.zone == zone).toList();

  static List<InstitutionRouteModel> routesByTurn(String turn) =>
      allRoutes.where((r) => r.turn == turn).toList();

  static InstitutionRouteModel? routeById(String id) {
    try {
      return allRoutes.firstWhere((r) => r.id == id);
    } catch (_) {
      return null;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🌅 RUTAS DURANTE LA MAÑANA (Bus al Campus — 00:00 a 08:00)
  // ═══════════════════════════════════════════════════════════════════════════
  static final List<InstitutionRouteModel> _morningRoutes = [
    // ─── RT-M01: AV. AVIACIÓN - J. PRADO – CAMPUS ───────────────────────────
    InstitutionRouteModel(
      id: 'RT-M01',
      name: 'AV. AVIACIÓN - J. PRADO – CAMPUS',
      zone: 'este',
      turn: 'manana',
      departureTime: '6:55 AM',
      days: 'Lunes a Viernes',
      busType: 'campus',
      driverName: 'Carlos Mendoza Torres',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=33',
      busPlate: 'ABC-125',
      stops: const [
        BusStop(
          code: 'P1',
          name: 'Altura Cine Star Aviación',
          specification: 'A una cuadra de Av. Javier Prado',
          estimatedTime: '6:55 AM',
          lat: -12.0877,
          lng: -77.0016,
        ),
        BusStop(
          code: 'P2',
          name: 'Av. Javier Prado con Ca. Velásquez',
          specification: 'A 1 cuadra de San Luis',
          estimatedTime: '7:05 AM',
          lat: -12.0855,
          lng: -76.9945,
        ),
        BusStop(
          code: 'P3',
          name: 'Campus TECSUP',
          specification: 'Av. Cascanueces 2221, Santa Anita',
          estimatedTime: '7:25 AM',
          lat: -12.0441,
          lng: -76.9529,
        ),
      ],
    ),

    // ─── RT-M02: PUENTE NUEVO - CAMPUS ──────────────────────────────────────
    InstitutionRouteModel(
      id: 'RT-M02',
      name: 'PUENTE NUEVO - CAMPUS',
      zone: 'este',
      turn: 'manana',
      departureTime: '7:00 AM',
      days: 'Lunes a Viernes',
      busType: 'campus',
      driverName: 'Jorge Luis Ramírez C.',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=12',
      busPlate: 'XYZ-321',
      stops: const [
        BusStop(
          code: 'P1',
          name: 'Puente Nuevo',
          specification: 'Altura grifo Repsol',
          estimatedTime: '7:00 AM',
          lat: -12.0407,
          lng: -76.9959,
        ),
        BusStop(
          code: 'P2',
          name: 'Campus TECSUP',
          specification: 'Av. Cascanueces 2221, Santa Anita',
          estimatedTime: '7:35 AM',
          lat: -12.0441,
          lng: -76.9529,
        ),
      ],
    ),
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // 🌇 RUTAS DURANTE LA TARDE (Bus de Salida — 08:00 a 22:00)
  // ═══════════════════════════════════════════════════════════════════════════
  static final List<InstitutionRouteModel> _afternoonRoutes = [
    // ─── RT-T01: CAMPUS - AV. J. PRADO - ÓVALO LA PERLA ────────────────────
    InstitutionRouteModel(
      id: 'RT-T01',
      name: 'CAMPUS - AV. J. PRADO - ÓVALO LA PERLA',
      zone: 'oeste',
      turn: 'tarde',
      departureTime: '6:10 PM',
      days: 'Lunes a Viernes',
      busType: 'salida',
      driverName: 'Miguel Ángel Torres V.',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=51',
      busPlate: 'DEF-456',
      stops: const [
        BusStop(code: 'P0', name: 'Campus TECSUP', specification: 'Av. Cascanueces 2221, Santa Anita', estimatedTime: '6:10 PM', lat: -12.0441, lng: -76.9529),
        BusStop(code: 'P1', name: 'Av. Frutales con Av. Javier Prado', specification: '', estimatedTime: '6:25 PM', lat: -12.0735, lng: -76.9649),
        BusStop(code: 'P2', name: 'U. de Lima (J. Prado)', specification: 'Por la vía auxiliar', estimatedTime: '6:35 PM', lat: -12.0837, lng: -76.9710),
        BusStop(code: 'P3', name: 'Av. J. Prado con Av. Agustín de la Rosa', specification: '', estimatedTime: '6:42 PM', lat: -12.0847, lng: -76.9902),
        BusStop(code: 'P4', name: 'Av. J. Prado con Av. San Luis', specification: '', estimatedTime: '6:48 PM', lat: -12.0854, lng: -76.9933),
        BusStop(code: 'P5', name: 'Av. J. Prado con Av. Aviación', specification: '', estimatedTime: '6:55 PM', lat: -12.0863, lng: -77.0016),
        BusStop(code: 'P6', name: 'Ricardo Palma (J. Prado)', specification: '', estimatedTime: '7:00 PM', lat: -12.0911, lng: -77.0229),
        BusStop(code: 'P7', name: 'Av. J. Prado con Calle Las Orquídeas', specification: 'Antes de la Clínica Javier Prado', estimatedTime: '7:05 PM', lat: -12.0906, lng: -77.0258),
        BusStop(code: 'P8', name: 'Av. J. Prado con Av. Petit Thouars', specification: '', estimatedTime: '7:10 PM', lat: -12.0899, lng: -77.0322),
        BusStop(code: 'P9', name: 'Av. J. Prado con Av. Las Palmeras', specification: '', estimatedTime: '7:15 PM', lat: -12.0891, lng: -77.0425),
        BusStop(code: 'P10', name: 'Av. J. Prado con Av. Los Álamos', specification: '', estimatedTime: '7:20 PM', lat: -12.0886, lng: -77.0463),
        BusStop(code: 'P11', name: 'Av. J. Prado con Av. Las Flores', specification: '', estimatedTime: '7:25 PM', lat: -12.0881, lng: -77.0488),
        BusStop(code: 'P12', name: 'Av. J. Prado con Calle Roma', specification: 'Antes de Salaverry', estimatedTime: '7:30 PM', lat: -12.0877, lng: -77.0519),
        BusStop(code: 'P13', name: 'San Felipe (Av. Gregorio Escobedo)', specification: 'Con Av. Sánchez Carrión', estimatedTime: '7:38 PM', lat: -12.0831, lng: -77.0543),
        BusStop(code: 'P14', name: 'Av. La Marina con Av. Sucre', specification: '', estimatedTime: '7:45 PM', lat: -12.0784, lng: -77.0654),
        BusStop(code: 'P15', name: 'Av. La Marina con Av. Universitaria', specification: '', estimatedTime: '7:52 PM', lat: -12.0781, lng: -77.0768),
        BusStop(code: 'P16', name: 'Av. La Marina con Av. Rafael Escardó', specification: 'Hiraoka', estimatedTime: '7:58 PM', lat: -12.0776, lng: -77.0881),
        BusStop(code: 'P17', name: 'Av. La Marina con Av. Faucett', specification: '', estimatedTime: '8:05 PM', lat: -12.0747, lng: -77.0931),
        BusStop(code: 'P18', name: 'Óvalo La Perla', specification: '', estimatedTime: '8:15 PM', lat: -12.0664, lng: -77.1085),
      ],
    ),

    // ─── RT-T02: CAMPUS - CHACLACAYO ────────────────────────────────────────
    InstitutionRouteModel(
      id: 'RT-T02',
      name: 'CAMPUS - CHACLACAYO',
      zone: 'este',
      turn: 'tarde',
      departureTime: '6:10 PM',
      days: 'Lunes a Viernes',
      busType: 'salida',
      driverName: 'Roberto Quispe Mamani',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=7',
      busPlate: 'GHI-789',
      stops: const [
        BusStop(code: 'P0', name: 'Campus TECSUP', specification: 'Av. Cascanueces 2221, Santa Anita', estimatedTime: '6:10 PM', lat: -12.0441, lng: -76.9529),
        BusStop(code: 'P1', name: 'Estadio Vitarte', specification: 'Hospital de Emergencia Vitarte', estimatedTime: '6:25 PM', lat: -12.0298, lng: -76.9205),
        BusStop(code: 'P2', name: 'Paradero Santa Clara', specification: 'Costado Real Plaza', estimatedTime: '6:38 PM', lat: -12.0163, lng: -76.8856),
        BusStop(code: 'P3', name: 'Horacio', specification: '', estimatedTime: '6:48 PM', lat: -12.0076, lng: -76.8504),
        BusStop(code: 'P4', name: 'Huaycán', specification: '', estimatedTime: '6:58 PM', lat: -11.9961, lng: -76.8242),
        BusStop(code: 'P5', name: 'Ñaña', specification: '', estimatedTime: '7:08 PM', lat: -11.9902, lng: -76.8049),
        BusStop(code: 'P6', name: 'El Cuadro', specification: '', estimatedTime: '7:18 PM', lat: -11.9866, lng: -76.7821),
        BusStop(code: 'P7', name: 'Los Álamos', specification: '', estimatedTime: '7:26 PM', lat: -11.9851, lng: -76.7698),
        BusStop(code: 'P8', name: 'Plaza Chaclacayo', specification: '', estimatedTime: '7:35 PM', lat: -11.9818, lng: -76.7656),
      ],
    ),

    // ─── RT-T03: CAMPUS - PUENTE ATOCONGO ───────────────────────────────────
    InstitutionRouteModel(
      id: 'RT-T03',
      name: 'CAMPUS - PUENTE ATOCONGO',
      zone: 'sur',
      turn: 'tarde',
      departureTime: '6:10 PM',
      days: 'Lunes a Viernes',
      busType: 'salida',
      driverName: 'Luis Alberto Condori',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=15',
      busPlate: 'JKL-012',
      stops: const [
        BusStop(code: 'P0', name: 'Campus TECSUP', specification: 'Av. Cascanueces 2221, Santa Anita', estimatedTime: '6:10 PM', lat: -12.0441, lng: -76.9529),
        BusStop(code: 'P1', name: 'Evitamiento', specification: 'Trébol', estimatedTime: '6:22 PM', lat: -12.0818, lng: -76.9811),
        BusStop(code: 'P2', name: 'Pte. Primavera', specification: 'Costado Real Plaza', estimatedTime: '6:35 PM', lat: -12.1121, lng: -76.9856),
        BusStop(code: 'P3', name: 'Prosegur', specification: '', estimatedTime: '6:45 PM', lat: -12.1228, lng: -76.9829),
        BusStop(code: 'P4', name: 'Pte. Benavides', specification: 'Abajo', estimatedTime: '6:55 PM', lat: -12.1305, lng: -76.9816),
        BusStop(code: 'P5', name: 'Tottus', specification: 'Mall Atocongo', estimatedTime: '7:05 PM', lat: -12.1399, lng: -76.9824),
        BusStop(code: 'P6', name: 'Pte. Atocongo', specification: 'Abajo', estimatedTime: '7:15 PM', lat: -12.1466, lng: -76.9821),
      ],
    ),

    // ─── RT-T04: CAMPUS - MEGA PLAZA (DIRECTO) ──────────────────────────────
    InstitutionRouteModel(
      id: 'RT-T04',
      name: 'CAMPUS - MEGA PLAZA (DIRECTO)',
      zone: 'norte',
      turn: 'tarde',
      departureTime: '6:10 PM',
      days: 'Lunes a Viernes',
      busType: 'salida',
      driverName: 'Jorge Luis Ramírez C.',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=12',
      busPlate: 'XYZ-321',
      stops: const [
        BusStop(code: 'P0', name: 'Campus TECSUP', specification: 'Av. Cascanueces 2221, Santa Anita', estimatedTime: '6:10 PM', lat: -12.0441, lng: -76.9529),
        BusStop(code: 'P1', name: 'Los Ficus', specification: '', estimatedTime: '6:20 PM', lat: -12.0355, lng: -76.9749),
        BusStop(code: 'P2', name: 'Puente Nuevo', specification: '', estimatedTime: '6:30 PM', lat: -12.0407, lng: -76.9959),
        BusStop(code: 'P3', name: 'Puente Trujillo', specification: '', estimatedTime: '6:40 PM', lat: -12.0422, lng: -77.0306),
        BusStop(code: 'P4', name: 'Caquetá', specification: '', estimatedTime: '6:50 PM', lat: -12.0323, lng: -77.0424),
        BusStop(code: 'P5', name: 'Habich', specification: '', estimatedTime: '7:00 PM', lat: -12.0164, lng: -77.0506),
        BusStop(code: 'P6', name: '2da. de Palao', specification: '', estimatedTime: '7:10 PM', lat: -12.0075, lng: -77.0544),
        BusStop(code: 'P7', name: 'Jardines', specification: '', estimatedTime: '7:20 PM', lat: -11.9961, lng: -77.0583),
        BusStop(code: 'P8', name: 'Plaza Norte', specification: '', estimatedTime: '7:30 PM', lat: -11.9918, lng: -77.0577),
        BusStop(code: 'P9', name: 'Mega Plaza', specification: '', estimatedTime: '7:40 PM', lat: -11.9842, lng: -77.0605),
      ],
    ),

    // ─── RT-T05: CAMPUS - MEGA PLAZA (PARADAS) ──────────────────────────────
    InstitutionRouteModel(
      id: 'RT-T05',
      name: 'CAMPUS - MEGA PLAZA (PARADAS)',
      zone: 'norte',
      turn: 'tarde',
      departureTime: '6:10 PM',
      days: 'Lunes a Viernes',
      busType: 'salida',
      driverName: 'Carlos Mendoza Torres',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=33',
      busPlate: 'ABC-125',
      stops: const [
        BusStop(code: 'P0', name: 'Campus TECSUP', specification: 'Av. Cascanueces 2221, Santa Anita', estimatedTime: '6:10 PM', lat: -12.0441, lng: -76.9529),
        BusStop(code: 'P1', name: 'Puente Trujillo', specification: '', estimatedTime: '6:30 PM', lat: -12.0422, lng: -77.0306),
        BusStop(code: 'P2', name: 'Caquetá', specification: '', estimatedTime: '6:42 PM', lat: -12.0323, lng: -77.0424),
        BusStop(code: 'P3', name: 'Habich', specification: '', estimatedTime: '6:52 PM', lat: -12.0164, lng: -77.0506),
        BusStop(code: 'P4', name: '2da. de Palao', specification: '', estimatedTime: '7:05 PM', lat: -12.0075, lng: -77.0544),
        BusStop(code: 'P5', name: 'Jardines', specification: '', estimatedTime: '7:15 PM', lat: -11.9961, lng: -77.0583),
        BusStop(code: 'P6', name: 'Plaza Norte', specification: '', estimatedTime: '7:25 PM', lat: -11.9918, lng: -77.0577),
        BusStop(code: 'P7', name: 'Mega Plaza', specification: '', estimatedTime: '7:35 PM', lat: -11.9842, lng: -77.0605),
      ],
    ),
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // 🌙 RUTAS DURANTE LA NOCHE (Bus de Salida — 22:00 a 00:00)
  // ═══════════════════════════════════════════════════════════════════════════
  static final List<InstitutionRouteModel> _nightRoutes = [
    // ─── RT-N01: CAMPUS - AV. J. PRADO - MEGA PLAZA ─────────────────────────
    InstitutionRouteModel(
      id: 'RT-N01',
      name: 'CAMPUS - AV. J. PRADO - MEGA PLAZA',
      zone: 'norte',
      turn: 'noche',
      departureTime: '10:20 PM',
      days: 'Lunes a Viernes',
      busType: 'salida',
      driverName: 'Miguel Ángel Torres V.',
      driverPhotoUrl: 'https://i.pravatar.cc/150?img=51',
      busPlate: 'DEF-456',
      stops: const [
        BusStop(code: 'P0', name: 'Campus TECSUP', specification: 'Av. Cascanueces 2221, Santa Anita', estimatedTime: '10:20 PM', lat: -12.0441, lng: -76.9529),
        BusStop(code: 'P1', name: 'Av. Frutales con Av. Javier Prado', specification: '', estimatedTime: '10:35 PM', lat: -12.0735, lng: -76.9649),
        BusStop(code: 'P2', name: 'El Trébol - Javier Prado', specification: '', estimatedTime: '10:45 PM', lat: -12.0818, lng: -76.9811),
        BusStop(code: 'P3', name: 'Los Ficus', specification: '', estimatedTime: '10:52 PM', lat: -12.0355, lng: -76.9749),
        BusStop(code: 'P4', name: 'Puente Nuevo', specification: '', estimatedTime: '10:58 PM', lat: -12.0407, lng: -76.9959),
        BusStop(code: 'P5', name: 'Puente Trujillo', specification: '', estimatedTime: '11:05 PM', lat: -12.0422, lng: -77.0306),
        BusStop(code: 'P6', name: 'Caquetá', specification: '', estimatedTime: '11:12 PM', lat: -12.0323, lng: -77.0424),
        BusStop(code: 'P7', name: 'Habich', specification: '', estimatedTime: '11:20 PM', lat: -12.0164, lng: -77.0506),
        BusStop(code: 'P8', name: '2da. de Palao', specification: '', estimatedTime: '11:28 PM', lat: -12.0075, lng: -77.0544),
        BusStop(code: 'P9', name: 'Jardines', specification: '', estimatedTime: '11:35 PM', lat: -11.9961, lng: -77.0583),
        BusStop(code: 'P10', name: 'Plaza Norte', specification: '', estimatedTime: '11:42 PM', lat: -11.9918, lng: -77.0577),
        BusStop(code: 'P11', name: 'Mega Plaza', specification: '', estimatedTime: '11:50 PM', lat: -11.9842, lng: -77.0605),
      ],
    ),
  ];
}
