import 'dart:async';
import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

import '../../core/constants/app_constants.dart';
import '../../core/utils/auth_headers.dart';
import '../../data/models/models.dart';
import 'auth_provider.dart';

final httpClientProvider = Provider<http.Client>((ref) {
  final client = http.Client();
  ref.onDispose(client.close);
  return client;
});

final activeBusesStreamProvider =
    StreamProvider.autoDispose<List<BusModel>>((ref) async* {
  final client = ref.watch(httpClientProvider);
  final url = Uri.parse(
    '${AppConstants.postgrestBaseUrl}/api/pg/buses-activos',
  );

  Future<List<BusModel>> fetchEnRuta() async {
    final all = await _fetchBusesList(client, url);
    return all.where((b) => b.status.toLowerCase() == 'en_ruta').toList();
  }

  yield await fetchEnRuta();

  final periodicStream = Stream.periodic(const Duration(seconds: 3));
  await for (final _ in periodicStream) {
    try {
      yield await fetchEnRuta();
    } catch (e) {
      yield* Stream.error(e);
    }
  }
});

final activeBusesByRouteStreamProvider = StreamProvider.autoDispose
    .family<List<BusModel>, String>((ref, routeId) async* {
  final client = ref.watch(httpClientProvider);
  final allUrl = Uri.parse(
    '${AppConstants.postgrestBaseUrl}/api/pg/buses-activos',
  );

  Future<List<BusModel>> fetchForRoute() async {
    final aliases = _routeAliases(routeId);
    final all = await _fetchBusesList(client, allUrl);
    final filtered = all.where((bus) {
      if (bus.status.toLowerCase() != 'en_ruta') return false;
      final values = {
        bus.routeId,
        bus.numeroRuta,
        _normalizeRouteId(bus.routeId),
        _normalizeRouteId(bus.numeroRuta),
      };
      return aliases.any(values.contains);
    }).toList();

    return filtered;
  }

  yield await fetchForRoute();

  final periodicStream = Stream.periodic(const Duration(seconds: 3));
  await for (final _ in periodicStream) {
    try {
      yield await fetchForRoute();
    } catch (e) {
      yield* Stream.error(e);
    }
  }
});

Future<List<BusModel>> _fetchBusesList(http.Client client, Uri url) async {
  try {
    final response = await client.get(
      url,
      headers: {'Accept': 'application/json'},
    ).timeout(AppConstants.networkTimeout);

    if (response.statusCode == 200) {
      final decoded = json.decode(response.body);
      final List<dynamic> data = (decoded is Map<String, dynamic> && decoded['data'] is List)
          ? decoded['data'] as List<dynamic>
          : (decoded is List ? decoded : const []);
      return data
          .map((bus) => BusModel.fromJson(bus as Map<String, dynamic>))
          .toList();
    }

    throw Exception('Codigo de error del servidor: ${response.statusCode}');
  } on TimeoutException {
    throw Exception('Tiempo de espera agotado al conectar con el servidor.');
  } catch (e) {
    throw Exception('Error de conexion con el backend: $e');
  }
}

Set<String> _routeAliases(String routeId) {
  final normalized = _normalizeRouteId(routeId);
  return {
    routeId,
    normalized,
    switch (normalized) {
      'RT-M01' => 'RT-ESTE-M-01',
      'RT-M02' => 'RT-ESTE-M-02',
      'RT-T01' => 'RT-OESTE-T-01',
      'RT-T02' => 'RT-ESTE-T-01',
      'RT-T03' => 'RT-SUR-T-01',
      'RT-T04' => 'RT-NORTE-T-01',
      'RT-T05' => 'RT-NORTE-T-02',
      'RT-N01' => 'RT-NORTE-N-01',
      'RT-ESTE-M-01' => 'RT-M01',
      'RT-ESTE-M-02' => 'RT-M02',
      'RT-OESTE-T-01' => 'RT-T01',
      'RT-ESTE-T-01' => 'RT-T02',
      'RT-SUR-T-01' => 'RT-T03',
      'RT-NORTE-T-01' => 'RT-T04',
      'RT-NORTE-T-02' => 'RT-T05',
      'RT-NORTE-N-01' => 'RT-N01',
      _ => normalized,
    },
  }..removeWhere((value) => value.isEmpty);
}

String _normalizeRouteId(String routeId) => routeId.trim().toUpperCase();

/// Perfil, estado institucional, sanciones e historial del pasajero sincronizados desde Admin/PostgreSQL
final passengerDetailProvider =
    StreamProvider.autoDispose<Map<String, dynamic>?>((ref) async* {
  final client = ref.watch(httpClientProvider);
  final user = ref.watch(currentUserProvider);
  final uid = (user?.id.isNotEmpty == true)
      ? user!.id
      : (FirebaseAuth.instance.currentUser?.uid ?? '');

  if (uid.isEmpty) {
    yield null;
    return;
  }

  Future<Map<String, dynamic>?> fetchDetail() async {
    try {
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/pasajeros/$uid/detalle',
      );
      final headers = await buildAuthHeaders();
      final res = await client.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        if (decoded is Map<String, dynamic> && decoded['data'] is Map<String, dynamic>) {
          final data = decoded['data'] as Map<String, dynamic>;
          final info = data['info_institucional'] as Map<String, dynamic>?;
          if (info != null && user != null) {
            final newName = (info['nombre'] ?? '').toString();
            final newCode = (info['codigo_institucional'] ?? '').toString();
            final newPhoto = info['foto_url']?.toString();
            if ((newName.isNotEmpty && newName != user.name) ||
                (newCode.isNotEmpty && newCode != user.studentCode) ||
                (newPhoto != null && newPhoto.isNotEmpty && newPhoto != user.photoUrl)) {
              Future.microtask(() {
                ref.read(authProvider.notifier).updateUser(
                  user.copyWith(
                    name: newName.isNotEmpty ? newName : null,
                    studentCode: newCode.isNotEmpty ? newCode : null,
                    photoUrl: (newPhoto != null && newPhoto.isNotEmpty) ? newPhoto : null,
                  ),
                );
              });
            }
          }
          return data;
        }
      }
    } catch (_) {}
    return null;
  }

  yield await fetchDetail();

  await for (final _ in Stream.periodic(const Duration(seconds: 20))) {
    yield await fetchDetail();
  }
});
