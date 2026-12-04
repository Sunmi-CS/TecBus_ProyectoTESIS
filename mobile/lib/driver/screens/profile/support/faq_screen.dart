// lib/driver/screens/profile/support/faq_screen.dart
// Pantalla: Preguntas Frecuentes (FAQ) — Conductor

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../../core/constants/app_colors.dart';

class DriverFaqScreen extends StatelessWidget {
  const DriverFaqScreen({super.key});

  static const _faqData = [
    _FaqSection(
      title: 'Cuenta',
      items: [
        _FaqItem(
          question: '¿Cómo cambio mi número de teléfono?',
          answer:
              'Puedes actualizar tu número de teléfono desde Mis Datos Personales. Edita el campo correspondiente y presiona Guardar cambios para registrar la actualización.',
        ),
        _FaqItem(
          question: '¿Por qué no puedo editar mi correo electrónico?',
          answer:
              'El correo electrónico está asociado a tu cuenta y se utiliza para la autenticación y recuperación de acceso. Por motivos de seguridad, solo puede ser modificado por el administrador del sistema.',
        ),
        _FaqItem(
          question: '¿Cómo actualizo mis datos personales?',
          answer:
              'Ingresa a Mis Datos Personales, modifica los campos habilitados, como tu nombre o número de teléfono, y guarda los cambios. Los datos relacionados con tu licencia son administrados por la empresa.',
        ),
      ],
    ),
    _FaqSection(
      title: 'Viajes',
      items: [
        _FaqItem(
          question: '¿Qué hago si no aparece mi recorrido?',
          answer:
              'Verifica que tengas conexión a Internet y actualiza la pantalla. Si el recorrido sigue sin aparecer, comunícate con el administrador de transporte o con el área de soporte técnico.',
        ),
        _FaqItem(
          question: '¿Qué significa un viaje cancelado?',
          answer:
              'Un viaje cancelado indica que el recorrido no se realizó. Esto puede deberse a cambios en la programación, condiciones climáticas, mantenimiento del vehículo u otras situaciones operativas.',
        ),
        _FaqItem(
          question: '¿Cómo reporto que un viaje fue interrumpido?',
          answer:
              'Dirígete a Soporte Técnico > Reportar problema, selecciona la categoría correspondiente y describe el motivo de la interrupción para que el equipo pueda darle seguimiento.',
        ),
      ],
    ),
    _FaqSection(
      title: 'Vehículo',
      items: [
        _FaqItem(
          question: '¿Qué hago si la información del bus es incorrecta?',
          answer:
              'Si detectas información incorrecta sobre el vehículo asignado, comunícalo mediante la opción Reportar problema o informa al administrador de la flota para que actualice los datos.',
        ),
        _FaqItem(
          question: '¿Quién actualiza los datos del vehículo?',
          answer:
              'La información del vehículo es administrada exclusivamente por el personal autorizado de la empresa. Los conductores únicamente pueden consultar estos datos.',
        ),
      ],
    ),
    _FaqSection(
      title: 'Aplicación',
      items: [
        _FaqItem(
          question: '¿Qué hago si la aplicación no carga?',
          answer:
              'Comprueba que tu dispositivo tenga conexión a Internet. Si el problema continúa, cierra completamente la aplicación y vuelve a abrirla. Si persiste, reinicia el dispositivo o contacta con soporte técnico.',
        ),
        _FaqItem(
          question: '¿Cómo actualizo la aplicación?',
          answer:
              'Las nuevas versiones están disponibles en la tienda de aplicaciones de tu dispositivo. Mantener la aplicación actualizada garantiza mejoras de rendimiento, nuevas funciones y correcciones de errores.',
        ),
        _FaqItem(
          question: '¿Qué hago si pierdo conexión a Internet?',
          answer:
              'Cuando recuperes la conexión, la aplicación volverá a sincronizar la información automáticamente. Si algunos datos no se actualizan, intenta recargar la pantalla o reiniciar la aplicación.',
        ),
      ],
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.textPrimary, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Preguntas Frecuentes',
          style: GoogleFonts.poppins(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: AppColors.border, height: 1),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: _faqData.map<Widget>((section) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(left: 4, bottom: 8, top: 16),
                child: Text(
                  section.title.toUpperCase(),
                  style: GoogleFonts.poppins(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primary,
                    letterSpacing: 1.2,
                  ),
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  children: section.items.asMap().entries.map((entry) {
                    final isLast = entry.key == section.items.length - 1;
                    final item = entry.value;
                    return Column(
                      children: [
                        ExpansionTile(
                          tilePadding:
                              const EdgeInsets.symmetric(horizontal: 16),
                          childrenPadding: const EdgeInsets.fromLTRB(
                              16, 0, 16, 16),
                          title: Text(
                            item.question,
                            style: GoogleFonts.poppins(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          iconColor: AppColors.primary,
                          collapsedIconColor: AppColors.textMuted,
                          children: [
                            Text(
                              item.answer,
                              style: GoogleFonts.poppins(
                                fontSize: 12,
                                color: AppColors.textSecondary,
                                height: 1.6,
                              ),
                            ),
                          ],
                        ),
                        if (!isLast)
                          const Divider(
                              height: 1, indent: 16, endIndent: 16,
                              color: AppColors.border),
                      ],
                    );
                  }).toList(),
                ),
              ),
            ],
          );
        }).toList()
          ..add(const SizedBox(height: 32)),
      ),
    );
  }
}

class _FaqSection {
  final String title;
  final List<_FaqItem> items;
  const _FaqSection({required this.title, required this.items});
}

class _FaqItem {
  final String question;
  final String answer;
  const _FaqItem({required this.question, required this.answer});
}
