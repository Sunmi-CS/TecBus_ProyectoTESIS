// lib/auth/auth_service.dart
import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:supabase_flutter/supabase_flutter.dart' as sb;
import 'package:http/http.dart' as http;
import '../core/constants/app_constants.dart';
import '../core/utils/auth_headers.dart';

/// Riverpod provider so the service can be accessed from the UI.
final authServiceProvider = Provider<AuthService>((ref) => AuthService());

class AuthService {
  static const String _webClientId =
      '688085618315-u4.apps.googleusercontent.com';

  // -------------------------------------------------------------------------
  // Firebase instance (singleton)
  // -------------------------------------------------------------------------
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final GoogleSignIn _googleSignIn = kIsWeb
      ? GoogleSignIn(
          clientId: _webClientId,
          scopes: ['email', 'profile'],
        )
      : GoogleSignIn();

  // El constructor ahora se queda vacío y limpio porque Firebase maneja sus singletons solo.
  AuthService();

  // -------------------------------------------------------------------------
  // PUBLIC API
  // -------------------------------------------------------------------------

  /// 1️⃣ Google Sign‑In for both passengers and drivers.
  ///
  /// * Looks up the user in Firestore's 'usuarios' collection by uid or email.
  /// * Preserves the existing role ('conductor' or 'pasajero') if found.
  /// * For new sign-ins, defaults to 'pasajero' and requires a '@tecsup.edu.pe' domain.
  Future<AuthLoginResult> signInWithGoogle() async {
    final UserCredential userCred;

    // If we are running on the web, GoogleSignIn plugin does not work.
    // Use FirebaseAuth's built‑in pop‑up flow instead.
    if (kIsWeb) {
      final GoogleAuthProvider googleProvider = GoogleAuthProvider();
      googleProvider.addScope('email');
      googleProvider.addScope('profile');
      userCred = await _auth.signInWithPopup(googleProvider);
    } else {
      // Native (Android / iOS) flow using GoogleSignIn plugin.
      final GoogleSignInAccount? googleUser = await _googleSignIn.signIn();
      if (googleUser == null) {
        throw const AuthException('Google sign‑in cancelled');
      }

      final GoogleSignInAuthentication googleAuth =
          await googleUser.authentication;
      final AuthCredential credential = GoogleAuthProvider.credential(
        accessToken: googleAuth.accessToken,
        idToken: googleAuth.idToken,
      );

      userCred = await _auth.signInWithCredential(credential);
    }

    final String email = userCred.user?.email ?? '';
    final String uid = userCred.user?.uid ?? '';
    if (uid.isEmpty) {
      throw const AuthException('No se pudo obtener el ID de usuario.');
    }

    String role = 'pasajero';
    Map<String, dynamic> finalData = {
      'uid': uid,
      'email': email,
      'displayName': userCred.user?.displayName ?? email.split('@').first,
      'photoURL': userCred.user?.photoURL ?? '',
      'rol': role,
    };

    // 1. Verificar si el usuario ya existe en PostgreSQL (para preservar su rol si es conductor/admin)
    bool existsInPg = false;
    try {
      final getRes = await http
          .get(Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/usuarios/$uid'))
          .timeout(const Duration(seconds: 6));
      if (getRes.statusCode == 200) {
        final decoded = json.decode(getRes.body) as Map<String, dynamic>;
        final pgUser = decoded['data'] as Map<String, dynamic>?;
        if (pgUser != null) {
          existsInPg = true;
          role = (pgUser['rol'] ?? 'pasajero').toString();
          finalData = {
            ...finalData,
            ...pgUser,
            'displayName': pgUser['nombre'] ?? finalData['displayName'],
            'photoURL': pgUser['foto_url'] ?? finalData['photoURL'],
            'rol': role,
          };
        }
      }
    } catch (e) {
      debugPrint('[AuthService] GET usuario PG falló (continuando): $e');
    }

    // 2. Para usuarios nuevos, exigir dominio institucional @tecsup.edu.pe
    if (!existsInPg && !email.toLowerCase().endsWith('@tecsup.edu.pe')) {
      await _auth.signOut();
      if (!kIsWeb) await _googleSignIn.signOut();
      throw const AuthException(
          'El correo debe pertenecer al dominio @tecsup.edu.pe');
    }

    // 3. Sincronizar usuario en PostgreSQL (en lugar de Firestore)
    try {
      final idToken = await userCred.user?.getIdToken();
      if (idToken != null && idToken.isNotEmpty) {
        final syncRes = await http
            .post(
              Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/auth/sync-pasajero'),
              headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer $idToken',
              },
              body: json.encode({
                'email': email,
                'nombre': finalData['displayName'],
                'foto_url': finalData['photoURL'],
              }),
            )
            .timeout(const Duration(seconds: 6));
        if (syncRes.statusCode == 200) {
          final decoded = json.decode(syncRes.body) as Map<String, dynamic>;
          final pgUser = decoded['data'] as Map<String, dynamic>?;
          if (pgUser != null) {
            role = (pgUser['rol'] ?? role).toString();
            finalData = {
              ...finalData,
              ...pgUser,
              'displayName': pgUser['nombre'] ?? finalData['displayName'],
              'photoURL': pgUser['foto_url'] ?? finalData['photoURL'],
              'rol': role,
            };
          }
        }
      }
    } catch (e) {
      debugPrint('[AuthService] sync-pasajero PG falló (continuando): $e');
    }

    return AuthLoginResult(
      credential: userCred,
      role: role,
      data: finalData,
    );
  }

  /// 2️⃣ Driver login – Email / Password (Soporte Dual: Supabase Auth primario con fallback transparente).
  Future<AuthLoginResult> signInWithEmailAndPassword({
    required String email,
    required String password,
  }) async {
    final cleanEmail = email.trim();

    // 1. Intentar inicio de sesión mediante Supabase Auth
    try {
      final authResponse = await sb.Supabase.instance.client.auth.signInWithPassword(
        email: cleanEmail,
        password: password,
      );

      final user = authResponse.user;
      if (user != null) {
        // Consultar el perfil real del usuario en PostgreSQL
        final profileUrl = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/conductores/${user.id}');
        String role = (user.userMetadata?['rol'] as String?) ?? 'conductor';
        Map<String, dynamic> userData = {
          'uid': user.id,
          'email': user.email,
          'displayName': user.userMetadata?['nombre'] ?? cleanEmail.split('@').first,
          'rol': role,
        };

        try {
          final headers = await buildAuthHeaders();
          final res = await http.get(profileUrl, headers: headers).timeout(const Duration(seconds: 5));
          if (res.statusCode == 200) {
            final jsonProfile = json.decode(res.body) as Map<String, dynamic>;
            final conductorData = jsonProfile['conductor'] as Map<String, dynamic>?;
            if (conductorData != null) {
              role = conductorData['rol'] ?? role;
              userData.addAll(conductorData);
            }
          }
        } catch (_) {}

        return AuthLoginResult(
          credential: null,
          role: role,
          data: userData,
          supabaseUser: user,
        );
      }
    } catch (sbError) {
      debugPrint('[AuthService] Supabase login no completado: $sbError');
      // Si el error es explícito de credenciales inválidas en Supabase, registrar
    }

    // 2. Fallback Firebase Auth para cuentas previas a la migración
    try {
      final UserCredential cred = await _auth.signInWithEmailAndPassword(
        email: cleanEmail,
        password: password,
      );

      final String uid = cred.user!.uid;

      Map<String, dynamic>? data;
      try {
        final getRes = await http
            .get(Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/usuarios/$uid'))
            .timeout(const Duration(seconds: 6));
        if (getRes.statusCode == 200) {
          final decoded = json.decode(getRes.body) as Map<String, dynamic>;
          data = decoded['data'] as Map<String, dynamic>?;
        }
      } catch (e) {
        debugPrint('[AuthService] GET usuario PG (fallback email) falló: $e');
      }

      if (data == null) {
        await _auth.signOut();
        throw const AuthException('No existe un registro de usuario en el sistema.');
      }

      final String? role = data['rol'] as String?;

      if (role != 'pasajero' && role != 'conductor') {
        await _auth.signOut();
        throw const AuthException('Este usuario no tiene un rol válido.');
      }

      return AuthLoginResult(
        credential: cred,
        role: role!,
        data: data,
      );
    } catch (fbError) {
      if (fbError is AuthException) rethrow;
      throw AuthException('Credenciales inválidas o cuenta no encontrada. $fbError');
    }
  }

  /// Helper to sign‑out the current user (used by UI if needed).
  Future<dynamic> signInDriver({
    required String email,
    required String password,
  }) async {
    final result = await signInWithEmailAndPassword(
      email: email,
      password: password,
    );

    if (result.role != 'conductor') {
      await signOut();
      throw const AuthException(
        'Este usuario no tiene el rol de conductor.',
      );
    }

    return result.credential ?? result.supabaseUser;
  }

  Future<void> signOut() async {
    try {
      await sb.Supabase.instance.client.auth.signOut();
    } catch (_) {}
    try {
      await _auth.signOut();
      await _googleSignIn.signOut();
    } catch (_) {}
  }
}

/// Custom result object to surface authentication details across Supabase and Firebase.
class AuthLoginResult {
  final UserCredential? credential;
  final sb.User? supabaseUser;
  final String role;
  final Map<String, dynamic> data;

  const AuthLoginResult({
    this.credential,
    this.supabaseUser,
    required this.role,
    required this.data,
  });

  String get uid => supabaseUser?.id ?? credential?.user?.uid ?? (data['uid']?.toString() ?? '');
}

class AuthException implements Exception {
  final String message;
  const AuthException(this.message);
  @override
  String toString() => 'AuthException: $message';
}

