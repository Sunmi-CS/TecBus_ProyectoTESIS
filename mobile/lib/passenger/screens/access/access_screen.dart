// lib/passenger/screens/access/access_screen.dart
// Pantalla de Acceso (Validación facial)
// ignore_for_file: dead_code

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/passenger_providers.dart';

class PassengerAccessScreen extends ConsumerWidget {
  const PassengerAccessScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final user = ref.watch(currentUserProvider);
    final detail = ref.watch(passengerDetailProvider).valueOrNull;
    final info = detail?['info_institucional'] as Map<String, dynamic>?;
    final acceso = detail?['acceso_transporte'] as Map<String, dynamic>?;

    final accesoEstado = (acceso?['estado'] ?? 'habilitado').toString().toLowerCase();
    final isFacialOperational = accesoEstado != 'restringido' &&
        accesoEstado != 'suspendido' &&
        accesoEstado != 'bloqueado' &&
        (info?['autorizado_transporte'] ?? true) == true &&
        (info?['pertenece_institucion'] ?? true) == true;
    final motivoAcceso = acceso?['motivo']?.toString();
    final displayName = (info?['nombre']?.toString().isNotEmpty == true)
        ? info!['nombre'].toString()
        : (user?.name ?? '');
    final studentCode = (info?['codigo_institucional']?.toString().isNotEmpty == true)
        ? info!['codigo_institucional'].toString()
        : (user?.studentCode ?? '');
    final tipoInstitucional = (info?['tipo_institucional']?.toString().isNotEmpty == true)
        ? info!['tipo_institucional'].toString().toUpperCase()
        : (user?.roleLabel ?? '');

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          strings.campusAccess,
          style: const TextStyle(
            color: AppColors.primary,
            fontWeight: FontWeight.bold,
            fontSize: 18,
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Status de Reconocimiento Facial
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: isFacialOperational ? AppColors.success.withValues(alpha: 0.5) : Colors.red.withValues(alpha: 0.5),
                  width: 2,
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.02),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  )
                ],
              ),
              child: Column(
                children: [
                  Icon(
                    isFacialOperational ? Icons.face_retouching_natural : Icons.face_retouching_off,
                    size: 64,
                    color: isFacialOperational ? AppColors.success : Colors.red,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    strings.facialTitle,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    strings.facialSubtitle,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    decoration: BoxDecoration(
                      color: isFacialOperational ? AppColors.success.withValues(alpha: 0.1) : Colors.red.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      isFacialOperational ? strings.facialOk : strings.facialFail,
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: isFacialOperational ? AppColors.success : Colors.red,
                      ),
                    ),
                  ),
                ],
              ),
            ),
                        const SizedBox(height: 24),
            
            // Credencial Biométrica Digital
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: AppColors.border),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.02),
                    blurRadius: 15,
                    offset: const Offset(0, 8),
                  )
                ],
              ),
              child: Column(
                children: [
                  // Encabezado Credencial
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.shield_outlined, color: AppColors.primary, size: 18),
                          SizedBox(width: 8),
                          Text(
                            'CREDENCIAL DIGITAL',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: AppColors.primary,
                              letterSpacing: 0.8,
                            ),
                          ),
                        ],
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: (isFacialOperational ? AppColors.success : Colors.red).withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          isFacialOperational ? 'VERIFICADA' : 'RESTRINGIDO',
                          style: TextStyle(
                            fontSize: 9,
                            fontWeight: FontWeight.bold,
                            color: isFacialOperational ? AppColors.success : Colors.red,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),

                  // Avatar o Inicial
                  Container(
                    width: 96,
                    height: 96,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: [AppColors.primary, AppColors.primaryDark],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.primary.withValues(alpha: 0.2),
                          blurRadius: 10,
                          offset: const Offset(0, 4),
                        )
                      ],
                    ),
                    child: Center(
                      child: Text(
                        displayName.isNotEmpty
                            ? displayName.substring(0, 1).toUpperCase()
                            : 'T',
                        style: const TextStyle(
                          fontSize: 40,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),

                  // Nombre del Alumno
                  Text(
                    displayName,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: AppColors.textPrimary,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 4),

                  // Código y Rol
                  Text(
                    '$tipoInstitucional  •  ID: $studentCode',
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  if (!isFacialOperational && motivoAcceso != null && motivoAcceso.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      motivoAcceso,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 12,
                        color: Colors.red,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                  const SizedBox(height: 24),

                  const Divider(height: 1, color: AppColors.border),
                  const SizedBox(height: 20),

                  // Instrucciones de uso biométrico
                  _InstructionRow(
                    icon: Icons.directions_bus_filled_outlined,
                    title: 'Al abordar el bus institucional',
                    subtitle: 'Ubíquese frente a la cámara de la cabina del conductor. Su ingreso al aforo se registrará automáticamente.',
                  ),
                  const SizedBox(height: 16),
                  _InstructionRow(
                    icon: Icons.door_sliding_outlined,
                    title: 'Ingreso peatonal al campus',
                    subtitle: 'Las cámaras de los accesos principales escanearán su rostro permitiendo la apertura de torniquetes automáticamente.',
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _InstructionRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;

  const _InstructionRow({
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: AppColors.primary.withValues(alpha: 0.05),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: AppColors.primary, size: 20),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 11,
                  color: AppColors.textSecondary,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
