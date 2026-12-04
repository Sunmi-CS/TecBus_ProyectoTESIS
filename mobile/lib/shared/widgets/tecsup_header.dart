// lib/shared/widgets/tecsup_header.dart
// Encabezado institucional Tecsup — conductor
//
// Uso mínimo:
//   TecsupHeader()
//
// Uso completo:
//   TecsupHeader(
//     gpsOn: true,
//     unreadCount: 3,
//     onNotificationTap: () { ... },
//     onProfileTap:      () { ... },
//     // segunda fila
//     subtitle: 'Bienvenido,',
//     routeName: 'Carlos Mendoza Torres',
//     badgeLeft: 'ABC · 8124',
//     badgeRight: 'STANDBY',    // o 'EN RUTA'
//     routeActive: false,
//   )

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:google_fonts/google_fonts.dart';

// ── Colores institucionales ──────────────────────────────────────────────────
const Color _kHeaderTop    = Color(0xFF093657); // franja superior (logo)
const Color _kHeaderBottom = Color(0xFF012A48); // franja inferior (conductor)
const Color _kGpsGreen     = Color(0xFF1DB954); // pill GPS ON

// ═══════════════════════════════════════════════════════════════════════════════
//  Widget principal
// ═══════════════════════════════════════════════════════════════════════════════
class TecsupHeader extends StatelessWidget {
  // ── Top-bar ──────────────────────────────────────────────────────────────
  final bool        gpsOn;
  final int         unreadCount;
  final VoidCallback? onNotificationTap;
  final VoidCallback? onProfileTap;
  final bool        showBackButton;
  final VoidCallback? onBackTap;

  // ── Segunda fila (opcional) ───────────────────────────────────────────────
  final String? photoUrl;    // URL foto conductor (opcional)
  final String? subtitle;    // p.e. "Bienvenido,"
  final String? routeName;   // p.e. "Carlos Mendoza Torres"
  final String? badgeLeft;   // p.e. "ABC · 8124"
  final String? badgeRight;  // p.e. "STANDBY" o "EN RUTA"
  final bool    routeActive; // true = badge derecho verde, false = naranja
  final bool    showAvatar;  // true = muestra avatar, false = oculta avatar

  const TecsupHeader({
    super.key,
    this.gpsOn           = true,
    this.unreadCount     = 0,
    this.onNotificationTap,
    this.onProfileTap,
    this.showBackButton  = false,
    this.onBackTap,
    this.photoUrl,
    this.subtitle,
    this.routeName,
    this.badgeLeft,
    this.badgeRight,
    this.routeActive     = false,
    this.showAvatar      = true,
  });

  @override
  Widget build(BuildContext context) {
    final bool hasSecondRow =
        subtitle != null || routeName != null ||
        badgeLeft != null || badgeRight != null;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: const SystemUiOverlayStyle(
        statusBarColor:          Colors.transparent,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness:     Brightness.dark,
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.only(
          bottomLeft:  Radius.circular(22),
          bottomRight: Radius.circular(22),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [

            // ── FRANJA SUPERIOR: Logo + GPS pill + botones ───────────────────
            Container(
              color: _kHeaderTop,
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 22, vertical: 14),
                  child: Row(
                    children: [
                      // Botón atrás (opcional)
                      if (showBackButton) ...[
                        GestureDetector(
                          onTap: onBackTap ?? () => Navigator.maybePop(context),
                          child: Container(
                            width: 36, height: 36,
                            margin: const EdgeInsets.only(right: 10),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: Colors.white.withValues(alpha: 0.25),
                                width: 1,
                              ),
                            ),
                            child: const Icon(
                              Icons.arrow_back_ios_new_rounded,
                              color: Colors.white,
                              size: 16,
                            ),
                          ),
                        ),
                      ],

                      // Logo SVG Tecsup — colores originales
                      SvgPicture.asset(
                        'assets/images/logo-tecsup-complet.svg',
                        height: 34,
                      ),


                      const Spacer(),

                      // Pill GPS ON / OFF
                      _GpsPill(active: gpsOn),

                      const SizedBox(width: 10),

                      // Botón T (perfil)
                      _HeaderBtn(
                        onTap: onProfileTap,
                        child: const Text(
                          'T',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                          ),
                        ),
                      ),

                      const SizedBox(width: 10),

                      // Botón notificaciones
                      Stack(
                        clipBehavior: Clip.none,
                        children: [
                          _HeaderBtn(
                            onTap: onNotificationTap,
                            child: const Icon(
                              Icons.notifications_none_rounded,
                              color: Colors.white,
                              size: 19,
                            ),
                          ),
                          if (unreadCount > 0)
                            Positioned(
                              top: -3, right: -3,
                              child: Container(
                                width: 15, height: 15,
                                decoration: const BoxDecoration(
                                  color: Color(0xFFE53935),
                                  shape: BoxShape.circle,
                                ),
                                child: Center(
                                  child: Text(
                                    unreadCount > 9 ? '9+' : '$unreadCount',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 8,
                                      fontWeight: FontWeight.w900,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),

            // ── FRANJA INFERIOR: Conductor + Badges ─────────────────────────
            if (hasSecondRow)
              Container(
                color: _kHeaderBottom,
                width: double.infinity,
                padding: const EdgeInsets.fromLTRB(22, 14, 22, 20),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    // Avatar circular del conductor
                    if (showAvatar) ...[
                      if (photoUrl != null) ...[
                        Container(
                          width: 52, height: 52,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.35),
                              width: 2,
                            ),
                            image: DecorationImage(
                              image: NetworkImage(photoUrl!),
                              fit: BoxFit.cover,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                      ] else ...[
                        // Avatar placeholder
                        Container(
                          width: 52, height: 52,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: Colors.white.withValues(alpha: 0.15),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.35),
                              width: 2,
                            ),
                          ),
                          child: const Icon(
                            Icons.person_rounded,
                            color: Colors.white70,
                            size: 28,
                          ),
                        ),
                        const SizedBox(width: 14),
                      ],
                    ],

                    // Textos izquierda
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (subtitle != null)
                            Text(
                              subtitle!,
                              style: GoogleFonts.poppins(
                                fontSize: 13,
                                color: Colors.white70,
                                fontWeight: FontWeight.w400,
                              ),
                            ),
                          if (routeName != null)
                            Text(
                              routeName!,
                              style: GoogleFonts.poppins(
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                                height: 1.2,
                              ),
                            ),
                        ],
                      ),
                    ),

                    // Badges derechos
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        if (badgeLeft != null)
                          _Badge(
                            label: badgeLeft!,
                            bgColor: Colors.white.withValues(alpha: 0.18),
                            textColor: Colors.white,
                          ),
                        if (badgeRight != null) ...[
                          const SizedBox(height: 6),
                          _Badge(
                            label: badgeRight!,
                            bgColor: routeActive
                                ? const Color(0xFF1DB954)
                                : Colors.orange,
                            textColor: Colors.white,
                            showDot: true,
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}

// ── Botón circular ────────────────────────────────────────────────────────────
class _HeaderBtn extends StatelessWidget {
  final Widget child;
  final VoidCallback? onTap;

  const _HeaderBtn({required this.child, this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 36, height: 36,
        decoration: BoxDecoration(
          color:  Colors.white.withValues(alpha: 0.14),
          shape:  BoxShape.circle,
          border: Border.all(
            color: Colors.white.withValues(alpha: 0.28),
            width: 1.2,
          ),
        ),
        child: Center(child: child),
      ),
    );
  }
}

// ── Pill GPS ──────────────────────────────────────────────────────────────────
class _GpsPill extends StatelessWidget {
  final bool active;
  const _GpsPill({this.active = true});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
      decoration: BoxDecoration(
        color:        active ? _kGpsGreen : Colors.grey[700],
        borderRadius: BorderRadius.circular(6),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.gps_fixed, color: Colors.white, size: 9),
          const SizedBox(width: 3),
          Text(
            active ? 'GPS ON' : 'GPS OFF',
            style: GoogleFonts.poppins(
              color:      Colors.white,
              fontSize:   8,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Badge ─────────────────────────────────────────────────────────────────────
class _Badge extends StatelessWidget {
  final String label;
  final Color  bgColor;
  final Color  textColor;
  final bool   showDot;

  const _Badge({
    required this.label,
    required this.bgColor,
    required this.textColor,
    this.showDot = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
      decoration: BoxDecoration(
        color:        bgColor,
        borderRadius: BorderRadius.circular(7),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showDot) ...[
            Container(
              width: 7, height: 7,
              decoration: const BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            label,
            style: GoogleFonts.poppins(
              fontSize:   11,
              fontWeight: FontWeight.w700,
              color:      textColor,
            ),
          ),
        ],
      ),
    );
  }
}
