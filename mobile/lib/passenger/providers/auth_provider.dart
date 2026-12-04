// lib/passenger/providers/auth_provider.dart
// Provider de autenticación del usuario (mock para MVP)

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/user_model.dart';
import '../../data/mock/user_mock_data.dart';

/// Estado de autenticación
enum AuthStatus { initial, loading, authenticated, unauthenticated }

class AuthState {
  final AuthStatus status;
  final UserModel? user;
  final String? errorMessage;

  const AuthState({
    this.status = AuthStatus.initial,
    this.user,
    this.errorMessage,
  });

  AuthState copyWith(
      {AuthStatus? status, UserModel? user, String? errorMessage}) {
    return AuthState(
      status: status ?? this.status,
      user: user ?? this.user,
      errorMessage: errorMessage,
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier() : super(const AuthState());

  /// Login simulado con Google (correo @tecsup.edu.pe)
  Future<void> loginWithTecsup() async {
    state = state.copyWith(status: AuthStatus.loading);
    // Simular delay de autenticación Google
    await Future.delayed(const Duration(milliseconds: 1500));
    state = AuthState(
      status: AuthStatus.authenticated,
      user: UserMockData.currentUser,
    );
  }

  /// Login simulado para conductor (email + contraseña)
  Future<bool> loginDriver(String email, String password) async {
    state = state.copyWith(status: AuthStatus.loading);
    await Future.delayed(const Duration(milliseconds: 1800));
    // Mock: cualquier email con @ y password >= 6 chars pasa
    if (email.contains('@') && password.length >= 6) {
      state = state.copyWith(status: AuthStatus.authenticated);
      return true;
    }
    state = state.copyWith(
      status: AuthStatus.unauthenticated,
      errorMessage: 'Credenciales inválidas',
    );
    return false;
  }

  /// Registrar en la UI el usuario autenticado con Firebase.
  void setAuthenticatedUser(UserModel user) {
    state = AuthState(
      status: AuthStatus.authenticated,
      user: user,
    );
  }

  /// Cerrar sesión
  void logout() {
    state = const AuthState(status: AuthStatus.unauthenticated);
  }

  /// Actualizar perfil de usuario
  void updateUser(UserModel updated) {
    state = state.copyWith(user: updated);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier();
});

/// Acceso directo al usuario autenticado (puede ser null)
final currentUserProvider = Provider<UserModel?>((ref) {
  return ref.watch(authProvider).user;
});
