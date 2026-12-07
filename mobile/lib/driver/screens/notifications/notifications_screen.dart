// lib/screens/notifications/notifications_screen.dart
import 'dart:async';
import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/utils/auth_headers.dart';
import '../../../data/models/models.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<NotificationModel> _notifs = [];
  bool _loading = true;
  Timer? _pollTimer;
  RealtimeChannel? _channel;

  @override
  void initState() {
    super.initState();
    _loadNotifications();
    _pollTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      _loadNotifications();
    });
    _subscribeRealtime();
  }

  void _subscribeRealtime() {
    try {
      _channel = Supabase.instance.client
          .channel('driver-realtime-notif')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'notificaciones_conductores',
            callback: (_) => _loadNotifications(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'conductores',
            callback: (_) => _loadNotifications(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'buses',
            callback: (_) => _loadNotifications(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'viajes_activos',
            callback: (_) => _loadNotifications(),
          )
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'incidencias',
            callback: (_) => _loadNotifications(),
          )
          .subscribe();
    } catch (_) {}
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    if (_channel != null) {
      try {
        Supabase.instance.client.removeChannel(_channel!);
      } catch (_) {}
    }
    super.dispose();
  }

  (String, String) _resolveDriverIdentity() {
    String? sbUid;
    String? sbEmail;
    try {
      final sbUser = Supabase.instance.client.auth.currentUser;
      sbUid = sbUser?.id;
      sbEmail = sbUser?.email;
    } catch (_) {}
    final fbUser = FirebaseAuth.instance.currentUser;
    final uid = (sbUid != null && sbUid.isNotEmpty) ? sbUid : (fbUser?.uid ?? '');
    final email = (sbEmail != null && sbEmail.isNotEmpty) ? sbEmail : (fbUser?.email ?? '');
    return (uid, email);
  }

  Future<void> _loadNotifications() async {
    final List<NotificationModel> combined = [];
    final (uid, email) = _resolveDriverIdentity();
    if (uid.isEmpty && email.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }

    final headers = await buildAuthHeaders();

    // 1. Notificaciones directas del conductor (asignación / cambio de ruta o bus)
    try {
      final qs = email.isNotEmpty ? '?email=${Uri.encodeQueryComponent(email)}' : '';
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/conductores/$uid/notificaciones$qs',
      );
      final res = await http.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : const [];
        for (final item in list) {
          final m = item as Map<String, dynamic>;
          combined.add(NotificationModel(
            id: 'cnotif_${m['id'] ?? ''}',
            title: (m['titulo'] ?? 'Actualización operativa').toString(),
            body: (m['cuerpo'] ?? '').toString(),
            type: (m['tipo'] ?? 'asignacion').toString(),
            isRead: m['leida'] == true,
            createdAt: DateTime.tryParse((m['creado_en'] ?? '').toString()) ?? DateTime.now(),
          ));
        }
      }
    } catch (_) {}

    // 2. Incidencias reportadas por el conductor
    try {
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/incidencias?conductor_uid=$uid',
      );
      final res = await http.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : const [];
        for (final item in list.take(20)) {
          final m = item as Map<String, dynamic>;
          final estado = (m['estado'] ?? 'open').toString();
          final statusTxt = estado == 'resolved'
              ? 'Resuelta'
              : (estado == 'in_progress' ? 'En atención' : 'Abierta');
          combined.add(NotificationModel(
            id: 'inc_${m['id'] ?? ''}',
            title: 'Incidencia: ${m['tipo'] ?? 'Reporte'} ($statusTxt)',
            body: (m['descripcion'] ?? '').toString(),
            type: estado == 'resolved' ? 'route_delay' : 'comunicado',
            isRead: estado == 'resolved',
            createdAt: DateTime.tryParse((m['creado_en'] ?? '').toString()) ?? DateTime.now(),
          ));
        }
      }
    } catch (_) {}

    combined.sort((a, b) => b.createdAt.compareTo(a.createdAt));

    if (mounted) {
      setState(() {
        _notifs = combined;
        _loading = false;
      });
    }
  }

  void _markAsRead(NotificationModel n) {
    setState(() {
      _notifs = _notifs
          .map((item) => item.id == n.id
              ? NotificationModel(
                  id: item.id,
                  title: item.title,
                  body: item.body,
                  type: item.type,
                  isRead: true,
                  createdAt: item.createdAt,
                )
              : item)
          .toList();
    });
    if (n.id.startsWith('cnotif_')) {
      final dbId = n.id.replaceFirst('cnotif_', '');
      if (dbId.isNotEmpty) {
        buildAuthHeaders().then((headers) {
          http.put(
            Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/conductores/notificaciones/$dbId/leer'),
            headers: headers,
          );
        }).catchError((_) {});
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new,
            color: AppColors.textPrimary, size: 18),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text('Notificaciones', style: GoogleFonts.poppins(
          color: AppColors.textPrimary, fontSize: 16, fontWeight: FontWeight.w700)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: AppColors.border, height: 1)),
      ),
      body: RefreshIndicator(
        onRefresh: _loadNotifications,
        color: const Color(0xFF0C4198),
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _notifs.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [
                      SizedBox(
                        height: MediaQuery.of(context).size.height * 0.65,
                        child: Center(
                          child: Text(
                            'Sin notificaciones recientes',
                            style: GoogleFonts.poppins(
                              color: AppColors.textMuted,
                              fontSize: 13,
                            ),
                          ),
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(16),
                    itemCount: _notifs.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (ctx, i) => _buildCard(_notifs[i]),
                  ),
      ),
    );
  }

  Widget _buildCard(NotificationModel n) {
    final cfg = _typeConfig(n.type);
    final Color accent = cfg['bg'] as Color;
    return GestureDetector(
      onTap: () => _markAsRead(n),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: n.isRead ? Colors.white : accent.withValues(alpha: 0.04),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: n.isRead ? AppColors.border : accent.withValues(alpha: 0.35),
          ),
          boxShadow: [BoxShadow(
            color: Colors.black.withValues(alpha: 0.025), blurRadius: 8,
            offset: const Offset(0, 2))],
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(9),
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(cfg['icon'] as IconData, color: accent, size: 19),
            ),
            const SizedBox(width: 12),
            Expanded(child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        cfg['label'] as String,
                        style: GoogleFonts.poppins(
                          fontSize: 8.5,
                          fontWeight: FontWeight.w800,
                          color: accent,
                        ),
                      ),
                    ),
                    Text(_formatTime(n.createdAt), style: GoogleFonts.poppins(
                      fontSize: 9.5, color: AppColors.textMuted)),
                  ],
                ),
                const SizedBox(height: 5),
                Text(n.title, style: GoogleFonts.poppins(
                  fontSize: 12.5,
                  fontWeight: n.isRead ? FontWeight.w600 : FontWeight.w800,
                  color: AppColors.textPrimary),
                  maxLines: 1, overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Text(n.body, style: GoogleFonts.poppins(
                  fontSize: 11, color: AppColors.textSecondary, height: 1.4)),
              ],
            )),
          ],
        ),
      ),
    );
  }

  Map<String, dynamic> _typeConfig(String type) {
    switch (type) {
      case 'asignacion':
        return {
          'label': 'ASIGNACIÓN',
          'icon': Icons.directions_bus_rounded,
          'bg': const Color(0xFF0C4198),
        };
      case 'cambio':
        return {
          'label': 'CAMBIO DE RUTA / BUS',
          'icon': Icons.swap_horiz_rounded,
          'bg': const Color(0xFF0284C7),
        };
      case 'route_delay':
        return {
          'label': 'INCIDENCIA RESUELTA',
          'icon': Icons.check_circle_outline_rounded,
          'bg': const Color(0xFF16A34A),
        };
      default:
        return {
          'label': 'INCIDENCIA',
          'icon': Icons.warning_amber_rounded,
          'bg': const Color(0xFFEA580C),
        };
    }
  }

  String _formatTime(DateTime time) {
    final diff = DateTime.now().difference(time);
    if (diff.inMinutes < 1) return 'Ahora';
    if (diff.inMinutes < 60) return 'Hace ${diff.inMinutes}m';
    if (diff.inHours < 24) return 'Hace ${diff.inHours}h';
    return 'Hace ${diff.inDays}d';
  }
}
