// lib/core/constants/app_colors.dart
// Paleta de colores principal de Top On

import 'package:flutter/material.dart';

class AppColors {
  AppColors._();

  // === PRIMARIOS ===
  static const Color primary      = Color(0xFF0B1A3D); // Azul Top On (Navy)
  static const Color primaryLight = Color(0xFF1D2B53); // Navy medio
  static const Color primaryDark  = Color(0xFF060E21); // Navy muy oscuro

  // === ACENTO ===
  static const Color limeAccent   = Color(0xFFDEFF9A); // Verde Lima activo
  static const Color limeLight    = Color(0xFFEDFFBD); // Lima claro
  static const Color limeDark     = Color(0xFFB8E053); // Lima oscuro

  // === FONDOS ===
  static const Color background   = Color(0xFFF5F7FA); // Fondo gris muy claro
  static const Color surface      = Color(0xFF0B1A3D); // Azul marino (headers)
  static const Color surfaceCard  = Color(0xFFFFFFFF); // Tarjetas blancas
  static const Color surfaceElevated = Color(0xFFFFFFFF);

  // === ESTADO (Bus turnos) ===
  static const Color success      = Color(0xFF2E7D32); // Verde Campus
  static const Color successLight = Color(0xFF4CAF50); // Verde claro
  static const Color warning      = Color(0xFFF57C00); // Naranja Turno tarde
  static const Color warningLight = Color(0xFFFFA726); // Naranja claro
  static const Color error        = Color(0xFFC62828); // Rojo error/noche
  static const Color errorLight   = Color(0xFFEF5350); // Rojo claro
  static const Color info         = Color(0xFF1565C0); // Azul info

  // === BUS BADGES ===
  static const Color busGreen     = Color(0xFF2E7D32); // "Bus al Campus"
  static const Color busTurnMorn  = Color(0xFF2E7D32); // Turno MAÑANA
  static const Color busTurnAfter = Color(0xFFF57C00); // Turno TARDE
  static const Color busTurnNight = Color(0xFFC62828); // Turno NOCHE

  // === TEXTO ===
  static const Color textPrimary   = Color(0xFF0B1A3D); // Texto principal navy
  static const Color textSecondary = Color(0xFF475569); // Gris oscuro
  static const Color textMuted     = Color(0xFF94A3B8); // Gris claro
  static const Color textHint      = Color(0xFFCBD5E1); // Placeholder

  // === BORDES ===
  static const Color border        = Color(0xFFE2E8F0);
  static const Color borderDark    = Color(0xFFCBD5E1);

  // === ESTADO SISTEMA ===
  static const Color systemOk      = Color(0xFF2E7D32);
  static const Color systemFail    = Color(0xFFA13219);

  // === GRADIENTES ===
  static const LinearGradient primaryGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF0B1A3D), Color(0xFF1A3167)],
  );

  static const LinearGradient headerGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFF0B1A3D), Color(0xFF0F2347)],
  );

  static const LinearGradient limeGradient = LinearGradient(
    colors: [Color(0xFFDEFF9A), Color(0xFFB8E053)],
  );

  // Mantener compatibilidad con código existente
  static const Color accent        = Color(0xFF00D4FF);
  static const Color accentGlow    = Color(0x3300D4FF);
  static const Color primaryGlow   = Color(0x330B1A3D);
  static const Color bgDark        = Color(0xFF0F172A);

  static const LinearGradient backgroundGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFFF5F7FA), Color(0xFFEEF2F7)],
  );

  static const LinearGradient cardGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFFFFFFFF), Color(0xFFF8FAFC)],
  );

  static const LinearGradient successGradient = LinearGradient(
    colors: [Color(0xFF2E7D32), Color(0xFF1B5E20)],
  );

  static const LinearGradient dangerGradient = LinearGradient(
    colors: [Color(0xFFC62828), Color(0xFFB71C1C)],
  );

  static const LinearGradient warningGradient = LinearGradient(
    colors: [Color(0xFFF57C00), Color(0xFFE65100)],
  );
}