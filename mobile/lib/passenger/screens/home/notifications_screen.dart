// lib/passenger/screens/home/notifications_screen.dart
// Pantalla de notificaciones del usuario pasajero con categorías y detalle visual

import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import 'package:intl/intl.dart';
import '../../../core/constants/app_colors.dart';
import '../../../data/models/institution_route_model.dart';
import '../../providers/language_provider.dart';
import '../../providers/notifications_provider.dart';

class _NotifStyle {
  final String label;
  final IconData icon;
  final Color color;

  const _NotifStyle({
    required this.label,
    required this.icon,
    required this.color,
  });
}

_NotifStyle _resolveStyle(UserNotification n) {
  final t = n.type.toLowerCase();
  final titleLower = n.title.toLowerCase();
  final bodyLower = n.body.toLowerCase();

  if (t.contains('sancion') ||
      titleLower.contains('sanción') ||
      titleLower.contains('sancion') ||
      titleLower.contains('restring')) {
    return const _NotifStyle(
      label: 'SANCIÓN',
      icon: Icons.gpp_bad_rounded,
      color: Color(0xFFDC2626),
    );
  }
  if (t.contains('inhabilit') ||
      titleLower.contains('inhabilit') ||
      bodyLower.contains('inhabilit')) {
    return const _NotifStyle(
      label: 'INHABILITADO',
      icon: Icons.block_rounded,
      color: Color(0xFFD97706),
    );
  }
  if (t.contains('habilit') ||
      titleLower.contains('habilit') ||
      titleLower.contains('levantada') ||
      titleLower.contains('restablec')) {
    return const _NotifStyle(
      label: 'HABILITADO',
      icon: Icons.verified_user_rounded,
      color: Color(0xFF16A34A),
    );
  }
  if (t == 'incidencia' || n.id.startsWith('inc_')) {
    return const _NotifStyle(
      label: 'INCIDENCIA DE RUTA',
      icon: Icons.warning_amber_rounded,
      color: Color(0xFFEA580C),
    );
  }
  if (t == 'bus_campus' || t == 'bus_salida') {
    return const _NotifStyle(
      label: 'SERVICIO DE BUS',
      icon: Iconsax.bus,
      color: Color(0xFF0284C7),
    );
  }
  if (t == 'acceso_facial') {
    return const _NotifStyle(
      label: 'ABORDAJE',
      icon: Icons.face_rounded,
      color: Color(0xFF0D9488),
    );
  }
  return const _NotifStyle(
    label: 'COMUNICADO',
    icon: Iconsax.info_circle,
    color: AppColors.primary,
  );
}

Uint8List? _tryDecodeBase64Image(String raw) {
  try {
    final cleaned = raw.contains('base64,') ? raw.split('base64,').last : raw;
    if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
      return null;
    }
    return base64Decode(cleaned.trim());
  } catch (_) {
    return null;
  }
}

Widget _buildNotifImage(String source, {double? height}) {
  final bytes = _tryDecodeBase64Image(source);
  if (bytes != null) {
    return Image.memory(
      bytes,
      width: double.infinity,
      height: height,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => const SizedBox.shrink(),
    );
  }
  return Image.network(
    source,
    width: double.infinity,
    height: height,
    fit: BoxFit.cover,
    errorBuilder: (_, __, ___) => Container(
      height: height ?? 140,
      color: const Color(0xFFF1F5F9),
      alignment: Alignment.center,
      child: const Text(
        'No se pudo cargar la imagen',
        style: TextStyle(color: AppColors.textMuted, fontSize: 12),
      ),
    ),
  );
}

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  void _showNotificationDetails(BuildContext context, UserNotification notification) {
    final style = _resolveStyle(notification);
    final formattedDate = DateFormat('dd/MM/yyyy · HH:mm').format(notification.createdAt);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return DraggableScrollableSheet(
          initialChildSize: notification.imageUrl != null ? 0.72 : 0.48,
          minChildSize: 0.35,
          maxChildSize: 0.92,
          expand: false,
          builder: (_, scrollCtrl) {
            return Container(
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Column(
                children: [
                  const SizedBox(height: 10),
                  Container(
                    width: 42,
                    height: 4,
                    decoration: BoxDecoration(
                      color: const Color(0xFFCBD5E1),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  Expanded(
                    child: ListView(
                      controller: scrollCtrl,
                      padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: style.color.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Icon(style.icon, color: style.color, size: 22),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                    decoration: BoxDecoration(
                                      color: style.color.withValues(alpha: 0.12),
                                      borderRadius: BorderRadius.circular(20),
                                    ),
                                    child: Text(
                                      style.label,
                                      style: TextStyle(
                                        color: style.color,
                                        fontSize: 10,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    formattedDate,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              onPressed: () => Navigator.pop(ctx),
                              icon: const Icon(Icons.close_rounded, color: AppColors.textMuted),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        Text(
                          notification.title,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary,
                            height: 1.25,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF8FAFC),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                          ),
                          child: Text(
                            notification.body.isNotEmpty
                                ? notification.body
                                : 'Sin detalle adicional.',
                            style: const TextStyle(
                              fontSize: 14,
                              color: AppColors.textPrimary,
                              height: 1.5,
                            ),
                          ),
                        ),
                        if (notification.imageUrl != null &&
                            notification.imageUrl!.isNotEmpty) ...[
                          const SizedBox(height: 16),
                          const Text(
                            'Evidencia adjunta',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(14),
                            child: _buildNotifImage(notification.imageUrl!),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final notifications = ref.watch(notificationsProvider);
    final unreadTotal = notifications.where((n) => !n.isRead).length;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              strings.notificationsTitle,
              style: const TextStyle(
                color: AppColors.primary,
                fontWeight: FontWeight.w800,
                fontSize: 18,
              ),
            ),
            if (notifications.isNotEmpty)
              Text(
                unreadTotal > 0
                    ? '$unreadTotal sin leer · ${notifications.length} en historial'
                    : '${notifications.length} en historial',
                style: const TextStyle(
                  color: AppColors.textMuted,
                  fontSize: 11,
                  fontWeight: FontWeight.w500,
                ),
              ),
          ],
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.primary),
        actions: [
          if (unreadTotal > 0)
            TextButton.icon(
              onPressed: () {
                ref.read(notificationsProvider.notifier).markAllAsRead();
              },
              icon: const Icon(Icons.done_all_rounded, size: 18),
              label: Text(strings.markAllRead),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.read(notificationsProvider.notifier).loadFromBackend(),
        color: AppColors.primary,
        child: notifications.isEmpty
            ? ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: [
                  SizedBox(
                    height: MediaQuery.of(context).size.height * 0.65,
                    child: Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(22),
                            decoration: BoxDecoration(
                              color: AppColors.primary.withValues(alpha: 0.06),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Iconsax.notification, size: 48, color: AppColors.primary),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            strings.noNotifications,
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Aquí verás alertas de acceso, sanciones e incidencias',
                            style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              )
            : ListView.builder(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                itemCount: notifications.length,
                itemBuilder: (context, index) {
                  final notification = notifications[index];
                  return _NotificationItem(
                    notification: notification,
                    onTap: () {
                      ref.read(notificationsProvider.notifier).markAsRead(notification.id);
                      _showNotificationDetails(context, notification);
                    },
                  );
                },
              ),
      ),
    );
  }
}

class _NotificationItem extends StatelessWidget {
  final UserNotification notification;
  final VoidCallback onTap;

  const _NotificationItem({required this.notification, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final style = _resolveStyle(notification);
    final isUnread = !notification.isRead;
    final hasImage = notification.imageUrl != null && notification.imageUrl!.isNotEmpty;

    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(
          color: isUnread ? style.color.withValues(alpha: 0.04) : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: isUnread ? style.color.withValues(alpha: 0.35) : AppColors.border,
            width: isUnread ? 1.2 : 1,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.03),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(width: 4, color: style.color),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: style.color.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Icon(style.icon, color: style.color, size: 20),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: style.color.withValues(alpha: 0.12),
                                          borderRadius: BorderRadius.circular(12),
                                        ),
                                        child: Text(
                                          style.label,
                                          style: TextStyle(
                                            color: style.color,
                                            fontSize: 9.5,
                                            fontWeight: FontWeight.w800,
                                            letterSpacing: 0.4,
                                          ),
                                        ),
                                      ),
                                      if (isUnread) ...[
                                        const SizedBox(width: 6),
                                        Container(
                                          width: 7,
                                          height: 7,
                                          decoration: BoxDecoration(
                                            color: style.color,
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                      ],
                                      const Spacer(),
                                      Text(
                                        _formatTime(notification.createdAt),
                                        style: const TextStyle(fontSize: 11, color: AppColors.textHint),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    notification.title,
                                    style: TextStyle(
                                      fontWeight: isUnread ? FontWeight.w800 : FontWeight.w600,
                                      fontSize: 14.5,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    notification.body,
                                    maxLines: 3,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: isUnread ? AppColors.textPrimary : AppColors.textSecondary,
                                      fontSize: 12.5,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            if (hasImage)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.image_outlined, size: 13, color: AppColors.primary),
                                    SizedBox(width: 4),
                                    Text(
                                      'Incluye imagen',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: AppColors.primary,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            const Spacer(),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Ver detalle',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: style.color,
                                  ),
                                ),
                                const SizedBox(width: 2),
                                Icon(Icons.chevron_right_rounded, size: 16, color: style.color),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _formatTime(DateTime time) {
    final now = DateTime.now();
    final difference = now.difference(time);

    if (difference.inMinutes < 1) {
      return 'Ahora';
    } else if (difference.inMinutes < 60) {
      return 'Hace ${difference.inMinutes} min';
    } else if (difference.inHours < 24) {
      return 'Hace ${difference.inHours} h';
    } else {
      return DateFormat('dd/MM HH:mm').format(time);
    }
  }
}
