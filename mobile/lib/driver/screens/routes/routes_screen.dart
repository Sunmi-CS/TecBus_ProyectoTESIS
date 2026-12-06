// lib/screens/routes/routes_screen.dart
// Gestión de Ruta del Conductor — Mapa + Timeline de paraderos

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/constants/app_colors.dart';
import '../../../data/models/models.dart';
import '../../../shared/widgets/tecsup_header.dart';
import '../notifications/notifications_screen.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../driver/providers/conductor_state_provider.dart';
import '../../../driver/providers/driver_scan_provider.dart';

class RoutesScreen extends ConsumerStatefulWidget {
  const RoutesScreen({super.key});
  @override
  ConsumerState<RoutesScreen> createState() => _RoutesScreenState();
}

class _RoutesScreenState extends ConsumerState<RoutesScreen> {

  @override
  Widget build(BuildContext context) {
    final routeDataAsync = ref.watch(driverRouteProvider);

    return routeDataAsync.when(
      data: (data) => Scaffold(
        backgroundColor: AppColors.background,
        body: Column(
          children: [
            _buildHeader(data),
            _buildRouteBar(data),
            Expanded(
              child: _buildTimeline(data),
            ),
          ],
        ),
      ),
      loading: () => Scaffold(
        backgroundColor: AppColors.background,
        body: const Center(child: CircularProgressIndicator()),
      ),
      error: (err, stack) => Scaffold(
        backgroundColor: AppColors.background,
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text('Error al cargar la ruta:', style: GoogleFonts.poppins(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Text(err.toString(), style: GoogleFonts.poppins(color: AppColors.error), textAlign: TextAlign.center),
              const SizedBox(height: 16),
              ElevatedButton(onPressed: () => ref.refresh(driverRouteProvider), child: const Text('REINTENTAR')),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(DriverRouteData data) {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final busPlate = (conductorState?.busPlaca.isNotEmpty == true)
        ? conductorState!.busPlaca
        : 'Sin bus';
    return TecsupHeader(
      gpsOn: true,
      unreadCount: 0,
      onNotificationTap: () => Navigator.push(context,
        MaterialPageRoute(builder: (_) => const NotificationsScreen())),
      onProfileTap: () {},
      subtitle: 'Mi Ruta Asignada',
      routeName: data.routeName.toUpperCase(),
      badgeLeft: busPlate,
      badgeRight: 'TURNO ${data.routeTurn}',
      routeActive: true,
      showAvatar: false,
    );
  }

  Widget _buildRouteBar(DriverRouteData data) {
    final completedStops = data.stops.where((s) => s.isCompleted).length;
    return Container(
      margin: const EdgeInsets.fromLTRB(20, 14, 20, 0),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white, borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(children: [
        Expanded(child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('PROGRESO', style: GoogleFonts.poppins(
              fontSize: 9, color: AppColors.textMuted, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: data.stops.isEmpty ? 0.0 : completedStops / data.stops.length,
                minHeight: 6,
                backgroundColor: AppColors.border,
                valueColor: const AlwaysStoppedAnimation<Color>(AppColors.success),
              ),
            ),
            const SizedBox(height: 4),
            Text('$completedStops / ${data.stops.length} paraderos',
              style: GoogleFonts.poppins(fontSize: 10, color: AppColors.textMuted)),
          ],
        )),
        const SizedBox(width: 16),
        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text(data.routeStartTime, style: GoogleFonts.poppins(
            fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.primary)),
          Text('Hora de salida', style: GoogleFonts.poppins(
            fontSize: 9, color: AppColors.textMuted)),
        ]),
        const SizedBox(width: 12),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          decoration: BoxDecoration(
            color: AppColors.success, borderRadius: BorderRadius.circular(6)),
          child: Text('ACTIVA', style: GoogleFonts.poppins(
            color: Colors.white, fontSize: 9, fontWeight: FontWeight.w700)),
        ),
      ]),
    );
  }

  Widget _buildTimeline(DriverRouteData data) {
    if (data.stops.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            'Esta ruta aún no tiene paraderos configurados.',
            style: GoogleFonts.poppins(color: AppColors.textMuted, fontSize: 13),
            textAlign: TextAlign.center,
          ),
        ),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 100),
      itemCount: data.stops.length,
      itemBuilder: (ctx, i) {
        final stop = data.stops[i];
        final isLast = i == data.stops.length - 1;
        return _StopTimelineItem(
          stop: stop, isLast: isLast,
          delay: Duration(milliseconds: 60 * i));
      },
    );
  }

}

// ── Stop Timeline Item ────────────────────────────────────────────────────────
class _StopTimelineItem extends StatelessWidget {
  final StopModel stop;
  final bool isLast;
  final Duration delay;
  const _StopTimelineItem({required this.stop, required this.isLast, required this.delay});

  @override
  Widget build(BuildContext context) {
    Color dotColor = stop.isCompleted ? AppColors.success
        : stop.isCurrent ? AppColors.primary : AppColors.border;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 44, child: Column(children: [
            Container(
              width: 32, height: 32,
              decoration: BoxDecoration(
                color: stop.isCurrent ? AppColors.primary
                  : dotColor.withValues(alpha: 0.15),
                shape: BoxShape.circle,
                border: Border.all(color: dotColor, width: 1.5)),
              child: Center(child: stop.isCompleted
                ? const Icon(Icons.check_rounded, color: Colors.white, size: 16)
                : Text('${stop.order}', style: GoogleFonts.poppins(
                    fontSize: 11, fontWeight: FontWeight.w800,
                    color: stop.isCurrent ? Colors.white : dotColor))),
            ),
            if (!isLast) Expanded(child: Container(
              width: 2, margin: const EdgeInsets.symmetric(vertical: 4),
              color: stop.isCompleted
                ? AppColors.success.withValues(alpha: 0.4) : AppColors.border)),
          ])),
          const SizedBox(width: 10),
          Expanded(child: Padding(
            padding: EdgeInsets.only(bottom: isLast ? 0 : 10),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: stop.isCurrent
                  ? AppColors.primary.withValues(alpha: 0.06) : Colors.white,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  color: stop.isCurrent
                    ? AppColors.primary.withValues(alpha: 0.25) : AppColors.border)),
              child: Row(children: [
                Expanded(child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(stop.name, style: GoogleFonts.poppins(
                      fontSize: 13, fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
                    const SizedBox(height: 2),
                    Text(stop.address, style: GoogleFonts.poppins(
                      fontSize: 10, color: AppColors.textMuted)),
                    if (stop.isCurrent) ...[
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: AppColors.primary,
                          borderRadius: BorderRadius.circular(4)),
                        child: Text('🚌 BUS AQUÍ', style: GoogleFonts.poppins(
                          color: Colors.white, fontSize: 9,
                          fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ],
                )),
                Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Row(children: [
                    const Icon(Icons.access_time_rounded, size: 11,
                      color: AppColors.textMuted),
                    const SizedBox(width: 3),
                    Text(stop.estimatedArrival, style: GoogleFonts.poppins(
                      fontSize: 11, fontWeight: FontWeight.w700,
                      color: AppColors.textSecondary)),
                  ]),
                  if (stop.isCompleted) ...[
                    const SizedBox(height: 4),
                    const Icon(Icons.check_circle_rounded,
                      color: AppColors.success, size: 14),
                  ],
                ]),
              ]),
            ),
          )),
        ],
      ),
    ).animate().fadeIn(delay: delay).slideX(begin: 0.05);
  }
}

