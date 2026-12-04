// lib/passenger/screens/account/language_screen.dart
// Pantalla para cambiar el idioma (ES / EN) MVP

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';

class LanguageScreen extends ConsumerWidget {
  const LanguageScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final currentLang = ref.watch(languageProvider);
    final user = ref.watch(currentUserProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(strings.languageTitle, style: const TextStyle(color: AppColors.primary)),
        backgroundColor: Colors.white,
        iconTheme: const IconThemeData(color: AppColors.primary),
        elevation: 0,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildLangTile(
            context,
            ref,
            title: strings.langSpanish,
            code: 'es',
            isSelected: currentLang == 'es',
            user: user,
          ),
          const SizedBox(height: 12),
          _buildLangTile(
            context,
            ref,
            title: strings.langEnglish,
            code: 'en',
            isSelected: currentLang == 'en',
            user: user,
          ),
        ],
      ),
    );
  }

  Widget _buildLangTile(BuildContext context, WidgetRef ref, {
    required String title,
    required String code,
    required bool isSelected,
    required dynamic user,
  }) {
    return ListTile(
      onTap: () {
        ref.read(languageProvider.notifier).state = code;
        if (user != null) {
          ref.read(authProvider.notifier).updateUser(user.copyWith(language: code));
        }
      },
      tileColor: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: isSelected ? AppColors.primary : Colors.transparent, width: 1.5),
      ),
      title: Text(
        title,
        style: TextStyle(
          fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
          color: isSelected ? AppColors.primary : AppColors.textPrimary,
        ),
      ),
      trailing: isSelected ? const Icon(Icons.check_circle, color: AppColors.primary) : null,
    );
  }
}
