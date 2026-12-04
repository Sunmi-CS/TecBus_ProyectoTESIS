// lib/driver/screens/profile/trip_detail_screen.dart
// Pantalla: Detalle de Recorrido — dinámica según status

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/constants/app_colors.dart';

class TripDetailScreen extends StatelessWidget {
  final Map<String, dynamic> trip;

  const TripDetailScreen({super.key, required this.trip});

  @override
  Widget build(BuildContext context) {
    final status = trip['status'] as String;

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
          'Detalle del Recorrido',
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
          children: [
            // Header de estado
            _StatusHeader(trip: trip),
            const SizedBox(height: 20),

            // Contenido dinámico según estado
            if (status == 'completed') _CompletedDetail(trip: trip),
            if (status == 'interrupted') _InterruptedDetail(trip: trip),
            if (status == 'cancelled') _CancelledDetail(trip: trip),

            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }
}

// ── Header de Estado ──────────────────────────────────────────────────────────

class _StatusHeader extends StatelessWidget {
  final Map<String, dynamic> trip;

  const _StatusHeader({required this.trip});

  Color _color(String s) {
    switch (s) {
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

  String _label(String s) {
    switch (s) {
      case 'completed':
        return 'Completado';
      case 'interrupted':
        return 'Interrumpido';
      case 'cancelled':
        return 'Cancelado';
      default:
        return s;
    }
  }

  IconData _icon(String s) {
    switch (s) {
      case 'completed':
        return Icons.check_circle_rounded;
      case 'interrupted':
        return Icons.warning_amber_rounded;
      case 'cancelled':
        return Icons.cancel_rounded;
      default:
        return Icons.help_outline_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = trip['status'] as String;
    final color = _color(status);
    final date = trip['date'] as DateTime;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Column(
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              shape: BoxShape.circle,
            ),
            child: Icon(_icon(status), color: color, size: 28),
          ),
          const SizedBox(height: 12),
          Text(
            'Estado: ${_label(status)}',
            style: GoogleFonts.poppins(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            trip['routeName'] as String,
            style: GoogleFonts.poppins(
              fontSize: 13,
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}',
            style: GoogleFonts.poppins(
              fontSize: 12,
              color: AppColors.textMuted,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Detalle: Completado ───────────────────────────────────────────────────────

class _CompletedDetail extends StatelessWidget {
  final Map<String, dynamic> trip;

  const _CompletedDetail({required this.trip});

  @override
  Widget build(BuildContext context) {
    final passengers = trip['totalPassengers'] as int;
    final startTime = trip['startTime'] as String;
    final endTime = trip['endTime'] as String;
    final duration = trip['durationMinutes'] as int;
    final distance = trip['distance'] as double;
    final obs = (trip['observations'] ?? '') as String;

    return Column(
      children: [
        _DetailCard(
          title: 'Información del Viaje',
          rows: [
            _DetailRow(
              icon: Icons.people_rounded,
              label: 'Estudiantes a bordo',
              value: '$passengers pasajeros',
            ),
            _DetailRow(
              icon: Icons.play_arrow_rounded,
              label: 'Hora de inicio',
              value: startTime,
            ),
            _DetailRow(
              icon: Icons.stop_rounded,
              label: 'Hora de finalización',
              value: endTime,
            ),
            _DetailRow(
              icon: Icons.timer_rounded,
              label: 'Duración del recorrido',
              value: '${duration ~/ 60}h ${duration % 60}min',
            ),
            _DetailRow(
              icon: Icons.straighten_rounded,
              label: 'Distancia recorrida',
              value: '${distance.toStringAsFixed(1)} km',
            ),
          ],
        ),
        if (obs.isNotEmpty) ...[
          const SizedBox(height: 16),
          _ObservationsCard(text: obs),
        ],
      ],
    );
  }
}

// ── Detalle: Interrumpido ─────────────────────────────────────────────────────

class _InterruptedDetail extends StatelessWidget {
  final Map<String, dynamic> trip;

  const _InterruptedDetail({required this.trip});

  @override
  Widget build(BuildContext context) {
    final reason = (trip['interruptionReason'] ?? '') as String;
    final location = (trip['interruptionLocation'] ?? '') as String;
    final startTime = trip['startTime'] as String;
    final endTime = trip['endTime'] as String;
    final date = trip['date'] as DateTime;
    final obs = (trip['observations'] ?? '') as String;
    final passengers = trip['totalPassengers'] as int;

    return Column(
      children: [
        _DetailCard(
          title: 'Datos de la Interrupción',
          titleColor: AppColors.warning,
          rows: [
            _DetailRow(
              icon: Icons.warning_amber_rounded,
              label: 'Motivo de interrupción',
              value: reason,
              valueColor: AppColors.warning,
            ),
            _DetailRow(
              icon: Icons.location_on_rounded,
              label: 'Lugar del incidente',
              value: location,
            ),
            _DetailRow(
              icon: Icons.calendar_today_rounded,
              label: 'Fecha y hora del incidente',
              value:
                  '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}  $endTime',
            ),
            _DetailRow(
              icon: Icons.play_arrow_rounded,
              label: 'Hora de inicio',
              value: startTime,
            ),
            _DetailRow(
              icon: Icons.people_rounded,
              label: 'Pasajeros en el momento',
              value: '$passengers pasajeros',
            ),
          ],
        ),
        if (obs.isNotEmpty) ...[
          const SizedBox(height: 16),
          _ObservationsCard(text: obs),
        ],
      ],
    );
  }
}

// ── Detalle: Cancelado ────────────────────────────────────────────────────────

class _CancelledDetail extends StatelessWidget {
  final Map<String, dynamic> trip;

  const _CancelledDetail({required this.trip});

  @override
  Widget build(BuildContext context) {
    final reason = (trip['cancellationReason'] ?? '') as String;
    final date = trip['date'] as DateTime;
    final obs = (trip['observations'] ?? '') as String;

    return Column(
      children: [
        _DetailCard(
          title: 'Datos de la Cancelación',
          titleColor: AppColors.error,
          rows: [
            _DetailRow(
              icon: Icons.cancel_rounded,
              label: 'Motivo de cancelación',
              value: reason,
              valueColor: AppColors.error,
            ),
            _DetailRow(
              icon: Icons.calendar_today_rounded,
              label: 'Fecha del recorrido',
              value:
                  '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}',
            ),
          ],
        ),
        if (obs.isNotEmpty) ...[
          const SizedBox(height: 16),
          _ObservationsCard(text: obs),
        ],
      ],
    );
  }
}

// ── Componentes reutilizables ─────────────────────────────────────────────────

class _DetailCard extends StatelessWidget {
  final String title;
  final Color? titleColor;
  final List<_DetailRow> rows;

  const _DetailCard({
    required this.title,
    required this.rows,
    this.titleColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: Text(
              title,
              style: GoogleFonts.poppins(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: titleColor ?? AppColors.textPrimary,
              ),
            ),
          ),
          const Divider(height: 1, color: AppColors.border),
          ...rows.map(
            (row) => Padding(
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(row.icon, color: AppColors.primary, size: 18),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          row.label,
                          style: GoogleFonts.poppins(
                            fontSize: 11,
                            color: AppColors.textMuted,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          row.value,
                          style: GoogleFonts.poppins(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: row.valueColor ?? AppColors.textPrimary,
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
      ),
    );
  }
}

class _DetailRow {
  final IconData icon;
  final String label;
  final String value;
  final Color? valueColor;

  const _DetailRow({
    required this.icon,
    required this.label,
    required this.value,
    this.valueColor,
  });
}

class _ObservationsCard extends StatelessWidget {
  final String text;

  const _ObservationsCard({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Observaciones del Conductor',
            style: GoogleFonts.poppins(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 10),
          Text(
            text,
            style: GoogleFonts.poppins(
              fontSize: 13,
              color: AppColors.textSecondary,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }
}
