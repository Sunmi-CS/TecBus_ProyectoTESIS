// lib/auth/screens/welcome_screen.dart
// Pantalla Inicial (Welcome) con dos opciones

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../../core/constants/app_colors.dart';
import '../../routes/app_routes.dart';

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.primary,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 40.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Spacer(),
              
              // Logo T de TecBus
              SvgPicture.asset(
                'assets/images/splash-t.svg',
                height: 160,
              )
              .animate()
              .scale(duration: 600.ms, curve: Curves.easeOutBack)
              .fadeIn(duration: 600.ms),
              
              const SizedBox(height: 32),
              
              // Nombre de la App
              const Text(
                'TecBus',
                style: TextStyle(
                  fontFamily: 'Arial',
                  fontSize: 36,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              )
              .animate()
              .slideY(begin: 0.2, delay: 200.ms, duration: 500.ms)
              .fadeIn(delay: 200.ms, duration: 500.ms),
              
              const Spacer(),
              
              // Botón 1: TECSUP (Iniciar sesión)
              SizedBox(
                width: double.infinity,
                height: 56,
                child: ElevatedButton(
                  onPressed: () => Navigator.pushNamed(context, AppRoutes.login),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.accent,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    elevation: 0,
                  ),
                  child: const Text(
                    'TECSUP',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: AppColors.primaryDark,
                      letterSpacing: 1.2,
                    ),
                  ),
                ),
              )
              .animate()
              .slideY(begin: 0.2, delay: 400.ms, duration: 500.ms)
              .fadeIn(delay: 400.ms, duration: 500.ms),
              
              const SizedBox(height: 16),
              
              // Botón 2: Acerca de Tecsup Transportes (Onboarding)
              SizedBox(
                width: double.infinity,
                height: 56,
                child: OutlinedButton(
                  onPressed: () => Navigator.pushNamed(context, AppRoutes.onboarding),
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(color: Colors.white.withValues(alpha: 0.5), width: 1.5),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: const Text(
                    'Acerca de Tecsup Transportes',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w500,
                      color: Colors.white,
                    ),
                  ),
                ),
              )
              .animate()
              .slideY(begin: 0.2, delay: 500.ms, duration: 500.ms)
              .fadeIn(delay: 500.ms, duration: 500.ms),
              
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}
