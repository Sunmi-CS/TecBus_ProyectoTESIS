// lib/passenger/providers/bus_progress_provider.dart
// Calcula progreso real del bus usando Firebase RTDB y PostgreSQL buses_activos

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/bus_location_model.dart';
import '../../data/models/institution_route_model.dart';
import 'bus_location_provider.dart';
import 'passenger_providers.dart';
import 'routes_provider.dart';

/// Provider de progreso real del bus por routeId (sin simulación mock)
final busProgressProvider =
    StreamProvider.family<BusProgressState, String>((ref, routeId) {
  final routes = ref.watch(allRoutesProvider);
  final route = routes.where((r) => r.id == routeId).firstOrNull;
  if (route == null || route.stops.isEmpty) {
    return Stream.value(const BusProgressState(
      currentStopIndex: 0,
      totalStops: 0,
      progressPercent: 0,
      currentStopName: '—',
      nextStopName: '—',
      status: 'EN ESPERA',
    ));
  }

  final rtdbAsync = ref.watch(busLocationStreamProvider(routeId));
  final pgAsync = ref.watch(activeBusesByRouteStreamProvider(routeId));

  double? busLat;
  double? busLng;
  bool isOnRoute = false;

  final rtdbLoc = rtdbAsync.valueOrNull;
  if (rtdbLoc != null && rtdbLoc.status == BusRouteStatus.onRoute) {
    busLat = rtdbLoc.lat;
    busLng = rtdbLoc.lng;
    isOnRoute = true;
  } else {
    final pgBuses = pgAsync.valueOrNull;
    if (pgBuses != null && pgBuses.isNotEmpty) {
      busLat = pgBuses.first.latitude;
      busLng = pgBuses.first.longitude;
      isOnRoute = true;
    }
  }

  final total = route.stops.length;
  if (!isOnRoute || busLat == null || busLng == null) {
    return Stream.value(BusProgressState(
      currentStopIndex: 0,
      totalStops: total,
      progressPercent: 0,
      currentStopName: route.stops.first.name,
      nextStopName: total > 1 ? route.stops[1].name : route.stops.first.name,
      status: 'EN ESPERA',
    ));
  }

  int nearestIdx = 0;
  double minDist = double.infinity;
  for (int i = 0; i < total; i++) {
    final s = route.stops[i];
    final dLat = s.lat - busLat;
    final dLng = s.lng - busLng;
    final dist = dLat * dLat + dLng * dLng;
    if (dist < minDist) {
      minDist = dist;
      nearestIdx = i;
    }
  }

  final nextIdx = nearestIdx + 1 < total ? nearestIdx + 1 : nearestIdx;
  final progress = total > 1 ? nearestIdx / (total - 1) : 1.0;

  return Stream.value(BusProgressState(
    currentStopIndex: nearestIdx,
    totalStops: total,
    progressPercent: progress.clamp(0.0, 1.0),
    currentStopName: route.stops[nearestIdx].name,
    nextStopName: route.stops[nextIdx].name,
    status: nearestIdx < total - 1 ? 'EN TRÁNSITO' : 'FINALIZADO',
  ));
});
