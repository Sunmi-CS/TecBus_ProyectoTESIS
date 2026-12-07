// lib/passenger/providers/routes_provider.dart
// Providers para rutas institucionales, filtrado por zona y suscripciones

import 'dart:async';
import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../../core/constants/app_constants.dart';
import '../../core/utils/auth_headers.dart';
import '../../data/models/institution_route_model.dart';

import '../../data/services/routes_api_service.dart';
import 'auth_provider.dart';

/// Notifier para gestionar rutas obtenidas desde PostgreSQL tecbus_db
class RoutesNotifier extends StateNotifier<List<InstitutionRouteModel>> {
  Timer? _refreshTimer;

  RoutesNotifier() : super(const []) {
    loadRoutesFromPostgres();
    _refreshTimer = Timer.periodic(const Duration(seconds: 25), (_) {
      loadRoutesFromPostgres();
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> loadRoutesFromPostgres() async {
    try {
      final routes = await tecbusApi.fetchRoutes();
      if (routes.isNotEmpty) {
        state = routes;
      }
    } catch (_) {
      // Mantiene el estado previo de respaldo
    }
  }

  Future<void> refresh() => loadRoutesFromPostgres();
}

/// Ruta seleccionada por el usuario para mostrar en el mapa.
/// Se establece desde RouteDetailScreen antes de navegar al tab de mapa.
final selectedRouteForMapProvider =
    StateProvider<InstitutionRouteModel?>((ref) => null);

/// Filtro de zona activo (null = todas)
final zoneFilterProvider = StateProvider<String?>((ref) => null);

/// Filtro de búsqueda de texto
final searchQueryProvider = StateProvider<String>((ref) => '');

/// Todas las rutas institucionales (dinámicas desde PostgreSQL tecbus_db)
final allRoutesProvider =
    StateNotifierProvider<RoutesNotifier, List<InstitutionRouteModel>>((ref) {
  return RoutesNotifier();
});

/// Rutas filtradas por zona seleccionada
final filteredRoutesProvider = Provider<List<InstitutionRouteModel>>((ref) {
  final zone  = ref.watch(zoneFilterProvider);
  final query = ref.watch(searchQueryProvider).toLowerCase();
  final all   = ref.watch(allRoutesProvider);

  var filtered = zone == null
      ? all
      : all.where((r) => r.zone == zone).toList();

  if (query.isNotEmpty) {
    filtered = filtered.where((r) {
      return r.name.toLowerCase().contains(query) ||
             r.stops.any((s) => s.name.toLowerCase().contains(query));
    }).toList();
  }

  return filtered;
});

/// Rutas en Inicio: muestra TODAS las rutas de PostgreSQL (priorizando primero las del turno actual)
final currentTurnRoutesProvider = Provider<List<InstitutionRouteModel>>((ref) {
  final zone  = ref.watch(zoneFilterProvider);
  final query = ref.watch(searchQueryProvider).trim().toLowerCase();
  final all   = ref.watch(allRoutesProvider);
  final hour  = DateTime.now().hour;

  String turn;
  if (hour < 8) {
    turn = 'manana';
  } else if (hour < 22) {
    turn = 'tarde';
  } else {
    turn = 'noche';
  }

  var routes = List<InstitutionRouteModel>.from(all);
  if (zone != null) {
    routes = routes.where((r) => r.zone == zone).toList();
  }
  if (query.isNotEmpty) {
    routes = routes.where((r) {
      return r.name.toLowerCase().contains(query) ||
             r.stops.any((s) => s.name.toLowerCase().contains(query));
    }).toList();
  }

  routes.sort((a, b) {
    final aMatch = a.turn == turn ? 0 : 1;
    final bMatch = b.turn == turn ? 0 : 1;
    return aMatch.compareTo(bMatch);
  });

  return routes;
});

/// Etiqueta del turno actual
final currentTurnLabelProvider = Provider<String>((ref) {
  final hour = DateTime.now().hour;
  if (hour < 8)  return 'manana';
  if (hour < 22) return 'tarde';
  return 'noche';
});

// ─── SUSCRIPCIONES ──────────────────────────────────────────────────────────

class SubscribedRoutesNotifier extends StateNotifier<List<String>> {
  final String _uid;
  final String _email;

  SubscribedRoutesNotifier(List<String> initial, this._uid, this._email)
      : super(initial) {
    _loadPersisted();
  }

  Future<void> _loadPersisted() async {
    if (_uid.isEmpty && _email.isEmpty) return;
    try {
      final qs =
          'uid=${Uri.encodeQueryComponent(_uid)}&email=${Uri.encodeQueryComponent(_email)}';
      final url = Uri.parse(
          '${AppConstants.postgrestBaseUrl}/api/pg/pasajeros/suscripciones?$qs');
      final headers = await buildAuthHeaders();
      final res =
          await http.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['route_ids'] is List)
            ? (decoded['route_ids'] as List).map((e) => e.toString()).toList()
            : <String>[];
        if (mounted) {
          state = list;
        }
      }
    } catch (_) {}
  }

  Future<void> _persist(List<String> routeIds) async {
    if (_uid.isEmpty && _email.isEmpty) return;
    try {
      final url = Uri.parse(
          '${AppConstants.postgrestBaseUrl}/api/pg/pasajeros/suscripciones');
      final headers = await buildAuthHeaders();
      await http
          .put(
            url,
            headers: {...headers, 'Content-Type': 'application/json'},
            body: json.encode({
              'uid': _uid,
              'email': _email,
              'route_ids': routeIds,
            }),
          )
          .timeout(AppConstants.networkTimeout);
    } catch (_) {}
  }

  void toggle(String routeId) {
    final next = state.contains(routeId)
        ? state.where((id) => id != routeId).toList()
        : [...state, routeId];
    state = next;
    _persist(next);
  }

  bool isSubscribed(String routeId) => state.contains(routeId);
}

final subscribedRoutesProvider =
    StateNotifierProvider<SubscribedRoutesNotifier, List<String>>((ref) {
  final user = ref.watch(currentUserProvider);
  return SubscribedRoutesNotifier(
    user?.subscribedRouteIds ?? [],
    user?.id ?? '',
    user?.email ?? '',
  );
});

/// Rutas completas a las que está suscrito el usuario
final mySubscribedRoutesProvider = Provider<List<InstitutionRouteModel>>((ref) {
  final ids    = ref.watch(subscribedRoutesProvider);
  final routes = ref.watch(allRoutesProvider);
  return routes.where((r) => ids.contains(r.id)).toList();
});
