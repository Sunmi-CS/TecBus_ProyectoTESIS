// lib/auth/screens/login_screen.dart
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/auth_service.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/user_model.dart';
import '../../passenger/providers/auth_provider.dart';
import '../../routes/app_routes.dart';
import '../../driver/providers/conductor_state_provider.dart';
import '../../driver/providers/driver_scan_provider.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({Key? key}) : super(key: key);

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _emailCtrl = TextEditingController();
  final _pwdCtrl = TextEditingController();
  bool _isLoading = false;
  String? _loadingAction;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _pwdCtrl.dispose();
    super.dispose();
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: AppColors.error),
    );
  }

  void _showSuccess(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: AppColors.success),
    );
  }

  UserModel _buildPassengerUser(AuthLoginResult result, String fallbackEmail) {
    final firebaseUser = result.credential?.user;
    final data = result.data;

    return UserModel(
      id: firebaseUser?.uid ?? data['uid'] as String? ?? '',
      name: (data['displayName'] as String?) ??
          firebaseUser?.displayName ??
          'Pasajero Tecsup',
      email: (data['email'] as String?) ?? firebaseUser?.email ?? fallbackEmail,
      studentCode:
          (data['codigo'] as String?) ?? (data['studentCode'] as String?) ?? '',
      photoUrl: (data['photoURL'] as String?) ?? firebaseUser?.photoURL,
      role: 'pasajero',
      subscribedRouteIds: const [],
      language: 'es',
    );
  }

  Future<void> _finishLogin(
      AuthLoginResult result, String fallbackEmail) async {
    if (!mounted) return;

    if (result.role == 'pasajero') {
      ref
          .read(authProvider.notifier)
          .setAuthenticatedUser(_buildPassengerUser(result, fallbackEmail));
      _showSuccess('Bienvenido, pasajero!');
      Navigator.of(context).pushReplacementNamed(AppRoutes.passengerMain);
      return;
    }

    if (result.role == 'conductor') {
      ref.invalidate(conductorStateProvider);
      ref.invalidate(driverRouteProvider);
      ref.invalidate(driverAforoProvider);
    }

    _showSuccess('Bienvenido, conductor!');
    Navigator.of(context).pushReplacementNamed(AppRoutes.driverMain);
  }

  Future<void> _runLogin(
    String action,
    Future<AuthLoginResult> Function(AuthService auth) request, {
    String fallbackEmail = '',
  }) async {
    if (_isLoading) return;

    setState(() {
      _isLoading = true;
      _loadingAction = action;
    });

    try {
      final result = await request(ref.read(authServiceProvider))
          .timeout(const Duration(seconds: 18));
      await _finishLogin(result, fallbackEmail);
    } on TimeoutException {
      _showError('Tiempo de respuesta agotado. Verifica tu conexion.');
    } on AuthException catch (e) {
      _showError(e.message);
    } catch (e) {
      _showError(_friendlyAuthError(e));
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _loadingAction = null;
        });
      }
    }
  }

  Future<void> _loginWithGoogle() {
    return _runLogin(
      'google',
      (auth) => auth.signInWithGoogle(),
    );
  }

  Future<void> _loginWithEmail() {
    final email = _emailCtrl.text.trim();
    final password = _pwdCtrl.text;

    if (email.isEmpty || password.isEmpty) {
      _showError('Ingresa correo y contrasena.');
      return Future.value();
    }

    return _runLogin(
      'email',
      (auth) => auth.signInWithEmailAndPassword(
        email: email,
        password: password,
      ),
      fallbackEmail: email,
    );
  }

  String _friendlyAuthError(Object error) {
    final errorMsg = error.toString();

    if (errorMsg.contains('user-not-found')) {
      return 'No existe una cuenta con ese correo.';
    }
    if (errorMsg.contains('wrong-password')) {
      return 'Contrasena incorrecta.';
    }
    if (errorMsg.contains('invalid-credential')) {
      return 'Credenciales invalidas. Verifica correo y contrasena.';
    }
    if (errorMsg.contains('network-request-failed')) {
      return 'Error de red. Verifica tu conexion a internet.';
    }
    if (errorMsg.contains('too-many-requests')) {
      return 'Demasiados intentos. Intenta mas tarde.';
    }

    return errorMsg;
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.of(context).size;
    final compact = size.height < 720;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Stack(
        children: [
          const _LoginBackground(),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(
                  24,
                  compact ? 18 : 32,
                  24,
                  compact ? 18 : 32,
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 430),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _BrandHeader(compact: compact),
                      SizedBox(height: compact ? 18 : 28),
                      _LoginPanel(
                        isLoading: _isLoading,
                        loadingAction: _loadingAction,
                        emailCtrl: _emailCtrl,
                        pwdCtrl: _pwdCtrl,
                        onGooglePressed: _loginWithGoogle,
                        onEmailPressed: _loginWithEmail,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _LoginBackground extends StatelessWidget {
  const _LoginBackground();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            AppColors.primary,
            AppColors.primaryLight,
            AppColors.background,
          ],
          stops: [0, 0.5, 0.5],
        ),
      ),
      child: Align(
        alignment: Alignment.bottomCenter,
        child: Container(
          height: MediaQuery.of(context).size.height * 0.52,
          decoration: const BoxDecoration(
            color: AppColors.background,
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          ),
        ),
      ),
    );
  }
}

class _BrandHeader extends StatelessWidget {
  final bool compact;

  const _BrandHeader({required this.compact});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: compact ? 78 : 92,
          height: compact ? 78 : 92,
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.18),
                blurRadius: 24,
                offset: const Offset(0, 12),
              ),
            ],
          ),
          child: Image.asset(
            'assets/images/logotecsup.png',
            fit: BoxFit.contain,
          ),
        ),
        const SizedBox(height: 18),
        const Text(
          'TecBus',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Colors.white,
            fontSize: 34,
            fontWeight: FontWeight.w800,
            letterSpacing: 0,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'Transporte institucional Tecsup',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Colors.white.withValues(alpha: 0.82),
            fontSize: 14,
            fontWeight: FontWeight.w500,
            letterSpacing: 0,
          ),
        ),
      ],
    );
  }
}

class _LoginPanel extends StatelessWidget {
  final bool isLoading;
  final String? loadingAction;
  final TextEditingController emailCtrl;
  final TextEditingController pwdCtrl;
  final VoidCallback onGooglePressed;
  final VoidCallback onEmailPressed;

  const _LoginPanel({
    required this.isLoading,
    required this.loadingAction,
    required this.emailCtrl,
    required this.pwdCtrl,
    required this.onGooglePressed,
    required this.onEmailPressed,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: AppColors.primary.withValues(alpha: 0.12),
            blurRadius: 28,
            offset: const Offset(0, 18),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text(
            'Inicia sesion',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 22,
              fontWeight: FontWeight.w800,
              letterSpacing: 0,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Usa tu cuenta institucional. El sistema identificara automaticamente tu rol.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 22),
          _GoogleButton(
            isLoading: isLoading && loadingAction == 'google',
            enabled: !isLoading,
            onPressed: onGooglePressed,
          ),
          const SizedBox(height: 16),
          _DividerLabel(label: 'O ingresa con correo y contrasena'),
          const SizedBox(height: 14),
          _EmailLoginForm(
            isLoading: isLoading,
            loadingAction: loadingAction,
            emailCtrl: emailCtrl,
            pwdCtrl: pwdCtrl,
            onEmailPressed: onEmailPressed,
          ),
        ],
      ),
    );
  }
}

class _GoogleButton extends StatelessWidget {
  final bool isLoading;
  final bool enabled;
  final VoidCallback onPressed;

  const _GoogleButton({
    required this.isLoading,
    required this.enabled,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 54,
      child: OutlinedButton(
        onPressed: enabled ? onPressed : null,
        style: OutlinedButton.styleFrom(
          backgroundColor: Colors.white,
          side: const BorderSide(color: AppColors.borderDark),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
        ),
        child: isLoading
            ? const SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : const Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  _GoogleMark(),
                  SizedBox(width: 12),
                  Text(
                    'Continuar con Google',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0,
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

class _GoogleMark extends StatelessWidget {
  const _GoogleMark();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 28,
      height: 28,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: Colors.white,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.border),
      ),
      child: const Text(
        'G',
        style: TextStyle(
          color: Color(0xFF4285F4),
          fontWeight: FontWeight.w800,
          fontSize: 16,
          letterSpacing: 0,
        ),
      ),
    );
  }
}

class _DividerLabel extends StatelessWidget {
  final String label;

  const _DividerLabel({required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Expanded(child: Divider(color: AppColors.border)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10),
          child: Text(
            label,
            style: const TextStyle(
              color: AppColors.textMuted,
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        const Expanded(child: Divider(color: AppColors.border)),
      ],
    );
  }
}

class _EmailLoginForm extends StatefulWidget {
  final bool isLoading;
  final String? loadingAction;
  final TextEditingController emailCtrl;
  final TextEditingController pwdCtrl;
  final VoidCallback onEmailPressed;

  const _EmailLoginForm({
    required this.isLoading,
    required this.loadingAction,
    required this.emailCtrl,
    required this.pwdCtrl,
    required this.onEmailPressed,
  });

  @override
  State<_EmailLoginForm> createState() => _EmailLoginFormState();
}

class _EmailLoginFormState extends State<_EmailLoginForm> {
  bool _obscurePassword = true;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: widget.emailCtrl,
          enabled: !widget.isLoading,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(
            labelText: 'Correo institucional',
            prefixIcon: Icon(Icons.mail_outline),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: widget.pwdCtrl,
          enabled: !widget.isLoading,
          obscureText: _obscurePassword,
          decoration: InputDecoration(
            labelText: 'Contrasena',
            prefixIcon: const Icon(Icons.lock_outline),
            suffixIcon: IconButton(
              icon: Icon(
                _obscurePassword
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
              onPressed: () {
                setState(() => _obscurePassword = !_obscurePassword);
              },
            ),
          ),
        ),
        const SizedBox(height: 14),
        SizedBox(
          height: 50,
          child: ElevatedButton(
            onPressed: widget.isLoading ? null : widget.onEmailPressed,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            child: widget.isLoading && widget.loadingAction == 'email'
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Text(
                    'Ingresar',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
          ),
        ),
      ],
    );
  }
}
