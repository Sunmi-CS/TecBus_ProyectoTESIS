// lib/core/utils/geo_validator.dart
// Utilidad compartida de validación estricta de coordenadas geográficas
// y cálculo síncrono en tiempo real para TecBus

import 'package:latlong2/latlong.dart';
import '../constants/app_constants.dart';

class GeoValidator {
  GeoValidator._();

  /// Valida que la latitud se encuentre en el rango permitido [-90, 90]
  static bool isValidLatitude(double? lat) {
    if (lat == null || lat.isNaN || lat.isInfinite) return false;
    return lat >= -90.0 && lat <= 90.0;
  }

  /// Valida que la longitud se encuentre en el rango permitido [-180, 180]
  static bool isValidLongitude(double? lng) {
    if (lng == null || lng.isNaN || lng.isInfinite) return false;
    return lng >= -180.0 && lng <= 180.0;
  }

  /// Valida ambas coordenadas a la vez
  static bool isValidCoordinate(double? lat, double? lng) {
    return isValidLatitude(lat) && isValidLongitude(lng);
  }

  /// Comprueba si la coordenada es válida y no es nula/cero por defecto
  static bool hasValidNonZeroCoords(double? lat, double? lng) {
    if (!isValidCoordinate(lat, lng)) return false;
    return lat != 0.0 && lng != 0.0;
  }

  /// Clampea la latitud al rango legal [-90, 90]
  static double clampLatitude(double lat) {
    if (lat.isNaN || lat.isInfinite) return 0.0;
    return lat.clamp(-90.0, 90.0);
  }

  /// Clampea la longitud al rango legal [-180, 180]
  static double clampLongitude(double lng) {
    if (lng.isNaN || lng.isInfinite) return 0.0;
    return lng.clamp(-180.0, 180.0);
  }

  /// Calcula la posición síncrona exacta del bus a lo largo de una polilínea de paraderos
  /// basada en el reloj universal sincronizado. Tanto el Conductor como el Pasajero
  /// obtienen exactamente la misma posición geográfica en el mismo instante.
  static LatLng calculateSynchronousPosition(
    List<LatLng> points,
    DateTime now, {
    int cycleSeconds = AppConstants.routeCycleSeconds,
  }) {
    if (points.isEmpty) {
      return const LatLng(AppConstants.baseLat, AppConstants.baseLng);
    }
    if (points.length == 1) return points.first;

    final elapsed = (now.millisecondsSinceEpoch ~/ 1000) % cycleSeconds;
    final progress = (elapsed / cycleSeconds).clamp(0.0, 1.0);

    const distance = Distance();
    final segmentLengths = <double>[];
    var totalDistance = 0.0;

    for (var i = 0; i < points.length - 1; i++) {
      final len = distance.as(LengthUnit.Meter, points[i], points[i + 1]);
      segmentLengths.add(len);
      totalDistance += len;
    }

    if (totalDistance == 0) return points.first;

    var targetDistance = totalDistance * progress;
    for (var i = 0; i < segmentLengths.length; i++) {
      final segLen = segmentLengths[i];
      if (targetDistance <= segLen) {
        final localProgress = segLen == 0 ? 0.0 : targetDistance / segLen;
        return LatLng(
          points[i].latitude +
              (points[i + 1].latitude - points[i].latitude) * localProgress,
          points[i].longitude +
              (points[i + 1].longitude - points[i].longitude) * localProgress,
        );
      }
      targetDistance -= segLen;
    }

    return points.last;
  }

  /// Encuentra el índice del paradero más cercano a una posición dada
  static int nearestStopIndex(List<LatLng> stops, LatLng position) {
    if (stops.isEmpty) return 0;
    const distance = Distance();
    var nearest = 0;
    var nearestMeters = double.infinity;

    for (var i = 0; i < stops.length; i++) {
      final meters = distance.as(LengthUnit.Meter, position, stops[i]);
      if (meters < nearestMeters) {
        nearest = i;
        nearestMeters = meters;
      }
    }

    return nearest;
  }
}
