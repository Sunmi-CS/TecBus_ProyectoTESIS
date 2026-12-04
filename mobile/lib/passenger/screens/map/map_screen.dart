// lib/passenger/screens/map/map_screen.dart
// Seguimiento de bus por ruta: mapa real, polilinea, paraderos y bus animado.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import 'package:latlong2/latlong.dart';

import '../../../core/constants/app_colors.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/utils/geo_validator.dart';
import '../../../data/models/institution_route_model.dart';
import '../../../data/models/bus_location_model.dart';
import '../../../shared/widgets/stop_preview_sheet.dart';
import '../../providers/language_provider.dart';
import '../../providers/passenger_providers.dart';
import '../../providers/routes_provider.dart';
import '../../providers/bus_location_provider.dart';

class PassengerMapScreen extends ConsumerStatefulWidget {
  const PassengerMapScreen({super.key});

  @override
  ConsumerState<PassengerMapScreen> createState() => _PassengerMapScreenState();
}

class _PassengerMapScreenState extends ConsumerState<PassengerMapScreen> {
  Timer? _clockTimer;
  DateTime _now = DateTime.now();
  final MapController _mapController = MapController();

  @override
  void initState() {
    super.initState();
    _clockTimer = Timer.periodic(AppConstants.gpsUpdateInterval, (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    _mapController.dispose();
    super.dispose();
  }

  void _fitRouteBounds(List<LatLng> points) {
    if (points.isEmpty) return;
    final bounds = LatLngBounds.fromPoints(points);
    _mapController.fitCamera(
      CameraFit.bounds(bounds: bounds, padding: const EdgeInsets.all(60)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final strings = ref.watch(stringsProvider);
    final route = _selectedRoute(ref);
    final points = _stopsToLatLng(route);
    
    // Escucha en vivo la ruta seleccionada (Firebase RTDB + respaldo PostgreSQL buses_activos)
    final rtdbAsync = ref.watch(busLocationStreamProvider(route.id));
    final pgBusesAsync = ref.watch(activeBusesByRouteStreamProvider(route.id));
    final busLocationAsync = rtdbAsync.whenData((rtdbLoc) {
      if (rtdbLoc != null) return rtdbLoc;
      final pgBuses = pgBusesAsync.valueOrNull;
      if (pgBuses != null && pgBuses.isNotEmpty) {
        final b = pgBuses.first;
        return BusLocationModel(
          lat: b.latitude,
          lng: b.longitude,
          speed: 0.0,
          heading: 0.0,
          updatedAt: DateTime.now().millisecondsSinceEpoch,
          status: BusRouteStatus.onRoute,
        );
      }
      return null;
    });
    final hasRealtimeData = busLocationAsync.valueOrNull != null &&
        busLocationAsync.value!.status == BusRouteStatus.onRoute;
    
    final busPosition = hasRealtimeData
          ? LatLng(busLocationAsync.value!.lat, busLocationAsync.value!.lng)
          : (points.isNotEmpty 
              ? _positionAtTime(points, _now) 
              : const LatLng(AppConstants.baseLat, AppConstants.baseLng));
        
    final currentStop = points.isNotEmpty ? _nearestStop(points, busPosition) : 0;
    final safeCurrentStop = route.stops.isNotEmpty ? currentStop.clamp(0, route.stops.length - 1) : 0;
    final safeNextStop = route.stops.isNotEmpty ? (currentStop + 1).clamp(0, route.stops.length - 1) : 0;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Stack(
        children: [
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: points.isNotEmpty 
                  ? points[points.length ~/ 2] 
                  : const LatLng(AppConstants.baseLat, AppConstants.baseLng),
              initialZoom: points.length > 8 ? 12.2 : 13.1,
              minZoom: 10,
              maxZoom: 18,
              onMapReady: () {
                if (points.isNotEmpty) {
                  _fitRouteBounds(points);
                }
              },
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.tecbus.app',
              ),
              PolylineLayer(
                polylines: [
                  Polyline(
                    points: points,
                    strokeWidth: 7,
                    color: AppColors.primary.withValues(alpha: 0.22),
                  ),
                  Polyline(
                    points: points,
                    strokeWidth: 4,
                    color: AppColors.primary,
                  ),
                ],
              ),
              MarkerLayer(
                markers: [
                  ..._stopMarkers(route, points, (stop) {
                    showStopPreviewSheet(
                      context,
                      stopId: stop.id,
                      code: stop.code,
                      name: stop.name,
                      specification: stop.specification,
                    );
                  }),
                  if (points.isNotEmpty)
                    Marker(
                      point: busPosition,
                      width: 150,
                      height: 86,
                      rotate: true,
                      child: _BusMarker(
                        routeId: route.id,
                        simulated: !hasRealtimeData,
                      ),
                    ),
                ],
              ),
            ],
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  _MapHeader(title: strings.mapTitle, route: route),
                  const SizedBox(height: 16),
                  FloatingActionButton.small(
                    onPressed: () => _fitRouteBounds(points),
                    backgroundColor: Colors.white,
                    child: const Icon(Iconsax.location_tick, color: AppColors.primary),
                  ),
                  const Spacer(),
                  busLocationAsync.when(
                    data: (loc) {
                      if (loc == null || loc.status == BusRouteStatus.idle) {
                        return const _MapStatusPill.waiting();
                      }
                      if (loc.status == BusRouteStatus.finished) {
                        return const _MapStatusPill.finished();
                      }
                      return _TrackingPanel(
                        route: route,
                        currentStopName: route.stops.isNotEmpty
                            ? route.stops[safeCurrentStop].name
                            : 'N/A',
                        nextStopName: route.stops.isNotEmpty
                            ? route.stops[safeNextStop].name
                            : 'N/A',
                      );
                    },
                    loading: () => const Align(
                      alignment: Alignment.bottomLeft,
                      child: _MapStatusPill.loading(),
                    ),
                    error: (err, stack) => const _MapStatusPill.waiting(),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

List<LatLng> _stopsToLatLng(InstitutionRouteModel route) {
  return route.stops
      .where((s) => s.hasCoords)
      .map((s) => LatLng(s.lat, s.lng))
      .toList();
}

InstitutionRouteModel _selectedRoute(WidgetRef ref) {
  final selected = ref.watch(selectedRouteForMapProvider);
  if (selected != null) return selected;

  final subscribed = ref.watch(mySubscribedRoutesProvider);
  if (subscribed.isNotEmpty) return subscribed.first;

  final currentTurnRoutes = ref.watch(currentTurnRoutesProvider);
  if (currentTurnRoutes.isNotEmpty) return currentTurnRoutes.first;

  return ref.watch(allRoutesProvider).first;
}

List<Marker> _stopMarkers(
  InstitutionRouteModel route,
  List<LatLng> points,
  void Function(BusStop stop) onTapStop,
) {
  final count = route.stops.length < points.length
      ? route.stops.length
      : points.length;

  return List.generate(count, (index) {
    final stop = route.stops[index];
    return Marker(
      point: points[index],
      width: index == 0 || index == count - 1 ? 96 : 34,
      height: index == 0 || index == count - 1 ? 56 : 34,
      rotate: true,
      child: GestureDetector(
        onTap: () => onTapStop(stop),
        child: _StopMarker(
          label: stop.code,
          name: stop.name,
          highlight: index == 0 || index == count - 1,
        ),
      ),
    );
  });
}

LatLng _positionAtTime(List<LatLng> points, DateTime now) {
  return GeoValidator.calculateSynchronousPosition(
    points,
    now,
    cycleSeconds: AppConstants.routeCycleSeconds,
  );
}

int _nearestStop(List<LatLng> stops, LatLng position) {
  return GeoValidator.nearestStopIndex(stops, position);
}

// ignore: unused_element
String _friendlyMapError(Object err) {
  return 'Error conectando a Firebase RTDB.';
}

class _MapHeader extends StatelessWidget {
  final String title;
  final InstitutionRouteModel route;

  const _MapHeader({required this.title, required this.route});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.1),
                  blurRadius: 10,
                  offset: const Offset(0, 5),
                ),
              ],
            ),
            child: Row(
              children: [
                const Icon(Iconsax.location, color: AppColors.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      Text(
                        route.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _StopMarker extends StatelessWidget {
  final String label;
  final String name;
  final bool highlight;

  const _StopMarker({
    required this.label,
    required this.name,
    required this.highlight,
  });

  @override
  Widget build(BuildContext context) {
    if (!highlight) {
      return Container(
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.white,
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.primary, width: 3),
        ),
        child: Text(
          label,
          style: const TextStyle(fontSize: 9, fontWeight: FontWeight.bold),
        ),
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 30,
          height: 30,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: AppColors.primary,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2),
          ),
          child: Text(
            label,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 9,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
        _MarkerLabel(text: name),
      ],
    );
  }
}

class _BusMarker extends StatelessWidget {
  final String routeId;
  final bool simulated;

  const _BusMarker({required this.routeId, required this.simulated});

  @override
  Widget build(BuildContext context) {
    final color = simulated ? AppColors.primary : AppColors.success;
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: 44, height: 44,
        decoration: BoxDecoration(
          color: color, shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 3),
          boxShadow: [BoxShadow(
            color: color.withValues(alpha: 0.45), blurRadius: 10,
            offset: const Offset(0, 5))],
        ),
        child: const Icon(Iconsax.bus, color: Colors.white, size: 22),
      ),
      const SizedBox(height: 4),
      _MarkerLabel(
        text: simulated ? 'En ruta (GPS Sincronizado)' : 'En ruta (Vivo RTDB)',
      ),
    ]);
  }
}

class _MarkerLabel extends StatelessWidget {
  final String text;

  const _MarkerLabel({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(maxWidth: 124),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(6),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Text(
        text,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        textAlign: TextAlign.center,
        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
      ),
    );
  }
}

class _TrackingPanel extends StatelessWidget {
  final InstitutionRouteModel route;
  final String currentStopName;
  final String nextStopName;

  const _TrackingPanel({
    required this.route,
    required this.currentStopName,
    required this.nextStopName,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.96),
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.14),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: const BoxDecoration(
              color: AppColors.primary,
              shape: BoxShape.circle,
            ),
            child: const Icon(Iconsax.bus, color: Colors.white),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  route.busPlate,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary,
                  ),
                ),
                Text(
                  'GPS activo — Ubicación en tiempo real',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.textSecondary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Ahora: $currentStopName  |  Sigue: $nextStopName',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.textPrimary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MapStatusPill extends StatelessWidget {
  final String message;
  final bool isLoading;
  final Color _color;

  // ignore: unused_element
  const _MapStatusPill.error({required this.message})
      : isLoading = false, _color = const Color(0xFFEF4444);

  const _MapStatusPill.loading()
      : message = 'Conectando a Firebase RTDB...',
        isLoading = true, _color = Colors.white;

  const _MapStatusPill.waiting()
      : message = 'Bus aún no inicia recorrido',
        isLoading = false, _color = const Color(0xFF64748B);

  const _MapStatusPill.finished()
      : message = 'Ruta finalizada ✓',
        isLoading = false, _color = const Color(0xFF10B981);

  @override
  Widget build(BuildContext context) {
    final bg = isLoading
        ? Colors.white.withValues(alpha: 0.95)
        : _color.withValues(alpha: 0.12);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color:        bg,
        borderRadius: BorderRadius.circular(8),
        boxShadow: [
          BoxShadow(
            color:      Colors.black.withValues(alpha: 0.12),
            blurRadius: 10,
            offset:     const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (isLoading) ...[
            SizedBox(
              width: 16, height: 16,
              child: CircularProgressIndicator(
                  strokeWidth: 2, color: _color),
            ),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Text(
              message,
              style: TextStyle(
                color:      isLoading ? AppColors.textPrimary : _color,
                fontSize:   11,
                fontWeight: FontWeight.w700,
              ),
              textAlign: TextAlign.center,
            ),
          ),
        ],
      ),
    );
  }
}
