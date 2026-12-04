// lib/data/firestore/firestore_seed.dart
// Script utilitario para subir las rutas y paraderos de mock data a Firestore
// Mantiene la estructura de colecciones requerida: routes/{routeId}/stops/{stopId}

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart';

import '../mock/user_mock_data.dart';

class FirestoreSeed {
  static Future<void> seedRoutes() async {
    final db = FirebaseFirestore.instance;

    for (final route in UserMockData.allRoutes) {
      debugPrint('Seeding route: ${route.id}');
      
      // Guardar el documento de la ruta
      await db.collection('routes').doc(route.id).set({
        'name': route.name,
        'type': route.turn, // manana, tarde, noche
        'active': true,
        'zone': route.zone,
        'departureTime': route.departureTime,
      });

      // Guardar paraderos en la subcolección
      int order = 1;
      for (final stop in route.stops) {
        if (!stop.hasCoords) continue; // Solo guardar paraderos con coordenadas reales
        
        await db
            .collection('routes')
            .doc(route.id)
            .collection('stops')
            .doc(stop.code)
            .set({
          'name': stop.name,
          'lat': stop.lat,
          'lng': stop.lng,
          'order': order,
          'specification': stop.specification,
        });
        order++;
      }
    }
    
    debugPrint('Seeding de rutas completado exitosamente!');
  }
}
