// lib/driver/screens/profile/vehicle_info_screen.dart
// Pantalla: Información del Vehículo — Solo lectura

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/conductor_state_provider.dart';

class VehicleInfoScreen extends ConsumerWidget {
  const VehicleInfoScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final busId = conductorState?.busId.isNotEmpty == true ? conductorState!.busId : 'Sin bus asignado';
    final busPlate = conductorState?.busPlaca.isNotEmpty == true ? conductorState!.busPlaca : 'Sin placa';
    final busCapacity = (conductorState?.capacidadMaxima != null && conductorState!.capacidadMaxima > 0)
        ? conductorState.capacidadMaxima
        : 40;
    final busRoute = conductorState?.rutaNombre.isNotEmpty == true
        ? conductorState!.rutaNombre
        : (conductorState?.rutaId.isNotEmpty == true ? 'Ruta ${conductorState!.rutaId}' : 'Sin ruta asignada');

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.textPrimary, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Información del Vehículo',
          style: GoogleFonts.poppins(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: AppColors.border, height: 1),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: Column(
          children: [
            // Imagen del bus + título
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                children: [
                  Image.asset(
                    'assets/images/bus.png',
                    height: 160,
                    fit: BoxFit.contain,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Unidad Asignada',
                    style: GoogleFonts.poppins(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    busId,
                    style: GoogleFonts.poppins(
                      fontSize: 12,
                      color: AppColors.textMuted,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 20),

            // Cuadrícula de datos
            Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              padding: const EdgeInsets.all(20),
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: _InfoField(
                          label: 'Placa',
                          value: busPlate,
                        ),
                      ),
                      const SizedBox(width: 16),
                      const Expanded(
                        child: _InfoField(
                          label: 'Marca',
                          value: 'Mercedes-Benz',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      const Expanded(
                        child: _InfoField(
                          label: 'Modelo',
                          value: 'OF-1721',
                        ),
                      ),
                      const SizedBox(width: 16),
                      const Expanded(
                        child: _InfoField(
                          label: 'Año',
                          value: '2022',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: _InfoField(
                          label: 'Capacidad Máxima',
                          value: '$busCapacity pasajeros',
                        ),
                      ),
                      const SizedBox(width: 16),
                      const Expanded(
                        child: _InfoField(
                          label: 'Estado',
                          value: 'Activo',
                          valueColor: AppColors.success,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  _InfoField(
                    label: 'Ruta Asignada',
                    value: busRoute,
                    valueColor: AppColors.primary,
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

class _InfoField extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;

  const _InfoField({
    required this.label,
    required this.value,
    this.valueColor,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: GoogleFonts.poppins(
            fontSize: 11,
            fontWeight: FontWeight.w500,
            color: AppColors.textMuted,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: GoogleFonts.poppins(
            fontSize: 14,
            fontWeight: FontWeight.w700,
            color: valueColor ?? AppColors.textPrimary,
          ),
        ),
      ],
    );
  }
}
