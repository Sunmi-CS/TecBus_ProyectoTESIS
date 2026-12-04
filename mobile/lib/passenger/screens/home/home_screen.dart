// lib/passenger/screens/home/home_screen.dart
// Pantalla de Inicio del Usuario

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:iconsax/iconsax.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/notifications_provider.dart';
import '../../providers/routes_provider.dart';
import '../../widgets/bus_card_passenger.dart';
import '../../widgets/zone_filter_chip.dart';
import 'notifications_screen.dart';

// ── Colores del encabezado institucional ────────────────────────────────────
const Color _kHeaderTop    = Color(0xFF093657); // franja superior (logo)
const Color _kHeaderBottom = Color(0xFF012A48); // franja inferior (rutas)

class PassengerHomeScreen extends ConsumerWidget {
  const PassengerHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings       = ref.watch(stringsProvider);
    final user          = ref.watch(currentUserProvider);
    final unreadNotifs  = ref.watch(unreadCountProvider);
    final currentTurnRoutes = ref.watch(currentTurnRoutesProvider);
    final turnLabel     = ref.watch(currentTurnLabelProvider);
    final zoneFilter    = ref.watch(zoneFilterProvider);

    String turnHeader = '';
    if (turnLabel == 'manana')       turnHeader = strings.morningRoutes;
    else if (turnLabel == 'tarde')   turnHeader = strings.afternoonRoutes;
    else                             turnHeader = strings.nightRoutes;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [


          // ══ ENCABEZADO ════════════════════════════════════════════════════
          // Un solo bloque con esquinas redondeadas abajo
          ClipRRect(
            borderRadius: const BorderRadius.only(
              bottomLeft:  Radius.circular(22),
              bottomRight: Radius.circular(22),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [

                // ── FRANJA SUPERIOR: Logo + TECNOLOGÍA CON SENTIDO + botones ──
                // ── FRANJA SUPERIOR: Logo + botones ──
                Container(
                  color: _kHeaderTop,
                  child: SafeArea(
                    bottom: false,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 22, vertical: 14),
                      child: Row(
                        children: [
                          // Logo Tecsup (colores originales)
                          SvgPicture.asset(
                            'assets/images/logo-tecsup-complet.svg',
                            height: 34,
                          ),

                          const Spacer(),

                          // Botón T (perfil)
                          _HeaderBtn(
                            onTap: () {},
                            child: const Text(
                              'T',
                              style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                                fontSize: 15,
                              ),
                            ),
                          ),

                          const SizedBox(width: 10),

                          // Botón notificaciones
                          Stack(
                            clipBehavior: Clip.none,
                            children: [
                              _HeaderBtn(
                                onTap: () => Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (_) => const NotificationsScreen(),
                                  ),
                                ),
                                child: const Icon(
                                  Iconsax.notification,
                                  color: Colors.white,
                                  size: 17,
                                ),
                              ),
                              if (unreadNotifs > 0)
                                Positioned(
                                  top: -3, right: -3,
                                  child: Container(
                                    width: 15, height: 15,
                                    decoration: const BoxDecoration(
                                      color: Color(0xFFE53935),
                                      shape: BoxShape.circle,
                                    ),
                                    child: Center(
                                      child: Text(
                                        unreadNotifs > 9 ? '9+' : '$unreadNotifs',
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 8,
                                          fontWeight: FontWeight.w900,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                // ── FRANJA INFERIOR: Saludo + Título + Buscador ──────────────
                Container(
                  color: _kHeaderBottom,
                  width: double.infinity,
                  padding: const EdgeInsets.fromLTRB(18, 14, 18, 20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // "Hola, Sunmi"
                      Text(
                        'Hola, ${user?.firstName ?? 'Pasajero'}',
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 13,
                          fontWeight: FontWeight.w400,
                        ),
                      ),
                      const SizedBox(height: 3),

                      // RUTAS INSTITUCIONALES (negrita, grande)
                      const Text(
                        'RUTAS INSTITUCIONALES',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.2,
                          height: 1.2,
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Buscador — fondo blanco como en el mockup
                      TextField(
                        onChanged: (val) =>
                            ref.read(searchQueryProvider.notifier).state = val,
                        style: const TextStyle(
                          color: Color(0xFF1A2B3C),
                          fontSize: 14,
                        ),
                        decoration: InputDecoration(
                          hintText: 'Buscador',
                          hintStyle: const TextStyle(
                            color: Color(0xFF9EB3C2),
                            fontSize: 14,
                          ),
                          prefixIcon: const Icon(
                            Icons.search_rounded,
                            color: Color(0xFF9EB3C2),
                            size: 20,
                          ),
                          filled: true,
                          fillColor: Colors.white,
                          contentPadding:
                              const EdgeInsets.symmetric(vertical: 13),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: Color(0xFF4A90D9),
                              width: 1.5,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // ══ CONTENIDO SCROLLEABLE ══════════════════════════════════════════
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(18, 20, 18, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Etiqueta de turno
                  Text(
                    turnHeader,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textSecondary,
                      letterSpacing: 1.2,
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Filtros de zona
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        ZoneFilterChip(
                          label: strings.filterAll,
                          isSelected: zoneFilter == null,
                          onTap: () =>
                              ref.read(zoneFilterProvider.notifier).state = null,
                        ),
                        ZoneFilterChip(
                          label: strings.filterNorth,
                          isSelected: zoneFilter == 'norte',
                          onTap: () =>
                              ref.read(zoneFilterProvider.notifier).state = 'norte',
                        ),
                        ZoneFilterChip(
                          label: strings.filterSouth,
                          isSelected: zoneFilter == 'sur',
                          onTap: () =>
                              ref.read(zoneFilterProvider.notifier).state = 'sur',
                        ),
                        ZoneFilterChip(
                          label: strings.filterEast,
                          isSelected: zoneFilter == 'este',
                          onTap: () =>
                              ref.read(zoneFilterProvider.notifier).state = 'este',
                        ),
                        ZoneFilterChip(
                          label: strings.filterWest,
                          isSelected: zoneFilter == 'oeste',
                          onTap: () =>
                              ref.read(zoneFilterProvider.notifier).state = 'oeste',
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  // Lista de rutas
                  if (currentTurnRoutes.isEmpty)
                    Center(
                      child: Padding(
                        padding: const EdgeInsets.all(32.0),
                        child: Column(
                          children: [
                            Icon(Iconsax.bus,
                                size: 64, color: AppColors.border),
                            const SizedBox(height: 16),
                            Text(
                              strings.noBusesAvailable,
                              style: const TextStyle(
                                  color: AppColors.textSecondary),
                            ),
                          ],
                        ),
                      ),
                    )
                  else

                    ...currentTurnRoutes
                        .map((route) => BusCardPassenger(route: route)),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── Botón circular del encabezado ────────────────────────────────────────────
class _HeaderBtn extends StatelessWidget {
  final Widget child;
  final VoidCallback? onTap;

  const _HeaderBtn({required this.child, this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.14),
          shape: BoxShape.circle,
          border: Border.all(
            color: Colors.white.withValues(alpha: 0.28),
            width: 1.2,
          ),
        ),
        child: Center(child: child),
      ),
    );
  }
}