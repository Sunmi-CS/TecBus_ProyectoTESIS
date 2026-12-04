// lib/data/services/routes_api_service.dart
// Servicio completo — abstrae TODA la base tecbus_db (PostgreSQL 18) para la app móvil
// Cubre: rutas, paraderos, buses, buses_activos, seguimiento, viajes, incidencias, usuarios, stats

import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../../core/constants/app_constants.dart';
import '../../core/utils/auth_headers.dart';
import '../../core/utils/geo_validator.dart';
import '../models/institution_route_model.dart';

// ─── Modelos de respuesta ──────────────────────────────────────────────────────
class PgStats {
  final int busesTotal;
  final int busesEnRuta;
  final int rutasActivas;
  final int viajesHoy;
  final int incidenciasAbiertas;
  final int usuariosTotal;

  const PgStats({
    required this.busesTotal,
    required this.busesEnRuta,
    required this.rutasActivas,
    required this.viajesHoy,
    required this.incidenciasAbiertas,
    required this.usuariosTotal,
  });

  factory PgStats.fromJson(Map<String, dynamic> json) => PgStats(
    busesTotal:           (json['buses']?['total'] ?? 0) as int,
    busesEnRuta:          (json['buses']?['en_ruta'] ?? 0) as int,
    rutasActivas:         (json['rutas']?['activas'] ?? 0) as int,
    viajesHoy:            (json['viajes']?['hoy'] ?? 0) as int,
    incidenciasAbiertas:  (json['incidencias']?['abiertas'] ?? 0) as int,
    usuariosTotal:        (json['usuarios']?['total'] ?? 0) as int,
  );
}

class PgBus {
  final String id;
  final String placa;
  final int capacidad;
  final int aforoActual;
  final double? lat;
  final double? lng;
  final String estado;
  final String rutaAsignada;
  final String conductorNombre;
  final String conductorUid;

  const PgBus({
    required this.id,
    required this.placa,
    required this.capacidad,
    required this.aforoActual,
    this.lat,
    this.lng,
    required this.estado,
    required this.rutaAsignada,
    required this.conductorNombre,
    required this.conductorUid,
  });

  factory PgBus.fromJson(Map<String, dynamic> json) {
    final rawLat = json['lat'];
    final rawLng = json['lng'];
    final lat = rawLat != null ? (rawLat as num).toDouble() : null;
    final lng = rawLng != null ? (rawLng as num).toDouble() : null;
    return PgBus(
      id:               (json['id'] ?? '').toString(),
      placa:            (json['placa'] ?? json['patente_o_placa'] ?? '').toString(),
      capacidad:        (json['capacidad'] ?? json['capacidad_maxima'] ?? 40) as int,
      aforoActual:      (json['pasajerosActuales'] ?? json['aforo_actual'] ?? 0) as int,
      lat:              lat != null && GeoValidator.isValidLatitude(lat) ? lat : null,
      lng:              lng != null && GeoValidator.isValidLongitude(lng) ? lng : null,
      estado:           (json['estado'] ?? json['status'] ?? 'Disponible').toString(),
      rutaAsignada:     (json['rutaAsignada'] ?? json['nombre_ruta'] ?? '').toString(),
      conductorNombre:  (json['conductorNombre'] ?? json['conductor_nombre'] ?? '').toString(),
      conductorUid:     (json['conductorUid'] ?? json['conductor_uid'] ?? '').toString(),
    );
  }
}

class PgSeguimiento {
  final String busId;
  final String rutaId;
  final String rutaNombre;
  final String zona;
  final String conductorNombre;
  final double? lat;
  final double? lng;
  final String status;
  final int aforoActual;
  final int capacidadMaxima;
  final double velocidadKmh;
  final String ultimoParaderoCodigo;
  final String siguienteParaderoCodigo;

  const PgSeguimiento({
    required this.busId,
    required this.rutaId,
    required this.rutaNombre,
    required this.zona,
    required this.conductorNombre,
    this.lat,
    this.lng,
    required this.status,
    required this.aforoActual,
    required this.capacidadMaxima,
    required this.velocidadKmh,
    required this.ultimoParaderoCodigo,
    required this.siguienteParaderoCodigo,
  });

  factory PgSeguimiento.fromJson(Map<String, dynamic> json) {
    final rawLat = json['lat'];
    final rawLng = json['lng'];
    final lat = rawLat != null ? (rawLat as num).toDouble() : null;
    final lng = rawLng != null ? (rawLng as num).toDouble() : null;
    return PgSeguimiento(
      busId:                   (json['bus_id'] ?? '').toString(),
      rutaId:                  (json['ruta_id'] ?? '').toString(),
      rutaNombre:              (json['ruta_nombre'] ?? '').toString(),
      zona:                    (json['zona'] ?? '').toString(),
      conductorNombre:         (json['conductor_nombre'] ?? '').toString(),
      lat:                     lat != null && GeoValidator.isValidLatitude(lat) ? lat : null,
      lng:                     lng != null && GeoValidator.isValidLongitude(lng) ? lng : null,
      status:                  (json['status'] ?? 'standby').toString(),
      aforoActual:             (json['aforo_actual'] ?? 0) as int,
      capacidadMaxima:         (json['capacidad_maxima'] ?? 40) as int,
      velocidadKmh:            ((json['velocidad_kmh'] ?? 0) as num).toDouble(),
      ultimoParaderoCodigo:    (json['ultimo_paradero_codigo'] ?? '').toString(),
      siguienteParaderoCodigo: (json['siguiente_paradero_codigo'] ?? '').toString(),
    );
  }
}

class PgViaje {
  final int id;
  final String rutaId;
  final String busId;
  final String conductorUid;
  final String fecha;
  final String horaSalida;
  final String estado;
  final String? iniciadoEn;
  final String? finalizadoEn;

  const PgViaje({
    required this.id,
    required this.rutaId,
    required this.busId,
    required this.conductorUid,
    required this.fecha,
    required this.horaSalida,
    required this.estado,
    this.iniciadoEn,
    this.finalizadoEn,
  });

  factory PgViaje.fromJson(Map<String, dynamic> json) => PgViaje(
    id:            (json['id'] ?? 0) as int,
    rutaId:        (json['ruta_id'] ?? '').toString(),
    busId:         (json['bus_id'] ?? '').toString(),
    conductorUid:  (json['conductor_uid'] ?? '').toString(),
    fecha:         (json['fecha'] ?? '').toString(),
    horaSalida:    (json['hora_salida'] ?? '18:10').toString(),
    estado:        (json['estado'] ?? 'pendiente').toString(),
    iniciadoEn:    json['iniciado_en']?.toString(),
    finalizadoEn:  json['finalizado_en']?.toString(),
  );
}

class PgIncidencia {
  final int id;
  final String busId;
  final String conductorUid;
  final String tipo;
  final String prioridad;
  final String estado;
  final String descripcion;
  final double? lat;
  final double? lng;
  final String creadoEn;

  const PgIncidencia({
    required this.id,
    required this.busId,
    required this.conductorUid,
    required this.tipo,
    required this.prioridad,
    required this.estado,
    required this.descripcion,
    this.lat,
    this.lng,
    required this.creadoEn,
  });

  factory PgIncidencia.fromJson(Map<String, dynamic> json) {
    final rawLat = json['lat'] ?? json['latitud'];
    final rawLng = json['lng'] ?? json['longitud'];
    final lat = rawLat != null ? (rawLat as num).toDouble() : null;
    final lng = rawLng != null ? (rawLng as num).toDouble() : null;
    return PgIncidencia(
      id:           (json['id'] ?? 0) as int,
      busId:        (json['bus_id'] ?? '').toString(),
      conductorUid: (json['conductor_uid'] ?? '').toString(),
      tipo:         (json['tipo'] ?? '').toString(),
      prioridad:    (json['prioridad'] ?? 'medium').toString(),
      estado:       (json['estado'] ?? 'open').toString(),
      descripcion:  (json['descripcion'] ?? '').toString(),
      lat:          lat != null && GeoValidator.isValidLatitude(lat) ? lat : null,
      lng:          lng != null && GeoValidator.isValidLongitude(lng) ? lng : null,
      creadoEn:     (json['creado_en'] ?? '').toString(),
    );
  }
}

class PgUsuario {
  final String uid;
  final String nombre;
  final String email;
  final String? fotoUrl;
  final String rol;

  const PgUsuario({
    required this.uid,
    required this.nombre,
    required this.email,
    this.fotoUrl,
    required this.rol,
  });

  factory PgUsuario.fromJson(Map<String, dynamic> json) => PgUsuario(
    uid:     (json['uid'] ?? '').toString(),
    nombre:  (json['nombre'] ?? '').toString(),
    email:   (json['email'] ?? '').toString(),
    fotoUrl: json['foto_url']?.toString(),
    rol:     (json['rol'] ?? 'pasajero').toString(),
  );
}

// ─── Servicio principal ────────────────────────────────────────────────────────
class TecbusApiService {
  static final TecbusApiService _instance = TecbusApiService._internal();
  factory TecbusApiService() => _instance;
  TecbusApiService._internal();

  String get _base => '${AppConstants.postgrestBaseUrl}/api/pg';

  Future<Map<String, dynamic>?> _get(String path) async {
    try {
      final headers = await buildAuthHeaders();
      final res = await http
          .get(Uri.parse('$_base$path'), headers: headers)
          .timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) return jsonDecode(res.body) as Map<String, dynamic>;
    } catch (e) {
      debugPrint('[TecbusApiService] GET $path → $e');
    }
    return null;
  }

  Future<Map<String, dynamic>?> _post(String path, Map<String, dynamic> body) async {
    try {
      final headers = await buildAuthHeaders(extra: {'Content-Type': 'application/json'});
      final res = await http
          .post(Uri.parse('$_base$path'),
              headers: headers,
              body: jsonEncode(body))
          .timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200 || res.statusCode == 201) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[TecbusApiService] POST $path → $e');
    }
    return null;
  }

  Future<Map<String, dynamic>?> _put(String path, Map<String, dynamic> body) async {
    try {
      final headers = await buildAuthHeaders(extra: {'Content-Type': 'application/json'});
      final res = await http
          .put(Uri.parse('$_base$path'),
              headers: headers,
              body: jsonEncode(body))
          .timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) return jsonDecode(res.body) as Map<String, dynamic>;
    } catch (e) {
      debugPrint('[TecbusApiService] PUT $path → $e');
    }
    return null;
  }

  // ─── 1. RUTAS ───────────────────────────────────────────────────────────────
  Future<List<InstitutionRouteModel>> fetchRoutes() async {
    final json = await _get('/rutas');
    final list = json?['data'] as List<dynamic>?;
    if (list != null && list.isNotEmpty) {
      final routes = <InstitutionRouteModel>[];
      for (final item in list) {
        try {
          routes.add(InstitutionRouteModel.fromJson(Map<String, dynamic>.from(item as Map)));
        } catch (e) {
          debugPrint('[TecbusApiService] Error mapeando ruta: $e');
        }
      }
      if (routes.isNotEmpty) return routes;
    }
    return const [];
  }

  // ─── 2. PARADEROS ────────────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchParaderos({String? rutaId}) async {
    final qs = rutaId != null ? '?ruta_id=${Uri.encodeQueryComponent(rutaId)}' : '';
    final json = await _get('/paraderos$qs');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  // ─── 3. BUSES ────────────────────────────────────────────────────────────────
  Future<List<PgBus>> fetchBuses() async {
    final json = await _get('/buses');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => PgBus.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<PgBus?> fetchBus(String id) async {
    final json = await _get('/buses/${Uri.encodeQueryComponent(id)}');
    final data = json?['data'] as Map<String, dynamic>?;
    return data != null ? PgBus.fromJson(data) : null;
  }

  Future<bool> updateBusLocation({
    required String busId,
    required double lat,
    required double lng,
    String? estado,
    int? aforoActual,
  }) async {
    if (!GeoValidator.isValidCoordinate(lat, lng)) {
      debugPrint('[TecbusApiService] Coordenadas inválidas: lat=$lat, lng=$lng');
      return false;
    }
    final body = <String, dynamic>{'lat': lat, 'lng': lng};
    if (estado != null) body['status'] = estado;
    if (aforoActual != null) body['aforo_actual'] = aforoActual;

    final json = await _put('/buses/${Uri.encodeQueryComponent(busId)}/location', body);
    return json != null;
  }

  // ─── 4. SEGUIMIENTO EN TIEMPO REAL ───────────────────────────────────────────
  Future<List<PgSeguimiento>> fetchSeguimiento() async {
    final json = await _get('/seguimiento');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => PgSeguimiento.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  // ─── 5. VIAJES ───────────────────────────────────────────────────────────────
  Future<List<PgViaje>> fetchViajes({String? rutaId, String? busId, String? estado}) async {
    final params = <String, String>{};
    if (rutaId != null) params['ruta_id'] = rutaId;
    if (busId != null)  params['bus_id'] = busId;
    if (estado != null) params['estado'] = estado;
    final qs = params.isNotEmpty ? '?${params.entries.map((e) => '${e.key}=${Uri.encodeQueryComponent(e.value)}').join('&')}' : '';
    final json = await _get('/viajes$qs');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => PgViaje.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<PgViaje?> iniciarViaje({
    required String rutaId,
    required String busId,
    required String conductorUid,
    String? horaSalida,
  }) async {
    final json = await _post('/viajes', {
      'ruta_id': rutaId,
      'bus_id': busId,
      'conductor_uid': conductorUid,
      if (horaSalida != null) 'hora_salida': horaSalida,
    });
    final data = json?['data'] as Map<String, dynamic>?;
    return data != null ? PgViaje.fromJson(data) : null;
  }

  Future<bool> finalizarViaje(int viajeId) async {
    final json = await _put('/viajes/$viajeId/finalizar', {});
    return json != null;
  }

  // ─── 6. INCIDENCIAS ──────────────────────────────────────────────────────────
  Future<List<PgIncidencia>> fetchIncidencias({String? estado, String? prioridad}) async {
    final params = <String, String>{};
    if (estado != null)    params['estado'] = estado;
    if (prioridad != null) params['prioridad'] = prioridad;
    final qs = params.isNotEmpty ? '?${params.entries.map((e) => '${e.key}=${Uri.encodeQueryComponent(e.value)}').join('&')}' : '';
    final json = await _get('/incidencias$qs');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => PgIncidencia.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<PgIncidencia?> crearIncidencia({
    required String busId,
    required String conductorUid,
    required String tipo,
    required String descripcion,
    String prioridad = 'medium',
    int? viajeActivoId,
    double? lat,
    double? lng,
  }) async {
    final body = <String, dynamic>{
      'bus_id': busId,
      'conductor_uid': conductorUid,
      'tipo': tipo,
      'descripcion': descripcion,
      'prioridad': prioridad,
    };
    if (viajeActivoId != null) body['viaje_activo_id'] = viajeActivoId;
    if (lat != null && lng != null && GeoValidator.isValidCoordinate(lat, lng)) {
      body['lat'] = lat;
      body['lng'] = lng;
    }
    final json = await _post('/incidencias', body);
    final data = json?['data'] as Map<String, dynamic>?;
    return data != null ? PgIncidencia.fromJson(data) : null;
  }

  Future<bool> resolverIncidencia(int id) async {
    final json = await _put('/incidencias/$id/resolver', {});
    return json != null;
  }

  // ─── 7. USUARIOS ─────────────────────────────────────────────────────────────
  Future<List<PgUsuario>> fetchUsuarios() async {
    final json = await _get('/usuarios');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => PgUsuario.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<PgUsuario?> fetchUsuario(String uid) async {
    final json = await _get('/usuarios/${Uri.encodeQueryComponent(uid)}');
    final data = json?['data'] as Map<String, dynamic>?;
    return data != null ? PgUsuario.fromJson(data) : null;
  }

  Future<PgUsuario?> upsertUsuario({
    required String uid,
    required String nombre,
    required String email,
    String? fotoUrl,
    String rol = 'pasajero',
  }) async {
    final json = await _post('/usuarios', {
      'uid': uid,
      'nombre': nombre,
      'email': email,
      if (fotoUrl != null) 'foto_url': fotoUrl,
      'rol': rol,
    });
    final data = json?['data'] as Map<String, dynamic>?;
    return data != null ? PgUsuario.fromJson(data) : null;
  }

  // ─── 8. HISTORIAL ────────────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchHistorial({String? uid, String? busId}) async {
    final params = <String, String>{};
    if (uid != null)   params['uid'] = uid;
    if (busId != null) params['bus_id'] = busId;
    final qs = params.isNotEmpty ? '?${params.entries.map((e) => '${e.key}=${Uri.encodeQueryComponent(e.value)}').join('&')}' : '';
    final json = await _get('/historial$qs');
    final list = json?['data'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  // ─── 9. ESTADÍSTICAS ─────────────────────────────────────────────────────────
  Future<PgStats?> fetchStats() async {
    final json = await _get('/stats');
    final data = json?['data'] as Map<String, dynamic>?;
    return data != null ? PgStats.fromJson(data) : null;
  }
}

// Singleton de acceso global
final tecbusApi = TecbusApiService();

// Alias para compatibilidad hacia atrás
typedef RoutesApiService = TecbusApiService;

