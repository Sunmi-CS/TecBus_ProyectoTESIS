// lib/passenger/providers/language_provider.dart
// Provider para idioma de la app (ES/EN) — MVP sin .arb

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/l10n/app_strings.dart';

/// Provider del idioma actual ('es' o 'en')
final languageProvider = StateProvider<String>((ref) => 'es');

/// Provider de strings localizados (se recalcula al cambiar idioma)
final stringsProvider = Provider<AppStrings>((ref) {
  final lang = ref.watch(languageProvider);
  return AppStrings(isEs: lang == 'es');
});
