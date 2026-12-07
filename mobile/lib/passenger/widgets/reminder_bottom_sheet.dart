// lib/passenger/widgets/reminder_bottom_sheet.dart
// Vista flotante para configurar recordatorios por paradero

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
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
      barrierColor: Colors.black.withValues(alpha: 0.45),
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
    const Color primaryBlue = Color(0xFF0C4198);

    return SafeArea(
      top: false,
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          14,
          0,
          14,
          MediaQuery.of(context).viewInsets.bottom + 14,
        ),
        child: Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(26),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.18),
                blurRadius: 24,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFCBD5E1),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(11),
                    decoration: const BoxDecoration(
                      color: Color(0xFFEAF1FB),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.notifications_none_rounded,
                      color: primaryBlue,
                      size: 24,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          strings.reminderTitle,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        const SizedBox(height: 2),
                        const Text(
                          'Recibe una alerta antes de que llegue tu bus.',
                          style: TextStyle(
                            fontSize: 12,
                            color: Color(0xFF64748B),
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: Color(0xFF64748B)),
                    onPressed: () => Navigator.pop(context),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Pill de paradero
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                decoration: BoxDecoration(
                  color: const Color(0xFFEAF1FB),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    const Icon(Iconsax.location5, size: 17, color: primaryBlue),
                    const SizedBox(width: 8),
                    Expanded(
                      child: RichText(
                        text: TextSpan(
                          style: const TextStyle(fontSize: 13.5, color: Color(0xFF334155)),
                          children: [
                            TextSpan(text: '${strings.reminderStop}: '),
                            TextSpan(
                              text: widget.stop.name,
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF0F172A),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // Antelación + pill de minutos
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '${strings.reminderAdvance} $_minutes ${strings.reminderMinutes}',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: primaryBlue,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      '$_minutes min',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              SliderTheme(
                data: SliderTheme.of(context).copyWith(
                  activeTrackColor: primaryBlue,
                  inactiveTrackColor: const Color(0xFFE2E8F0),
                  thumbColor: primaryBlue,
                  overlayColor: primaryBlue.withValues(alpha: 0.14),
                  trackHeight: 4.5,
                ),
                child: Slider(
                  value: _minutes.toDouble(),
                  min: 1,
                  max: 30,
                  divisions: 29,
                  onChanged: (val) {
                    setState(() => _minutes = val.toInt());
                  },
                ),
              ),

              const SizedBox(height: 10),

              // Opciones de alerta en tarjetas redondeadas
              Container(
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: SwitchListTile(
                  secondary: const Icon(Icons.music_note_rounded, color: primaryBlue, size: 20),
                  title: Text(
                    strings.reminderAlertType,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  subtitle: Text(
                    strings.reminderSound,
                    style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                  ),
                  value: _sound,
                  activeThumbColor: Colors.white,
                  activeTrackColor: primaryBlue,
                  onChanged: (val) => setState(() => _sound = val),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
                ),
              ),
              const SizedBox(height: 10),
              Container(
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: SwitchListTile(
                  secondary: const Icon(Icons.vibration_rounded, color: primaryBlue, size: 20),
                  title: Text(
                    strings.reminderVibration,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  value: _vibration,
                  activeThumbColor: Colors.white,
                  activeTrackColor: primaryBlue,
                  onChanged: (val) => setState(() => _vibration = val),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
                ),
              ),

              const SizedBox(height: 18),

              SizedBox(
                height: 50,
                child: ElevatedButton.icon(
                  onPressed: _saveReminder,
                  icon: const Icon(Icons.notifications_none_rounded, size: 20),
                  label: Text(
                    strings.save,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                      letterSpacing: 0.4,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: primaryBlue,
                    foregroundColor: Colors.white,
                    elevation: 2,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(26),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
