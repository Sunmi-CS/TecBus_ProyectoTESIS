// lib/passenger/screens/account/privacy_screen.dart
// Pantalla de Políticas de Privacidad y Seguridad

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/language_provider.dart';

class PrivacyScreen extends ConsumerWidget {
  const PrivacyScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        title: Text(strings.privacyTitle, style: const TextStyle(color: AppColors.primary)),
        backgroundColor: Colors.white,
        iconTheme: const IconThemeData(color: AppColors.primary),
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              strings.privacyTerms,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 16),
            const Text(
              'Al utilizar la aplicación TecBus, el usuario acepta que sus datos de ubicación y uso serán almacenados de forma segura con el fin de mejorar el servicio de transporte institucional.\n\n'
              'La información recopilada es estrictamente de uso interno por TECSUP y no será compartida con terceros sin consentimiento previo.',
              style: TextStyle(fontSize: 14, color: AppColors.textSecondary, height: 1.5),
            ),
            const SizedBox(height: 24),
            Text(
              strings.privacyChanges,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 16),
            const Text(
              'Nos reservamos el derecho de modificar estos términos en cualquier momento. Se notificará a los usuarios a través de la aplicación en caso de cambios sustanciales.',
              style: TextStyle(fontSize: 14, color: AppColors.textSecondary, height: 1.5),
            ),
            const SizedBox(height: 48),
            const Center(
              child: Text(
                '© 2026 TecBus · Políticas de Seguridad y Privacidad de Datos',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: AppColors.textHint),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
