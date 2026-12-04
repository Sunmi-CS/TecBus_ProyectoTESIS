// lib/screens/main_screen.dart
// Scaffold principal con FAB central anclado (notch)

import 'package:flutter/material.dart';
import '../../core/constants/app_colors.dart';
import '../widgets/custom_bottom_nav.dart';
import 'dashboard/dashboard_screen.dart';
import 'routes/routes_screen.dart';
import 'gps/gps_tracking_screen.dart';
import 'facial/facial_scan_screen.dart';
import 'profile/profile_screen.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  int _currentIndex = 0;

  @override
  void initState() {
    super.initState();
  }

  void _onTabTapped(int index) {
    setState(() => _currentIndex = index);
  }

  @override
  Widget build(BuildContext context) {
    final screens = [
      DashboardScreen(onNavigate: _onTabTapped),
      const RoutesScreen(),
      const GpsTrackingScreen(),
      FacialScanScreen(isActive: _currentIndex == 3),
      const ProfileScreen(),
    ];

    return PopScope(
      canPop: _currentIndex == 0,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && _currentIndex != 0) {
          setState(() => _currentIndex = 0);
        }
      },
      child: Scaffold(
        body: IndexedStack(
          index: _currentIndex,
          children: screens,
        ),
        bottomNavigationBar: CustomBottomNav(
          currentIndex: _currentIndex,
          onTap: _onTabTapped,
        ),
        floatingActionButton: FloatingActionButton(
          onPressed: () => _onTabTapped(2),
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          elevation: 4,
          child: const Icon(Icons.location_on_rounded, size: 28),
        ),
        floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
      ),
    );
  }
}
