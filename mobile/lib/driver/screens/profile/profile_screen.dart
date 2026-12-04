// lib/screens/profile/profile_screen.dart
// Perfil del Conductor — Top On

import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;
import '../../../core/constants/app_colors.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/utils/auth_headers.dart';
import '../../../routes/app_routes.dart';
import '../../providers/conductor_state_provider.dart';
import '../../providers/driver_scan_provider.dart';
import 'personal_data_screen.dart';
import 'vehicle_info_screen.dart';
import 'trip_history_screen.dart';
import 'driver_settings_screen.dart';
import 'driver_support_screen.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  bool _isUploadingPhoto = false;

  static const _items = [
    _MenuItem(Icons.person_outline_rounded, 'Mis Datos Personales'),
    _MenuItem(Icons.directions_bus_outlined, 'Información del Vehículo'),
    _MenuItem(Icons.history_rounded, 'Historial de Recorridos'),
    _MenuItem(Icons.settings_outlined, 'Configuración'),
    _MenuItem(Icons.support_agent_rounded, 'Soporte Técnico'),
  ];

  Future<void> _pickAndUploadPhoto() async {
    final picker = ImagePicker();
    final XFile? file = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 800,
      imageQuality: 70,
    );
    if (file == null) return;

    setState(() => _isUploadingPhoto = true);
    try {
      final bytes = await file.readAsBytes();
      final base64Str = base64Encode(bytes);
      final uid = Supabase.instance.client.auth.currentUser?.id ?? '';
      if (uid.isEmpty) throw Exception('No hay sesión de usuario activa');

      final url = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/conductores/$uid/foto');
      final headers = await buildAuthHeaders(extra: {'Content-Type': 'application/json'});
      final response = await http.put(
        url,
        headers: headers,
        body: json.encode({
          'foto_base64': base64Str,
          'mime_type': 'image/jpeg',
        }),
      );

      if (response.statusCode == 200) {
        final body = json.decode(response.body);
        final newFotoUrl = body['foto_url'] as String?;
        if (newFotoUrl != null) {
          ref.read(conductorStateProvider.notifier).updateFotoUrl(newFotoUrl);
        }
        await ref.read(conductorStateProvider.notifier).refresh();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Foto de perfil actualizada con éxito')),
          );
        }
      } else {
        throw Exception('Error HTTP ${response.statusCode}');
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al subir foto: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _isUploadingPhoto = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final supabaseUser = Supabase.instance.client.auth.currentUser;
    final driverName = (conductorState?.nombre.isNotEmpty == true)
        ? conductorState!.nombre
        : ((supabaseUser?.userMetadata?['nombre'] as String?) ?? 'Conductor');
    final busPlate = (conductorState?.busPlaca.isNotEmpty == true)
        ? conductorState!.busPlaca
        : 'Sin bus';
    final licenseCat = (conductorState?.licencia.isNotEmpty == true)
        ? conductorState!.licencia
        : 'A-IIIa';
    final rutaName = (conductorState?.rutaNombre.isNotEmpty == true)
        ? conductorState!.rutaNombre
        : (conductorState?.rutaId.isNotEmpty == true ? 'Ruta ${conductorState!.rutaId}' : 'Sin ruta asignada');

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: Text('Mi Perfil', style: GoogleFonts.poppins(
          color: AppColors.textPrimary, fontSize: 16, fontWeight: FontWeight.w700)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: AppColors.border, height: 1)),
      ),
      body: SingleChildScrollView(
        child: Column(children: [
          // Avatar header
          _buildProfileHeader(driverName, rutaName, conductorState?.fotoUrl),

          const SizedBox(height: 16),

          // Bus and license details card
          _buildDriverStatsCard(busPlate, licenseCat),

          const SizedBox(height: 16),

          // Opciones
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              children: _items.asMap().entries.map((e) {
                final isLast = e.key == _items.length - 1;
                return _buildListItem(context, e.value, isLast, e.key);
              }).toList(),
            ),
          ),

          const SizedBox(height: 24),

          // Cerrar sesión
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: GestureDetector(
              onTap: () => _confirmLogout(context),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 15),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  const Icon(Icons.logout_rounded, color: AppColors.error, size: 20),
                  const SizedBox(width: 8),
                  Text('Cerrar sesión', style: GoogleFonts.poppins(
                    fontSize: 14, fontWeight: FontWeight.w700, color: AppColors.error)),
                ]),
              ),
            ),
          ),

          const SizedBox(height: 24),

          Text('Top On Conductor v1.0.0', style: GoogleFonts.poppins(
            fontSize: 11, color: AppColors.textMuted)),
          Text('Sistema de Telemetría Institucional', style: GoogleFonts.poppins(
            fontSize: 11, color: AppColors.textMuted)),
          const SizedBox(height: 100),
        ]),
      ),
    );
  }

  Widget _buildProfileHeader(String name, String ruta, String? fotoUrl) {
    return Container(
      width: double.infinity,
      color: Colors.white,
      padding: const EdgeInsets.symmetric(vertical: 28),
      child: Column(children: [
        Stack(
          children: [
            Container(
              width: 84, height: 84,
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
                        errorBuilder: (_, __, ___) => const Icon(Icons.person, size: 48, color: AppColors.primary),
                      )
                    : const Icon(Icons.person, size: 48, color: AppColors.primary),
              ),
            ),
            Positioned(
              bottom: 0,
              right: 0,
              child: GestureDetector(
                onTap: _isUploadingPhoto ? null : _pickAndUploadPhoto,
                child: Container(
                  width: 30,
                  height: 30,
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2),
                  ),
                  child: _isUploadingPhoto
                      ? const Padding(
                          padding: EdgeInsets.all(6),
                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                        )
                      : const Icon(Icons.camera_alt, color: Colors.white, size: 16),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(name, style: GoogleFonts.poppins(
          fontSize: 16, fontWeight: FontWeight.w800, color: AppColors.textPrimary)),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          decoration: BoxDecoration(
            color: AppColors.primary.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
          ),
          child: Text('Ruta: $ruta', style: GoogleFonts.poppins(
            fontSize: 11, fontWeight: FontWeight.w600, color: AppColors.primary)),
        ),
      ]),
    );
  }

  Widget _buildDriverStatsCard(String plate, String license) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _StatItem(
            icon: Icons.assignment_ind_rounded,
            label: 'Licencia',
            value: license,
          ),
          Container(width: 1, height: 40, color: AppColors.border),
          _StatItem(
            icon: Icons.directions_bus_rounded,
            label: 'Placa Bus',
            value: plate,
          ),
          Container(width: 1, height: 40, color: AppColors.border),
          const _StatItem(
            icon: Icons.star_rate_rounded,
            label: 'Calificación',
            value: '5.0',
          ),
        ],
      ),
    );
  }

  Widget _buildListItem(BuildContext context, _MenuItem item, bool isLast, int index) {
    return Column(children: [
      ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        leading: Container(
          width: 38, height: 38,
          decoration: BoxDecoration(
            color: AppColors.primary.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(item.icon, color: AppColors.primary, size: 20),
        ),
        title: Text(item.label, style: GoogleFonts.poppins(
          fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.textPrimary)),
        trailing: const Icon(Icons.chevron_right_rounded,
          color: AppColors.textMuted, size: 22),
        onTap: () => _navigateTo(context, index),
      ),
      if (!isLast) const Divider(height: 1, indent: 68, endIndent: 16),
    ]);
  }

  void _navigateTo(BuildContext context, int index) {
    final destinations = <Widget>[
      const PersonalDataScreen(),
      const VehicleInfoScreen(),
      const TripHistoryScreen(),
      const DriverSettingsScreen(),
      const DriverSupportScreen(),
    ];
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => destinations[index]),
    );
  }

  void _confirmLogout(BuildContext context) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Cerrar sesión', style: GoogleFonts.poppins(
          fontWeight: FontWeight.w700, color: AppColors.textPrimary)),
        content: Text('¿Estás seguro que deseas cerrar sesión de la unidad?',
          style: GoogleFonts.poppins(fontSize: 13, color: AppColors.textSecondary)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Cancelar', style: GoogleFonts.poppins(
              color: AppColors.textMuted, fontWeight: FontWeight.w600)),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.pop(context);
              ref.invalidate(conductorStateProvider);
              ref.invalidate(driverRouteProvider);
              ref.invalidate(driverAforoProvider);
              try {
                await Supabase.instance.client.auth.signOut();
              } catch (_) {}
              if (context.mounted) {
                Navigator.pushNamedAndRemoveUntil(
                  context,
                  AppRoutes.login,
                  (route) => false);
              }
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.error,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8))),
            child: Text('Salir', style: GoogleFonts.poppins(
              color: Colors.white, fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }
}

class _StatItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _StatItem({
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(icon, color: AppColors.primary, size: 20),
        const SizedBox(height: 4),
        Text(value, style: GoogleFonts.poppins(
          fontSize: 14, fontWeight: FontWeight.w800, color: AppColors.textPrimary)),
        Text(label, style: GoogleFonts.poppins(
          fontSize: 9, color: AppColors.textMuted, fontWeight: FontWeight.w500)),
      ],
    );
  }
}

class _MenuItem {
  final IconData icon;
  final String label;
  const _MenuItem(this.icon, this.label);
}
