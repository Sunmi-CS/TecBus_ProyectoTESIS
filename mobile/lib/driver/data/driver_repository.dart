import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/constants/app_constants.dart';
import '../../data/models/models.dart';

class BusLlenoException implements Exception {
  final String message;
  const BusLlenoException([
    this.message = 'La capacidad mÃƒÂ¡xima de la unidad ha sido alcanzada.',
  ]);

  @override
  String toString() => message;
}

class DriverRepository {
  final http.Client _client;

  DriverRepository({http.Client? client}) : _client = client ?? http.Client();

  Map<String, dynamic> _decodeObject(http.Response response) {
    if (response.body.isEmpty) {
      return <String, dynamic>{};
    }
    return json.decode(response.body) as Map<String, dynamic>;
  }

  bool _isCapacityError(Map<String, dynamic> decoded) {
    final message = decoded['message']?.toString().toLowerCase() ?? '';
    return message.contains('capacidad') ||
        message.contains('aforo') ||
        message.contains('lleno');
  }

  Future<Map<String, int>> getBusCapacity(String busId) async {
    try {
      final url = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/buses/$busId');
      final response = await _client.get(
        url,
        headers: {'Accept': 'application/json'},
      ).timeout(AppConstants.networkTimeout);

      if (response.statusCode == 200) {
        final decoded = json.decode(response.body);
        final bus = (decoded is Map<String, dynamic> && decoded['data'] != null)
            ? decoded['data'] as Map<String, dynamic>
            : (decoded is Map<String, dynamic> ? decoded : <String, dynamic>{});
        final aforoActual =
            int.tryParse(bus['aforo_actual']?.toString() ?? '0') ?? 0;
        final capacidadMaxima =
            int.tryParse(bus['capacidad_maxima']?.toString() ?? '40') ?? 40;
        return {
          'aforo_actual': aforoActual,
          'capacidad_maxima': capacidadMaxima,
        };
      }
    } catch (_) {}

    return {
      'aforo_actual': 0,
      'capacidad_maxima': 40,
    };
  }

  Future<int> registerBoardingWithFaceEmbedding(
    String busId,
    List<double> embedding, {
    int? viajeActivoId,
    double threshold = 0.82,
  }) async {
    final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/viajes/identificar-rostro');
    final response = await _client
        .post(
          url,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: json.encode({
            'viaje_activo_id': viajeActivoId,
            'bus_id': busId,
            'embedding': embedding,
            'threshold': threshold,
          }..removeWhere((_, value) => value == null)),
        )
        .timeout(AppConstants.networkTimeout);

    final decoded = _decodeObject(response);

    if (response.statusCode == 400 && _isCapacityError(decoded)) {
      throw const BusLlenoException();
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(decoded['message']?.toString() ??
          'Error registrando abordaje facial: CÃƒÂ³digo ${response.statusCode}');
    }

    final status = await getBusCapacity(busId);
    return status['aforo_actual'] ?? 0;
  }

  Future<PasajeroModel> identifyAndRegisterBoardingWithFaceEmbedding(
    String busId,
    List<double> embedding, {
    int? viajeActivoId,
    double threshold = 0.60,
  }) async {
    final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/pasajeros/validar-rostro');
    final response = await _client
        .post(
          url,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: json.encode({
            'viaje_activo_id': viajeActivoId,
            'bus_id': busId,
            'embedding': embedding,
            'threshold': threshold,
          }..removeWhere((_, value) => value == null)),
        )
        .timeout(AppConstants.networkTimeout);

    final decoded = _decodeObject(response);

    if (decoded['duplicate'] == true) {
      throw Exception('duplicate: Pasajero ya registrado.');
    }

    if (response.statusCode == 400 && _isCapacityError(decoded)) {
      throw const BusLlenoException();
    }

    if (response.statusCode == 401) {
      throw Exception(decoded['message']?.toString() ??
          'Rostro no reconocido. Acceso denegado.');
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(decoded['message']?.toString() ??
          'Error identificando rostro: Codigo ${response.statusCode}');
    }

    final data = decoded['data'] as Map<String, dynamic>?;
    final passengerUid = decoded['pasajero_uid']?.toString() ??
        data?['pasajero_uid']?.toString();
    if (passengerUid == null || passengerUid.isEmpty) {
      throw Exception('El servidor no devolvio el pasajero identificado.');
    }
    
    final passengerName = decoded['nombre']?.toString() ?? 'Pasajero verificado';
    final photoUrl = decoded['foto_url']?.toString() ?? data?['foto_url']?.toString();
    final passengerCode = decoded['codigo']?.toString() ?? decoded['codigo_institucional']?.toString() ?? data?['codigo']?.toString();
    final passengerCareer = decoded['carrera']?.toString() ?? data?['carrera']?.toString();
    final passengerEmail = decoded['email']?.toString() ?? data?['email']?.toString() ?? '';

    return PasajeroModel(
      uid: passengerUid,
      nombre: passengerName,
      email: passengerEmail,
      fotoUrl: photoUrl,
      codigo: passengerCode,
      carrera: passengerCareer,
    );
  }

  Future<String> identifyPassengerByFaceEmbedding(
    List<double> embedding, {
    double threshold = 0.82,
  }) async {
    final url = Uri.parse(
      '${AppConstants.postgrestBaseUrl}/api/biometria-facial/identificar',
    );
    final response = await _client
        .post(
          url,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: json.encode({
            'embedding': embedding,
            'threshold': threshold,
          }),
        )
        .timeout(AppConstants.networkTimeout);

    final decoded = _decodeObject(response);

    if (response.statusCode == 404) {
      throw Exception('No se encontrÃƒÂ³ una coincidencia facial confiable.');
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(decoded['message']?.toString() ??
          'Error identificando pasajero: CÃƒÂ³digo ${response.statusCode}');
    }

    final data = decoded['data'] as Map<String, dynamic>?;
    final uid = data?['pasajero_uid']?.toString();
    if (uid == null || uid.isEmpty) {
      throw Exception('El servidor no devolviÃƒÂ³ el pasajero identificado.');
    }

    return uid;
  }
}
