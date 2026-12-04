// lib/routes/app_routes.dart
// Definición centralizada de todas las rutas de TecBus

import 'package:flutter/material.dart';
import '../auth/screens/splash_screen.dart';
import '../auth/screens/welcome_screen.dart';
import '../auth/screens/onboarding_screen.dart';
import '../auth/screens/login_screen.dart';
import '../driver/screens/main_screen.dart' as driver;
import '../passenger/screens/main_screen.dart';

class AppRoutes {
  // ─── Rutas compartidas (auth) ───────────────────────────────────────────────
  static const String splash      = '/';
  static const String welcome     = '/welcome';
  static const String onboarding  = '/onboarding';
  static const String login       = '/login';

  // ─── Rutas del conductor ────────────────────────────────────────────────────
  static const String driverMain  = '/driver/main';

  // ─── Rutas del usuario ──────────────────────────────────────────────────────
  static const String passengerMain    = '/passenger/main';

  static Map<String, WidgetBuilder> get routes => {
    splash:     (context) => const SplashScreen(),
    welcome:    (context) => const WelcomeScreen(),
    onboarding: (context) => const OnboardingScreen(),
    login:      (context) => const LoginScreen(),
    driverMain: (context) => const driver.MainScreen(),
    passengerMain:   (context) => const PassengerMainScreen(),
  };
}
