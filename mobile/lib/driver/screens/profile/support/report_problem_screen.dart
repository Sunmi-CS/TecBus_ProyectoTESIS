// lib/driver/screens/profile/support/report_problem_screen.dart
// Pantalla: Reportar Problema — abre el formulario de incidencias existente

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_constants.dart';
import '../../../../core/utils/auth_headers.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class ReportProblemScreen extends StatefulWidget {
  const ReportProblemScreen({super.key});

  @override
  State<ReportProblemScreen> createState() => _ReportProblemScreenState();
}

class _ReportProblemScreenState extends State<ReportProblemScreen> {
  String? _selectedType = 'Tráfico';
  String _priority = 'medium';
  final _descCtrl = TextEditingController();
  bool _attachedPhoto = false;
  bool _sendGps = true;
  String? _fotoBase64;
  bool _isLoading = false;
  bool _isSuccess = false;

  final _types = [
    ('Tráfico', Icons.traffic_rounded, AppColors.warning),
    ('Accidente', Icons.car_crash_rounded, AppColors.error),
    ('Falla mecánica', Icons.build_rounded, AppColors.info),
    ('Emergencia', Icons.emergency_rounded, AppColors.error),
    ('Desvío de ruta', Icons.alt_route_rounded, AppColors.warning),
  ];

  final ImagePicker _picker = ImagePicker();

  @override
  void dispose() {
    _descCtrl.dispose();
    super.dispose();
  }

  Future<String?> _getActiveTripId() async {
    try {
      final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      final headers = await buildAuthHeaders();
      final response = await http.get(
        Uri.parse(
          '${AppConstants.postgrestBaseUrl}/api/pg/viajes?conductor_uid=$uid&estado=en_ruta',
        ),
        headers: headers,
      );
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (data is List && data.isNotEmpty) return data[0]['id'].toString();
      }
    } catch (e) {
      debugPrint('Error getting trip id: $e');
    }
    return null;
  }

  Future<void> _takePhoto() async {
    try {
      final XFile? photo = await _picker.pickImage(
        source: ImageSource.camera,
        maxWidth: 800,
        imageQuality: 70,
      );
      if (photo != null) {
        final bytes = await photo.readAsBytes();
        final base64Str = base64Encode(bytes);
        setState(() {
          _fotoBase64 = base64Str;
          _attachedPhoto = true;
        });
      }
    } catch (e) {
      debugPrint('Error taking photo: $e');
    }
  }

  Future<void> _submitIncident() async {
    if (_selectedType == null) return;
    setState(() => _isLoading = true);

    try {
      final viajeActivoId = await _getActiveTripId();
      final url =
          Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/incidencias');

      final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      final headers = await buildAuthHeaders(extra: {'Content-Type': 'application/json'});
      final response = await http.post(
        url,
        headers: headers,
        body: json.encode({
          'viaje_activo_id': viajeActivoId != null ? int.tryParse(viajeActivoId) : null,
          'bus_id': uid,
          'conductor_uid': uid,
          'tipo': _selectedType,
          'descripcion': _descCtrl.text.trim(),
          'latitud': _sendGps ? AppConstants.baseLat : null,
          'longitud': _sendGps ? AppConstants.baseLng : null,
          'foto_base64': _fotoBase64,
        }),
      );

      if (!mounted) return;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        setState(() {
          _isLoading = false;
          _isSuccess = true;
        });
      } else {
        throw Exception('Error al enviar: ${response.statusCode}');
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error al reportar: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isSuccess) {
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
            'Reportar Problema',
            style: GoogleFonts.poppins(
              color: AppColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 70,
                  height: 70,
                  decoration: const BoxDecoration(
                    color: AppColors.success,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.check_rounded,
                      color: Colors.white, size: 40),
                ).animate().scale(
                    duration: 400.ms, curve: Curves.bounceOut),
                const SizedBox(height: 20),
                Text(
                  'REPORTE ENVIADO',
                  style: GoogleFonts.poppins(
                    fontSize: 18,
                    fontWeight: FontWeight.w900,
                    color: AppColors.success,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  'La central de operaciones ha recibido tu reporte de "$_selectedType". La alerta ha sido propagada.',
                  style: GoogleFonts.poppins(
                    fontSize: 13,
                    color: AppColors.textSecondary,
                    height: 1.5,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 32),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () => Navigator.pop(context),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      padding:
                          const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10)),
                    ),
                    child: Text(
                      'ENTENDIDO',
                      style: GoogleFonts.poppins(
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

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
          'Reportar Problema',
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
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 1. Tipo de incidencia
            Text(
              'Tipo de incidencia:',
              style: GoogleFonts.poppins(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _types.map((t) {
                final sel = _selectedType == t.$1;
                return GestureDetector(
                  onTap: _isLoading
                      ? null
                      : () => setState(() => _selectedType = t.$1),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: sel
                          ? t.$3
                          : t.$3.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                          color: t.$3.withValues(alpha: 0.4)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(t.$2,
                            color: sel ? Colors.white : t.$3,
                            size: 15),
                        const SizedBox(width: 6),
                        Text(
                          t.$1,
                          style: GoogleFonts.poppins(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: sel ? Colors.white : t.$3,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 20),

            // 2. Prioridad
            Text(
              'Prioridad:',
              style: GoogleFonts.poppins(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                _PriorityChip(
                  label: 'Baja',
                  color: AppColors.success,
                  isSelected: _priority == 'low',
                  onTap: _isLoading
                      ? null
                      : () => setState(() => _priority = 'low'),
                ),
                const SizedBox(width: 8),
                _PriorityChip(
                  label: 'Media',
                  color: AppColors.warning,
                  isSelected: _priority == 'medium',
                  onTap: _isLoading
                      ? null
                      : () => setState(() => _priority = 'medium'),
                ),
                const SizedBox(width: 8),
                _PriorityChip(
                  label: 'Alta / Crítica',
                  color: AppColors.error,
                  isSelected: _priority == 'high',
                  onTap: _isLoading
                      ? null
                      : () => setState(() => _priority = 'high'),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // 3. Descripción
            Text(
              'Descripción / Comentarios:',
              style: GoogleFonts.poppins(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _descCtrl,
              maxLines: 3,
              enabled: !_isLoading,
              style: GoogleFonts.poppins(
                  fontSize: 13, color: AppColors.textPrimary),
              decoration: InputDecoration(
                hintText: 'Añade detalles adicionales del problema...',
                hintStyle: GoogleFonts.poppins(
                    fontSize: 12, color: AppColors.textMuted),
                filled: true,
                fillColor: Colors.white,
                contentPadding: const EdgeInsets.all(14),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(10),
                  borderSide:
                      const BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(10),
                  borderSide:
                      const BorderSide(color: AppColors.primary),
                ),
              ),
            ),
            const SizedBox(height: 20),

            // 4. Foto
            Text(
              'Evidencia fotográfica:',
              style: GoogleFonts.poppins(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: _isLoading
                  ? null
                  : () {
                      if (_attachedPhoto) {
                        setState(() {
                          _attachedPhoto = false;
                          _fotoBase64 = null;
                        });
                      } else {
                        _takePhoto();
                      }
                    },
              child: _attachedPhoto && _fotoBase64 != null
                  ? Container(
                      width: double.infinity,
                      height: 120,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.border),
                        image: DecorationImage(
                          image: MemoryImage(
                              base64Decode(_fotoBase64!)),
                          fit: BoxFit.cover,
                        ),
                      ),
                      child: Stack(children: [
                        Positioned(
                          top: 8,
                          right: 8,
                          child: Container(
                            decoration: const BoxDecoration(
                                color: Colors.black54,
                                shape: BoxShape.circle),
                            padding: const EdgeInsets.all(4),
                            child: const Icon(Icons.close,
                                color: Colors.white, size: 14),
                          ),
                        ),
                      ]),
                    )
                  : Container(
                      width: double.infinity,
                      padding:
                          const EdgeInsets.symmetric(vertical: 18),
                      decoration: BoxDecoration(
                        color: AppColors.background,
                        borderRadius: BorderRadius.circular(10),
                        border:
                            Border.all(color: AppColors.border),
                      ),
                      child: Column(children: [
                        const Icon(Icons.camera_alt_outlined,
                            color: AppColors.textMuted, size: 26),
                        const SizedBox(height: 6),
                        Text(
                          'Toca para tomar foto',
                          style: GoogleFonts.poppins(
                              fontSize: 11,
                              color: AppColors.textMuted,
                              fontWeight: FontWeight.w600),
                        ),
                      ]),
                    ),
            ),
            const SizedBox(height: 20),

            // 5. GPS
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.background,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(children: [
                const Icon(Icons.location_on_rounded,
                    color: AppColors.primary, size: 20),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Adjuntar coordenadas GPS',
                        style: GoogleFonts.poppins(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      Text(
                        'Lat: ${AppConstants.baseLat}, Lng: ${AppConstants.baseLng}',
                        style: GoogleFonts.poppins(
                            fontSize: 10, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: _sendGps,
                  activeThumbColor: AppColors.primary,
                  onChanged: _isLoading
                      ? null
                      : (v) => setState(() => _sendGps = v),
                ),
              ]),
            ),

            const SizedBox(height: 28),

            // Botón enviar
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed:
                    (_selectedType != null && !_isLoading)
                        ? _submitIncident
                        : null,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  padding:
                      const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10)),
                ),
                child: _isLoading
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: Colors.white))
                    : Text(
                        'REPORTAR AHORA',
                        style: GoogleFonts.poppins(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
              ),
            ),

            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }
}

class _PriorityChip extends StatelessWidget {
  final String label;
  final Color color;
  final bool isSelected;
  final VoidCallback? onTap;

  const _PriorityChip({
    required this.label,
    required this.color,
    required this.isSelected,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding:
            const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color:
              isSelected ? color : color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withValues(alpha: 0.4)),
        ),
        child: Text(
          label,
          style: GoogleFonts.poppins(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color:
                isSelected ? Colors.white : color,
          ),
        ),
      ),
    );
  }
}
