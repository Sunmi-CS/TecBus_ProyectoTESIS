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
            if (data.stops.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 4),
                child: Row(
                  children: [
                    Container(
                      width: 4,
                      height: 15,
                      decoration: BoxDecoration(
                        color: const Color(0xFF0C4198),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'PARADEROS DE LA RUTA (${data.stops.length})',
                      style: GoogleFonts.poppins(
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                        color: const Color(0xFF0F172A),
                        letterSpacing: 0.4,
                      ),
                    ),
                  ],
                ),
              ),
            Expanded(
              child: _buildTimeline(data),
            ),
          ],
        ),
      ),
      loading: () => Scaffold(
        backgroundColor: AppColors.background,
        body: const Center(child: CircularProgressIndicator(color: Color(0xFF0C4198))),
      ),
      error: (err, stack) => Scaffold(
        backgroundColor: AppColors.background,
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text('Error al cargar la ruta:',
                    style: GoogleFonts.poppins(fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Text(err.toString(),
                    style: GoogleFonts.poppins(color: AppColors.error),
                    textAlign: TextAlign.center),
                const SizedBox(height: 16),
                ElevatedButton(
                    onPressed: () => ref.refresh(driverRouteProvider),
                    child: const Text('REINTENTAR')),
              ],
            ),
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
    const Color primaryBlue = Color(0xFF0C4198);

    return Container(
      margin: const EdgeInsets.fromLTRB(20, 14, 20, 0),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: primaryBlue.withValues(alpha: 0.16), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: primaryBlue.withValues(alpha: 0.06),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'PROGRESO DEL RECORRIDO',
                  style: GoogleFonts.poppins(
                    fontSize: 9.5,
                    color: const Color(0xFF64748B),
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.4,
                  ),
                ),
                const SizedBox(height: 7),
                ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: LinearProgressIndicator(
                    value: data.stops.isEmpty ? 0.0 : completedStops / data.stops.length,
                    minHeight: 8,
                    backgroundColor: const Color(0xFFF1F5F9),
                    valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFF16A34A)),
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '$completedStops / ${data.stops.length} paraderos completados',
                  style: GoogleFonts.poppins(
                    fontSize: 10.5,
                    color: const Color(0xFF475569),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 14),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFFEAF1FB),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              children: [
                Text(
                  data.routeStartTime,
                  style: GoogleFonts.poppins(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: primaryBlue,
                  ),
                ),
                Text(
                  'Salida',
                  style: GoogleFonts.poppins(
                    fontSize: 9,
                    color: const Color(0xFF475569),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
            decoration: BoxDecoration(
              color: const Color(0xFFDCFCE7),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: const Color(0xFF69BD04).withValues(alpha: 0.5)),
            ),
            child: Text(
              'ACTIVA',
              style: GoogleFonts.poppins(
                color: const Color(0xFF15803D),
                fontSize: 9.5,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        ],
      ),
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
      padding: const EdgeInsets.fromLTRB(20, 10, 20, 100),
      itemCount: data.stops.length,
      itemBuilder: (ctx, i) {
        final stop = data.stops[i];
        final isLast = i == data.stops.length - 1;
        return _StopTimelineItem(
            stop: stop, isLast: isLast, delay: Duration(milliseconds: 55 * i));
      },
    );
  }
}

// ── Stop Timeline Item ────────────────────────────────────────────────────────
class _StopTimelineItem extends StatelessWidget {
  final StopModel stop;
  final bool isLast;
  final Duration delay;
  const _StopTimelineItem(
      {required this.stop, required this.isLast, required this.delay});

  @override
  Widget build(BuildContext context) {
    const Color primaryBlue = Color(0xFF0C4198);
    final Color dotColor = stop.isCompleted
        ? const Color(0xFF16A34A)
        : stop.isCurrent
            ? primaryBlue
            : const Color(0xFF94A3B8);

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 38,
            child: Column(
              children: [
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color: stop.isCurrent
                        ? primaryBlue
                        : stop.isCompleted
                            ? const Color(0xFF16A34A)
                            : const Color(0xFFEAF1FB),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: stop.isCurrent || stop.isCompleted
                          ? dotColor
                          : primaryBlue.withValues(alpha: 0.35),
                      width: 1.5,
                    ),
                    boxShadow: stop.isCurrent
                        ? [
                            BoxShadow(
                              color: primaryBlue.withValues(alpha: 0.25),
                              blurRadius: 8,
                            ),
                          ]
                        : null,
                  ),
                  child: Center(
                    child: stop.isCompleted
                        ? const Icon(Icons.check_rounded, color: Colors.white, size: 16)
                        : Text(
                            '${stop.order}',
                            style: GoogleFonts.poppins(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              color: stop.isCurrent ? Colors.white : primaryBlue,
                            ),
                          ),
                  ),
                ),
                if (!isLast)
                  Expanded(
                    child: Container(
                      width: 2.5,
                      margin: const EdgeInsets.symmetric(vertical: 4),
                      decoration: BoxDecoration(
                        color: stop.isCompleted
                            ? const Color(0xFF16A34A).withValues(alpha: 0.45)
                            : const Color(0xFFCBD5E1),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : 10),
              child: Container(
                padding: const EdgeInsets.all(13),
                decoration: BoxDecoration(
                  color: stop.isCurrent ? const Color(0xFFEAF1FB) : Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: stop.isCurrent
                        ? primaryBlue.withValues(alpha: 0.4)
                        : const Color(0xFFE2E8F0),
                    width: stop.isCurrent ? 1.3 : 1,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.025),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            stop.name,
                            style: GoogleFonts.poppins(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: const Color(0xFF0F172A),
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            stop.address,
                            style: GoogleFonts.poppins(
                              fontSize: 10.5,
                              color: const Color(0xFF64748B),
                            ),
                          ),
                          if (stop.isCurrent) ...[
                            const SizedBox(height: 7),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 9, vertical: 3.5),
                              decoration: BoxDecoration(
                                color: primaryBlue,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.directions_bus_rounded,
                                      size: 12, color: Colors.white),
                                  const SizedBox(width: 5),
                                  Text(
                                    'BUS AQUÍ',
                                    style: GoogleFonts.poppins(
                                      color: Colors.white,
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: stop.isCurrent
                                ? Colors.white
                                : const Color(0xFFF1F5F9),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.access_time_rounded,
                                size: 11,
                                color: stop.isCurrent
                                    ? primaryBlue
                                    : const Color(0xFF64748B),
                              ),
                              const SizedBox(width: 4),
                              Text(
                                stop.estimatedArrival,
                                style: GoogleFonts.poppins(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: stop.isCurrent
                                      ? primaryBlue
                                      : const Color(0xFF475569),
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (stop.isCompleted) ...[
                          const SizedBox(height: 6),
                          const Icon(Icons.check_circle_rounded,
                              color: Color(0xFF16A34A), size: 15),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    ).animate().fadeIn(delay: delay).slideX(begin: 0.04);
  }
}
