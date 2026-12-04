// lib/driver/screens/profile/trip_history_screen.dart
// Pantalla: Historial de Recorridos con filtros y detalle

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/constants/app_colors.dart';
import 'trip_detail_screen.dart';

// Datos mock extendidos con los 3 estados requeridos
final List<Map<String, dynamic>> _mockTrips = [
  {
    'id': 'TRP-001',
    'routeName': 'Campus → Mega Plaza (Directo)',
    'date': DateTime.now(),
    'startTime': '06:10 PM',
    'endTime': '07:35 PM',
    'status': 'completed',
    'totalPassengers': 40,
    'distance': 18.4,
    'incidents': 0,
    'durationMinutes': 85,
    'observations': '',
  },
  {
    'id': 'TRP-002',
    'routeName': 'Campus → Mega Plaza (Directo)',
    'date': DateTime.now(),
    'startTime': '06:10 PM',
    'endTime': '06:55 PM',
    'status': 'interrupted',
    'totalPassengers': 22,
    'distance': 8.1,
    'incidents': 1,
    'interruptionReason': 'Motor sobrecalentado',
    'interruptionLocation': 'Av. Universitaria cdra. 12',
    'durationMinutes': 45,
    'observations': 'Se detuvo la unidad para evitar daños mayores. Los pasajeros fueron trasladados a otra unidad.',
  },
  {
    'id': 'TRP-003',
    'routeName': 'Campus → Mega Plaza (Directo)',
    'date': DateTime.now().subtract(const Duration(days: 1)),
    'startTime': '06:10 PM',
    'endTime': '06:55 PM',
    'status': 'cancelled',
    'totalPassengers': 0,
    'distance': 0.0,
    'incidents': 0,
    'cancellationReason': 'Conductor no disponible por motivos de salud',
    'durationMinutes': 0,
    'observations': 'Se reprogramó el servicio para el día siguiente.',
  },
  {
    'id': 'TRP-004',
    'routeName': 'Campus → Mega Plaza (Directo)',
    'date': DateTime.now().subtract(const Duration(days: 1)),
    'startTime': '06:10 PM',
    'endTime': '07:35 PM',
    'status': 'completed',
    'totalPassengers': 38,
    'distance': 18.4,
    'incidents': 0,
    'durationMinutes': 85,
    'observations': '',
  },
  {
    'id': 'TRP-005',
    'routeName': 'Campus → Mega Plaza (Directo)',
    'date': DateTime.now().subtract(const Duration(days: 2)),
    'startTime': '06:10 PM',
    'endTime': '06:55 PM',
    'status': 'interrupted',
    'totalPassengers': 15,
    'distance': 5.3,
    'incidents': 1,
    'interruptionReason': 'Accidente de tránsito en la ruta',
    'interruptionLocation': 'Av. Perú altura grifo Repsol',
    'durationMinutes': 45,
    'observations': 'Bloqueo vial por accidente. Se coordinó con central para desvío.',
  },
  {
    'id': 'TRP-006',
    'routeName': 'Campus → Mega Plaza (Directo)',
    'date': DateTime.now().subtract(const Duration(days: 2)),
    'startTime': '06:10 PM',
    'endTime': '06:55 PM',
    'status': 'cancelled',
    'totalPassengers': 0,
    'distance': 0.0,
    'incidents': 0,
    'cancellationReason': 'No llegó al paradero por tráfico intenso en hora punta',
    'durationMinutes': 0,
    'observations': 'Alta congestión vehicular impidió el inicio del recorrido.',
  },
];

class TripHistoryScreen extends StatefulWidget {
  const TripHistoryScreen({super.key});

  @override
  State<TripHistoryScreen> createState() => _TripHistoryScreenState();
}

class _TripHistoryScreenState extends State<TripHistoryScreen> {
  String? _selectedStatus; // null = todos
  DateTime? _selectedDate;

  List<Map<String, dynamic>> get _filtered {
    return _mockTrips.where((trip) {
      final matchesStatus =
          _selectedStatus == null || trip['status'] == _selectedStatus;
      final matchesDate = _selectedDate == null ||
          _isSameDay(trip['date'] as DateTime, _selectedDate!);
      return matchesStatus && matchesDate;
    }).toList();
  }

  bool _isSameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now(),
      builder: (ctx, child) {
        return Theme(
          data: ThemeData.light().copyWith(
            colorScheme: const ColorScheme.light(
              primary: AppColors.primary,
              onPrimary: Colors.white,
            ),
          ),
          child: child!,
        );
      },
    );
    if (picked != null) setState(() => _selectedDate = picked);
  }

  @override
  Widget build(BuildContext context) {
    final trips = _filtered;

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
          'Historial de Recorridos',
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
          // Filtros
          Container(
            color: Colors.white,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              children: [
                // Filtro por fecha
                _FilterChip(
                  label: _selectedDate == null
                      ? 'Fecha'
                      : '${_selectedDate!.day}/${_selectedDate!.month}',
                  icon: Icons.calendar_today_outlined,
                  isActive: _selectedDate != null,
                  onTap: _pickDate,
                  onClear:
                      _selectedDate != null ? () => setState(() => _selectedDate = null) : null,
                ),
                const SizedBox(width: 10),
                // Filtro por categoría
                _CategoryFilter(
                  selected: _selectedStatus,
                  onChanged: (val) => setState(() => _selectedStatus = val),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: AppColors.border),

          // Lista
          Expanded(
            child: trips.isEmpty
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.history_rounded,
                            color: AppColors.textMuted, size: 48),
                        const SizedBox(height: 12),
                        Text(
                          'No hay recorridos con estos filtros.',
                          style: GoogleFonts.poppins(
                            fontSize: 13,
                            color: AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: trips.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (ctx, i) => _TripCard(
                      trip: trips[i],
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => TripDetailScreen(trip: trips[i]),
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

// ── Filtro de Chip ─────────────────────────────────────────────────────────────

class _FilterChip extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool isActive;
  final VoidCallback onTap;
  final VoidCallback? onClear;

  const _FilterChip({
    required this.label,
    required this.icon,
    required this.isActive,
    required this.onTap,
    this.onClear,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: isActive
              ? AppColors.primary.withValues(alpha: 0.08)
              : AppColors.background,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: isActive ? AppColors.primary : AppColors.border,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon,
                size: 14,
                color:
                    isActive ? AppColors.primary : AppColors.textSecondary),
            const SizedBox(width: 6),
            Text(
              label,
              style: GoogleFonts.poppins(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color:
                    isActive ? AppColors.primary : AppColors.textSecondary,
              ),
            ),
            if (onClear != null) ...[
              const SizedBox(width: 4),
              GestureDetector(
                onTap: onClear,
                child: const Icon(Icons.close,
                    size: 14, color: AppColors.primary),
              ),
            ] else ...[
              const SizedBox(width: 4),
              Icon(Icons.keyboard_arrow_down_rounded,
                  size: 14,
                  color: isActive
                      ? AppColors.primary
                      : AppColors.textSecondary),
            ],
          ],
        ),
      ),
    );
  }
}

// ── Filtro de Categoría ────────────────────────────────────────────────────────

class _CategoryFilter extends StatelessWidget {
  final String? selected;
  final ValueChanged<String?> onChanged;

  const _CategoryFilter({required this.selected, required this.onChanged});

  static const _options = [
    ('completed', 'Completado'),
    ('interrupted', 'Interrumpido'),
    ('cancelled', 'Cancelado'),
  ];

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => showModalBottomSheet(
        context: context,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        builder: (_) => _CategorySheet(
          selected: selected,
          onChanged: (val) {
            onChanged(val);
            Navigator.pop(context);
          },
        ),
      ),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: selected != null
              ? AppColors.primary.withValues(alpha: 0.08)
              : AppColors.background,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: selected != null ? AppColors.primary : AppColors.border,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.filter_list_rounded,
                size: 14,
                color: selected != null
                    ? AppColors.primary
                    : AppColors.textSecondary),
            const SizedBox(width: 6),
            Text(
              selected != null
                  ? _options
                      .firstWhere((o) => o.$1 == selected)
                      .$2
                  : 'Categoría',
              style: GoogleFonts.poppins(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: selected != null
                    ? AppColors.primary
                    : AppColors.textSecondary,
              ),
            ),
            const SizedBox(width: 4),
            Icon(Icons.keyboard_arrow_down_rounded,
                size: 14,
                color: selected != null
                    ? AppColors.primary
                    : AppColors.textSecondary),
          ],
        ),
      ),
    );
  }
}

class _CategorySheet extends StatelessWidget {
  final String? selected;
  final ValueChanged<String?> onChanged;

  static const _options = [
    ('completed', 'Completado', AppColors.success),
    ('interrupted', 'Interrumpido', AppColors.warning),
    ('cancelled', 'Cancelado', AppColors.error),
  ];

  const _CategorySheet({required this.selected, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Filtrar por Categoría',
            style: GoogleFonts.poppins(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 16),
          ListTile(
            onTap: () => onChanged(null),
            title: Text('Todos',
                style: GoogleFonts.poppins(fontWeight: FontWeight.w500)),
            trailing: selected == null
                ? const Icon(Icons.check_rounded, color: AppColors.primary)
                : null,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
          ..._options.map(
            (o) => ListTile(
              onTap: () => onChanged(o.$1),
              leading: Container(
                width: 12,
                height: 12,
                decoration: BoxDecoration(
                  color: o.$3,
                  shape: BoxShape.circle,
                ),
              ),
              title: Text(o.$2,
                  style: GoogleFonts.poppins(fontWeight: FontWeight.w500)),
              trailing: selected == o.$1
                  ? const Icon(Icons.check_rounded, color: AppColors.primary)
                  : null,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── Tarjeta de Recorrido ──────────────────────────────────────────────────────

class _TripCard extends StatelessWidget {
  final Map<String, dynamic> trip;
  final VoidCallback onTap;

  const _TripCard({required this.trip, required this.onTap});

  Color _statusColor(String status) {
    switch (status) {
      case 'completed':
        return AppColors.success;
      case 'interrupted':
        return AppColors.warning;
      case 'cancelled':
        return AppColors.error;
      default:
        return AppColors.textMuted;
    }
  }

  String _statusLabel(String status) {
    switch (status) {
      case 'completed':
        return 'COMPLETADO';
      case 'interrupted':
        return 'INTERRUMPIDO';
      case 'cancelled':
        return 'CANCELADO';
      default:
        return status.toUpperCase();
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = trip['status'] as String;
    final color = _statusColor(status);

    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            // Ícono de estado
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.directions_bus_rounded,
                color: color,
                size: 20,
              ),
            ),
            const SizedBox(width: 12),
            // Info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _statusLabel(status),
                    style: GoogleFonts.poppins(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: color,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    trip['routeName'] as String,
                    style: GoogleFonts.poppins(
                      fontSize: 12,
                      color: AppColors.textSecondary,
                      fontWeight: FontWeight.w500,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            // Horario
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${trip['startTime']} - ${trip['endTime']}',
                  style: GoogleFonts.poppins(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                const Icon(Icons.chevron_right_rounded,
                    color: AppColors.textMuted, size: 18),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
