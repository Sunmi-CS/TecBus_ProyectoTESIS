// lib/core/constants/app_constants.dart
// Constantes globales de la aplicación

import 'package:flutter/foundation.dart';

class AppConstants {
  AppConstants._();
  static const String _configuredApiBaseUrl =
      String.fromEnvironment('API_BASE_URL');

  // === APP INFO ===
  static const String appName = 'Hop On Driver';
  static const String appVersion = '1.0.0';
  static const String appBuildNumber = '2024.1';
  static const String institutionName = 'Universidad Nacional';

  // === NAVIGATION ===
  static const int navDashboard = 0;
  static const int navRoutes = 1;
  static const int navScan = 2;
  static const int navHistory = 3;
  static const int navProfile = 4;

  // === OCUPACIÓN UMBRALES ===
  static const double occupancyLow = 0.4; // Verde: < 40%
  static const double occupancyMedium = 0.75; // Amarillo: 40-75%
  // Rojo: > 75%

  // === SIMULACIÓN GPS ===
  // Campus TECSUP — Av. Cascanueces 2221, Santa Anita
  static const double baseLat = -12.0441;
  static const double baseLng = -76.9529;

  // === ACTIVE ROUTE SESSION ===
  // ID compartido entre Conductor y Pasajero en Firebase RTDB
  // Nodo: bus_location/CAMPUS-MEGA-PLAZA
  static const String activeRouteSessionId = 'CAMPUS-MEGA-PLAZA';
  // ID de la ruta en el sistema de datos del pasajero
  static const String activeRouteId = 'RT-T04';

  // === TIEMPO REAL & SINCRONIZACIÓN GPS ===
  // Duración del ciclo completo de recorrido para sincronía exacta entre Conductor y Pasajero
  static const int routeCycleSeconds = 180; // 3 minutos por ciclo de ruta
  static const Duration gpsUpdateInterval = Duration(seconds: 1); // Emisión y refresco cada 1 seg

  // === DURACIÓN ANIMACIONES ===
  static const Duration animFast = Duration(milliseconds: 200);
  static const Duration animNormal = Duration(milliseconds: 400);
  static const Duration animSlow = Duration(milliseconds: 800);

  // === MOCK DELAYS ===
  static const Duration mockDelay = Duration(milliseconds: 1500);
  static const Duration scanDelay = Duration(seconds: 3);

  // === POSTGREST CONFIGURATION ===
  static String get postgrestBaseUrl {
    if (_configuredApiBaseUrl.isNotEmpty) return _configuredApiBaseUrl;

    if (kIsWeb) return 'http://localhost:3000';

    if (defaultTargetPlatform == TargetPlatform.android) {
      // IP real de la PC para dispositivos fisicos conectados por WiFi

      return 'http://192.168.1.11:3000';
    }

    return 'http://localhost:3000';
  }

  static const Duration networkTimeout = Duration(seconds: 20);
}
