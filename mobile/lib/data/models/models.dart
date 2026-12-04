// lib/data/models/driver_model.dart
// Modelo de datos del conductor

class DriverModel {
  final String id;
  final String name;
  final String code;
  final String email;
  final String phone;
  final String photoUrl;
  final String busPlate;
  final String busRoute;
  final int busCapacity;
  final String licenseNumber;
  final String licenseCategory;
  final String status; // 'active' | 'inactive' | 'on_route'
  final int totalTrips;
  final double rating;
  final DateTime joinedDate;

  const DriverModel({
    required this.id,
    required this.name,
    required this.code,
    required this.email,
    required this.phone,
    required this.photoUrl,
    required this.busPlate,
    required this.busRoute,
    required this.busCapacity,
    required this.licenseNumber,
    required this.licenseCategory,
    required this.status,
    required this.totalTrips,
    required this.rating,
    required this.joinedDate,
  });
}

// lib/data/models/route_model.dart
// Modelo de ruta de transporte

class RouteModel {
  final String id;
  final String name;
  final String code;
  final String description;
  final List<StopModel> stops;
  final String status; // 'active' | 'completed' | 'pending'
  final String startTime;
  final String endTime;
  final double totalDistance; // km
  final int estimatedMinutes;

  const RouteModel({
    required this.id,
    required this.name,
    required this.code,
    required this.description,
    required this.stops,
    required this.status,
    required this.startTime,
    required this.endTime,
    required this.totalDistance,
    required this.estimatedMinutes,
  });
}

class StopModel {
  final String id;
  final String name;
  final String address;
  final double lat;
  final double lng;
  final int order;
  final bool isCompleted;
  final bool isCurrent;
  final String estimatedArrival;

  const StopModel({
    required this.id,
    required this.name,
    required this.address,
    required this.lat,
    required this.lng,
    required this.order,
    required this.isCompleted,
    required this.isCurrent,
    required this.estimatedArrival,
  });
}

// lib/data/models/pasajero_model.dart
// Modelo de pasajero (alineado con la tabla usuarios de PostgreSQL y Firebase)

class PasajeroModel {
  final String uid;     // Firebase UID
  final String nombre;  // displayName
  final String email;
  final String? fotoUrl;
  final String rol;     // 'pasajero'
  final String? codigo;
  final String? carrera;

  const PasajeroModel({
    required this.uid,
    required this.nombre,
    required this.email,
    this.fotoUrl,
    this.rol = 'pasajero',
    this.codigo,
    this.carrera,
  });

  // Getters de compatibilidad con el antiguo StudentModel para no romper la UI
  String get id => uid;
  String get name => nombre;
  String get code => (codigo != null && codigo!.isNotEmpty) ? codigo! : (uid.length > 8 ? uid.substring(0, 8) : uid);
  String get career => (carrera != null && carrera!.isNotEmpty) ? carrera! : 'Estudiante';
  String get faculty => 'Tecsup';
  String get photoUrl => fotoUrl ?? '';
  String get routeId => '';
  bool get isActive => true;

  factory PasajeroModel.fromJson(Map<String, dynamic> json) {
    return PasajeroModel(
      uid:     (json['uid'] ?? '').toString(),
      nombre:  (json['nombre'] ?? '').toString(),
      email:   (json['email'] ?? '').toString(),
      fotoUrl: json['foto_url']?.toString(),
      rol:     (json['rol'] ?? 'pasajero').toString(),
      codigo:  (json['codigo'] ?? json['codigo_institucional'])?.toString(),
      carrera: json['carrera']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'uid':      uid,
    'nombre':   nombre,
    'email':    email,
    'foto_url': fotoUrl,
    'rol':      rol,
    'codigo':   codigo,
    'carrera':  carrera,
  };
}

// lib/data/models/incident_model.dart
// Modelo de incidencia compatible con PostgreSQL y JSON

class IncidentModel {
  final int id;
  final int? viajeActivoId;
  final String? busId;
  final String conductorUid;
  final String type; // 'Tráfico' | 'Accidente' | 'Falla mecánica' | 'Emergencia' | 'Desvío de ruta' | 'Otro'
  final String priority; // 'low' | 'medium' | 'high'
  final String status; // 'open' | 'in_progress' | 'resolved'
  final String description;
  final double? latitud;
  final double? longitud;
  final String? fotoBase64;
  final DateTime? resueltoEn;
  final DateTime createdAt;

  // Campos opcionales traídos desde la vista vw_incidencias_detalle
  final String? busPlaca;
  final String? conductorNombre;
  final String? rutaNombre;

  const IncidentModel({
    required this.id,
    this.viajeActivoId,
    this.busId,
    required this.conductorUid,
    required this.type,
    required this.priority,
    required this.status,
    required this.description,
    this.latitud,
    this.longitud,
    this.fotoBase64,
    this.resueltoEn,
    required this.createdAt,
    this.busPlaca,
    this.conductorNombre,
    this.rutaNombre,
  });

  factory IncidentModel.fromJson(Map<String, dynamic> json) {
    return IncidentModel(
      id: int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      viajeActivoId: json['viaje_activo_id'] != null 
          ? int.tryParse(json['viaje_activo_id'].toString()) 
          : null,
      busId: json['bus_id']?.toString(),
      conductorUid: json['conductor_uid']?.toString() ?? '',
      type: json['tipo']?.toString() ?? json['type']?.toString() ?? 'Otro',
      priority: json['prioridad']?.toString() ?? json['priority']?.toString() ?? 'medium',
      status: json['estado']?.toString() ?? json['status']?.toString() ?? 'open',
      description: json['descripcion']?.toString() ?? json['description']?.toString() ?? '',
      latitud: json['latitud'] != null
          ? double.tryParse(json['latitud'].toString())
          : (json['lat'] != null ? double.tryParse(json['lat'].toString()) : null),
      longitud: json['longitud'] != null
          ? double.tryParse(json['longitud'].toString())
          : (json['lng'] != null ? double.tryParse(json['lng'].toString()) : null),
      fotoBase64: json['foto_base64']?.toString(),
      resueltoEn: json['resuelto_en'] != null 
          ? DateTime.tryParse(json['resuelto_en'].toString()) 
          : null,
      createdAt: json['creado_en'] != null 
          ? DateTime.tryParse(json['creado_en'].toString()) ?? DateTime.now()
          : json['created_at'] != null 
              ? DateTime.tryParse(json['created_at'].toString()) ?? DateTime.now()
              : DateTime.now(),
      busPlaca: json['bus_placa']?.toString(),
      conductorNombre: json['conductor_nombre']?.toString(),
      rutaNombre: json['ruta_nombre'] ?? json['nombre_ruta'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'viaje_activo_id': viajeActivoId,
      'bus_id': busId,
      'conductor_uid': conductorUid,
      'tipo': type,
      'prioridad': priority,
      'estado': status,
      'descripcion': description,
      'latitud': latitud,
      'longitud': longitud,
      'foto_base64': fotoBase64,
      'resuelto_en': resueltoEn?.toIso8601String(),
      'creado_en': createdAt.toIso8601String(),
    };
  }
}

// lib/data/models/trip_history_model.dart
// Modelo de historial de recorrido

class TripHistoryModel {
  final String id;
  final String routeName;
  final DateTime date;
  final String startTime;
  final String endTime;
  final int totalPassengers;
  final int incidents;
  final String status; // 'completed' | 'cancelled' | 'partial'
  final double distance;

  const TripHistoryModel({
    required this.id,
    required this.routeName,
    required this.date,
    required this.startTime,
    required this.endTime,
    required this.totalPassengers,
    required this.incidents,
    required this.status,
    required this.distance,
  });
}

// lib/data/models/notification_model.dart
// Modelo de notificación del sistema

class NotificationModel {
  final String id;
  final String title;
  final String body;
  final String type; // 'alert' | 'route_change' | 'admin' | 'system'
  final bool isRead;
  final DateTime createdAt;

  const NotificationModel({
    required this.id,
    required this.title,
    required this.body,
    required this.type,
    required this.isRead,
    required this.createdAt,
  });
}

// Modelo de Bus en tiempo real (PostgREST)
class BusModel {
  final String id;
  final double latitude;
  final double longitude;
  final String routeId;
  final String numeroRuta;
  final int aforoActual;
  final int capacidadMaxima;
  final String status;

  const BusModel({
    required this.id,
    required this.latitude,
    required this.longitude,
    required this.routeId,
    required this.numeroRuta,
    required this.aforoActual,
    required this.capacidadMaxima,
    required this.status,
  });

  factory BusModel.fromJson(Map<String, dynamic> json) {
    return BusModel(
      id: (json['id'] ?? json['bus_id'] ?? '').toString(),
      latitude: double.tryParse(
              (json['latitude'] ?? json['latitud'] ?? '0.0').toString()) ??
          0.0,
      longitude: double.tryParse(
              (json['longitude'] ?? json['longitud'] ?? '0.0').toString()) ??
          0.0,
      routeId:
          (json['ruta_id'] ?? json['route_id'] ?? json['numero_ruta'] ?? '')
              .toString(),
      numeroRuta: (json['numero_ruta'] ?? '').toString(),
      aforoActual: int.tryParse((json['aforo_actual'] ?? '0').toString()) ?? 0,
      capacidadMaxima:
          int.tryParse((json['capacidad_maxima'] ?? '40').toString()) ?? 40,
      status: (json['status'] ?? '').toString(),
    );
  }

  int get freeSeats => capacidadMaxima - aforoActual;
}
