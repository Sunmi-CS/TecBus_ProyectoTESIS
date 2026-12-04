// lib/driver/screens/incidents/incidents_screen.dart
// Pantalla completa para visualizar y gestionar incidencias del conductor

import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import 'package:latlong2/latlong.dart';

import '../../../core/constants/app_colors.dart';
import '../../../core/constants/app_constants.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/utils/auth_headers.dart';
import '../../../data/models/models.dart';
import '../dashboard/dashboard_screen.dart';

class IncidentsScreen extends StatefulWidget {
  const IncidentsScreen({super.key});

  @override
  State<IncidentsScreen> createState() => _IncidentsScreenState();
}

class _IncidentsScreenState extends State<IncidentsScreen> {
  List<IncidentModel> _incidents = [];
  bool _isLoading = true;
  String _selectedFilter = 'all'; // 'all', 'open', 'in_progress', 'resolved'
  Timer? _refreshTimer;

  @override
  void initState() {
    super.initState();
    _fetchIncidents();
    _refreshTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) _fetchIncidents();
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _fetchIncidents() async {
    setState(() => _isLoading = true);
    try {
      final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/incidencias?conductor_uid=$uid',
      );
      final headers = await buildAuthHeaders();
      final response = await http.get(
        url,
        headers: headers,
      ).timeout(AppConstants.networkTimeout);

      if (response.statusCode == 200) {
        final decoded = json.decode(response.body);
        final List<dynamic> data = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : (decoded is List ? decoded : []);
        setState(() {
          _incidents = data.map((e) => IncidentModel.fromJson(e as Map<String, dynamic>)).toList();
          _isLoading = false;
        });
      } else {
        throw Exception('Error del servidor: Código ${response.statusCode}');
      }
    } catch (e) {
      setState(() => _isLoading = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cargar incidencias: $e')),
        );
      }
    }
  }

  List<IncidentModel> get _filteredIncidents {
    if (_selectedFilter == 'all') return _incidents;
    return _incidents.where((i) => i.status == _selectedFilter).toList();
  }

  String _formatTimeAgo(DateTime dt) {
    final diff = DateTime.now().difference(dt.toLocal());
    if (diff.inSeconds < 60) return 'Hace un momento';
    if (diff.inMinutes < 60) return 'Hace ${diff.inMinutes} min';
    if (diff.inHours < 24) return 'Hace ${diff.inHours} h';
    return 'Hace ${diff.inDays} d';
  }

  IconData _getIconForType(String type) {
    switch (type) {
      case 'Tráfico':
        return Icons.traffic_rounded;
      case 'Accidente':
        return Icons.car_crash_rounded;
      case 'Falla mecánica':
        return Icons.build_rounded;
      case 'Emergencia':
        return Icons.emergency_rounded;
      case 'Desvío de ruta':
        return Icons.alt_route_rounded;
      default:
        return Icons.warning_amber_rounded;
    }
  }

  Color _getColorForType(String type) {
    switch (type) {
      case 'Accidente':
      case 'Emergencia':
        return AppColors.error;
      case 'Tráfico':
      case 'Desvío de ruta':
        return AppColors.warning;
      case 'Falla mecánica':
        return AppColors.info;
      default:
        return Colors.blueGrey;
    }
  }

  Color _getColorForPriority(String priority) {
    switch (priority) {
      case 'high':
        return AppColors.error;
      case 'medium':
        return AppColors.warning;
      default:
        return AppColors.success;
    }
  }

  String _getPriorityLabel(String priority) {
    switch (priority) {
      case 'high':
        return 'Alta / Crítica';
      case 'medium':
        return 'Media';
      default:
        return 'Baja';
    }
  }

  Color _getColorForStatus(String status) {
    switch (status) {
      case 'resolved':
        return AppColors.success;
      case 'in_progress':
        return AppColors.info;
      default:
        return AppColors.error;
    }
  }

  String _getStatusLabel(String status) {
    switch (status) {
      case 'resolved':
        return 'Resuelta';
      case 'in_progress':
        return 'En progreso';
      default:
        return 'Abierta';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.textPrimary),
        title: Text(
          'Reporte de Incidencias',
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
          _buildFilterChips(),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _fetchIncidents,
              color: AppColors.primary,
              child: _isLoading && _incidents.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : _filteredIncidents.isEmpty
                      ? _buildEmptyState()
                      : ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 80),
                          itemCount: _filteredIncidents.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 12),
                          itemBuilder: (context, index) {
                            final incident = _filteredIncidents[index];
                            return _buildIncidentCard(incident)
                                .animate()
                                .fadeIn(duration: 300.ms, delay: (index * 50).ms)
                                .slideY(begin: 0.1);
                          },
                        ),
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          showModalBottomSheet(
            context: context,
            isScrollControlled: true,
            backgroundColor: Colors.transparent,
            builder: (_) => const IncidentSheet(),
          ).then((_) => _fetchIncidents());
        },
        backgroundColor: AppColors.primary,
        child: const Icon(Icons.add_rounded, size: 28, color: Colors.white),
      ),
    );
  }

  Widget _buildFilterChips() {
    final filters = [
      ('all', 'Todas'),
      ('open', 'Abiertas'),
      ('in_progress', 'En progreso'),
      ('resolved', 'Resueltas'),
    ];
    return Container(
      height: 40,
      margin: const EdgeInsets.symmetric(vertical: 12),
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: filters.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (_, i) {
          final filter = filters[i];
          final isSelected = _selectedFilter == filter.$1;
          final color = isSelected ? AppColors.primary : Colors.white;
          final textColor = isSelected ? Colors.white : AppColors.textPrimary;
          final borderColor = isSelected ? AppColors.primary : AppColors.border;

          return GestureDetector(
            onTap: () => setState(() => _selectedFilter = filter.$1),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                color: color,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: borderColor),
                boxShadow: isSelected
                    ? [
                        BoxShadow(
                          color: AppColors.primary.withValues(alpha: 0.15),
                          blurRadius: 4,
                          offset: const Offset(0, 2),
                        )
                      ]
                    : null,
              ),
              child: Center(
                child: Text(
                  filter.$2,
                  style: GoogleFonts.poppins(
                    fontSize: 12,
                    fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                    color: textColor,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildEmptyState() {
    return SingleChildScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      child: Container(
        height: MediaQuery.of(context).size.height * 0.6,
        alignment: Alignment.center,
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFF1F3F5),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.check_circle_outline_rounded,
                color: AppColors.success,
                size: 64,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Sin incidencias',
              style: GoogleFonts.poppins(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'No hay reportes que coincidan con la categoría seleccionada.',
              style: GoogleFonts.poppins(
                fontSize: 12,
                color: AppColors.textMuted,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildIncidentCard(IncidentModel incident) {
    final typeColor = _getColorForType(incident.type);
    final statusColor = _getColorForStatus(incident.status);

    return GestureDetector(
      onTap: () => _showIncidentDetail(incident),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.015),
              blurRadius: 8,
              offset: const Offset(0, 3),
            )
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: typeColor.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    _getIconForType(incident.type),
                    color: typeColor,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        incident.type,
                        style: GoogleFonts.poppins(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      Text(
                        _formatTimeAgo(incident.createdAt),
                        style: GoogleFonts.poppins(
                          fontSize: 11,
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    _getStatusLabel(incident.status).toUpperCase(),
                    style: GoogleFonts.poppins(
                      color: statusColor,
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              incident.description,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: GoogleFonts.poppins(
                fontSize: 13,
                color: AppColors.textSecondary,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 12),
            const Divider(height: 1, color: AppColors.border),
            const SizedBox(height: 12),
            Row(
              children: [
                // Badge de prioridad
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: _getColorForPriority(incident.priority).withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(
                      color: _getColorForPriority(incident.priority).withValues(alpha: 0.2),
                    ),
                  ),
                  child: Text(
                    'Prioridad: ${_getPriorityLabel(incident.priority)}',
                    style: GoogleFonts.poppins(
                      color: _getColorForPriority(incident.priority),
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const Spacer(),
                // Iconos adjuntos
                if (incident.fotoBase64 != null && incident.fotoBase64!.isNotEmpty)
                  const Padding(
                    padding: EdgeInsets.only(left: 8.0),
                    child: Icon(Icons.image_rounded, size: 16, color: AppColors.textMuted),
                  ),
                if (incident.latitud != null && incident.longitud != null)
                  const Padding(
                    padding: EdgeInsets.only(left: 8.0),
                    child: Icon(Icons.location_on_rounded, size: 16, color: AppColors.textMuted),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => _showIncidentDetail(incident),
                icon: const Icon(Icons.info_outline_rounded, size: 16),
                label: Text(
                  'VER DETALLES',
                  style: GoogleFonts.poppins(fontSize: 11, fontWeight: FontWeight.w700),
                ),
                style: OutlinedButton.styleFrom(
                  foregroundColor: typeColor,
                  side: BorderSide(color: typeColor.withValues(alpha: 0.35)),
                  padding: const EdgeInsets.symmetric(vertical: 9),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showIncidentDetail(IncidentModel incident) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return _IncidentDetailSheet(
          incident: incident,
          onStatusUpdated: () {
            Navigator.pop(context);
            _fetchIncidents();
          },
          onDeleted: () {
            Navigator.pop(context);
            _fetchIncidents();
          },
        );
      },
    );
  }
}

class _IncidentDetailSheet extends StatefulWidget {
  final IncidentModel incident;
  final VoidCallback onStatusUpdated;
  final VoidCallback onDeleted;

  const _IncidentDetailSheet({
    required this.incident,
    required this.onStatusUpdated,
    required this.onDeleted,
  });

  @override
  State<_IncidentDetailSheet> createState() => _IncidentDetailSheetState();
}

class _IncidentDetailSheetState extends State<_IncidentDetailSheet> {
  bool _isUpdating = false;

  Future<void> _updateStatus(String newStatus) async {
    setState(() => _isUpdating = true);
    try {
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/incidencias/${widget.incident.id}',
      );
      final headers = await buildAuthHeaders(extra: {'Content-Type': 'application/json'});
      final response = await http.put(
        url,
        headers: headers,
        body: json.encode({'estado': newStatus}),
      );

      if (response.statusCode == 200) {
        widget.onStatusUpdated();
      } else {
        throw Exception('Código de respuesta: ${response.statusCode}');
      }
    } catch (e) {
      setState(() => _isUpdating = false);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error al actualizar estado: $e')),
      );
    }
  }

  Future<void> _deleteIncident() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(
          '¿Eliminar reporte?',
          style: GoogleFonts.poppins(fontWeight: FontWeight.w700),
        ),
        content: Text(
          'Esta acción es permanente y eliminará la incidencia del sistema.',
          style: GoogleFonts.poppins(),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(
              'CANCELAR',
              style: GoogleFonts.poppins(color: AppColors.textMuted),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
            child: Text(
              'ELIMINAR',
              style: GoogleFonts.poppins(color: Colors.white, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() => _isUpdating = true);
    try {
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/incidencias/${widget.incident.id}',
      );
      final headers = await buildAuthHeaders();
      final response = await http.delete(url, headers: headers);

      if (response.statusCode == 200) {
        widget.onDeleted();
      } else {
        throw Exception('Código de respuesta: ${response.statusCode}');
      }
    } catch (e) {
      setState(() => _isUpdating = false);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error al eliminar incidencia: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final incident = widget.incident;
    final typeColor = _getColorForType(incident.type);
    final statusColor = _getColorForStatus(incident.status);

    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(20),
          topRight: Radius.circular(20),
        ),
      ),
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: typeColor.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  _getIconForType(incident.type),
                  color: typeColor,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      incident.type,
                      style: GoogleFonts.poppins(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    Text(
                      'Reportado por Conductor',
                      style: GoogleFonts.poppins(
                        fontSize: 11,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              if (_isUpdating)
                const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else
                IconButton(
                  icon: const Icon(Icons.delete_outline_rounded, color: AppColors.error),
                  onPressed: _deleteIncident,
                ),
            ],
          ),
          const Divider(height: 24, color: AppColors.border),

          // Scrollable content
          Flexible(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _buildDetailBadge('Prioridad', _getPriorityLabel(incident.priority), _getColorForPriority(incident.priority)),
                      _buildDetailBadge('Estado', _getStatusLabel(incident.status).toUpperCase(), statusColor),
                    ],
                  ),
                  const SizedBox(height: 16),

                  Text(
                    'Descripción:',
                    style: GoogleFonts.poppins(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    incident.description,
                    style: GoogleFonts.poppins(
                      fontSize: 13,
                      color: AppColors.textPrimary,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Mostrar Foto si existe
                  if (incident.fotoBase64 != null && incident.fotoBase64!.isNotEmpty) ...[
                    Text(
                      'Evidencia fotográfica:',
                      style: GoogleFonts.poppins(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        width: double.infinity,
                        height: 180,
                        decoration: BoxDecoration(
                          border: Border.all(color: AppColors.border),
                        ),
                        child: Image.memory(
                          base64Decode(incident.fotoBase64!),
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => const Center(
                            child: Icon(Icons.broken_image, size: 40, color: AppColors.textMuted),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],

                  // Mostrar Mapa si tiene coordenadas
                  if (incident.latitud != null && incident.longitud != null) ...[
                    Text(
                      'Ubicación del suceso:',
                      style: GoogleFonts.poppins(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      height: 180,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: FlutterMap(
                          options: MapOptions(
                            initialCenter: LatLng(incident.latitud!, incident.longitud!),
                            initialZoom: 15.0,
                          ),
                          children: [
                            TileLayer(
                              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                              userAgentPackageName: 'com.tecbus.driver',
                            ),
                            MarkerLayer(
                              markers: [
                                Marker(
                                  point: LatLng(incident.latitud!, incident.longitud!),
                                  width: 40,
                                  height: 40,
                                  child: const Icon(
                                    Icons.location_on_rounded,
                                    color: Colors.red,
                                    size: 36,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],
                ],
              ),
            ),
          ),

          const Divider(height: 24, color: AppColors.border),

          // Botones de Acción
          if (incident.status != 'resolved')
            Row(
              children: [
                if (incident.status == 'open') ...[
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _isUpdating ? null : () => _updateStatus('in_progress'),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: AppColors.primary),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      child: Text(
                        'ATENDER INCIDENCIA',
                        style: GoogleFonts.poppins(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primary,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                ],
                Expanded(
                  child: ElevatedButton(
                    onPressed: _isUpdating ? null : () => _updateStatus('resolved'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.success,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: Text(
                      'RESOLVER AHORA',
                      style: GoogleFonts.poppins(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ],
            )
          else
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => Navigator.pop(context),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
                child: Text(
                  'CERRAR DETALLES',
                  style: GoogleFonts.poppins(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
              ),
            ),
          SizedBox(height: MediaQuery.of(context).viewInsets.bottom),
        ],
      ),
    );
  }

  Widget _buildDetailBadge(String title, String value, Color color) {
    return Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: GoogleFonts.poppins(fontSize: 9, color: AppColors.textMuted, fontWeight: FontWeight.w600),
          ),
          Text(
            value,
            style: GoogleFonts.poppins(fontSize: 11, color: color, fontWeight: FontWeight.w800),
          ),
        ],
      ),
    );
  }

  IconData _getIconForType(String type) {
    switch (type) {
      case 'Tráfico':
        return Icons.traffic_rounded;
      case 'Accidente':
        return Icons.car_crash_rounded;
      case 'Falla mecánica':
        return Icons.build_rounded;
      case 'Emergencia':
        return Icons.emergency_rounded;
      case 'Desvío de ruta':
        return Icons.alt_route_rounded;
      default:
        return Icons.warning_amber_rounded;
    }
  }

  Color _getColorForType(String type) {
    switch (type) {
      case 'Accidente':
      case 'Emergencia':
        return AppColors.error;
      case 'Tráfico':
      case 'Desvío de ruta':
        return AppColors.warning;
      case 'Falla mecánica':
        return AppColors.info;
      default:
        return Colors.blueGrey;
    }
  }

  Color _getColorForPriority(String priority) {
    switch (priority) {
      case 'high':
        return AppColors.error;
      case 'medium':
        return AppColors.warning;
      default:
        return AppColors.success;
    }
  }

  String _getPriorityLabel(String priority) {
    switch (priority) {
      case 'high':
        return 'Alta / Crítica';
      case 'medium':
        return 'Media';
      default:
        return 'Baja';
    }
  }

  Color _getColorForStatus(String status) {
    switch (status) {
      case 'resolved':
        return AppColors.success;
      case 'in_progress':
        return AppColors.info;
      default:
        return AppColors.error;
    }
  }

  String _getStatusLabel(String status) {
    switch (status) {
      case 'resolved':
        return 'Resuelta';
      case 'in_progress':
        return 'En progreso';
      default:
        return 'Abierta';
    }
  }
}
