// lib/passenger/widgets/stop_timeline_widget.dart
// Timeline visual de los paraderos de la ruta

import 'package:flutter/material.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/institution_route_model.dart';
import '../widgets/reminder_bottom_sheet.dart';

class StopTimelineWidget extends StatelessWidget {
  final List<BusStop> stops;
  final int currentStopIndex;
  final String routeId;

  const StopTimelineWidget({
    super.key,
    required this.stops,
    required this.currentStopIndex,
    this.routeId = 'route_id_placeholder',
  });

  @override
  Widget build(BuildContext context) {
    const Color primaryBlue = Color(0xFF0C4198);

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: primaryBlue.withValues(alpha: 0.05),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: Stack(
          children: [
            Positioned(
              right: -20,
              bottom: -24,
              child: Container(
                width: 110,
                height: 60,
                decoration: const BoxDecoration(
                  color: Color(0xFFEAF1FB),
                  borderRadius: BorderRadius.only(topLeft: Radius.circular(60)),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
              child: Column(
                children: List.generate(stops.length, (index) {
                  final isPast = index < currentStopIndex;
                  final isCurrent = index == currentStopIndex;
                  final isLast = index == stops.length - 1;

                  return IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // Columna del Timeline
                        SizedBox(
                          width: 28,
                          child: Column(
                            children: [
                              Container(
                                width: 16,
                                height: 16,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: isPast
                                      ? primaryBlue.withValues(alpha: 0.35)
                                      : isCurrent
                                          ? primaryBlue
                                          : Colors.white,
                                  border: Border.all(
                                    color: isPast
                                        ? Colors.transparent
                                        : isCurrent
                                            ? primaryBlue
                                            : const Color(0xFFCBD5E1),
                                    width: 2,
                                  ),
                                ),
                                child: isPast
                                    ? const Icon(Icons.check, size: 10, color: Colors.white)
                                    : null,
                              ),
                              if (!isLast)
                                Expanded(
                                  child: Container(
                                    width: 2,
                                    color: isPast
                                        ? primaryBlue.withValues(alpha: 0.3)
                                        : const Color(0xFFE2E8F0),
                                  ),
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),

                        // Contenido del Paradero
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: 18.0),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        stops[index].name,
                                        style: TextStyle(
                                          fontSize: 15,
                                          fontWeight: isCurrent ? FontWeight.w800 : FontWeight.w700,
                                          color: isPast
                                              ? AppColors.textSecondary
                                              : const Color(0xFF0F172A),
                                        ),
                                      ),
                                    ),
                                    if (stops[index].estimatedTime != null)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: isCurrent
                                              ? const Color(0xFFEAF1FB)
                                              : const Color(0xFFF1F5F9),
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Text(
                                          stops[index].estimatedTime!,
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                            color: isCurrent ? primaryBlue : AppColors.textHint,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                                if (stops[index].specification.isNotEmpty) ...[
                                  const SizedBox(height: 3),
                                  Text(
                                    stops[index].specification,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF64748B),
                                    ),
                                  ),
                                ],

                                // Botón de recordatorio (solo si no ha pasado)
                                if (!isPast) ...[
                                  const SizedBox(height: 7),
                                  GestureDetector(
                                    onTap: () {
                                      ReminderBottomSheet.show(context, stops[index], routeId);
                                    },
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          Icons.notifications_active_outlined,
                                          size: 14,
                                          color: primaryBlue.withValues(alpha: 0.85),
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          'Añadir recordatorio',
                                          style: TextStyle(
                                            fontSize: 11.5,
                                            color: primaryBlue.withValues(alpha: 0.9),
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                }),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
