// lib/passenger/screens/routes/route_detail_screen.dart
// Pantalla de Detalle de Ruta Institucional

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import '../../../core/constants/app_colors.dart';
import '../../../data/models/institution_route_model.dart';
import '../../providers/language_provider.dart';
import '../../providers/bus_progress_provider.dart';
import '../../providers/routes_provider.dart';
import '../../widgets/bus_progress_card.dart';
import '../../widgets/conductor_info_card.dart';
import '../../widgets/reminder_bottom_sheet.dart';
import '../../widgets/stop_timeline_widget.dart';
import '../main_screen.dart';

class RouteDetailScreen extends ConsumerWidget {
  final InstitutionRouteModel route;

  const RouteDetailScreen({super.key, required this.route});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final busProgressAsync = ref.watch(busProgressProvider(route.id));
    const Color primaryBlue = Color(0xFF0C4198);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          strings.routeDetail,
          style: const TextStyle(
            color: Color(0xFF0F172A),
            fontWeight: FontWeight.w800,
            fontSize: 16,
            letterSpacing: 0.4,
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: Color(0xFF0F172A)),
      ),
      body: busProgressAsync.when(
        loading: () => const Center(child: CircularProgressIndicator(color: primaryBlue)),
        error: (err, stack) => Center(child: Text('Error: $err')),
        data: (progressState) {
          final hasStops = route.stops.isNotEmpty;
          final targetIndex = hasStops
              ? progressState.currentStopIndex.clamp(0, route.stops.length - 1)
              : 0;

          return Stack(
            children: [
              SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(20, 18, 20, hasStops ? 96 : 32),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Tarjeta de Progreso
                    BusProgressCard(progress: progressState),

                    const SizedBox(height: 16),

                    // Botón Vista de Mapa
                    GestureDetector(
                      onTap: () {
                        ref.read(selectedRouteForMapProvider.notifier).state = route;
                        Navigator.pop(context);
                        ref.read(passengerNavIndexProvider.notifier).state = 2;
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
                        decoration: BoxDecoration(
                          color: const Color(0xFFEAF1FB),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: primaryBlue.withValues(alpha: 0.25)),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Iconsax.map_1, color: primaryBlue, size: 19),
                            const SizedBox(width: 8),
                            Text(
                              strings.mapView,
                              style: const TextStyle(
                                color: primaryBlue,
                                fontWeight: FontWeight.w800,
                                fontSize: 13,
                                letterSpacing: 0.4,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),

                    const SizedBox(height: 16),

                    // Info del Conductor
                    ConductorInfoCard(route: route),

                    const SizedBox(height: 24),

                    // Título de Paraderos
                    Row(
                      children: [
                        const Icon(Iconsax.people, size: 17, color: Color(0xFF475569)),
                        const SizedBox(width: 8),
                        Text(
                          strings.allStops,
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF334155),
                            letterSpacing: 0.9,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    // Timeline de paraderos
                    StopTimelineWidget(
                      stops: route.stops,
                      currentStopIndex: progressState.currentStopIndex,
                      routeId: route.id,
                    ),
                  ],
                ),
              ),

              // Botón flotante inferior: Configurar recordatorio
              if (hasStops)
                Positioned(
                  left: 20,
                  right: 20,
                  bottom: 18,
                  child: ElevatedButton(
                    onPressed: () {
                      ReminderBottomSheet.show(
                        context,
                        route.stops[targetIndex],
                        route.id,
                      );
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: primaryBlue,
                      foregroundColor: Colors.white,
                      elevation: 6,
                      shadowColor: primaryBlue.withValues(alpha: 0.35),
                      padding: const EdgeInsets.symmetric(vertical: 15, horizontal: 20),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(28),
                      ),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.notifications_active_outlined, size: 20),
                        SizedBox(width: 10),
                        Text(
                          'CONFIGURAR RECORDATORIO',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.6,
                          ),
                        ),
                        SizedBox(width: 8),
                        Icon(Icons.chevron_right_rounded, size: 20),
                      ],
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
