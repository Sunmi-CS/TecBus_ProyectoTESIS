// lib/shared/widgets/stop_preview_sheet.dart
// Modal compartido para mostrar vista previa fotográfica (Mapillary) de un paradero

import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../../core/constants/app_colors.dart';
import '../../core/constants/app_constants.dart';

void showStopPreviewSheet(
  BuildContext context, {
  String? stopId,
  required String code,
  required String name,
  String specification = '',
}) {
  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => StopPreviewSheet(
      stopId: stopId,
      code: code,
      name: name,
      specification: specification,
    ),
  );
}

class StopPreviewSheet extends StatefulWidget {
  final String? stopId;
  final String code;
  final String name;
  final String specification;

  const StopPreviewSheet({
    super.key,
    this.stopId,
    required this.code,
    required this.name,
    this.specification = '',
  });

  @override
  State<StopPreviewSheet> createState() => _StopPreviewSheetState();
}

class _StopPreviewSheetState extends State<StopPreviewSheet> {
  bool _loading = true;
  Map<String, dynamic>? _foto;
  String? _reason;

  @override
  void initState() {
    super.initState();
    _fetchStopPhoto();
  }

  Future<void> _fetchStopPhoto() async {
    final stopId = widget.stopId;
    if (stopId == null || stopId.isEmpty) {
      if (mounted) {
        setState(() {
          _loading = false;
          _reason = 'Paradero sin ID de imagen registrado';
        });
      }
      return;
    }

    try {
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/paraderos/$stopId/foto',
      );
      final res = await http.get(url).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body) as Map<String, dynamic>;
        if (mounted) {
          setState(() {
            _foto = decoded['foto'] as Map<String, dynamic>?;
            _reason = decoded['razon']?.toString();
            _loading = false;
          });
        }
        return;
      }
    } catch (_) {}

    if (mounted) {
      setState(() {
        _loading = false;
        _reason = 'No se pudo cargar la vista previa del paradero';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final photoUrl = _foto?['url']?.toString();
    final distanceMeters = _foto?['distancia_metros'];

    return Container(
      margin: const EdgeInsets.all(14),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.16),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  widget.code.isNotEmpty ? widget.code : 'PARADERO',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  widget.name,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close_rounded, color: AppColors.textMuted),
              ),
            ],
          ),
          if (widget.specification.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              widget.specification,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13,
              ),
            ),
          ],
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Container(
              height: 190,
              width: double.infinity,
              color: const Color(0xFFF3F6FA),
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : (photoUrl != null && photoUrl.isNotEmpty)
                      ? Stack(
                          fit: StackFit.expand,
                          children: [
                            Image.network(
                              photoUrl,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => const Center(
                                child: Text(
                                  'Error al mostrar la imagen',
                                  style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                                ),
                              ),
                            ),
                            Positioned(
                              left: 10,
                              bottom: 10,
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: Colors.black.withValues(alpha: 0.65),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  distanceMeters != null
                                      ? 'Mapillary · a ${distanceMeters}m'
                                      : '© Mapillary contributors',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        )
                      : Center(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(Icons.photo_camera_outlined,
                                    color: AppColors.textMuted, size: 32),
                                const SizedBox(height: 8),
                                Text(
                                  _reason ?? 'Sin fotografía referencial disponible en este punto',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    color: AppColors.textMuted,
                                    fontSize: 12,
                                  ),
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
