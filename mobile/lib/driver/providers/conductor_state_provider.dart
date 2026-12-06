// lib/driver/providers/conductor_state_provider.dart
// Provider compartido que carga el perfil real del conductor desde el backend.
// Expone: uid, nombre, email, telefono, licencia, fotoUrl, busId, busPlaca,
//         rutaId, rutaNombre, rutaZona, rutaTurno, horaSalida, viajeActivoId,
//         aforoActual, capacidadMaxima, paraderos.

import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../../core/constants/app_constants.dart';
import '../../core/utils/auth_headers.dart';

// ─── Modelo de estado del conductor ───────────────────────────────────────────

class ConductorState {
  final String uid;
  final String nombre;
  final String email;
  final String telefono;
  final String licencia;
  final String? fotoUrl;
  final String busId;
  final String busPlaca;
  final String rutaId;
  final String rutaNombre;
  final String rutaZona;
  final String rutaTurno;
  final String horaSalida;
  final int? viajeActivoId;
  final int aforoActual;
  final int capacidadMaxima;
  final List<Map<String, dynamic>> paraderos;
  final bool isLoaded;
  final String? errorMessage;

  const ConductorState({
    this.uid = '',
    this.nombre = '',
    this.email = '',
    this.telefono = '',
    this.licencia = 'A-IIIa',
    this.fotoUrl,
    this.busId = '',
    this.busPlaca = '',
    this.rutaId = '',
    this.rutaNombre = '',
    this.rutaZona = '',
    this.rutaTurno = '',
    this.horaSalida = '',
    this.viajeActivoId,
    this.aforoActual = 0,
    this.capacidadMaxima = 40,
    this.paraderos = const [],
    this.isLoaded = false,
    this.errorMessage,
  });

  bool get hasData => isLoaded && (busId.isNotEmpty || rutaId.isNotEmpty || nombre.isNotEmpty);

  ConductorState copyWith({
    String? uid,
    String? nombre,
    String? email,
    String? telefono,
    String? licencia,
    String? fotoUrl,
    String? busId,
    String? busPlaca,
    String? rutaId,
    String? rutaNombre,
    String? rutaZona,
    String? rutaTurno,
    String? horaSalida,
    int? viajeActivoId,
    int? aforoActual,
    int? capacidadMaxima,
    List<Map<String, dynamic>>? paraderos,
    bool? isLoaded,
    String? errorMessage,
  }) {
    return ConductorState(
      uid: uid ?? this.uid,
      nombre: nombre ?? this.nombre,
      email: email ?? this.email,
      telefono: telefono ?? this.telefono,
      licencia: licencia ?? this.licencia,
      fotoUrl: fotoUrl ?? this.fotoUrl,
      busId: busId ?? this.busId,
      busPlaca: busPlaca ?? this.busPlaca,
      rutaId: rutaId ?? this.rutaId,
      rutaNombre: rutaNombre ?? this.rutaNombre,
      rutaZona: rutaZona ?? this.rutaZona,
      rutaTurno: rutaTurno ?? this.rutaTurno,
      horaSalida: horaSalida ?? this.horaSalida,
      viajeActivoId: viajeActivoId ?? this.viajeActivoId,
      aforoActual: aforoActual ?? this.aforoActual,
      capacidadMaxima: capacidadMaxima ?? this.capacidadMaxima,
      paraderos: paraderos ?? this.paraderos,
      isLoaded: isLoaded ?? this.isLoaded,
      errorMessage: errorMessage,
    );
  }
}

// ─── Notifier ─────────────────────────────────────────────────────────────────

class ConductorStateNotifier extends AsyncNotifier<ConductorState> {
  @override
  Future<ConductorState> build() async {
    return _loadConductorProfile();
  }

  Future<ConductorState> _loadConductorProfile() async {
    String? supabaseUid;
    try {
      supabaseUid = Supabase.instance.client.auth.currentUser?.id;
    } catch (_) {
      supabaseUid = null;
    }

    final firebaseUser = FirebaseAuth.instance.currentUser;
    final uid = (supabaseUid != null && supabaseUid.isNotEmpty) ? supabaseUid : firebaseUser?.uid;

    if (uid == null || uid.isEmpty) {
      return const ConductorState(
        isLoaded: true,
        errorMessage: 'No hay sesión activa de conductor',
      );
    }

    try {
      final url = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/conductores/$uid');
      final headers = await buildAuthHeaders();
      final response = await http
          .get(url, headers: headers)
          .timeout(AppConstants.networkTimeout);

      if (response.statusCode == 200) {
        final resJson = json.decode(response.body) as Map<String, dynamic>;
        final data = (resJson['data'] is Map<String, dynamic>)
            ? resJson['data'] as Map<String, dynamic>
            : resJson;
        return _parseResponse(uid, data);
      } else {
        return ConductorState(
          uid: uid,
          isLoaded: true,
          errorMessage: 'Error HTTP ${response.statusCode} al cargar perfil de conductor',
        );
      }
    } catch (e) {
      return ConductorState(
        uid: uid,
        isLoaded: true,
        errorMessage: 'Error de red: $e',
      );
    }
  }

  static ConductorState _parseResponse(String uid, Map<String, dynamic> data) {
    // Backend nuevo devuelve data plano con todos los campos necesarios:
    // { uid, nombre, email, foto_url, telefono, licencia, activo,
    //   bus_id, bus_placa, capacidad_maxima, aforo_actual,
    //   ruta_id, ruta_nombre, ruta_zona, ruta_turno, hora_salida,
    //   viaje_activo_id, paraderos: [...] }
    
    // Soporte retrocompatible si viniese anidado:
    final bus = data['bus'] as Map<String, dynamic>? ?? {};
    final viaje = data['viaje_activo'] as Map<String, dynamic>?;
    final rutaData = data['ruta'] as Map<String, dynamic>? ?? {};

    final nombre = (data['nombre'] ?? data['display_name'] ?? '').toString();
    final email = (data['email'] ?? '').toString();
    final telefono = (data['telefono'] ?? '').toString();
    final licencia = (data['licencia'] ?? 'A-IIIa').toString();
    final fotoUrl = data['foto_url'] as String?;

    final busId = (data['bus_id'] ?? bus['id'] ?? bus['bus_id'] ?? '').toString();
    final busPlaca = (data['bus_placa'] ?? bus['patente_o_placa'] ?? bus['placa'] ?? '').toString();
    final aforoActual = int.tryParse((data['aforo_actual'] ?? bus['aforo_actual'] ?? '0').toString()) ?? 0;
    final capacidadMaxima = int.tryParse((data['capacidad_maxima'] ?? bus['capacidad_maxima'] ?? bus['capacidad'] ?? '40').toString()) ?? 40;

    final rutaId = (data['ruta_id'] ?? bus['numero_ruta'] ?? bus['ruta_id'] ?? '').toString();
    final rutaNombre = (data['ruta_nombre'] ?? rutaData['nombre'] ?? '').toString();
    final rutaZona = (data['ruta_zona'] ?? rutaData['zona'] ?? '').toString();
    final rutaTurno = (data['ruta_turno'] ?? rutaData['turno'] ?? '').toString();
    final rawHoraSalida = (data['hora_salida'] ?? rutaData['hora_salida'] ?? '').toString();
    final horaSalidaFmt = rawHoraSalida.length >= 5 ? rawHoraSalida.substring(0, 5) : rawHoraSalida;

    int? viajeActivoId;
    final rawViajeId = data['viaje_activo_id'] ?? viaje?['id'];
    if (rawViajeId != null) {
      viajeActivoId = int.tryParse(rawViajeId.toString());
    }

    final rawParaderos = data['paraderos'] as List<dynamic>? ?? [];
    final paraderosList = rawParaderos
        .whereType<Map<String, dynamic>>()
        .toList();

    return ConductorState(
      uid: uid,
      nombre: nombre,
      email: email,
      telefono: telefono,
      licencia: licencia,
      fotoUrl: fotoUrl,
      busId: busId,
      busPlaca: busPlaca,
      rutaId: rutaId,
      rutaNombre: rutaNombre,
      rutaZona: rutaZona,
      rutaTurno: rutaTurno,
      horaSalida: horaSalidaFmt,
      viajeActivoId: viajeActivoId,
      aforoActual: aforoActual,
      capacidadMaxima: capacidadMaxima,
      paraderos: paraderosList,
      isLoaded: true,
    );
  }

  /// Recarga el perfil del conductor (p.ej. después de un scan o subida de foto).
  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() => _loadConductorProfile());
  }

  /// Actualiza el aforo localmente sin re-fetch (para actualización inmediata en UI).
  void updateAforo(int nuevoAforo) {
    final current = state.valueOrNull;
    if (current != null) {
      state = AsyncValue.data(current.copyWith(aforoActual: nuevoAforo));
    }
  }

  /// Actualiza la foto de perfil en el estado local de Riverpod
  void updateFotoUrl(String newFotoUrl) {
    final current = state.valueOrNull;
    if (current != null) {
      state = AsyncValue.data(current.copyWith(fotoUrl: newFotoUrl));
    }
  }
}

// ─── Provider global ──────────────────────────────────────────────────────────

final conductorStateProvider =
    AsyncNotifierProvider<ConductorStateNotifier, ConductorState>(
  ConductorStateNotifier.new,
);

/// Selector de solo el uid — evita rebuilds innecesarios
final conductorUidProvider = Provider<String>((ref) {
  return ref.watch(conductorStateProvider).valueOrNull?.uid ?? '';
});

/// Selector de solo el busId
final conductorBusIdProvider = Provider<String>((ref) {
  return ref.watch(conductorStateProvider).valueOrNull?.busId ?? '';
});

/// Selector de aforo actual — se actualiza tras cada scan
final conductorAforoProvider = Provider<int>((ref) {
  return ref.watch(conductorStateProvider).valueOrNull?.aforoActual ?? 0;
});
