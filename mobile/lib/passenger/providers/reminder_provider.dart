// lib/passenger/providers/reminder_provider.dart
// Provider para recordatorios configurados por el usuario en sus rutas

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/institution_route_model.dart';




class RemindersNotifier extends StateNotifier<Map<String, ReminderConfig>> {
  RemindersNotifier() : super({});

  /// Guardar o actualizar recordatorio para una ruta
  void setReminder(String routeId, ReminderConfig config) {
    state = {...state, routeId: config};
  }

  /// Eliminar recordatorio
  void removeReminder(String routeId) {
    final updated = {...state};
    updated.remove(routeId);
    state = updated;
  }

  /// Verificar si existe un recordatorio para una ruta
  bool hasReminder(String routeId) => state.containsKey(routeId);

  /// Obtener configuración de recordatorio
  ReminderConfig? getReminder(String routeId) => state[routeId];
}

final remindersProvider =
    StateNotifierProvider<RemindersNotifier, Map<String, ReminderConfig>>((ref) {
  return RemindersNotifier();
});
