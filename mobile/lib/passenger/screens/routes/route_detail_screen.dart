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
import '../../widgets/stop_timeline_widget.dart';
import '../main_screen.dart';

class RouteDetailScreen extends ConsumerWidget {
  final InstitutionRouteModel route;

  const RouteDetailScreen({super.key, required this.route});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final busProgressAsync = ref.watch(busProgressProvider(route.id));

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          strings.routeDetail,
          style: const TextStyle(
            color: AppColors.primary,
            fontWeight: FontWeight.bold,
            fontSize: 16,
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.primary),
      ),
      body: busProgressAsync.when(
        loading: () => const Center(child: CircularProgressIndicator(color: AppColors.primary)),
        error: (err, stack) => Center(child: Text('Error: $err')),
        data: (progressState) {
          return SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Tarjeta de Progreso
                BusProgressCard(progress: progressState),
                
                const SizedBox(height: 24),
                
                // Botón Vista de Mapa
                GestureDetector(
                  onTap: () {
                    // Setea la ruta seleccionada para el mapa
                    ref.read(selectedRouteForMapProvider.notifier).state = route;
                    // Regresa al main screen
                    Navigator.pop(context);
                    ref.read(passengerNavIndexProvider.notifier).state = 2; // Index del Mapa
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.05),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Iconsax.map_1, color: AppColors.primary, size: 20),
                        const SizedBox(width: 8),
                        Text(
                          strings.mapView,
                          style: const TextStyle(
                            color: AppColors.primary,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                
                const SizedBox(height: 24),

                // Info del Conductor
                ConductorInfoCard(route: route),
                
                const SizedBox(height: 32),

                // Título de Paraderos
                Text(
                  strings.allStops,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                    color: AppColors.textSecondary,
                    letterSpacing: 1.2,
                  ),
                ),
                const SizedBox(height: 16),

                // Timeline de paraderos
                StopTimelineWidget(
                  stops: route.stops,
                  currentStopIndex: progressState.currentStopIndex,
                ),
                
                const SizedBox(height: 40),
              ],
            ),
          );
        },
      ),
    );
  }
}
