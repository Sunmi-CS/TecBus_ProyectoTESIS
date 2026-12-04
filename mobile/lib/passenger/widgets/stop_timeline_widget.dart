// lib/passenger/widgets/stop_timeline_widget.dart
// Timeline visual de los paraderos de la ruta

import 'package:flutter/material.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/institution_route_model.dart';



import '../widgets/reminder_bottom_sheet.dart';

class StopTimelineWidget extends StatelessWidget {
  final List<BusStop> stops;
  final int currentStopIndex;

  const StopTimelineWidget({
    super.key,
    required this.stops,
    required this.currentStopIndex,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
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
                  width: 30,
                  child: Column(
                    children: [
                      Container(
                        width: 16,
                        height: 16,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: isPast
                              ? AppColors.primary.withValues(alpha: 0.3)
                              : isCurrent
                                  ? AppColors.primary
                                  : Colors.white,
                          border: Border.all(
                            color: isPast
                                ? Colors.transparent
                                : isCurrent
                                    ? AppColors.primary
                                    : AppColors.border,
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
                            color: isPast ? AppColors.primary.withValues(alpha: 0.3) : AppColors.border,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 16),
                
                // Contenido del Paradero
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 24.0),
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
                                  fontWeight: isCurrent ? FontWeight.bold : FontWeight.w600,
                                  color: isPast ? AppColors.textSecondary : AppColors.textPrimary,
                                ),
                              ),
                            ),
                            if (stops[index].estimatedTime != null)
                              Text(
                                stops[index].estimatedTime!,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: isCurrent ? FontWeight.bold : FontWeight.normal,
                                  color: isCurrent ? AppColors.primary : AppColors.textHint,
                                ),
                              ),
                          ],
                        ),
                        if (stops[index].specification.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            stops[index].specification,
                            style: TextStyle(
                              fontSize: 12,
                              color: AppColors.textHint,
                            ),
                          ),
                        ],
                        
                        // Botón de recordatorio (solo si no ha pasado)
                        if (!isPast) ...[
                          const SizedBox(height: 8),
                          GestureDetector(
                            onTap: () {
                              ReminderBottomSheet.show(context, stops[index], 'route_id_placeholder');
                            },
                            child: Row(
                              children: [
                                Icon(Icons.notifications_active_outlined, size: 14, color: AppColors.primary.withValues(alpha: 0.7)),
                                const SizedBox(width: 4),
                                Text(
                                  'Añadir recordatorio',
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: AppColors.primary.withValues(alpha: 0.8),
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ]
                      ],
                    ),
                  ),
                ),
              ],
            ),
          );
        }),
      ),
    );
  }
}
