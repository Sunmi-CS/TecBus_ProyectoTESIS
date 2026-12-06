// lib/data/models/institution_route_model.dart
// Modelo de rutas institucionales (perspectiva del usuario/pasajero)

import '../../core/utils/geo_validator.dart';

class InstitutionRouteModel {
  final String id;
  final String name;         // Ej: "AV. AVIACIÓN - J. PRADO – CAMPUS"
  final String zone;         // 'norte' | 'sur' | 'este' | 'oeste'
  final String turn;         // 'manana' | 'tarde' | 'noche'
  final String departureTime; // Ej: "6:55 AM"
  final String days;          // Ej: "Lunes a Viernes"
  final List<BusStop> stops;
  final String busType;       // 'campus' = Bus al Campus | 'salida' = Bus de Salida
  final String driverName;
  final String driverPhotoUrl;
  final String busPlate;      // Ej: "ABC-125"

  const InstitutionRouteModel({
    required this.id,
    required this.name,
    required this.zone,
    required this.turn,
    required this.departureTime,
    required this.days,
    required this.stops,
    required this.busType,
    required this.driverName,
    required this.driverPhotoUrl,
    required this.busPlate,
  });

  factory InstitutionRouteModel.fromJson(Map<String, dynamic> json) {
    final rawStops = (json['paraderos'] ?? json['stops']) as List<dynamic>? ?? [];
    final stops = rawStops
        .map((s) => BusStop.fromJson(Map<String, dynamic>.from(s as Map)))
        .toList();

    final rawZone = (json['zona'] ?? json['zone'] ?? 'este').toString().trim().toLowerCase();
    final normZone = rawZone.contains('norte')
        ? 'norte'
        : rawZone.contains('sur')
            ? 'sur'
            : rawZone.contains('oeste')
                ? 'oeste'
                : 'este';

    final rawTurn = (json['turno'] ?? json['turn'] ?? 'manana')
        .toString()
        .trim()
        .toLowerCase()
        .replaceAll('ñ', 'n');
    final normTurn = rawTurn.contains('tarde')
        ? 'tarde'
        : rawTurn.contains('noche')
            ? 'noche'
            : 'manana';

    return InstitutionRouteModel(
      id: (json['id'] ?? '').toString(),
      name: (json['nombre'] ?? json['name'] ?? '').toString(),
      zone: normZone,
      turn: normTurn,
      departureTime: (json['horaSalida'] ?? json['departureTime'] ?? '06:55 AM').toString(),
      days: (json['dias'] ?? json['days'] ?? 'Lunes a Viernes').toString(),
      stops: stops,
      busType: (json['tipoBus'] ?? json['tipo_bus'] ?? json['busType'] ?? 'campus').toString(),
      driverName: (json['driverName'] ?? json['conductor'] ?? 'Conductor TecBus').toString(),
      driverPhotoUrl: (json['driverPhotoUrl'] ?? '').toString(),
      busPlate: (json['busPlate'] ?? json['placa'] ?? 'ABC-125').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'nombre': name,
    'zona': zone,
    'turno': turn,
    'horaSalida': departureTime,
    'dias': days,
    'stops': stops.map((s) => s.toJson()).toList(),
    'busType': busType,
    'driverName': driverName,
    'driverPhotoUrl': driverPhotoUrl,
    'busPlate': busPlate,
  };

  /// Etiqueta de zona para mostrar en UI
  String get zoneLabel {
    switch (zone) {
      case 'norte':  return 'HACIA ZONA NORTE';
      case 'sur':    return 'HACIA ZONA SUR';
      case 'este':   return 'HACIA ZONA ESTE';
      case 'oeste':  return 'HACIA ZONA OESTE';
      default:       return zone.toUpperCase();
    }
  }

  /// Etiqueta de turno para badges
  String get turnLabel {
    switch (turn) {
      case 'manana': return 'MAÑANA';
      case 'tarde':  return 'TARDE';
      case 'noche':  return 'NOCHE';
      default:       return turn.toUpperCase();
    }
  }

  /// Etiqueta del tipo de bus
  String get busTypeLabel =>
      busType == 'campus' ? 'Bus al Campus' : 'Bus de Salida';

  /// Nombre de ruta formateado como "CAMPUS → MEGA PLAZA"
  String get shortName {
    if (stops.isEmpty) return name;
    final origin = stops.first.name;
    final dest   = stops.last.name;
    return '$origin → $dest';
  }
}

class BusStop {
  final String? id;           // ID numérico en PostgreSQL (para foto Mapillary)
  final String code;          // "P0", "P1", "P2"...
  final String name;          // "Puente Nuevo"
  final String specification; // "Altura grifo Repsol" (puede estar vacío)
  final String? estimatedTime; // "6:10 PM", "6:50 PM", etc.
  final double lat;           // Latitud del paradero (coordenada real)
  final double lng;           // Longitud del paradero (coordenada real)

  const BusStop({
    this.id,
    required this.code,
    required this.name,
    required this.specification,
    this.estimatedTime,
    this.lat = 0.0,
    this.lng = 0.0,
  });

  factory BusStop.fromJson(Map<String, dynamic> json) {
    final rawLat = json['lat'] ?? json['latitud'];
    final rawLng = json['lng'] ?? json['longitud'];
    final lat = rawLat != null ? (double.tryParse(rawLat.toString()) ?? 0.0) : 0.0;
    final lng = rawLng != null ? (double.tryParse(rawLng.toString()) ?? 0.0) : 0.0;

    return BusStop(
      id: json['id']?.toString(),
      code: (json['codigo'] ?? json['code'] ?? '').toString(),
      name: (json['nombre'] ?? json['name'] ?? '').toString(),
      specification: (json['especificacion'] ?? json['specification'] ?? '').toString(),
      estimatedTime: json['horaEstimada']?.toString() ?? json['estimatedTime']?.toString(),
      lat: GeoValidator.isValidLatitude(lat) ? lat : 0.0,
      lng: GeoValidator.isValidLongitude(lng) ? lng : 0.0,
    );
  }

  Map<String, dynamic> toJson() => {
    if (id != null) 'id': id,
    'codigo': code,
    'nombre': name,
    'especificacion': specification,
    'horaEstimada': estimatedTime,
    'lat': lat,
    'lng': lng,
  };

  /// True si este paradero tiene coordenadas válidas y dentro de rango
  bool get hasCoords => GeoValidator.hasValidNonZeroCoords(lat, lng);
}

/// Estado de progreso del bus en tiempo real (mock/stream)
class BusProgressState {
  final int currentStopIndex; // índice 0-based del paradero actual
  final int totalStops;
  final double progressPercent; // 0.0 → 1.0
  final String currentStopName;
  final String nextStopName;
  final String status; // 'EN TRÁNSITO' | 'EN PARADA' | 'FINALIZADO'

  const BusProgressState({
    required this.currentStopIndex,
    required this.totalStops,
    required this.progressPercent,
    required this.currentStopName,
    required this.nextStopName,
    required this.status,
  });

  int get completedStops => currentStopIndex;
  int get remainingStops => totalStops - currentStopIndex - 1;
}

/// Configuración de recordatorio por ruta
class ReminderConfig {
  final String routeId;
  final String stopCode;
  final String stopName;
  final bool soundEnabled;
  final bool vibrationEnabled;
  final int minutesBefore; // 1–15 min

  const ReminderConfig({
    required this.routeId,
    required this.stopCode,
    required this.stopName,
    required this.soundEnabled,
    required this.vibrationEnabled,
    required this.minutesBefore,
  });
}

/// Notificación del usuario
class UserNotification {
  final String id;
  final String title;
  final String body;
  final String type; // 'bus_campus' | 'comunicado' | 'acceso_facial' | 'bus_salida' | 'sancion' | 'habilitado'
  final bool isRead;
  final DateTime createdAt;
  final String? imageUrl;

  const UserNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.type,
    required this.isRead,
    required this.createdAt,
    this.imageUrl,
  });

  UserNotification copyWith({bool? isRead}) => UserNotification(
    id: id, title: title, body: body, type: type,
    isRead: isRead ?? this.isRead, createdAt: createdAt, imageUrl: imageUrl,
  );
}
