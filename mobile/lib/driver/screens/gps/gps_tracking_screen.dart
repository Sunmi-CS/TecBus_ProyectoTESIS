// lib/driver/screens/gps/gps_tracking_screen.dart
// Mapa real del conductor: ruta CAMPUS-MEGA-PLAZA, GPS en Firebase RTDB.
// routeId compartido: CAMPUS-MEGA-PLAZA (nodo en bus_location/)

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:iconsax/iconsax.dart';
import 'package:latlong2/latlong.dart';
import 'package:firebase_database/firebase_database.dart';

import '../../../core/constants/app_colors.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/utils/geo_validator.dart';
import '../../../data/services/routes_api_service.dart';
import '../../../shared/widgets/stop_preview_sheet.dart';
import '../../providers/conductor_state_provider.dart';

// ─── RUTA DINÁMICA DEL CONDUCTOR ─────────────────────────────────────────────
const _kRouteSessionId = AppConstants.activeRouteSessionId; // Fallback inicial

// Dynamic stops loaded from PostgreSQL with initial fallback to active route stops
class _Stop {
  final String? id;
  final String code;
  final String name;
  final String spec;
  final LatLng point;
  const _Stop(this.code, this.name, this.spec, this.point, {this.id});
}

// ─── PANTALLA PRINCIPAL ───────────────────────────────────────────────────────

class GpsTrackingScreen extends ConsumerStatefulWidget {
  const GpsTrackingScreen({super.key});

  @override
  ConsumerState<GpsTrackingScreen> createState() => _GpsTrackingScreenState();
}

class _GpsTrackingScreenState extends ConsumerState<GpsTrackingScreen> {
  final MapController _mapController = MapController();
  Timer? _clockTimer;
  Timer? _gpsTimer;

  DateTime _now = DateTime.now();
  bool _routeActive = true; // INICIAR RUTA toggle

  List<_Stop> _routeStops = [];
  String _currentRouteId = '';
  String _currentRouteName = 'Cargando ruta...';
  String _currentDeparture = 'Pendiente';

  List<LatLng> get _points => _routeStops.map((s) => s.point).toList();

  @override
  void initState() {
    super.initState();
    _clockTimer = Timer.periodic(AppConstants.gpsUpdateInterval, (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
    // Carga de paraderos se realiza dinámicamente con el estado del conductor
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadStopsForAssignedRoute();
    });
  }

  Future<void> _loadStopsForAssignedRoute() async {
    final conductorState = ref.read(conductorStateProvider).valueOrNull;
    final assignedRouteId = conductorState?.rutaId ?? '';
    final assignedRouteName = conductorState?.rutaNombre ?? '';
    final assignedDeparture = conductorState?.horaSalida ?? '';

    if (assignedRouteId.isEmpty) {
      // Fallback a primera ruta disponible de PostgreSQL
      try {
        final routes = await tecbusApi.fetchRoutes();
        if (routes.isNotEmpty && mounted) {
          final r = routes.first;
          setState(() {
            _currentRouteId = r.id;
            _currentRouteName = r.name;
            _currentDeparture = r.departureTime;
            _routeStops = r.stops
                .map((s) => _Stop(s.code, s.name, s.specification, LatLng(s.lat, s.lng), id: s.id))
                .toList();
          });
          _restartGpsEmission();
        }
      } catch (e) {
        debugPrint('[GpsTrackingScreen] Error cargando ruta fallback: $e');
      }
      return;
    }

    _currentRouteId = assignedRouteId;
    if (assignedRouteName.isNotEmpty) _currentRouteName = assignedRouteName;
    if (assignedDeparture.isNotEmpty) _currentDeparture = assignedDeparture;

    // 1. Si conductorState ya trae paraderos, usarlos de inmediato
    if (conductorState?.paraderos != null && conductorState!.paraderos.isNotEmpty) {
      final stopsFromState = conductorState.paraderos.map((s) {
        final lat = double.tryParse((s['latitud'] ?? s['lat'])?.toString() ?? '') ?? 0.0;
        final lng = double.tryParse((s['longitud'] ?? s['lng'])?.toString() ?? '') ?? 0.0;
        return _Stop(
          (s['codigo'] ?? s['id'] ?? '').toString(),
          (s['nombre'] ?? '').toString(),
          (s['especificacion'] ?? '').toString(),
          LatLng(lat, lng),
          id: s['id']?.toString(),
        );
      }).where((s) => s.point.latitude != 0.0 && s.point.longitude != 0.0).toList();

      if (stopsFromState.isNotEmpty && mounted) {
        setState(() {
          _routeStops = stopsFromState;
        });
        _restartGpsEmission();
        return;
      }
    }

    // 2. Si no están en conductorState, consultarlos a PostgreSQL
    try {
      final routes = await tecbusApi.fetchRoutes();
      final route = routes.firstWhere(
        (r) => r.id == assignedRouteId,
        orElse: () => routes.first,
      );

      if (mounted) {
        setState(() {
          _currentRouteId = route.id;
          _currentRouteName = route.name;
          _currentDeparture = route.departureTime;
          _routeStops = route.stops
              .map((s) => _Stop(s.code, s.name, s.specification, LatLng(s.lat, s.lng), id: s.id))
              .toList();
        });
        _restartGpsEmission();
      }
    } catch (e) {
      debugPrint('[GpsTrackingScreen] Error cargando paraderos de PostgreSQL: $e');
    }
  }

  void _restartGpsEmission() {
    _gpsTimer?.cancel();
    if (_points.isNotEmpty && _routeActive) {
      _writeRtdb(_positionAtTime(_points, _now));
      _gpsTimer = Timer.periodic(AppConstants.gpsUpdateInterval, (_) {
        if (!mounted || !_routeActive || _points.isEmpty) return;
        _writeRtdb(_positionAtTime(_points, DateTime.now()));
      });
    }
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    _gpsTimer?.cancel();
    // Si la ruta estaba activa, borramos el nodo al cerrar
    if (_routeActive) _clearRtdbNode();
    super.dispose();
  }

  // ── Toggle INICIAR / DETENER RUTA ──────────────────────────────────────────
  void _toggleRoute() {
    if (_routeActive) {
      // DETENER: limpia el nodo RTDB para que el pasajero vea "Bus no iniciado"
      _gpsTimer?.cancel();
      _clearRtdbNode();
      setState(() => _routeActive = false);
    } else {
      // INICIAR: escribe el estado y empieza a enviar GPS de manera síncrona cada 1 seg
      setState(() => _routeActive = true);
      _writeRtdb(_positionAtTime(_points, _now));
      _gpsTimer = Timer.periodic(AppConstants.gpsUpdateInterval, (_) {
        if (!mounted) return;
        _writeRtdb(_positionAtTime(_points, DateTime.now()));
      });
    }
  }

  Future<void> _writeRtdb(LatLng position) async {
    final lat = position.latitude;
    final lng = position.longitude;

    // Validación estricta de coordenadas en rangos geográficos permitidos
    if (!GeoValidator.isValidCoordinate(lat, lng)) {
      debugPrint('[GPS] Coordenadas inválidas detectadas: lat=$lat, lng=$lng');
      return;
    }

    try {
      final routeSession = _currentRouteId.isNotEmpty ? _currentRouteId : _kRouteSessionId;
      // 1. Escritura en Firebase Realtime Database
      await FirebaseDatabase.instance.ref('bus_location/$routeSession').set({
        'lat':       lat,
        'lng':       lng,
        'speed':     32.0,
        'heading':   0.0,
        'status':    'ON_ROUTE',
        'updatedAt': ServerValue.timestamp,
      });

      // 2. Persistencia en PostgreSQL mediante API REST local (busId real del conductor)
      final conductorBusId = ref.read(conductorStateProvider).valueOrNull?.busId ?? '';
      if (conductorBusId.isNotEmpty) {
        tecbusApi.updateBusLocation(
          busId: conductorBusId,
          lat: lat,
          lng: lng,
          estado: 'en_ruta',
        ).catchError((_) => false);
      }
    } catch (e) {
      debugPrint('[RTDB] Error escribiendo ubicacion: $e');
    }
  }

  Future<void> _clearRtdbNode() async {
    try {
      final routeSession = _currentRouteId.isNotEmpty ? _currentRouteId : _kRouteSessionId;
      await FirebaseDatabase.instance.ref('bus_location/$routeSession').remove();
    } catch (e) {
      debugPrint('[RTDB] Error limpiando nodo: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    // Si la ruta del conductor cambia en la BD, actualizar los paraderos
    ref.listen(conductorStateProvider, (prev, next) {
      final newRouteId = next.valueOrNull?.rutaId ?? '';
      if (newRouteId.isNotEmpty && newRouteId != _currentRouteId) {
        _loadStopsForAssignedRoute();
      }
    });

    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final plate = conductorState?.busPlaca.isNotEmpty == true ? conductorState!.busPlaca : 'Sin bus';
    final capacity = (conductorState?.capacidadMaxima != null && conductorState!.capacidadMaxima > 0) ? conductorState.capacidadMaxima : 40;
    final aforo = conductorState?.aforoActual ?? 0;

    final points  = _points;
    final busPos  = points.isNotEmpty ? _positionAtTime(points, _now) : const LatLng(-12.0441, -76.9529);
    final nearest = points.isNotEmpty ? _nearestStop(points, busPos) : 0;
    final totalStops = _routeStops.length;
    final nextIdx = totalStops > 0 ? (nearest + 1).clamp(0, totalStops - 1) : 0;
    final progress = totalStops > 1 ? nearest / (totalStops - 1).toDouble() : 0.0;

    final displayRouteName = conductorState?.rutaNombre.isNotEmpty == true
        ? conductorState!.rutaNombre
        : _currentRouteName;
    final displayDeparture = conductorState?.horaSalida.isNotEmpty == true
        ? conductorState!.horaSalida
        : _currentDeparture;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Stack(
        children: [
          // ── MAPA ──────────────────────────────────────────────────────────
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: points.isNotEmpty ? points[points.length ~/ 2] : const LatLng(-12.0441, -76.9529),
              initialZoom: 12.2,
              minZoom: 10,
              maxZoom: 18,
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.tecbus.driver',
              ),
              PolylineLayer(polylines: [
                Polyline(points: points, strokeWidth: 8,
                    color: AppColors.primary.withValues(alpha: 0.20)),
                Polyline(points: points, strokeWidth: 4,
                    color: AppColors.primary),
              ]),
              MarkerLayer(markers: [
                ..._buildStopMarkers(nearest),
                Marker(
                  point:  busPos,
                  width:  160,
                  height: 92,
                  rotate: true,
                  child:  _DriverBusMarker(
                    plate:    plate,
                    active:   _routeActive,
                    aforo:    aforo,
                    capacity: capacity,
                  ),
                ),
              ]),
            ],
          ),

          // ── OVERLAY UI ────────────────────────────────────────────────────
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  _TopRouteCard(
                    routeName:   displayRouteName,
                    departure:   displayDeparture,
                    plate:       plate,
                    progress:    progress,
                    currentStop: _routeStops.isNotEmpty ? _routeStops[nearest].name : 'Cargando...',
                    nextStop:    _routeStops.isNotEmpty ? _routeStops[nextIdx].name : 'Cargando...',
                    routeActive: _routeActive,
                    onToggle:    _toggleRoute,
                  ),
                  const Spacer(),
                  _BottomGpsCard(
                    busPosition: busPos,
                    routeActive: _routeActive,
                    onCenter: () => _mapController.move(busPos, 14.5),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  List<Marker> _buildStopMarkers(int nearest) {
    return List.generate(_routeStops.length, (i) {
      final stop = _routeStops[i];
      final isHighlight = i == 0 || i == _routeStops.length - 1;
      return Marker(
        point:  stop.point,
        width:  isHighlight ? 110 : 38,
        height: isHighlight ? 62  : 38,
        rotate: true,
        child:  GestureDetector(
          onTap: () => showStopPreviewSheet(
            context,
            stopId: stop.id,
            code: stop.code,
            name: stop.name,
            specification: stop.spec,
          ),
          child: _StopMarker(
            code:      stop.code,
            name:      stop.name,
            completed: i < nearest,
            active:    i == nearest,
            highlight: isHighlight,
          ),
        ),
      );
    });
  }
}


// ─── HELPERS DE POSICIÓN ─────────────────────────────────────────────────────

LatLng _positionAtTime(List<LatLng> points, DateTime now) {
  return GeoValidator.calculateSynchronousPosition(
    points,
    now,
    cycleSeconds: AppConstants.routeCycleSeconds,
  );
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

// ─── WIDGETS ─────────────────────────────────────────────────────────────────

class _TopRouteCard extends StatelessWidget {
  final String routeName;
  final String departure;
  final String plate;
  final double progress;
  final String currentStop;
  final String nextStop;
  final bool routeActive;
  final VoidCallback onToggle;

  const _TopRouteCard({
    required this.routeName,
    required this.departure,
    required this.plate,
    required this.progress,
    required this.currentStop,
    required this.nextStop,
    required this.routeActive,
    required this.onToggle,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color:        Colors.white,
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.10),
            blurRadius: 18,
            offset:     const Offset(0, 6),
          )
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Ruta + badge
          Row(children: [
            const Icon(Iconsax.routing_2, color: AppColors.primary, size: 20),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('$plate · Salida $departure',
                      style: GoogleFonts.poppins(
                          fontSize: 11, color: AppColors.textMuted,
                          fontWeight: FontWeight.w600)),
                  Text(routeName, maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: GoogleFonts.poppins(
                          fontSize: 13, fontWeight: FontWeight.w800,
                          color: AppColors.textPrimary)),
                ],
              ),
            ),
            _RouteBadge(active: routeActive),
          ]),
          const SizedBox(height: 12),
          // Barra de progreso
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              minHeight: 6, value: progress,
              backgroundColor:   AppColors.border,
              valueColor: AlwaysStoppedAnimation(
                routeActive ? AppColors.success : AppColors.textMuted),
            ),
          ),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(child: Text('Actual: $currentStop',
                maxLines: 1, overflow: TextOverflow.ellipsis,
                style: GoogleFonts.poppins(fontSize: 10,
                    color: AppColors.textPrimary, fontWeight: FontWeight.w700))),
            const SizedBox(width: 8),
            Expanded(child: Text('Sigue: $nextStop',
                maxLines: 1, overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.right,
                style: GoogleFonts.poppins(fontSize: 10,
                    color: AppColors.textSecondary, fontWeight: FontWeight.w600))),
          ]),
        ],
      ),
    );
  }
}

class _RouteBadge extends StatelessWidget {
  final bool active;
  const _RouteBadge({required this.active});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color:        active ? AppColors.success : AppColors.textMuted,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        active ? 'EN RUTA' : 'IDLE',
        style: GoogleFonts.poppins(
            color: Colors.white, fontSize: 9, fontWeight: FontWeight.w800),
      ),
    );
  }
}

class _StopMarker extends StatelessWidget {
  final String code;
  final String name;
  final bool completed;
  final bool active;
  final bool highlight;

  const _StopMarker({
    required this.code,
    required this.name,
    required this.completed,
    required this.active,
    required this.highlight,
  });

  @override
  Widget build(BuildContext context) {
    final color = active
        ? AppColors.warning
        : completed
            ? AppColors.success
            : AppColors.primary;

    if (!highlight) {
      return Container(
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.white, shape: BoxShape.circle,
          border: Border.all(color: color, width: 3),
        ),
        child: Text(code, style: GoogleFonts.poppins(
            fontSize: 8, color: color, fontWeight: FontWeight.w800)),
      );
    }
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: 31, height: 31, alignment: Alignment.center,
        decoration: BoxDecoration(color: color, shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2)),
        child: Text(code, style: GoogleFonts.poppins(
            color: Colors.white, fontSize: 8, fontWeight: FontWeight.w800)),
      ),
      _MarkerLabel(text: name),
    ]);
  }
}

class _DriverBusMarker extends StatelessWidget {
  final String plate;
  final bool active;
  final int aforo;
  final int capacity;

  const _DriverBusMarker({
    required this.plate,
    required this.active,
    required this.aforo,
    required this.capacity,
  });

  @override
  Widget build(BuildContext context) {
    final free  = capacity - aforo;
    final color = !active
        ? AppColors.textMuted
        : free <= 0
            ? AppColors.error
            : free <= 5
                ? AppColors.warning
                : AppColors.success;

    return Column(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: 46, height: 46,
        decoration: BoxDecoration(
          color: color, shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 3),
          boxShadow: [BoxShadow(
              color: color.withValues(alpha: 0.42), blurRadius: 12,
              offset: const Offset(0, 5))],
        ),
        child: const Icon(Iconsax.bus, color: Colors.white, size: 23),
      ),
      const SizedBox(height: 4),
      _MarkerLabel(text: active ? '$plate\n$aforo/$capacity pasajeros' : '$plate\nIDLE'),
    ]);
  }
}

class _MarkerLabel extends StatelessWidget {
  final String text;
  const _MarkerLabel({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(maxWidth: 130),
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        color: Colors.white, borderRadius: BorderRadius.circular(6),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 7, offset: const Offset(0, 2))],
      ),
      child: Text(text, maxLines: 2, overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: GoogleFonts.poppins(
              fontSize: 10, color: AppColors.textPrimary,
              fontWeight: FontWeight.w800)),
    );
  }
}

class _BottomGpsCard extends StatelessWidget {
  final LatLng busPosition;
  final bool routeActive;
  final VoidCallback onCenter;

  const _BottomGpsCard({
    required this.busPosition,
    required this.routeActive,
    required this.onCenter,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.97),
        borderRadius: BorderRadius.circular(12),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 12, offset: const Offset(0, 5))],
      ),
      child: Row(children: [
        IconButton(
          tooltip:   'Centrar bus',
          onPressed: onCenter,
          icon:      const Icon(Icons.my_location_rounded),
          color:     AppColors.primary,
        ),
        const SizedBox(width: 6),
        Expanded(child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(children: [
              Container(
                width: 8, height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: routeActive ? AppColors.success : AppColors.textMuted,
                ),
              ),
              const SizedBox(width: 6),
              Expanded(child: Text(
                routeActive
                    ? 'GPS activo → Firebase RTDB (CAMPUS-MEGA-PLAZA)'
                    : 'Presiona INICIAR RUTA para comenzar',
                maxLines: 1, overflow: TextOverflow.ellipsis,
                style: GoogleFonts.poppins(
                  fontSize: 11,
                  color: routeActive ? AppColors.success : AppColors.textMuted,
                  fontWeight: FontWeight.w800,
                ),
              )),
            ]),
            Text(
              '${busPosition.latitude.toStringAsFixed(6)}, ${busPosition.longitude.toStringAsFixed(6)}',
              maxLines: 1, overflow: TextOverflow.ellipsis,
              style: GoogleFonts.poppins(
                  fontSize: 10, color: AppColors.textSecondary,
                  fontWeight: FontWeight.w600),
            ),
          ],
        )),
      ]),
    );
  }
}
