// lib/passenger/screens/routes/routes_screen.dart
// Pantalla de Listado de Todas las Rutas

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:iconsax/iconsax.dart';
import '../../../core/constants/app_colors.dart';
import '../../providers/language_provider.dart';
import '../../providers/routes_provider.dart';
import '../../widgets/bus_card_passenger.dart';
import '../../widgets/zone_filter_chip.dart';

class PassengerRoutesScreen extends ConsumerWidget {
  const PassengerRoutesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final strings = ref.watch(stringsProvider);
    final allRoutes = ref.watch(filteredRoutesProvider);
    final zoneFilter = ref.watch(zoneFilterProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          strings.institutionalRoutes,
          style: const TextStyle(
            color: AppColors.primary,
            fontWeight: FontWeight.bold,
            fontSize: 18,
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
      ),
      body: Column(
        children: [
          // Search y Filtros
          Container(
            color: Colors.white,
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                TextField(
                  onChanged: (val) {
                    ref.read(searchQueryProvider.notifier).state = val;
                  },
                  decoration: InputDecoration(
                    hintText: strings.searchHint,
                    prefixIcon: const Icon(Iconsax.search_normal),
                    filled: true,
                    fillColor: AppColors.background,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    contentPadding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
                const SizedBox(height: 16),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      ZoneFilterChip(
                        label: strings.filterAll,
                        isSelected: zoneFilter == null,
                        onTap: () => ref.read(zoneFilterProvider.notifier).state = null,
                      ),
                      ZoneFilterChip(
                        label: strings.filterNorth,
                        isSelected: zoneFilter == 'norte',
                        onTap: () => ref.read(zoneFilterProvider.notifier).state = 'norte',
                      ),
                      ZoneFilterChip(
                        label: strings.filterSouth,
                        isSelected: zoneFilter == 'sur',
                        onTap: () => ref.read(zoneFilterProvider.notifier).state = 'sur',
                      ),
                      ZoneFilterChip(
                        label: strings.filterEast,
                        isSelected: zoneFilter == 'este',
                        onTap: () => ref.read(zoneFilterProvider.notifier).state = 'este',
                      ),
                      ZoneFilterChip(
                        label: strings.filterWest,
                        isSelected: zoneFilter == 'oeste',
                        onTap: () => ref.read(zoneFilterProvider.notifier).state = 'oeste',
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          
          // Lista de rutas
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.read(allRoutesProvider.notifier).refresh(),
              color: AppColors.primary,
              child: allRoutes.isEmpty
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: [
                        SizedBox(
                          height: MediaQuery.of(context).size.height * 0.45,
                          child: Center(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(Iconsax.route_square, size: 64, color: AppColors.border),
                                const SizedBox(height: 16),
                                Text(
                                  strings.noBusesAvailable,
                                  style: const TextStyle(color: AppColors.textSecondary),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    )
                  : ListView.builder(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.all(16),
                      itemCount: allRoutes.length,
                      itemBuilder: (context, index) {
                        return BusCardPassenger(route: allRoutes[index]);
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
