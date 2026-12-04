// lib/data/models/bus_location_model.dart
// Modelo para la ubicación en tiempo real del bus desde Firebase Realtime Database

import '../../core/utils/geo_validator.dart';

enum BusRouteStatus { idle, onRoute, finished }

class BusLocationModel {
  final double lat;
  final double lng;
  final double speed;
  final double heading;
  final int updatedAt;
  final BusRouteStatus status;

  const BusLocationModel({
    required this.lat,
    required this.lng,
    required this.speed,
    required this.heading,
    required this.updatedAt,
    required this.status,
  });

  factory BusLocationModel.fromRtdb(Map<dynamic, dynamic> data) {
    final rawStatus = (data['status'] ?? 'IDLE') as String;
    final status = switch (rawStatus) {
      'ON_ROUTE' => BusRouteStatus.onRoute,
      'FINISHED' => BusRouteStatus.finished,
      _ => BusRouteStatus.idle,
    };
    final rawLat = _toDouble(data['lat']);
    final rawLng = _toDouble(data['lng']);

    return BusLocationModel(
      lat:       GeoValidator.isValidLatitude(rawLat) ? rawLat : 0.0,
      lng:       GeoValidator.isValidLongitude(rawLng) ? rawLng : 0.0,
      speed:     _toDouble(data['speed']),
      heading:   _toDouble(data['heading']),
      updatedAt: (data['updatedAt'] ?? 0) as int,
      status:    status,
    );
  }

  static double _toDouble(dynamic v) {
    if (v == null) return 0.0;
    if (v is double) return v;
    if (v is int) return v.toDouble();
    return double.tryParse(v.toString()) ?? 0.0;
  }
}
