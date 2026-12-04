// lib/widgets/cards/bus_route_card.dart
// Widget reutilizable para tarjetas de bus en Dashboard y Routes

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/constants/app_colors.dart';
import '../../data/mock/mock_data.dart';

class BusRouteCard extends StatelessWidget {
  final BusCard busCard;
  final VoidCallback? onVerMas;

  const BusRouteCard({
    super.key,
    required this.busCard,
    this.onVerMas,
  });

  Color get _typeColor {
    switch (busCard.colorType) {
      case 'orange': return AppColors.busTurnAfter;
      case 'red':    return AppColors.busTurnNight;
      default:       return AppColors.busGreen;
    }
  }

  Color get _occupancyColor {
    final ratio = busCard.currentOccupancy / busCard.maxCapacity;
    if (ratio >= 0.9) return AppColors.error;
    if (ratio >= 0.65) return AppColors.warning;
    return AppColors.success;
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // ── Badges superiores ─────────────────────────────────
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
            child: Row(
              children: [
                _Badge(label: busCard.type, color: AppColors.busGreen),
                const SizedBox(width: 6),
                _Badge(label: 'Turno: ${busCard.turn}', color: _typeColor),
              ],
            ),
          ),

          // ── Ruta ──────────────────────────────────────────────
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.circle, color: AppColors.successLight, size: 14),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Ruta:',
                        style: GoogleFonts.poppins(fontSize: 10, color: AppColors.textMuted)),
                      Text(busCard.routePath,
                        style: GoogleFonts.poppins(
                          fontSize: 12, fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary,
                        )),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text('Salida:',
                      style: GoogleFonts.poppins(fontSize: 10, color: AppColors.textMuted)),
                    Text(busCard.departureTime,
                      style: GoogleFonts.poppins(
                        fontSize: 12, fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      )),
                  ],
                ),
              ],
            ),
          ),

          // ── Referencias ───────────────────────────────────────
          if (busCard.references.isNotEmpty) ...[
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Referencia:', style: GoogleFonts.poppins(
                    fontSize: 9, color: AppColors.textMuted, fontWeight: FontWeight.w500)),
                  const SizedBox(height: 4),
                  ...busCard.references.asMap().entries.map((e) => Padding(
                    padding: const EdgeInsets.only(bottom: 2),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${e.key + 1}P ',
                          style: GoogleFonts.poppins(
                            fontSize: 9, fontWeight: FontWeight.w700,
                            color: AppColors.primary,
                          )),
                        Expanded(
                          child: Text(e.value,
                            style: GoogleFonts.poppins(
                              fontSize: 9, color: AppColors.textSecondary)),
                        ),
                      ],
                    ),
                  )),
                ],
              ),
            ),
          ],

          // ── Fila inferior: ETA + Aforo ─────────────────────────
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
            child: Row(
              children: [
                const Icon(Icons.directions_bus_outlined,
                  color: AppColors.textMuted, size: 16),
                const SizedBox(width: 4),
                Text('Est. ${busCard.etaMinutes} min',
                  style: GoogleFonts.poppins(
                    fontSize: 11, color: AppColors.textSecondary,
                    fontWeight: FontWeight.w500,
                  )),
                const Spacer(),
                // Aforo badge
                Row(
                  children: [
                    CircleAvatar(
                      radius: 6,
                      backgroundColor: _occupancyColor,
                    ),
                    const SizedBox(width: 5),
                    Text(
                      'Aforo: ${busCard.currentOccupancy}/${busCard.maxCapacity}',
                      style: GoogleFonts.poppins(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: _occupancyColor,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Versión expandida de BusRouteCard con botón "Ver más" para la pantalla Rutas
class BusRouteCardExpanded extends StatelessWidget {
  final BusCard busCard;
  final VoidCallback? onVerMas;

  const BusRouteCardExpanded({
    super.key,
    required this.busCard,
    this.onVerMas,
  });

  Color get _typeColor {
    switch (busCard.colorType) {
      case 'orange': return AppColors.busTurnAfter;
      case 'red':    return AppColors.busTurnNight;
      default:       return AppColors.busGreen;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        children: [
          // Badges
          Row(
            children: [
              _Badge(label: busCard.type, color: AppColors.busGreen),
              const SizedBox(width: 6),
              _Badge(label: 'Turno: ${busCard.turn}', color: _typeColor),
            ],
          ),
          const SizedBox(height: 12),

          // Ruta
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.circle, color: AppColors.successLight, size: 13),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Ruta:', style: GoogleFonts.poppins(
                      fontSize: 10, color: AppColors.textMuted)),
                    Text(busCard.routePath,
                      style: GoogleFonts.poppins(
                        fontSize: 13, fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary)),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text('Salida:', style: GoogleFonts.poppins(
                    fontSize: 10, color: AppColors.textMuted)),
                  Text(busCard.departureTime,
                    style: GoogleFonts.poppins(
                      fontSize: 13, fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
                ],
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Días + Ver más
          Row(
            children: [
              const Icon(Icons.calendar_today_outlined,
                color: AppColors.successLight, size: 14),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Días:', style: GoogleFonts.poppins(
                      fontSize: 10, color: AppColors.textMuted)),
                    Text(busCard.days,
                      style: GoogleFonts.poppins(
                        fontSize: 12, fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary)),
                  ],
                ),
              ),
              GestureDetector(
                onTap: onVerMas,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text('+ Ver más',
                    style: GoogleFonts.poppins(
                      color: Colors.white, fontSize: 11,
                      fontWeight: FontWeight.w600)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  final String label;
  final Color color;
  const _Badge({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(label,
        style: GoogleFonts.poppins(
          color: Colors.white, fontSize: 10,
          fontWeight: FontWeight.w700)),
    );
  }
}
