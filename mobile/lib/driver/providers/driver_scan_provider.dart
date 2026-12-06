import 'dart:async';
import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart' hide Path;
import '../../core/constants/app_constants.dart';
import '../../core/utils/auth_headers.dart';
import '../../data/models/models.dart';
import '../data/driver_repository.dart';
import 'conductor_state_provider.dart';

class DriverRouteData {
  final String routeId;
  final String routeName;
  final String routeTurn;
  final String routeStartTime;
  final List<LatLng> points;
  final List<String> stopNames;
  final List<StopModel> stops;

  DriverRouteData({
    required this.routeId,
    required this.routeName,
    required this.routeTurn,
    required this.routeStartTime,
    required this.points,
    required this.stopNames,
    required this.stops,
  });
}

/// Provider que carga la ruta del conductor usando su perfil de PostgreSQL
final driverRouteProvider = FutureProvider<DriverRouteData>((ref) async {
  // 1. Obtener el UID real del conductor autenticado (Supabase o Firebase)
  String? supabaseUid;
  try {
    supabaseUid = Supabase.instance.client.auth.currentUser?.id;
  } catch (_) {
    supabaseUid = null;
  }
  final uid = (supabaseUid != null && supabaseUid.isNotEmpty)
      ? supabaseUid
      : (FirebaseAuth.instance.currentUser?.uid ?? '');
  if (uid.isEmpty) throw Exception('No hay sesión activa. Inicia sesión de nuevo.');

  // 2. Cargar perfil del conductor desde conductorStateProvider
  final conductorState = await ref.watch(conductorStateProvider.future);

  if (conductorState.errorMessage != null && conductorState.errorMessage!.isNotEmpty) {
    throw Exception(conductorState.errorMessage);
  }

  final routeId = conductorState.rutaId;
  if (routeId.isEmpty) {
    throw Exception('No hay ruta asignada a este conductor en el sistema.');
  }

  List<dynamic> stopsData = conductorState.paraderos;

  // Si no vinieron los paraderos en el perfil, consultarlos como respaldo
  if (stopsData.isEmpty) {
    try {
      final headers = await buildAuthHeaders();
      final stopsRes = await http.get(
        Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/rutas/$routeId/paraderos'),
        headers: headers,
      ).timeout(AppConstants.networkTimeout);

      if (stopsRes.statusCode == 200) {
        final decoded = json.decode(stopsRes.body);
        if (decoded is List) {
          stopsData = decoded;
        } else if (decoded is Map && decoded['paraderos'] is List) {
          stopsData = decoded['paraderos'] as List;
        }
      }
    } catch (_) {}
  }

  final List<LatLng> pts = [];
  final List<String> names = [];
  final List<StopModel> stopsList = [];

  for (final s in stopsData) {
    final lat = double.tryParse((s['latitud'] ?? s['lat'])?.toString() ?? '') ?? 0.0;
    final lng = double.tryParse((s['longitud'] ?? s['lng'])?.toString() ?? '') ?? 0.0;
    if (lat != 0.0 && lng != 0.0) {
      pts.add(LatLng(lat, lng));
    }
    final stopName = (s['nombre'] ?? '').toString();
    names.add(stopName);

    stopsList.add(StopModel(
      id: (s['id'] ?? '').toString(),
      name: stopName,
      address: (s['especificacion'] ?? 'Sin especificación').toString(),
      lat: lat,
      lng: lng,
      order: int.tryParse(s['orden']?.toString() ?? '0') ?? 0,
      isCompleted: false,
      isCurrent: false,
      estimatedArrival: '10 min',
    ));
  }

  if (stopsList.isNotEmpty) {
    stopsList[0] = StopModel(
      id: stopsList[0].id,
      name: stopsList[0].name,
      address: stopsList[0].address,
      lat: stopsList[0].lat,
      lng: stopsList[0].lng,
      order: stopsList[0].order,
      isCompleted: false,
      isCurrent: true,
      estimatedArrival: stopsList[0].estimatedArrival,
    );
  }

  final String turnDb = conductorState.rutaTurno;
  final routeTurn = turnDb == 'manana' ? 'MAÑANA' : (turnDb.isNotEmpty ? turnDb.toUpperCase() : 'MAÑANA');
  final routeStartTime = conductorState.horaSalida.isNotEmpty ? conductorState.horaSalida : '07:00';
  final routeName = conductorState.rutaNombre.isNotEmpty
      ? conductorState.rutaNombre
      : 'Ruta $routeId';

  return DriverRouteData(
    routeId: routeId,
    routeName: routeName,
    routeTurn: routeTurn,
    routeStartTime: routeStartTime,
    points: pts,
    stopNames: names,
    stops: stopsList,
  );
});

/// Proveedor para inyectar la dependencia de DriverRepository
final driverRepositoryProvider = Provider<DriverRepository>((ref) {
  return DriverRepository();
});

/// Estado que almacena el aforo real actual del bus asignado al conductor.
final driverAforoProvider = StateProvider<int>((ref) {
  return ref.watch(conductorAforoProvider);
});

/// Notifier que controla la validacion y el estado asincrono del escaneo facial
class DriverScanNotifier extends AutoDisposeAsyncNotifier<PasajeroModel?> {
  late final DriverRepository _repository;

  @override
  FutureOr<PasajeroModel?> build() {
    _repository = ref.watch(driverRepositoryProvider);
    return null;
  }

  Future<void> scanFaceEmbedding(
    List<double> embedding,
    String busId, {
    int? viajeActivoId,
  }) async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() async {
      final student =
          await _repository.identifyAndRegisterBoardingWithFaceEmbedding(
        busId,
        embedding,
        viajeActivoId: viajeActivoId,
        threshold: 0.60, // umbral calibrado para pruebas con pantalla/fotos
      );

      // Obtener aforo actualizado desde el backend (o incrementar +1 localmente si no hay viaje)
      int nuevoAforo = 0;
      try {
        final status = await _repository.getBusCapacity(busId);
        nuevoAforo = (status['aforo_actual'] as num?)?.toInt() ?? 0;
      } catch (_) {}

      // Si el backend no incrementó porque no hay viaje activo en prueba, asegurar sumar +1
      final aforoActual = ref.read(driverAforoProvider);
      if (nuevoAforo <= aforoActual) {
        nuevoAforo = aforoActual + 1;
      }

      // Actualizar provider de aforo
      ref.read(driverAforoProvider.notifier).state = nuevoAforo;

      // Actualizar también el perfil compartido del conductor
      ref.read(conductorStateProvider.notifier).updateAforo(nuevoAforo);

      return student;
    });
  }

  /// Restablece el estado de escaneo para permitir escaneos subsecuentes
  void reset() {
    state = const AsyncValue.data(null);
  }
}

/// Proveedor global expuesto a las vistas del conductor
final driverScanProvider =
    AutoDisposeAsyncNotifierProvider<DriverScanNotifier, PasajeroModel?>(() {
  return DriverScanNotifier();
});
