// lib/widgets/navigation/custom_bottom_nav.dart
// Bottom Nav del Conductor — Notched BottomAppBar

import 'package:flutter/material.dart';
import '../../core/constants/app_colors.dart';

class CustomBottomNav extends StatelessWidget {
  final int currentIndex;
  final Function(int) onTap;

  const CustomBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return BottomAppBar(
      color: Colors.white,
      elevation: 12,
      notchMargin: 8.0,
      shape: const CircularNotchedRectangle(),
      shadowColor: Colors.black26,
      child: SizedBox(
        height: 60,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            _NavItem(icon: Icons.home_rounded, label: 'Inicio',
              isSelected: currentIndex == 0, onTap: () => onTap(0)),
            _NavItem(icon: Icons.map_outlined, label: 'Rutas',
              isSelected: currentIndex == 1, onTap: () => onTap(1)),
            
            // Etiqueta Mapa debajo del FAB flotante central
            Column(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const SizedBox(height: 22),
                Text(
                  'Mapa',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: currentIndex == 2 ? FontWeight.w700 : FontWeight.w400,
                    color: currentIndex == 2 ? AppColors.primary : const Color(0xFFB0B8C8),
                  ),
                ),
              ],
            ),

            _NavItem(icon: Icons.face_rounded, label: 'Acceso',
              isSelected: currentIndex == 3, onTap: () => onTap(3)),
            _NavItem(icon: Icons.person_rounded, label: 'Cuenta',
              isSelected: currentIndex == 4, onTap: () => onTap(4)),
          ],
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _NavItem({
    required this.icon,
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = isSelected ? AppColors.primary : const Color(0xFFB0B8C8);
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        width: 64,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 24),
            const SizedBox(height: 3),
            Text(label, style: TextStyle(
              fontSize: 10,
              fontWeight: isSelected ? FontWeight.w700 : FontWeight.w400,
              color: color,
            )),
          ],
        ),
      ),
    );
  }
}