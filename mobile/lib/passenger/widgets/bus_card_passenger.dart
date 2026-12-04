// lib/passenger/widgets/bus_card_passenger.dart
// Tarjeta de ruta que escucha Firebase RTDB para mostrar estado en vivo del bus

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/institution_route_model.dart';
import '../../data/models/bus_location_model.dart';
import '../providers/bus_location_provider.dart';
import '../providers/language_provider.dart';
import '../providers/passenger_providers.dart';
import '../providers/routes_provider.dart';
import '../screens/routes/route_detail_screen.dart';

class BusCardPassenger extends ConsumerWidget {
  final InstitutionRouteModel route;

  const BusCardPassenger({
    super.key,
    required this.route,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings      = ref.watch(stringsProvider);
    final isSubscribed = ref.watch(subscribedRoutesProvider).contains(route.id);

    // Escucha en vivo por route.id (Firebase RTDB) con respaldo de PostgreSQL buses_activos
    final rtdbAsync = ref.watch(busLocationStreamProvider(route.id));
    final pgAsync = ref.watch(activeBusesByRouteStreamProvider(route.id));

    final AsyncValue<BusLocationModel?> busLocationAsync = rtdbAsync.whenData((rtdbLoc) {
      if (rtdbLoc != null) return rtdbLoc;
      final pgBuses = pgAsync.valueOrNull;
      if (pgBuses != null && pgBuses.isNotEmpty) {
        final b = pgBuses.first;
        return BusLocationModel(
          lat: b.latitude,
          lng: b.longitude,
          speed: 0.0,
          heading: 0.0,
          updatedAt: DateTime.now().millisecondsSinceEpoch,
          status: BusRouteStatus.onRoute,
        );
      }
      return null;
    });

    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => RouteDetailScreen(route: route),
          ),
        );
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 16),
        decoration: BoxDecoration(
          color:        Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color:      Colors.black.withValues(alpha: 0.05),
              blurRadius: 10,
              offset:     const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Encabezado (Zona y Turno) ──────────────────────────────────
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color:        AppColors.primary.withValues(alpha: 0.05),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(16)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(children: [
                    const Icon(Iconsax.routing, size: 18, color: AppColors.primary),
                    const SizedBox(width: 8),
                    Text(route.zoneLabel,
                        style: const TextStyle(
                            fontSize: 12, fontWeight: FontWeight.bold,
                            color: AppColors.primary)),
                  ]),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color:        _getTurnColor(route.turn).withValues(alpha: 0.10),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(route.turnLabel,
                        style: TextStyle(
                            fontSize: 10, fontWeight: FontWeight.bold,
                            color: _getTurnColor(route.turn))),
                  ),
                ],
              ),
            ),

            // ── Cuerpo ─────────────────────────────────────────────────────
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(route.name,
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.bold,
                          color: AppColors.textPrimary)),
                  const SizedBox(height: 12),

                  Row(children: [
                    _InfoItem(icon: Iconsax.bus,      label: route.busTypeLabel),
                    const SizedBox(width: 16),
                    _InfoItem(icon: Iconsax.clock,
                        label: '${strings.departure} ${route.departureTime}'),
                  ]),
                  const SizedBox(height: 8),
                  _InfoItem(icon: Iconsax.calendar_1,
                      label: '${strings.days} ${route.days}'),
                  const SizedBox(height: 12),

                  // ── BADGE DE ESTADO EN VIVO (RTDB) ──────────────────────
                  _LiveStatusBadge(busLocationAsync: busLocationAsync),

                  const SizedBox(height: 16),
                  const Divider(height: 1, color: AppColors.border),
                  const SizedBox(height: 12),

                  // ── Botones ─────────────────────────────────────────────
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      TextButton(
                        onPressed: () {
                          ref
                              .read(subscribedRoutesProvider.notifier)
                              .toggle(route.id);
                        },
                        style: TextButton.styleFrom(
                          foregroundColor: isSubscribed
                              ? AppColors.success
                              : AppColors.primary,
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 8),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(8),
                            side: BorderSide(
                              color: isSubscribed
                                  ? AppColors.success
                                  : AppColors.primary,
                              width: 1,
                            ),
                          ),
                        ),
                        child: Row(mainAxisSize: MainAxisSize.min, children: [
                          Icon(isSubscribed
                              ? Icons.check_circle
                              : Icons.notifications_none,
                              size: 16),
                          const SizedBox(width: 6),
                          Text(
                              isSubscribed
                                  ? strings.subscribed
                                  : strings.subscribe,
                              style: const TextStyle(
                                  fontSize: 12, fontWeight: FontWeight.bold)),
                        ]),
                      ),
                      Row(children: [
                        Text(strings.viewMore,
                            style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: AppColors.textSecondary)),
                        const SizedBox(width: 4),
                        const Icon(Icons.arrow_forward_ios,
                            size: 12, color: AppColors.textSecondary),
                      ]),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Color _getTurnColor(String turn) {
    switch (turn) {
      case 'manana': return Colors.orange;
      case 'tarde':  return Colors.blue;
      case 'noche':  return Colors.indigo;
      default:       return AppColors.primary;
    }
  }
}

// ── BADGE DE ESTADO EN VIVO ───────────────────────────────────────────────────

class _LiveStatusBadge extends StatelessWidget {
  final AsyncValue<BusLocationModel?> busLocationAsync;

  const _LiveStatusBadge({required this.busLocationAsync});

  @override
  Widget build(BuildContext context) {
    return busLocationAsync.when(
      loading: () => _buildPill(
        color: Colors.grey,
        icon:  Icons.wifi_off_rounded,
        text:  'Conectando...',
        pulse: true,
      ),
      error: (_, __) => _buildPill(
        color: Colors.grey.shade400,
        icon:  Icons.wifi_off_rounded,
        text:  'Sin conexión',
      ),
      data: (loc) {
        if (loc == null) {
          // Nodo no existe → bus no iniciado
          return _buildPill(
            color: const Color(0xFF64748B),
            icon:  Icons.wifi_off_rounded,
            text:  'Unidad en standby (No activa)',
          );
        }

        return switch (loc.status) {
          BusRouteStatus.onRoute => _buildOnRoute(),
          BusRouteStatus.finished => _buildPill(
              color: AppColors.success,
              icon:  Icons.check_circle_outline,
              text:  'Ruta finalizada',
            ),
          BusRouteStatus.idle => _buildPill(
              color: const Color(0xFF64748B),
              icon:  Icons.pause_circle_outline,
              text:  'Unidad en standby (No activa)',
            ),
        };
      },
    );
  }

  Widget _buildOnRoute() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color:        AppColors.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(8),
        border:       Border.all(color: AppColors.primary.withValues(alpha: 0.25)),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        // Punto pulsante verde
        TweenAnimationBuilder<double>(
          tween:    Tween(begin: 0.6, end: 1.0),
          duration: const Duration(milliseconds: 800),
          curve:    Curves.easeInOut,
          builder:  (_, v, child) => Transform.scale(scale: v, child: child),
          child: Container(
            width: 9, height: 9,
            decoration: const BoxDecoration(
              color: AppColors.success, shape: BoxShape.circle,
            ),
          ),
        ),
        const SizedBox(width: 8),
        const Text('🚌  Bus en ruta  —  ',
            style: TextStyle(
                fontSize: 10, fontWeight: FontWeight.w800,
                color: AppColors.textPrimary)),
        const Text('LIVE',
            style: TextStyle(
                fontSize: 10, fontWeight: FontWeight.w900,
                color: AppColors.success)),
        const SizedBox(width: 6),
        const Text('Llegando a paraderos',
            style: TextStyle(
                fontSize: 10, fontWeight: FontWeight.w600,
                color: AppColors.textSecondary)),
      ]),
    );
  }

  Widget _buildPill({
    required Color    color,
    required IconData icon,
    required String   text,
    bool              pulse = false,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color:        const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: 6),
        Text(text,
            style: TextStyle(
                fontSize: 10, fontWeight: FontWeight.w600, color: color)),
      ]),
    );
  }
}

// ── INFO ITEM ─────────────────────────────────────────────────────────────────

class _InfoItem extends StatelessWidget {
  final IconData icon;
  final String   label;

  const _InfoItem({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(icon, size: 14, color: AppColors.textHint),
      const SizedBox(width: 6),
      Text(label,
          style: const TextStyle(
              fontSize: 12, color: AppColors.textSecondary,
              fontWeight: FontWeight.w500)),
    ]);
  }
}
