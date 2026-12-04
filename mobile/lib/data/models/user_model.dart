// lib/data/models/user_model.dart
// Modelo del usuario institucional (Pasajero / Conductor)

class UserModel {
  final String id;
  final String name;
  final String email; // Siempre @tecsup.edu.pe
  final String studentCode; // Código de estudiante / empleado
  final String? photoUrl; // null → mostrar "T" de TecBus
  final String role; // 'pasajero' | 'conductor'
  final List<String> subscribedRouteIds;
  final String language; // 'es' | 'en'

  const UserModel({
    required this.id,
    required this.name,
    required this.email,
    required this.studentCode,
    this.photoUrl,
    required this.role,
    required this.subscribedRouteIds,
    required this.language,
  });

  String get firstName => name.split(' ').first;

  String get roleLabel {
    switch (role) {
      case 'pasajero':
        return 'Pasajero';
      case 'conductor':
        return 'Conductor';
      default:
        return 'Pasajero';
    }
  }

  UserModel copyWith({
    String? name,
    String? studentCode,
    String? language,
    List<String>? subscribedRouteIds,
    String? photoUrl,
  }) {
    return UserModel(
      id: id,
      name: name ?? this.name,
      email: email,
      studentCode: studentCode ?? this.studentCode,
      photoUrl: photoUrl ?? this.photoUrl,
      role: role,
      subscribedRouteIds: subscribedRouteIds ?? this.subscribedRouteIds,
      language: language ?? this.language,
    );
  }
}
