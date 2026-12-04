// lib/driver/screens/profile/driver_support_screen.dart
// Pantalla: Soporte Técnico — con sub-pantallas independientes

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/constants/app_colors.dart';
import 'support/faq_screen.dart';
import 'support/contact_screen.dart';
import 'support/tecsbus_driver_screen.dart';

class DriverSupportScreen extends StatelessWidget {
  const DriverSupportScreen({super.key});

  static const _options = [
    _SupportOption(
      icon: Icons.help_outline_rounded,
      label: 'Preguntas frecuentes',
      subtitle: 'Respuestas a dudas comunes',
      color: AppColors.primary,
    ),
    _SupportOption(
      icon: Icons.contacts_outlined,
      label: 'Contacto',
      subtitle: 'Comunicarte con el equipo de soporte',
      color: AppColors.info,
    ),
    _SupportOption(
      icon: Icons.info_outline_rounded,
      label: 'TecsBus Driver',
      subtitle: 'Acerca de la aplicación',
      color: AppColors.success,
    ),
  ];

  void _navigate(BuildContext context, int index) {
    final destinations = [
      const DriverFaqScreen(),
      const ContactScreen(),
      const TecsbusDriverScreen(),
    ];
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => destinations[index]),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.textPrimary, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Soporte Técnico',
          style: GoogleFonts.poppins(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: AppColors.border, height: 1),
        ),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _options.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (ctx, i) {
          final opt = _options[i];
          return _SupportCard(
            option: opt,
            onTap: () => _navigate(context, i),
          );
        },
      ),
    );
  }
}

class _SupportCard extends StatelessWidget {
  final _SupportOption option;
  final VoidCallback onTap;

  const _SupportCard({required this.option, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                color: option.color.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(option.icon, color: option.color, size: 24),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    option.label,
                    style: GoogleFonts.poppins(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    option.subtitle,
                    style: GoogleFonts.poppins(
                      fontSize: 11,
                      color: AppColors.textMuted,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded,
                color: AppColors.textMuted, size: 22),
          ],
        ),
      ),
    );
  }
}

class _SupportOption {
  final IconData icon;
  final String label;
  final String subtitle;
  final Color color;

  const _SupportOption({
    required this.icon,
    required this.label,
    required this.subtitle,
    required this.color,
  });
}
