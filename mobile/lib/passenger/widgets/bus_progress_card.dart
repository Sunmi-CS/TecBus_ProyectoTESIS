// lib/passenger/widgets/bus_progress_card.dart
// Tarjeta que muestra el progreso del bus en tiempo real

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/institution_route_model.dart';



import '../providers/language_provider.dart';

class BusProgressCard extends ConsumerWidget {
  final BusProgressState progress;

  const BusProgressCard({super.key, required this.progress});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final isFinished = progress.status == 'FINALIZADO';

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.primary,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: AppColors.primary.withValues(alpha: 0.3),
            blurRadius: 15,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                strings.busGoingTo,
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.8),
                  fontSize: 13,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: isFinished ? Colors.white24 : AppColors.limeAccent.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isFinished ? Colors.transparent : AppColors.limeAccent,
                  ),
                ),
                child: Text(
                  progress.status,
                  style: TextStyle(
                    color: isFinished ? Colors.white : AppColors.limeAccent,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            progress.nextStopName,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 24),
          
          // Barra de progreso
          Row(
            children: [
              Text(
                strings.progressLabel,
                style: const TextStyle(color: Colors.white70, fontSize: 11),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: progress.progressPercent,
                    backgroundColor: Colors.white24,
                    color: AppColors.limeAccent,
                    minHeight: 6,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Text(
                '${(progress.progressPercent * 100).toInt()}%',
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          Row(
            children: [
              const Icon(Iconsax.location, color: AppColors.limeAccent, size: 16),
              const SizedBox(width: 6),
              Text(
                '${progress.completedStops} ${strings.stopsLabel}',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
              const SizedBox(width: 16),
              const Icon(Iconsax.routing, color: AppColors.limeAccent, size: 16),
              const SizedBox(width: 6),
              Text(
                '${strings.remainingLabel} ${progress.remainingStops} ${strings.stopsRemaining}',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
