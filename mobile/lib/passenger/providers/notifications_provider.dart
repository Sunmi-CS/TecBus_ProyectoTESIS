// lib/passenger/providers/notifications_provider.dart
// Provider para gestionar notificaciones del usuario

import 'dart:async';
import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/constants/app_constants.dart';
import '../../core/utils/auth_headers.dart';
import '../../data/models/institution_route_model.dart';
import 'auth_provider.dart';

class NotificationsNotifier extends StateNotifier<List<UserNotification>> {
  final Ref _ref;
  Timer? _pollTimer;
  RealtimeChannel? _channel;
  final Set<String> _readIds = {};

  NotificationsNotifier(this._ref) : super(const []) {
    loadFromBackend();
    _pollTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      loadFromBackend();
    });
    _subscribeRealtime();
  }

  void _subscribeRealtime() {
    try {
      _channel = Supabase.instance.client
          .channel('passenger-realtime-notif')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'incidencias',
            callback: (_) => loadFromBackend(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'sanciones_pasajeros',
            callback: (_) => loadFromBackend(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'notificaciones_pasajeros',
            callback: (_) => loadFromBackend(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'pasajeros',
            callback: (_) => loadFromBackend(),
          )
          .subscribe();
    } catch (_) {
      // Respaldo activo vía polling cada 5s
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    if (_channel != null) {
      Supabase.instance.client.removeChannel(_channel!);
    }
    super.dispose();
  }

  Future<void> loadFromBackend() async {
    final List<UserNotification> items = [];

    // 1. Notificaciones directas del pasajero (habilitación, inhabilitación, sanciones)
    try {
      final currentUser = _ref.read(currentUserProvider);
      final fbUser = FirebaseAuth.instance.currentUser;
      final sbUser = Supabase.instance.client.auth.currentUser;
      final uid = (currentUser?.id.isNotEmpty == true)
          ? currentUser!.id
          : (sbUser?.id ?? fbUser?.uid ?? '');
      final email = (currentUser?.email.isNotEmpty == true)
          ? currentUser!.email
          : (sbUser?.email ?? fbUser?.email ?? '');

      if (uid.isNotEmpty || email.isNotEmpty) {
        final qs = 'uid=${Uri.encodeQueryComponent(uid)}&email=${Uri.encodeQueryComponent(email)}';
        final notifUrl = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/pasajeros/notificaciones?$qs');
        final headers = await buildAuthHeaders();
        final notifRes = await http.get(notifUrl, headers: headers).timeout(AppConstants.networkTimeout);
        if (notifRes.statusCode == 200) {
          final decoded = json.decode(notifRes.body);
          final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
              ? decoded['data'] as List<dynamic>
              : const [];
          for (final item in list) {
            final m = item as Map<String, dynamic>;
            final id = 'pnotif_${m['id'] ?? ''}';
            items.add(UserNotification(
              id: id,
              title: (m['titulo'] ?? 'Notificación TecBus').toString(),
              body: (m['cuerpo'] ?? '').toString(),
              type: (m['tipo'] ?? 'comunicado').toString(),
              createdAt: DateTime.tryParse((m['creado_en'] ?? '').toString()) ?? DateTime.now(),
              isRead: _readIds.contains(id) || m['leida'] == true,
            ));
          }
        }
      }
    } catch (_) {}

    // 2. Incidencias operativas abiertas (Admin / Conductor)
    try {
      final url = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/incidencias');
      final res = await http.get(url).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : const [];
        final active = list.where((item) {
          final estado = (item['estado'] ?? 'open').toString().toLowerCase();
          return estado != 'resolved';
        });
        for (final item in active.take(15)) {
          final m = item as Map<String, dynamic>;
          final id = 'inc_${m['id'] ?? ''}';
          final tipo = (m['tipo'] ?? 'Alerta de ruta').toString();
          final ruta = (m['ruta_nombre'] ?? m['nombre_ruta'] ?? '').toString();
          final desc = (m['descripcion'] ?? '').toString();
          items.add(UserNotification(
            id: id,
            title: ruta.isNotEmpty ? '$tipo · $ruta' : tipo,
            body: desc,
            type: 'comunicado',
            createdAt: DateTime.tryParse((m['creado_en'] ?? '').toString()) ?? DateTime.now(),
            isRead: _readIds.contains(id),
          ));
        }
      }
    } catch (_) {}

    items.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    state = items;
  }

  void markAsRead(String id) {
    _readIds.add(id);
    state = state.map((n) {
      if (n.id == id) return n.copyWith(isRead: true);
      return n;
    }).toList();
  }

  void markAllAsRead() {
    for (final n in state) {
      _readIds.add(n.id);
    }
    state = state.map((n) => n.copyWith(isRead: true)).toList();
  }

  void addNotification(UserNotification notification) {
    state = [notification, ...state];
  }

  int get unreadCount => state.where((n) => !n.isRead).length;
}

final notificationsProvider =
    StateNotifierProvider<NotificationsNotifier, List<UserNotification>>((ref) {
  ref.watch(currentUserProvider);
  return NotificationsNotifier(ref);
});

/// Contador de no leídas (para badge)
final unreadCountProvider = Provider<int>((ref) {
  final notifications = ref.watch(notificationsProvider);
  return notifications.where((n) => !n.isRead).length;
});
