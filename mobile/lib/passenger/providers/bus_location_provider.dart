// lib/passenger/providers/bus_location_provider.dart
// Provider para escuchar la ubicación en tiempo real del bus en Firebase RTDB
// SINGLE SOURCE OF TRUTH: bus_location/CAMPUS-MEGA-PLAZA

import 'package:firebase_database/firebase_database.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/constants/app_constants.dart';
import '../../data/models/bus_location_model.dart';

/// Stream PRINCIPAL — escucha siempre el nodo CAMPUS-MEGA-PLAZA.
/// Conductor y pasajero usan el mismo ID vía AppConstants.activeRouteSessionId.
final busLocationStreamProvider =
    StreamProvider.autoDispose.family<BusLocationModel?, String>((ref, routeId) {
  final db = FirebaseDatabase.instance;
  return db
      .ref('bus_location/$routeId')
      .onValue
      .map((event) {
        if (!event.snapshot.exists || event.snapshot.value == null) {
          return null;
        }
        return BusLocationModel.fromRtdb(
          Map<dynamic, dynamic>.from(event.snapshot.value as Map),
        );
      });
});

/// Shorthand: escucha directamente el nodo activo (CAMPUS-MEGA-PLAZA)
final activeBusLocationProvider = StreamProvider.autoDispose<BusLocationModel?>((ref) {
  return ref.watch(
    busLocationStreamProvider(AppConstants.activeRouteSessionId).stream, // ignore: deprecated_member_use
  );
});

/// Solo el status del bus activo — usado por las cards de ruta
final busStatusProvider = Provider.autoDispose<AsyncValue<BusRouteStatus>>((ref) {
  return ref.watch(activeBusLocationProvider).whenData(
    (loc) => loc?.status ?? BusRouteStatus.idle,
  );
});
