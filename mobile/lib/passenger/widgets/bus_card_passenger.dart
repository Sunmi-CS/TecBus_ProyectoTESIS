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

class _TurnPalette {
  final Color primary;
  final Color dark;
  final Color softBg;
  final Color badgeText;

  const _TurnPalette({
    required this.primary,
    required this.dark,
    required this.softBg,
    required this.badgeText,
  });
}

class BusCardPassenger extends ConsumerWidget {
  final InstitutionRouteModel route;

  const BusCardPassenger({
    super.key,
    required this.route,
  });

  _TurnPalette _getTurnPalette(String turn) {
    switch (turn.toLowerCase()) {
      case 'noche':
        // Azul clarito
        return const _TurnPalette(
          primary: Color(0xFF38BDF8),
          dark: Color(0xFF0284C7),
          softBg: Color(0xFFE0F2FE),
          badgeText: Color(0xFF0369A1),
        );
      case 'tarde':
        // Amarillo mostaza vivo
        return const _TurnPalette(
          primary: Color(0xFFEAB308),
          dark: Color(0xFFCA8A04),
          softBg: Color(0xFFFEF3C7),
          badgeText: Color(0xFFA16207),
        );
      case 'manana':
      case 'dia':
      default:
        // Verde (Día / Mañana)
        return const _TurnPalette(
          primary: Color(0xFF22C55E),
          dark: Color(0xFF16A34A),
          softBg: Color(0xFFDCFCE7),
          badgeText: Color(0xFF15803D),
        );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings      = ref.watch(stringsProvider);
    final isSubscribed = ref.watch(subscribedRoutesProvider).contains(route.id);
    final palette      = _getTurnPalette(route.turn);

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

    const Color cardBlue = Color(0xFF1D4ED8);
    const Color cardBlueLight = Color(0xFF3B82F6);
    const Color cardBlueSoft = Color(0xFFEFF6FF);
    const Color cardBlueText = Color(0xFF1E40AF);
    const Color subscribedGreen = Color(0xFF69BD04);

    final Color ctaColor = isSubscribed ? subscribedGreen : cardBlue;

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
          color: Colors.white,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: cardBlueLight.withValues(alpha: 0.28), width: 1.2),
          boxShadow: [
            BoxShadow(
              color: cardBlue.withValues(alpha: 0.08),
              blurRadius: 16,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(22),
          child: Stack(
            children: [
              // Detalle decorativo inferior derecho en azul uniforme
              Positioned(
                right: -18,
                bottom: -22,
                child: Container(
                  width: 110,
                  height: 60,
                  decoration: BoxDecoration(
                    color: cardBlueSoft,
                    borderRadius: const BorderRadius.only(
                      topLeft: Radius.circular(60),
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // ── Encabezado (Pill Zona Azul + Pill Turno con su color) ───
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Flexible(
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                            decoration: BoxDecoration(
                              color: cardBlueSoft,
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.directions_bus_rounded, size: 16, color: cardBlue),
                                Container(
                                  width: 1,
                                  height: 14,
                                  margin: const EdgeInsets.symmetric(horizontal: 8),
                                  color: cardBlue.withValues(alpha: 0.28),
                                ),
                                Flexible(
                                  child: Text(
                                    route.zoneLabel.toUpperCase(),
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w800,
                                      color: cardBlueText,
                                      letterSpacing: 0.3,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: palette.softBg,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: palette.primary.withValues(alpha: 0.45)),
                          ),
                          child: Text(
                            route.turnLabel.toUpperCase(),
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              color: palette.badgeText,
                              letterSpacing: 0.4,
                            ),
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 14),

                    // ── Nombre de Ruta ──────────────────────────────────────────
                    Text(
                      route.name.toUpperCase(),
                      style: const TextStyle(
                        fontSize: 16.5,
                        fontWeight: FontWeight.w900,
                        color: Color(0xFF0F172A),
                        letterSpacing: 0.2,
                        height: 1.25,
                      ),
                    ),

                    const SizedBox(height: 12),

                    // ── Fila: Tipo de Bus (Azul) | Hora de Salida (Color turno) ──
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 10,
                      runSpacing: 8,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(5),
                              decoration: const BoxDecoration(
                                color: cardBlueSoft,
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(Icons.directions_bus_filled_rounded,
                                  size: 13, color: cardBlue),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              route.busTypeLabel,
                              style: const TextStyle(
                                fontSize: 13,
                                color: Color(0xFF334155),
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                        Container(
                          width: 1,
                          height: 16,
                          color: const Color(0xFFCBD5E1),
                        ),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Iconsax.clock, size: 15, color: Color(0xFF64748B)),
                            const SizedBox(width: 5),
                            Text(
                              strings.departure,
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: Color(0xFF475569),
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                              decoration: BoxDecoration(
                                color: palette.softBg,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Text(
                                route.departureTime,
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w800,
                                  color: palette.badgeText,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),

                    const SizedBox(height: 9),

                    // ── Días de operación ───────────────────────────────────────
                    _InfoItem(
                      icon: Iconsax.calendar_1,
                      label: '${strings.days} ${route.days}',
                    ),

                    const SizedBox(height: 14),

                    // ── BADGE DE ESTADO EN VIVO (RTDB) ──────────────────────────
                    _LiveStatusBadge(busLocationAsync: busLocationAsync),

                    const SizedBox(height: 14),

                    // ── Botones inferiores (SUSCRIBIRSE / Ver más) ──────────────
                    Row(
                      children: [
                        Expanded(
                          flex: 6,
                          child: ElevatedButton(
                            onPressed: () {
                              ref
                                  .read(subscribedRoutesProvider.notifier)
                                  .toggle(route.id);
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: ctaColor,
                              foregroundColor: Colors.white,
                              elevation: 2,
                              shadowColor: ctaColor.withValues(alpha: 0.35),
                              padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(24),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  isSubscribed
                                      ? Icons.notifications_active_rounded
                                      : Icons.notifications_none_rounded,
                                  size: 18,
                                ),
                                const SizedBox(width: 7),
                                Flexible(
                                  child: Text(
                                    (isSubscribed ? strings.subscribed : strings.subscribe)
                                        .toUpperCase(),
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 0.4,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          flex: 4,
                          child: OutlinedButton(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => RouteDetailScreen(route: route),
                                ),
                              );
                            },
                            style: OutlinedButton.styleFrom(
                              foregroundColor: cardBlue,
                              backgroundColor: Colors.white.withValues(alpha: 0.92),
                              side: BorderSide(color: cardBlue.withValues(alpha: 0.55), width: 1.2),
                              padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 12),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(24),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Flexible(
                                  child: Text(
                                    strings.viewMore,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      color: cardBlueText,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 4),
                                const Icon(Icons.chevron_right_rounded, size: 17, color: cardBlue),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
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
        color: Colors.grey.shade500,
        icon:  Icons.wifi_off_rounded,
        text:  'Sin conexión',
      ),
      data: (loc) {
        if (loc == null) {
          return _buildPill(
            color: const Color(0xFF64748B),
            icon:  Icons.pause_circle_outline_rounded,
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
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color:        const Color(0xFFECFDF5),
        borderRadius: BorderRadius.circular(14),
        border:       Border.all(color: const Color(0xFFA7F3D0)),
      ),
      child: Row(children: [
        TweenAnimationBuilder<double>(
          tween:    Tween(begin: 0.65, end: 1.0),
          duration: const Duration(milliseconds: 800),
          curve:    Curves.easeInOut,
          builder:  (_, v, child) => Transform.scale(scale: v, child: child),
          child: Container(
            width: 9, height: 9,
            decoration: const BoxDecoration(
              color: Color(0xFF16A34A), shape: BoxShape.circle,
            ),
          ),
        ),
        const SizedBox(width: 8),
        const Icon(Icons.directions_bus_rounded, size: 15, color: Color(0xFF15803D)),
        const SizedBox(width: 6),
        const Text('Bus en ruta',
            style: TextStyle(
                fontSize: 11.5, fontWeight: FontWeight.w800,
                color: Color(0xFF0F172A))),
        Container(
          width: 1,
          height: 12,
          margin: const EdgeInsets.symmetric(horizontal: 8),
          color: const Color(0xFFCBD5E1),
        ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
          decoration: BoxDecoration(
            color: const Color(0xFFDCFCE7),
            borderRadius: BorderRadius.circular(8),
          ),
          child: const Text('LIVE',
              style: TextStyle(
                  fontSize: 10, fontWeight: FontWeight.w900,
                  color: Color(0xFF16A34A))),
        ),
        const SizedBox(width: 6),
        const Expanded(
          child: Text('Llegando a paraderos',
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: 11, fontWeight: FontWeight.w600,
                  color: Color(0xFF475569))),
        ),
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
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color:        const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: 15, color: color),
        const SizedBox(width: 7),
        Flexible(
          child: Text(text,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: 11, fontWeight: FontWeight.w600, color: color)),
        ),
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
      Icon(icon, size: 15, color: const Color(0xFF64748B)),
      const SizedBox(width: 6),
      Flexible(
        child: Text(label,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
                fontSize: 12.5, color: Color(0xFF475569),
                fontWeight: FontWeight.w500)),
      ),
    ]);
  }
}
