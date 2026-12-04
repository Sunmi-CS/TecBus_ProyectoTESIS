// lib/passenger/screens/account/my_routes_screen.dart
// Pantalla que lista solo las rutas a las que el usuario está suscrito

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/language_provider.dart';
import '../../providers/routes_provider.dart';
import '../../widgets/bus_card_passenger.dart';

class MyRoutesScreen extends ConsumerWidget {
  const MyRoutesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final myRoutes = ref.watch(mySubscribedRoutesProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(strings.myRoutesTitle, style: const TextStyle(color: AppColors.primary)),
        backgroundColor: Colors.white,
        iconTheme: const IconThemeData(color: AppColors.primary),
        elevation: 0,
      ),
      body: myRoutes.isEmpty
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Iconsax.heart, size: 64, color: AppColors.border),
                  const SizedBox(height: 16),
                  Text(
                    strings.myRoutesEmpty,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    strings.myRoutesHint,
                    style: const TextStyle(color: AppColors.textSecondary),
                  ),
                ],
              ),
            )
          : ListView.builder(
              padding: const EdgeInsets.all(24),
              itemCount: myRoutes.length,
              itemBuilder: (context, index) {
                return BusCardPassenger(route: myRoutes[index]);
              },
            ),
    );
  }
}
