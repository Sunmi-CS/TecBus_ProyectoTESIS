// lib/passenger/screens/main_screen.dart
// Contenedor principal del usuario con Bottom Navigation
// Usa FAB central anclado (notch) — igual que el conductor.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../widgets/passenger_bottom_nav.dart';
import 'home/home_screen.dart';
import 'routes/routes_screen.dart';
import 'map/map_screen.dart';
import 'access/access_screen.dart';
import 'account/account_screen.dart';

final passengerNavIndexProvider = StateProvider<int>((ref) => 0);

class PassengerMainScreen extends ConsumerWidget {
  const PassengerMainScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final currentIndex = ref.watch(passengerNavIndexProvider);

    return Scaffold(
      body: IndexedStack(
        index: currentIndex,
        children: const [
          PassengerHomeScreen(),
          PassengerRoutesScreen(),
          PassengerMapScreen(),
          PassengerAccessScreen(),
          PassengerAccountScreen(),
        ],
      ),
      bottomNavigationBar: PassengerBottomNav(
        currentIndex: currentIndex,
        onTap: (index) =>
            ref.read(passengerNavIndexProvider.notifier).state = index,
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () =>
            ref.read(passengerNavIndexProvider.notifier).state = 2,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        elevation: 4,
        child: const Icon(Icons.location_on_rounded, size: 28),
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
    );
  }
}
