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

    const Color primaryBlue = Color(0xFF0C4198);

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SingleChildScrollView(
        child: Column(children: [
          // Avatar header moderno con degradado institucional
          _buildProfileHeader(driverName, rutaName, conductorState?.fotoUrl),

          const SizedBox(height: 16),

          // Bus and license details card
          _buildDriverStatsCard(busPlate, licenseCat),

          const SizedBox(height: 18),

          // Opciones
          Padding(
            padding: const EdgeInsets.only(left: 22, bottom: 8),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'OPCIONES DE CUENTA',
                style: GoogleFonts.poppins(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: const Color(0xFF64748B),
                  letterSpacing: 1.0,
                ),
              ),
            ),
          ),
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 18),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFE2E8F0)),
              boxShadow: [
                BoxShadow(
                  color: primaryBlue.withValues(alpha: 0.05),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: Column(
                children: _items.asMap().entries.map((e) {
                  final isLast = e.key == _items.length - 1;
                  return _buildListItem(context, e.value, isLast, e.key);
                }).toList(),
              ),
            ),
          ),

          const SizedBox(height: 24),

          // Cerrar sesión
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18),
            child: SizedBox(
              width: double.infinity,
              height: 50,
              child: OutlinedButton.icon(
                onPressed: () => _confirmLogout(context),
                icon: const Icon(Icons.logout_rounded, color: Color(0xFFDC2626), size: 20),
                label: Text(
                  'Cerrar sesión',
                  style: GoogleFonts.poppins(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFFDC2626),
                  ),
                ),
                style: OutlinedButton.styleFrom(
                  backgroundColor: const Color(0xFFFEF2F2),
                  side: BorderSide(color: const Color(0xFFDC2626).withValues(alpha: 0.35)),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
              ),
            ),
          ),

          const SizedBox(height: 22),

          Text('Top On Conductor v1.0.0', style: GoogleFonts.poppins(
            fontSize: 11, color: AppColors.textMuted, fontWeight: FontWeight.w600)),
          Text('Sistema de Telemetría Institucional', style: GoogleFonts.poppins(
            fontSize: 10.5, color: AppColors.textMuted)),
          const SizedBox(height: 100),
        ]),
      ),
    );
  }

  Widget _buildProfileHeader(String name, String ruta, String? fotoUrl) {
    const Color primaryBlue = Color(0xFF0C4198);

    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0C4198), Color(0xFF062356)],
        ),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 26),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Mi Perfil',
                  style: GoogleFonts.poppins(
                    color: Colors.white,
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Stack(
                children: [
                  Container(
                    width: 88,
                    height: 88,
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: const Color(0xFF69BD04), width: 2.2),
                      color: Colors.white,
                    ),
                    child: ClipOval(
                      child: (fotoUrl != null && fotoUrl.isNotEmpty)
                          ? Image.network(
                              fotoUrl,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => const Icon(
                                Icons.person,
                                size: 46,
                                color: primaryBlue,
                              ),
                            )
                          : const Icon(Icons.person, size: 46, color: primaryBlue),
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
                          color: const Color(0xFF69BD04),
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                        ),
                        child: _isUploadingPhoto
                            ? const Padding(
                                padding: EdgeInsets.all(6),
                                child: CircularProgressIndicator(
                                  color: Colors.white,
                                  strokeWidth: 2,
                                ),
                              )
                            : const Icon(Icons.camera_alt, color: Colors.white, size: 15),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                name,
                textAlign: TextAlign.center,
                style: GoogleFonts.poppins(
                  fontSize: 17.5,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.25)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.route_rounded, size: 14, color: Color(0xFF86EFAC)),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        'Ruta: $ruta',
                        overflow: TextOverflow.ellipsis,
                        style: GoogleFonts.poppins(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDriverStatsCard(String plate, String license) {
    const Color primaryBlue = Color(0xFF0C4198);

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 18),
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: primaryBlue.withValues(alpha: 0.05),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _StatItem(
            icon: Icons.assignment_ind_rounded,
            label: 'Licencia',
            value: license,
            color: primaryBlue,
          ),
          Container(width: 1, height: 42, color: const Color(0xFFE2E8F0)),
          _StatItem(
            icon: Icons.directions_bus_rounded,
            label: 'Placa Bus',
            value: plate,
            color: const Color(0xFF0284C7),
          ),
          Container(width: 1, height: 42, color: const Color(0xFFE2E8F0)),
          const _StatItem(
            icon: Icons.star_rate_rounded,
            label: 'Calificación',
            value: '5.0',
            color: Color(0xFFEAB308),
          ),
        ],
      ),
    );
  }

  Widget _buildListItem(BuildContext context, _MenuItem item, bool isLast, int index) {
    const Color primaryBlue = Color(0xFF0C4198);

    return Column(children: [
      ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 3),
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: const Color(0xFFEAF1FB),
            borderRadius: BorderRadius.circular(11),
          ),
          child: Icon(item.icon, color: primaryBlue, size: 20),
        ),
        title: Text(
          item.label,
          style: GoogleFonts.poppins(
            fontSize: 13.5,
            fontWeight: FontWeight.w600,
            color: const Color(0xFF0F172A),
          ),
        ),
        trailing: const Icon(Icons.chevron_right_rounded,
            color: Color(0xFF94A3B8), size: 22),
        onTap: () => _navigateTo(context, index),
      ),
      if (!isLast)
        const Divider(height: 1, indent: 68, endIndent: 16, color: Color(0xFFF1F5F9)),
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
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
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
              backgroundColor: const Color(0xFFDC2626),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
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
  final Color color;

  const _StatItem({
    required this.icon,
    required this.label,
    required this.value,
    this.color = const Color(0xFF0C4198),
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(7),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.1),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: color, size: 19),
        ),
        const SizedBox(height: 5),
        Text(value, style: GoogleFonts.poppins(
          fontSize: 13.5, fontWeight: FontWeight.w800, color: const Color(0xFF0F172A))),
        Text(label, style: GoogleFonts.poppins(
          fontSize: 9.5, color: const Color(0xFF64748B), fontWeight: FontWeight.w600)),
      ],
    );
  }
}

class _MenuItem {
  final IconData icon;
  final String label;
  const _MenuItem(this.icon, this.label);
}
