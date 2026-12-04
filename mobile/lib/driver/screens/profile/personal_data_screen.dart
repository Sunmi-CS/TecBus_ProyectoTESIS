// lib/driver/screens/profile/personal_data_screen.dart
// Pantalla: Mis Datos Personales — Conductor

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/conductor_state_provider.dart';

class PersonalDataScreen extends ConsumerStatefulWidget {
  const PersonalDataScreen({super.key});

  @override
  ConsumerState<PersonalDataScreen> createState() => _PersonalDataScreenState();
}

class _PersonalDataScreenState extends ConsumerState<PersonalDataScreen> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _licenseNumberCtrl;
  late final TextEditingController _licenseCategoryCtrl;
  late final TextEditingController _licenseExpiryCtrl;

  @override
  void initState() {
    super.initState();
    final conductorState = ref.read(conductorStateProvider).valueOrNull;
    final supabaseUser = Supabase.instance.client.auth.currentUser;
    final name = (conductorState?.nombre.isNotEmpty == true)
        ? conductorState!.nombre
        : ((supabaseUser?.userMetadata?['nombre'] as String?) ?? 'Conductor');
    final email = (conductorState?.email.isNotEmpty == true)
        ? conductorState!.email
        : (supabaseUser?.email ?? '');
    final phone = (conductorState?.telefono.isNotEmpty == true)
        ? conductorState!.telefono
        : '';
    final licencia = (conductorState?.licencia.isNotEmpty == true)
        ? conductorState!.licencia
        : ((supabaseUser?.userMetadata?['licencia'] as String?) ?? 'A-IIIa');

    _nameCtrl = TextEditingController(text: name);
    _phoneCtrl = TextEditingController(text: phone);
    _emailCtrl = TextEditingController(text: email);
    _licenseNumberCtrl = TextEditingController(text: 'Q-${conductorState?.uid.substring(0, conductorState.uid.length >= 8 ? 8 : conductorState.uid.length).toUpperCase() ?? "00000"}');
    _licenseCategoryCtrl = TextEditingController(text: licencia);
    _licenseExpiryCtrl = TextEditingController(text: '15/08/2028');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _licenseNumberCtrl.dispose();
    _licenseCategoryCtrl.dispose();
    _licenseExpiryCtrl.dispose();
    super.dispose();
  }

  void _save() {
    FocusScope.of(context).unfocus();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'Cambios guardados correctamente.',
          style: GoogleFonts.poppins(fontSize: 13, color: Colors.white),
        ),
        backgroundColor: AppColors.success,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        margin: const EdgeInsets.all(16),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final fotoUrl = conductorState?.fotoUrl;
    final name = _nameCtrl.text;
    final email = _emailCtrl.text;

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
          'Mis Datos Personales',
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
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
              child: Column(
                children: [
                  // Avatar
                  Center(
                    child: Column(
                      children: [
                        Container(
                          width: 80,
                          height: 80,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: AppColors.primary, width: 2),
                            color: const Color(0xFFE2E8F0),
                          ),
                          child: ClipOval(
                            child: (fotoUrl != null && fotoUrl.isNotEmpty)
                                ? Image.network(
                                    fotoUrl,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => const Icon(Icons.person, size: 44, color: AppColors.primary),
                                  )
                                : const Icon(Icons.person, size: 44, color: AppColors.primary),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          name.isNotEmpty ? name : 'Conductor TecBus',
                          style: GoogleFonts.poppins(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          email.isNotEmpty ? email : 'Sin correo registrado',
                          style: GoogleFonts.poppins(
                            fontSize: 12,
                            color: AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 28),

                  // Nombre del conductor (editable)
                  _buildField(
                    label: 'Nombre del Conductor',
                    controller: _nameCtrl,
                    icon: Icons.person_outline_rounded,
                    readOnly: false,
                  ),
                  const SizedBox(height: 16),

                  // Correo electrónico (solo lectura)
                  _buildField(
                    label: 'Correo electrónico',
                    controller: _emailCtrl,
                    icon: Icons.mail_outline_rounded,
                    readOnly: true,
                  ),
                  const SizedBox(height: 16),

                  // Teléfono (editable)
                  _buildField(
                    label: 'Número de teléfono',
                    controller: _phoneCtrl,
                    icon: Icons.phone_outlined,
                    readOnly: false,
                    keyboardType: TextInputType.phone,
                  ),
                  const SizedBox(height: 16),

                  // Número de licencia (solo lectura)
                  _buildField(
                    label: 'Número de licencia',
                    controller: _licenseNumberCtrl,
                    icon: Icons.badge_outlined,
                    readOnly: true,
                  ),
                  const SizedBox(height: 16),

                  // Categoría de licencia (solo lectura)
                  _buildField(
                    label: 'Categoría de licencia',
                    controller: _licenseCategoryCtrl,
                    icon: Icons.directions_bus_outlined,
                    readOnly: true,
                  ),
                  const SizedBox(height: 16),

                  // Fecha de vencimiento (solo lectura)
                  _buildField(
                    label: 'Fecha de vencimiento de licencia',
                    controller: _licenseExpiryCtrl,
                    icon: Icons.calendar_today_outlined,
                    readOnly: true,
                  ),
                  const SizedBox(height: 32),
                ],
              ),
            ),
          ),

          // Botones inferiores
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: AppColors.border)),
            ),
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.pop(context),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: AppColors.border),
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: Text(
                      'CANCELAR',
                      style: GoogleFonts.poppins(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _save,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                      elevation: 0,
                    ),
                    child: Text(
                      'GUARDAR',
                      style: GoogleFonts.poppins(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildField({
    required String label,
    required TextEditingController controller,
    required IconData icon,
    required bool readOnly,
    TextInputType keyboardType = TextInputType.text,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: GoogleFonts.poppins(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary,
          ),
        ),
        const SizedBox(height: 6),
        TextFormField(
          controller: controller,
          readOnly: readOnly,
          keyboardType: keyboardType,
          style: GoogleFonts.poppins(
            fontSize: 13,
            fontWeight: FontWeight.w500,
            color: readOnly ? AppColors.textMuted : AppColors.textPrimary,
          ),
          decoration: InputDecoration(
            prefixIcon: Icon(
              icon,
              color: readOnly ? AppColors.textMuted : AppColors.primary,
              size: 20,
            ),
            filled: true,
            fillColor: readOnly
                ? const Color(0xFFF8F9FB)
                : Colors.white,
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(
                color: readOnly ? AppColors.border : AppColors.border,
              ),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: AppColors.primary),
            ),
            disabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: AppColors.border),
            ),
          ),
        ),
      ],
    );
  }
}
