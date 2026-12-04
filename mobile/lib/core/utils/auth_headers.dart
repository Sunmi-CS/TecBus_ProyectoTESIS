// lib/core/utils/auth_headers.dart
// Construye headers HTTP con el token JWT activo (Supabase Auth primario o Firebase fallback).

import 'package:firebase_auth/firebase_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

Future<Map<String, String>> buildAuthHeaders({
  Map<String, String>? extra,
}) async {
  final headers = <String, String>{
    'Accept': 'application/json',
    if (extra != null) ...extra,
  };

  String? token;
  try {
    token = Supabase.instance.client.auth.currentSession?.accessToken;
  } catch (_) {}

  if (token == null || token.isEmpty) {
    try {
      token = await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {}
  }

  if (token != null && token.isNotEmpty) {
    headers['Authorization'] = 'Bearer $token';
  }

  return headers;
}
