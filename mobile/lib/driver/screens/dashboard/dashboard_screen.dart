// lib/screens/dashboard/dashboard_screen.dart
// Dashboard Principal del Conductor — Top On

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:latlong2/latlong.dart' hide Path;
import '../../../core/constants/app_colors.dart';
import '../notifications/notifications_screen.dart';
import '../../../shared/widgets/tecsup_header.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../providers/driver_scan_provider.dart';
import '../../providers/conductor_state_provider.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/utils/auth_headers.dart';
import 'package:image_picker/image_picker.dart';
import '../incidents/incidents_screen.dart';

class DashboardScreen extends ConsumerStatefulWidget {
  final Function(int)? onNavigate;
  const DashboardScreen({super.key, this.onNavigate});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {

  bool _routeStarted = true;
  Timer? _timer;
  DateTime _now = DateTime.now();

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  LatLng _positionAtTime(List<LatLng> points, DateTime now) {
    if (points.isEmpty) return const LatLng(AppConstants.baseLat, AppConstants.baseLng);
    const cycleSeconds = 720;
    final elapsed  = (now.millisecondsSinceEpoch ~/ 1000) % cycleSeconds;
    return _positionOnPath(points, elapsed / cycleSeconds);
  }

  LatLng _positionOnPath(List<LatLng> points, double progress) {
    if (points.length == 1) return points.first;
    final dist    = const Distance();
    final lengths = <double>[];
    var total     = 0.0;
    for (var i = 0; i < points.length - 1; i++) {
      final l = dist.as(LengthUnit.Meter, points[i], points[i + 1]);
      lengths.add(l);
      total += l;
    }
    var target = total * progress.clamp(0.0, 1.0);
    for (var i = 0; i < lengths.length; i++) {
      if (target <= lengths[i]) {
        final p = lengths[i] == 0 ? 0.0 : target / lengths[i];
        return LatLng(
          points[i].latitude  + (points[i + 1].latitude  - points[i].latitude)  * p,
          points[i].longitude + (points[i + 1].longitude - points[i].longitude) * p,
        );
      }
      target -= lengths[i];
    }
    return points.last;
  }

  int _nearestStop(List<LatLng> stops, LatLng position) {
    final dist     = const Distance();
    var nearest    = 0;
    var nearestM   = double.infinity;
    for (var i = 0; i < stops.length; i++) {
      final m = dist.as(LengthUnit.Meter, position, stops[i]);
      if (m < nearestM) { nearest = i; nearestM = m; }
    }
    return nearest;
  }

  @override
  Widget build(BuildContext context) {
    final routeDataAsync = ref.watch(driverRouteProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [
          _buildHeader(),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 100),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  routeDataAsync.when(
                    data: (data) => _buildRouteCard(data),
                    loading: () => const SizedBox(
                      height: 120,
                      child: Center(child: CircularProgressIndicator()),
                    ),
                    error: (err, stack) => _buildRouteCardError(err.toString()),
                  ),
                  const SizedBox(height: 16),
                  _buildAforo(),
                  const SizedBox(height: 16),
                  _buildQuickActions(),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ── HEADER ─────────────────────────────────────────────────────────────────
  String? _safeSupabaseDriverName() {
    try {
      return Supabase.instance.client.auth.currentUser?.userMetadata?['nombre']
          as String?;
    } catch (_) {
      return null;
    }
  }

  Widget _buildHeader() {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final supabaseName = _safeSupabaseDriverName();
    final firebaseUser = FirebaseAuth.instance.currentUser;
    final driverName = (conductorState?.nombre.isNotEmpty == true)
        ? conductorState!.nombre
        : (supabaseName ?? firebaseUser?.displayName ?? 'Conductor');
    final busPlate = (conductorState?.busPlaca.isNotEmpty == true)
        ? conductorState!.busPlaca
        : 'Sin bus';
    final photoUrl = conductorState?.fotoUrl;

    return TecsupHeader(
      gpsOn: true,
      unreadCount: 0,
      onNotificationTap: () => Navigator.push(context,
        MaterialPageRoute(builder: (_) => const NotificationsScreen())),
      onProfileTap: () => widget.onNavigate?.call(4),
      photoUrl: photoUrl,
      subtitle: 'Bienvenido,',
      routeName: driverName,
      badgeLeft: busPlate,
      badgeRight: _routeStarted ? 'EN RUTA' : 'STANDBY',
      routeActive: _routeStarted,
    );
  }

  // ── TARJETA DE RUTA ─────────────────────────────────────────────────────────
  Widget _buildRouteCard(DriverRouteData data) {
    final busPos  = _positionAtTime(data.points, _now);
    final nearest = _nearestStop(data.points, busPos);
    final currentStopName = data.stopNames.isNotEmpty
        ? data.stopNames[(nearest + 1).clamp(0, data.stopNames.length - 1)]
        : 'Fin de ruta';
    final routeDescription = 'Ruta activa · Turno ${data.routeTurn}';

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFF0C4198).withValues(alpha: 0.16), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0C4198).withValues(alpha: 0.06),
            blurRadius: 14,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF0C4198), Color(0xFF1D4ED8)],
                ),
                borderRadius: BorderRadius.circular(13),
              ),
              child: const Icon(Icons.route_rounded, color: Colors.white, size: 22),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    data.routeName.toUpperCase(),
                    style: GoogleFonts.poppins(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                  Text(
                    routeDescription,
                    style: GoogleFonts.poppins(
                      fontSize: 11.5,
                      color: const Color(0xFF64748B),
                      fontWeight: FontWeight.w500,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: const Color(0xFF69BD04).withValues(alpha: 0.5)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 6.5,
                    height: 6.5,
                    decoration: const BoxDecoration(
                      color: Color(0xFF16A34A),
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 5),
                  Text(
                    'ACTIVA',
                    style: GoogleFonts.poppins(
                      color: const Color(0xFF15803D),
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            ),
          ]),
          const SizedBox(height: 14),
          const Divider(height: 1, color: Color(0xFFE2E8F0)),
          const SizedBox(height: 14),
          Row(children: [
            _InfoChip(
              icon: Icons.access_time_rounded,
              label: 'Inicio',
              value: data.routeStartTime,
              accentColor: const Color(0xFF0C4198),
            ),
            const SizedBox(width: 10),
            _InfoChip(
              icon: Icons.location_on_rounded,
              label: 'Próximo paradero',
              value: currentStopName,
              accentColor: const Color(0xFF0284C7),
            ),
            const SizedBox(width: 10),
            const _InfoChip(
              icon: Icons.timer_rounded,
              label: 'Tiempo Estimado',
              value: '12 min',
              accentColor: Color(0xFF16A34A),
            ),
          ]),
        ],
      ),
    ).animate().fadeIn(duration: 400.ms).slideY(begin: 0.1);
  }



Widget _buildRouteCardError(String error) {
  debugPrint('ERROR AL CARGAR RUTA: $error');

  final isTimeout = error.toLowerCase().contains('timeout');

  return Container(
    width: double.infinity,
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(
        color: AppColors.error.withValues(alpha: 0.3),
      ),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          isTimeout
              ? 'Tiempo de espera agotado'
              : 'Error al cargar ruta',
          style: GoogleFonts.poppins(
            fontWeight: FontWeight.bold,
            color: AppColors.error,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          isTimeout
              ? 'No se pudo conectar con el servidor. '
                  'Comprueba tu conexión e inténtalo de nuevo.'
              : error.replaceFirst('Exception: ', ''),
          style: GoogleFonts.poppins(
            fontSize: 12,
            color: AppColors.textSecondary,
          ),
        ),
        const SizedBox(height: 12),
        ElevatedButton.icon(
          onPressed: () {
            ref.invalidate(conductorStateProvider);
            ref.invalidate(driverRouteProvider);
          },
          icon: const Icon(Icons.refresh),
          label: const Text('Reintentar'),
        ),
      ],
    ),
  );
}



  // ── AFORO REACTIVO AUTOMÁTICO ──────────────────────────────────────────────
  Widget _buildAforo() {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final capacity = (conductorState?.capacidadMaxima != null && conductorState!.capacidadMaxima > 0)
        ? conductorState.capacidadMaxima
        : 40;
    final count = ref.watch(driverAforoProvider);
    final ratio = count / capacity;
    final Color afoColor = ratio >= 1.0 ? AppColors.error
      : ratio >= 0.8 ? AppColors.warning
      : AppColors.success;

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: afoColor.withValues(alpha: 0.25), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: afoColor.withValues(alpha: 0.07),
            blurRadius: 14,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: afoColor.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(Icons.people_alt_rounded, color: afoColor, size: 20),
            ),
            const SizedBox(width: 10),
            Text(
              'AFORO EN VIVO',
              style: GoogleFonts.poppins(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: const Color(0xFF0F172A),
              ),
            ),
            const Spacer(),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: afoColor.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Text(
                '${(ratio * 100).toStringAsFixed(0)}%',
                style: GoogleFonts.poppins(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: afoColor,
                ),
              ),
            ),
          ]),
          const SizedBox(height: 14),
          // Barra de aforo
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: ratio.clamp(0.0, 1.0),
              minHeight: 12,
              backgroundColor: const Color(0xFFF1F5F9),
              valueColor: AlwaysStoppedAnimation<Color>(afoColor),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(children: [
                const Icon(Icons.info_outline_rounded, color: Color(0xFF64748B), size: 14),
                const SizedBox(width: 6),
                Text(
                  'Registro automático por escaneo',
                  style: GoogleFonts.poppins(
                    fontSize: 10.5,
                    color: const Color(0xFF64748B),
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ]),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                decoration: BoxDecoration(
                  color: const Color(0xFFEAF1FB),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '$count / $capacity plazas',
                  style: GoogleFonts.poppins(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF0C4198),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    ).animate().fadeIn(delay: 400.ms);
  }

  // ── ACCIONES RÁPIDAS ────────────────────────────────────────────────────────
  Widget _buildQuickActions() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Container(
              width: 4,
              height: 16,
              decoration: BoxDecoration(
                color: const Color(0xFF0C4198),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(width: 8),
            Text(
              'ACCIONES RÁPIDAS',
              style: GoogleFonts.poppins(
                fontSize: 13,
                fontWeight: FontWeight.w800,
                color: const Color(0xFF0F172A),
                letterSpacing: 0.4,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _QuickBtn(
                icon: Icons.face_rounded,
                label: 'Abordaje',
                subtitle: 'Escanear rostro',
                iconColor: const Color(0xFF0C4198),
                onTap: () => widget.onNavigate?.call(3),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _QuickBtn(
                icon: Icons.warning_amber_rounded,
                label: 'Incidencias',
                subtitle: 'Reportar alerta',
                iconColor: const Color(0xFFEA580C),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const IncidentsScreen())),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _QuickBtn(
                icon: Icons.history_rounded,
                label: 'Historial',
                subtitle: 'Ver viajes',
                iconColor: const Color(0xFF0284C7),
                onTap: () => _showHistorySheet(),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _QuickBtn(
                icon: Icons.map_outlined,
                label: 'GPS en vivo',
                subtitle: 'Mapa de ruta',
                iconColor: const Color(0xFF16A34A),
                onTap: () => widget.onNavigate?.call(2),
              ),
            ),
          ],
        ),
      ],
    ).animate().fadeIn(delay: 500.ms);
  }

  // ── BOTÓN INICIAR RUTA ──────────────────────────────────────────────────────
  // ignore: unused_element
  Widget _buildStartRouteBtn() {
    return GestureDetector(
      onTap: () => setState(() => _routeStarted = !_routeStarted),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 300),
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          color: _routeStarted ? AppColors.error : AppColors.primary,
          borderRadius: BorderRadius.circular(12),
          boxShadow: [BoxShadow(
            color: (_routeStarted ? AppColors.error : AppColors.primary)
              .withValues(alpha: 0.3),
            blurRadius: 12, offset: const Offset(0, 4))],
        ),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(_routeStarted ? Icons.stop_rounded : Icons.play_arrow_rounded,
            color: Colors.white, size: 24),
          const SizedBox(width: 10),
          Text(_routeStarted ? 'FINALIZAR RUTA' : 'INICIAR RUTA',
            style: GoogleFonts.poppins(
              color: Colors.white, fontSize: 15, fontWeight: FontWeight.w800,
              letterSpacing: 1)),
        ]),
      ),
    ).animate().fadeIn(delay: 600.ms).slideY(begin: 0.1);
  }

  // ignore: unused_element
  void _showIncidentSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const IncidentSheet(),
    );
  }

  void _showHistorySheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _HistorySheet(),
    );
  }
}

// ── Sub-widgets ───────────────────────────────────────────────────────────────

class _InfoChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color accentColor;
  const _InfoChip({
    required this.icon,
    required this.label,
    required this.value,
    this.accentColor = const Color(0xFF0C4198),
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 8),
        decoration: BoxDecoration(
          color: accentColor.withValues(alpha: 0.06),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: accentColor.withValues(alpha: 0.18)),
        ),
        child: Column(children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(
                  color: accentColor.withValues(alpha: 0.12),
                  blurRadius: 4,
                ),
              ],
            ),
            child: Icon(icon, color: accentColor, size: 16),
          ),
          const SizedBox(height: 6),
          Text(
            label,
            style: GoogleFonts.poppins(
              fontSize: 9,
              color: const Color(0xFF64748B),
              fontWeight: FontWeight.w600,
            ),
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: GoogleFonts.poppins(
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
              color: const Color(0xFF0F172A),
            ),
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ]),
      ),
    );
  }
}

// ignore: unused_element
class _StatCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color color;
  const _StatCard({required this.icon, required this.label,
    required this.value, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
      decoration: BoxDecoration(
        color: Colors.white, borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.02),
          blurRadius: 6, offset: const Offset(0, 2))]),
      child: Column(children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(8)),
          child: Icon(icon, color: color, size: 18),
        ),
        const SizedBox(height: 8),
        Text(value, style: GoogleFonts.poppins(
          fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textPrimary)),
        const SizedBox(height: 2),
        Text(label, style: GoogleFonts.poppins(
          fontSize: 9, color: AppColors.textMuted, fontWeight: FontWeight.w600),
          textAlign: TextAlign.center),
      ]),
    );
  }
}

class _QuickBtn extends StatelessWidget {
  final IconData icon;
  final String label;
  final String subtitle;
  final Color iconColor;
  final VoidCallback? onTap;
  const _QuickBtn({
    required this.icon,
    required this.label,
    this.subtitle = '',
    required this.iconColor,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: iconColor.withValues(alpha: 0.25), width: 1.2),
            boxShadow: [
              BoxShadow(
                color: iconColor.withValues(alpha: 0.06),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: iconColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: iconColor, size: 22),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: GoogleFonts.poppins(
                        fontSize: 13,
                        color: const Color(0xFF0F172A),
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (subtitle.isNotEmpty)
                      Text(
                        subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: GoogleFonts.poppins(
                          fontSize: 10.5,
                          color: const Color(0xFF64748B),
                          fontWeight: FontWeight.w500,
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
}

// ── Sheet de Incidencias ─────────────────────────────────────────────────────

class IncidentSheet extends StatefulWidget {
  const IncidentSheet({super.key});

  @override
  State<IncidentSheet> createState() => IncidentSheetState();
}

class IncidentSheetState extends State<IncidentSheet> {
  String? _selectedType = 'Accidente'; // Seleccionado por defecto según la imagen del usuario
  String _priority = 'medium'; // low, medium, high
  final _descCtrl = TextEditingController();
  final bool _sendGps = true;
  final List<String?> _fotosBase64 = [null, null, null];
  bool _isLoading = false;
  bool _isSuccess = false;

  final ImagePicker _picker = ImagePicker();


Future<String?> _getActiveTripId() async {
  try {
    final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
    final headers = await buildAuthHeaders();
    final response = await http
        .get(
          Uri.parse(
            '${AppConstants.postgrestBaseUrl}/api/pg/viajes?conductor_uid=$uid&estado=en_ruta',
          ),
          headers: headers,
        )
        .timeout(const Duration(seconds: 40));

    if (response.statusCode == 200) {
      final data = json.decode(response.body);

      if (data is List && data.isNotEmpty) {
        return data[0]['id'].toString();
      }
    } else {
      debugPrint(
        'Error HTTP al obtener viaje: ${response.statusCode}',
      );
    }
  } on TimeoutException {
    debugPrint('Tiempo agotado al obtener el ID del viaje (40 s)');
  } catch (e) {
    debugPrint('Error getting trip id: $e');
  }

  return null;
}

  Future<void> _takePhoto(int index) async {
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
          _fotosBase64[index] = base64Str;
        });
      }
    } catch (e) {
      debugPrint('Error taking photo: $e');
    }
  }

  void _removePhoto(int index) {
    setState(() {
      _fotosBase64[index] = null;
    });
  }

  @override
  void dispose() {
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _submitIncident() async {
    if (_selectedType == null) return;
    setState(() => _isLoading = true);

    try {
      final viajeActivoId = await _getActiveTripId();
      final conductorUid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      
      // Tomar el busId asignado desde el perfil del conductor
      String conductorBusId = '';
      try {
        final profileUrl = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/conductores/$conductorUid');
        final profileHeaders = await buildAuthHeaders();
        final profileRes = await http.get(profileUrl, headers: profileHeaders).timeout(const Duration(seconds: 5));
        if (profileRes.statusCode == 200) {
          final profileData = json.decode(profileRes.body);
          final d = profileData['data'] ?? profileData;
          conductorBusId = (d['bus_id'] ?? d['bus']?['id'] ?? '').toString();
        }
      } catch (_) {}

      if (conductorBusId.isEmpty) {
        conductorBusId = 'BUS-001';
      }

      final url = Uri.parse('${AppConstants.postgrestBaseUrl}/api/pg/incidencias');
      final firstPhoto = _fotosBase64.firstWhere((f) => f != null, orElse: () => null);
      final headers = await buildAuthHeaders(extra: {'Content-Type': 'application/json'});

      final response = await http.post(
        url,
        headers: headers,
        body: json.encode({
          'viaje_activo_id': viajeActivoId != null ? int.tryParse(viajeActivoId) : null,
          'bus_id': conductorBusId,
          'conductor_uid': conductorUid,
          'estado': 'open',
          'tipo': _selectedType,
          'prioridad': _priority,
          'descripcion': _descCtrl.text.trim().isEmpty ? 'Incidencia reportada por el conductor' : _descCtrl.text.trim(),
          'lat': _sendGps ? AppConstants.baseLat : null,
          'lng': _sendGps ? AppConstants.baseLng : null,
          'foto_base64': firstPhoto,
        }),
      );

      if (!mounted) return;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        setState(() {
          _isLoading = false;
          _isSuccess = true;
        });
        Future.delayed(const Duration(seconds: 2), () {
          if (mounted && Navigator.canPop(context)) {
            Navigator.pop(context);
          }
        });
      } else {
        throw Exception('Error al enviar: ${response.statusCode} - ${response.body}');
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error al reportar incidencia: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isSuccess) {
      return Container(
        margin: const EdgeInsets.all(16),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white, borderRadius: BorderRadius.circular(16)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 60, height: 60,
              decoration: const BoxDecoration(
                color: AppColors.success, shape: BoxShape.circle),
              child: const Icon(Icons.check_rounded, color: Colors.white, size: 36),
            ).animate().scale(duration: 400.ms, curve: Curves.bounceOut),
            const SizedBox(height: 16),
            Text('REPORTE ENVIADO', style: GoogleFonts.poppins(
              fontSize: 16, fontWeight: FontWeight.w900, color: AppColors.success, letterSpacing: 0.5)),
            const SizedBox(height: 10),
            Text(
              'La central de operaciones ha recibido tu reporte de "$_selectedType". La alerta ha sido propagada a los pasajeros de tu ruta.',
              style: GoogleFonts.poppins(fontSize: 12, color: AppColors.textSecondary, height: 1.5),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => Navigator.pop(context),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8))),
                child: Text('ENTENDIDO', style: GoogleFonts.poppins(
                  fontWeight: FontWeight.w700, color: Colors.white)),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      margin: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
      ),
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Row(
            children: [
              const Icon(
                Icons.warning_amber_rounded,
                color: Color(0xFF2C3E50),
                size: 28,
              ),
              const SizedBox(width: 8),
              Text(
                'Reportar Incidencia',
                style: GoogleFonts.poppins(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF2C3E50),
                ),
              ),
              const Spacer(),
              if (_isLoading)
                const SizedBox(
                  width: 24,
                  height: 24,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else
                GestureDetector(
                  onTap: () => Navigator.pop(context),
                  child: const Icon(
                    Icons.close_rounded,
                    color: Color(0xFF7F8C8D),
                    size: 28,
                  ),
                ),
            ],
          ),
          const Divider(height: 24, color: AppColors.border, thickness: 0),

          Flexible(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // 1. Tipo de Incidencia
                  Text(
                    'Tipo de Incidencia',
                    style: GoogleFonts.poppins(
                      fontSize: 15,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF1A1A1A),
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildTypeSelector(),
                  const SizedBox(height: 20),

                  // 2. Prioridad
                  Text(
                    'Prioridad',
                    style: GoogleFonts.poppins(
                      fontSize: 15,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF1A1A1A),
                    ),
                  ),
                  const SizedBox(height: 10),
                  _buildPrioritySelector(),
                  const SizedBox(height: 20),

                  // 3. Descripción/Comentarios
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Descripción/Comentarios',
                        style: GoogleFonts.poppins(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: const Color(0xFF1A1A1A),
                        ),
                      ),
                      ValueListenableBuilder<TextEditingValue>(
                        valueListenable: _descCtrl,
                        builder: (ctx, val, _) => Text(
                          '${val.text.length}/200',
                          style: GoogleFonts.poppins(
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                            color: val.text.length > 180 ? AppColors.warning : AppColors.textMuted,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _descCtrl,
                    maxLength: 200,
                    maxLines: 3,
                    enabled: !_isLoading,
                    style: GoogleFonts.poppins(fontSize: 13, color: AppColors.textPrimary),
                    decoration: InputDecoration(
                      counterText: '',
                      hintText: 'Describe la situación detallada (tráfico, falla, etc.)...',
                      hintStyle: GoogleFonts.poppins(fontSize: 13, color: Colors.grey.shade500),
                      contentPadding: const EdgeInsets.all(14),
                      filled: true,
                      fillColor: Colors.grey.shade50,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: Colors.grey.shade300),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: Colors.grey.shade300),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(color: Color(0xFF00ACC1), width: 1.5),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // 4. Ubicación GPS capturada en vivo
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF0FDF4),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFFBBF7D0)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.my_location_rounded, color: Color(0xFF16A34A), size: 18),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Ubicación actual adjunta: Campus TECSUP (-12.0441, -76.9529)',
                            style: GoogleFonts.poppins(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: const Color(0xFF15803D),
                            ),
                          ),
                        ),
                        const Icon(Icons.check_circle_rounded, color: Color(0xFF16A34A), size: 16),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // 5. Evidencia Fotográfica
                  Text(
                    'Evidencia Fotográfica',
                    style: GoogleFonts.poppins(
                      fontSize: 15,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF1A1A1A),
                    ),
                  ),
                  Text(
                    'Toca para adjuntar fotos o videos',
                    style: GoogleFonts.poppins(
                      fontSize: 13,
                      color: const Color(0xFF1A1A1A),
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildPhotoSlots(),
                  const SizedBox(height: 20),
                ],
              ),
            ),
          ),

          // Botones Acciones
          Row(
            children: [
              Expanded(
                child: ElevatedButton(
                  onPressed: _isLoading ? null : () => Navigator.pop(context),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFB0BEC5),
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(30),
                    ),
                  ),
                  child: Text(
                    'CANCELAR',
                    style: GoogleFonts.poppins(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF37474F),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton(
                  onPressed: (_selectedType != null && !_isLoading) ? _submitIncident : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF00ACC1),
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(30),
                    ),
                  ),
                  child: Text(
                    'REPORTAR AHORA',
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
          SizedBox(height: MediaQuery.of(context).viewInsets.bottom),
        ],
      ),
    );
  }

  Widget _buildTypeSelector() {
    final types = [
      ('Tráfico', Icons.directions_car_rounded),
      ('Accidente', Icons.new_releases_rounded),
      ('Falla mecánica', Icons.handyman_rounded),
      ('Emergencia', Icons.local_hospital_rounded),
      ('Desvío de ruta', Icons.alt_route_rounded),
    ];

    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: types.map((t) {
        final isSelected = _selectedType == t.$1;
        final color = isSelected ? const Color(0xFF00ACC1) : const Color(0xFF7F8C8D);

        return Expanded(
          child: GestureDetector(
            onTap: _isLoading ? null : () => setState(() => _selectedType = t.$1),
            child: Column(
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: isSelected ? Colors.white : Colors.transparent,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isSelected ? const Color(0xFF00ACC1) : Colors.transparent,
                      width: 2,
                    ),
                    boxShadow: isSelected
                        ? [
                            BoxShadow(
                              color: const Color(0xFF00ACC1).withValues(alpha: 0.4),
                              blurRadius: 12,
                              spreadRadius: 3,
                            )
                          ]
                        : null,
                  ),
                  child: Icon(
                    t.$2,
                    color: color,
                    size: 26,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  t.$1 == 'Falla mecánica' ? 'Falla\nMecánica' : t.$1 == 'Desvío de ruta' ? 'Desvía\nde ruta' : t.$1,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  style: GoogleFonts.poppins(
                    fontSize: 9,
                    fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                    color: isSelected ? const Color(0xFF00ACC1) : const Color(0xFF7F8C8D),
                  ),
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildPrioritySelector() {
    final priorities = [
      ('low', 'Baja', const Color(0xFF4CAF50)),
      ('medium', 'Media', const Color(0xFFC79218)),
      ('high', 'Alta', const Color(0xFFD32F2F)),
    ];

    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: const Color(0xFFE9ECEF),
        borderRadius: BorderRadius.circular(30),
      ),
      child: Row(
        children: priorities.map((p) {
          final isSelected = _priority == p.$1;
          return Expanded(
            child: GestureDetector(
              onTap: _isLoading ? null : () => setState(() => _priority = p.$1),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected ? p.$3 : Colors.transparent,
                  borderRadius: BorderRadius.circular(25),
                  boxShadow: isSelected
                      ? [
                          BoxShadow(
                            color: p.$3.withValues(alpha: 0.3),
                            blurRadius: 4,
                            offset: const Offset(0, 2),
                          )
                        ]
                      : null,
                ),
                  child: Center(
                  child: Text(
                    p.$2,
                    style: GoogleFonts.poppins(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: isSelected ? Colors.white : p.$3,
                    ),
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildPhotoSlots() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: List.generate(3, (i) {
        final foto = _fotosBase64[i];
        final isFirst = i == 0;

        return Expanded(
          child: Container(
            margin: EdgeInsets.only(
              left: i == 0 ? 0 : 6,
              right: i == 2 ? 0 : 6,
            ),
            height: 90,
            child: GestureDetector(
              onTap: _isLoading
                  ? null
                  : () {
                      if (foto != null) {
                        _removePhoto(i);
                      } else {
                        _takePhoto(i);
                      }
                    },
              child: CustomPaint(
                painter: DashedBorderPainter(
                  color: isFirst && foto == null ? const Color(0xFF00ACC1) : Colors.grey.shade400,
                  gap: 3.5,
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: foto != null
                      ? Stack(
                          fit: StackFit.expand,
                          children: [
                            Image.memory(
                              base64Decode(foto),
                              fit: BoxFit.cover,
                            ),
                            Container(
                              color: Colors.black38,
                            ),
                            const Center(
                              child: Icon(
                                Icons.delete_outline_rounded,
                                color: Colors.white,
                                size: 24,
                              ),
                            ),
                          ],
                        )
                      : Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              isFirst ? Icons.camera_alt_outlined : Icons.add_rounded,
                              color: isFirst ? const Color(0xFF00ACC1) : Colors.grey.shade500,
                              size: 24,
                            ),
                            const SizedBox(height: 6),
                            Text(
                              isFirst ? 'Añadir\nFoto/Video 1' : 'Add Slot',
                              textAlign: TextAlign.center,
                              style: GoogleFonts.poppins(
                                fontSize: 9,
                                fontWeight: FontWeight.w600,
                                color: isFirst ? const Color(0xFF00ACC1) : Colors.grey.shade600,
                              ),
                            ),
                          ],
                        ),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }
}

class DashedBorderPainter extends CustomPainter {
  final Color color;
  final double strokeWidth;
  final double gap;

  DashedBorderPainter({
    this.color = Colors.grey,
    this.strokeWidth = 1.5,
    this.gap = 4.0,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = strokeWidth
      ..style = PaintingStyle.stroke;

    final path = Path()
      ..addRRect(RRect.fromRectAndRadius(
        Rect.fromLTWH(0, 0, size.width, size.height),
        const Radius.circular(12),
      ));

    for (final pathMetric in path.computeMetrics()) {
      var length = 0.0;
      while (length < pathMetric.length) {
        canvas.drawPath(
          pathMetric.extractPath(length, length + gap),
          paint,
        );
        length += gap * 2;
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

// ── Sheet de Historial ───────────────────────────────────────────────────────

class _HistorySheet extends StatefulWidget {
  @override
  State<_HistorySheet> createState() => _HistorySheetState();
}

class _HistorySheetState extends State<_HistorySheet> {
  List<Map<String, dynamic>> _trips = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadTrips();
  }

  Future<void> _loadTrips() async {
    try {
      final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/viajes?conductor_uid=$uid',
      );
      final headers = await buildAuthHeaders();
      final res = await http.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : (decoded is List ? decoded : const []);
        if (mounted) {
          setState(() {
            _trips = list.take(20).map((e) => Map<String, dynamic>.from(e as Map)).toList();
            _loading = false;
          });
        }
        return;
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  String _hhmm(dynamic iso) {
    if (iso == null) return '--:--';
    final dt = DateTime.tryParse(iso.toString())?.toLocal();
    if (dt == null) return '--:--';
    return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.6,
      margin: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white, borderRadius: BorderRadius.circular(16)),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Row(children: [
              const Icon(Icons.history_rounded, color: AppColors.primary, size: 20),
              const SizedBox(width: 8),
              Text('Historial de Viajes', style: GoogleFonts.poppins(
                fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textPrimary)),
              const Spacer(),
              GestureDetector(
                onTap: () => Navigator.pop(context),
                child: const Icon(Icons.close, color: AppColors.textMuted)),
            ]),
          ),
          const Divider(height: 1, color: AppColors.border),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _trips.isEmpty
                    ? Center(
                        child: Text('Sin viajes registrados aún',
                          style: GoogleFonts.poppins(fontSize: 12, color: AppColors.textMuted)),
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.all(12),
                        itemCount: _trips.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (_, i) {
                          final t = _trips[i];
                          final estado = (t['estado'] ?? '').toString().toLowerCase();
                          final isOk = estado == 'finalizado' || estado == 'completed' || estado == 'en_ruta';
                          final routeName = (t['ruta_nombre'] ?? t['nombre_ruta'] ?? t['ruta_id'] ?? 'Ruta').toString();
                          final start = _hhmm(t['hora_inicio'] ?? t['creado_en']);
                          final end = _hhmm(t['hora_fin']);
                          final pax = t['pasajeros_abordados'] ?? t['total_pasajeros'] ?? 0;
                          return Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.background,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: AppColors.border)),
                            child: Row(children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: (isOk ? AppColors.success : AppColors.error).withValues(alpha: 0.1),
                                  borderRadius: BorderRadius.circular(8)),
                                child: Icon(isOk ? Icons.check_circle_outline : Icons.cancel_outlined,
                                  color: isOk ? AppColors.success : AppColors.error, size: 18),
                              ),
                              const SizedBox(width: 10),
                              Expanded(child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(routeName, style: GoogleFonts.poppins(
                                    fontSize: 12, fontWeight: FontWeight.w700,
                                    color: AppColors.textPrimary)),
                                  Text('$start → $end  •  $pax pasajeros  •  $estado',
                                    style: GoogleFonts.poppins(
                                      fontSize: 10, color: AppColors.textMuted)),
                                ],
                              )),
                            ]),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }
}
