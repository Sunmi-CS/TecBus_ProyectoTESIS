// lib/screens/notifications/notifications_screen.dart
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

  @override
  void initState() {
    super.initState();
    _loadNotifications();
  }

  Future<void> _loadNotifications() async {
    try {
      final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/incidencias?conductor_uid=$uid',
      );
      final headers = await buildAuthHeaders();
      final res = await http.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : const [];
        if (mounted) {
          setState(() {
            _notifs = list.take(20).map((item) {
              final m = item as Map<String, dynamic>;
              final estado = (m['estado'] ?? 'open').toString();
              final statusTxt = estado == 'resolved'
                  ? 'Resuelta'
                  : (estado == 'in_progress' ? 'En atención' : 'Abierta');
              return NotificationModel(
                id: (m['id'] ?? '').toString(),
                title: 'Incidencia: ${m['tipo'] ?? 'Reporte'} ($statusTxt)',
                body: (m['descripcion'] ?? '').toString(),
                type: estado == 'resolved' ? 'route_delay' : 'comunicado',
                isRead: estado == 'resolved',
                createdAt: DateTime.tryParse((m['creado_en'] ?? '').toString()) ?? DateTime.now(),
              );
            }).toList();
            _loading = false;
          });
        }
        return;
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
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
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _notifs.isEmpty
              ? Center(
                  child: Text(
                    'Sin notificaciones recientes',
                    style: GoogleFonts.poppins(
                      color: AppColors.textMuted,
                      fontSize: 13,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _notifs.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (ctx, i) => _buildCard(_notifs[i]),
                ),
    );
  }

  Widget _buildCard(NotificationModel n) {
    final cfg = _typeConfig(n.type);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.border),
        boxShadow: [BoxShadow(
          color: Colors.black.withValues(alpha: 0.02), blurRadius: 6,
          offset: const Offset(0, 2))],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: cfg['bg'] as Color, shape: BoxShape.circle),
            child: Icon(cfg['icon'] as IconData,
              color: cfg['fg'] as Color, size: 18),
          ),
          const SizedBox(width: 12),
          Expanded(child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(child: Text(n.title, style: GoogleFonts.poppins(
                    fontSize: 12, fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary),
                    maxLines: 1, overflow: TextOverflow.ellipsis)),
                  Text(_formatTime(n.createdAt), style: GoogleFonts.poppins(
                    fontSize: 9, color: AppColors.textMuted)),
                ],
              ),
              const SizedBox(height: 3),
              Text(n.body, style: GoogleFonts.poppins(
                fontSize: 11, color: AppColors.textSecondary, height: 1.4)),
            ],
          )),
        ],
      ),
    );
  }

  Map<String, dynamic> _typeConfig(String type) {
    switch (type) {
      case 'route_delay':
        return {'icon': Icons.directions_bus_rounded,
          'bg': AppColors.success, 'fg': Colors.white};
      case 'comunicado':
        return {'icon': Icons.info_outline_rounded,
          'bg': AppColors.warning, 'fg': Colors.white};
      case 'facial_access':
        return {'icon': Icons.face_rounded,
          'bg': AppColors.primary, 'fg': Colors.white};
      default:
        return {'icon': Icons.notifications_rounded,
          'bg': AppColors.info, 'fg': Colors.white};
    }
  }

  String _formatTime(DateTime dt) {
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return '$h:$m ${dt.hour >= 12 ? "PM" : "AM"}';
  }
}
