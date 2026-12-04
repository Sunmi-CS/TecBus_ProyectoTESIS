// lib/passenger/widgets/passenger_bottom_nav.dart
// Barra de navegación inferior para el Pasajero — Notched BottomAppBar
// Mismo patrón que el conductor (custom_bottom_nav.dart) para evitar overflow.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import '../../core/constants/app_colors.dart';
import '../providers/language_provider.dart';

class PassengerBottomNav extends ConsumerWidget {
  final int currentIndex;
  final ValueChanged<int> onTap;

  const PassengerBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);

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
            _NavItem(
              icon: Iconsax.home,
              activeIcon: Iconsax.home_15,
              label: strings.tabHome,
              isSelected: currentIndex == 0,
              onTap: () => onTap(0),
            ),
            _NavItem(
              icon: Iconsax.location,
              activeIcon: Iconsax.location5,
              label: strings.tabRoutes,
              isSelected: currentIndex == 1,
              onTap: () => onTap(1),
            ),

            // Espacio vacío para el FAB central del Scaffold
            Column(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const SizedBox(height: 22),
                Text(
                  strings.tabMap,
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: currentIndex == 2
                        ? FontWeight.w700
                        : FontWeight.w400,
                    color: currentIndex == 2
                        ? AppColors.primary
                        : const Color(0xFFB0B8C8),
                  ),
                ),
              ],
            ),

            _NavItem(
              icon: Iconsax.scan_barcode,
              activeIcon: Iconsax.scan_barcode5,
              label: strings.tabAccess,
              isSelected: currentIndex == 3,
              onTap: () => onTap(3),
            ),
            _NavItem(
              icon: Iconsax.user,
              activeIcon: Iconsax.profile_circle5,
              label: strings.tabAccount,
              isSelected: currentIndex == 4,
              onTap: () => onTap(4),
            ),
          ],
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _NavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color =
        isSelected ? AppColors.primary : const Color(0xFFB0B8C8);
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        width: 64,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              isSelected ? activeIcon : icon,
              color: color,
              size: 24,
            ),
            const SizedBox(height: 3),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight:
                    isSelected ? FontWeight.w700 : FontWeight.w400,
                color: color,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
}
