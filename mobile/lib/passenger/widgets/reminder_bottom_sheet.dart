// lib/passenger/widgets/reminder_bottom_sheet.dart
// Bottom sheet para configurar recordatorios por paradero

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/institution_route_model.dart';



import '../providers/language_provider.dart';
import '../providers/reminder_provider.dart';

class ReminderBottomSheet extends ConsumerStatefulWidget {
  final BusStop stop;
  final String routeId;

  const ReminderBottomSheet({super.key, required this.stop, required this.routeId});

  static void show(BuildContext context, BusStop stop, String routeId) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => ReminderBottomSheet(stop: stop, routeId: routeId),
    );
  }

  @override
  ConsumerState<ReminderBottomSheet> createState() => _ReminderBottomSheetState();
}

class _ReminderBottomSheetState extends ConsumerState<ReminderBottomSheet> {
  int _minutes = 5;
  bool _sound = true;
  bool _vibration = true;

  @override
  void initState() {
    super.initState();
    // Cargar configuración existente si la hay
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final existing = ref.read(remindersProvider)[widget.routeId];
      if (existing != null && existing.stopCode == widget.stop.code) {
        setState(() {
          _minutes = existing.minutesBefore;
          _sound = existing.soundEnabled;
          _vibration = existing.vibrationEnabled;
        });
      }
    });
  }

  void _saveReminder() {
    final config = ReminderConfig(
      routeId: widget.routeId,
      stopCode: widget.stop.code,
      stopName: widget.stop.name,
      soundEnabled: _sound,
      vibrationEnabled: _vibration,
      minutesBefore: _minutes,
    );
    ref.read(remindersProvider.notifier).setReminder(widget.routeId, config);
    Navigator.pop(context);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Recordatorio configurado para ${widget.stop.name}'),
        backgroundColor: AppColors.success,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final strings = ref.watch(stringsProvider);

    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: EdgeInsets.only(
        top: 24,
        left: 24,
        right: 24,
        bottom: MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                strings.reminderTitle,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: AppColors.textPrimary,
                ),
              ),
              IconButton(
                icon: const Icon(Icons.close),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          Text(
            '${strings.reminderStop}: ${widget.stop.name}',
            style: const TextStyle(
              fontSize: 14,
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 24),
          
          // Slider de minutos
          Text(
            '${strings.reminderAdvance} $_minutes ${strings.reminderMinutes}',
            style: const TextStyle(fontWeight: FontWeight.bold),
          ),
          Slider(
            value: _minutes.toDouble(),
            min: 1,
            max: 30,
            divisions: 29,
            activeColor: AppColors.primary,
            onChanged: (val) {
              setState(() => _minutes = val.toInt());
            },
          ),
          
          const SizedBox(height: 16),
          
          // Opciones de alerta
          Text(
            strings.reminderAlertType,
            style: const TextStyle(fontWeight: FontWeight.bold),
          ),
          SwitchListTile(
            title: Text(strings.reminderSound),
            value: _sound,
            activeThumbColor: AppColors.primary,
            onChanged: (val) => setState(() => _sound = val),
            contentPadding: EdgeInsets.zero,
          ),
          SwitchListTile(
            title: Text(strings.reminderVibration),
            value: _vibration,
            activeThumbColor: AppColors.primary,
            onChanged: (val) => setState(() => _vibration = val),
            contentPadding: EdgeInsets.zero,
          ),
          
          const SizedBox(height: 24),
          
          SizedBox(
            height: 50,
            child: ElevatedButton(
              onPressed: _saveReminder,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: Text(
                strings.save,
                style: const TextStyle(
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                  letterSpacing: 1,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
