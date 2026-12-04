// lib/core/l10n/app_strings.dart
// Sistema simple de localización ES/EN para TecBus MVP
// No usa archivos .arb — el idioma se controla desde Riverpod

class AppStrings {
  final bool isEs;
  const AppStrings({required this.isEs});

  // ─── Navegación Bottom Bar ──────────────────────────────────────────────────
  String get tabHome    => isEs ? 'Inicio'  : 'Home';
  String get tabRoutes  => isEs ? 'Rutas'   : 'Routes';
  String get tabMap     => isEs ? 'Mapa'    : 'Map';
  String get tabAccess  => isEs ? 'Acceso'  : 'Access';
  String get tabAccount => isEs ? 'Cuenta'  : 'Account';

  // ─── Pantalla de Inicio (Home) ──────────────────────────────────────────────
  String get greeting              => isEs ? 'Hola,'                      : 'Hello,';
  String get institutionalRoutes   => isEs ? 'RUTAS INSTITUCIONALES'      : 'INSTITUTIONAL ROUTES';
  String get searchHint            => isEs ? 'Buscar ruta...'             : 'Search route...';
  String get nextBus               => isEs ? 'Próximo Bus'                : 'Next Bus';
  String get noBusesAvailable      => isEs ? 'No hay rutas disponibles'   : 'No routes available';

  // ─── Filtros de zona ────────────────────────────────────────────────────────
  String get filterNorth  => isEs ? 'NORTE'  : 'NORTH';
  String get filterSouth  => isEs ? 'SUR'    : 'SOUTH';
  String get filterEast   => isEs ? 'ESTE'   : 'EAST';
  String get filterWest   => isEs ? 'OESTE'  : 'WEST';
  String get filterAll    => isEs ? 'TODAS'  : 'ALL';

  // ─── Turnos ─────────────────────────────────────────────────────────────────
  String get morningRoutes   => isEs ? 'RUTAS DURANTE LA MAÑANA'  : 'MORNING ROUTES';
  String get afternoonRoutes => isEs ? 'RUTAS DURANTE LA TARDE'   : 'AFTERNOON ROUTES';
  String get nightRoutes     => isEs ? 'RUTAS DURANTE LA NOCHE'   : 'NIGHT ROUTES';
  String get turnMorning     => isEs ? 'MAÑANA'  : 'MORNING';
  String get turnAfternoon   => isEs ? 'TARDE'   : 'AFTERNOON';
  String get turnNight       => isEs ? 'NOCHE'   : 'NIGHT';

  // ─── Cards de Bus ───────────────────────────────────────────────────────────
  String get busToCampus    => isEs ? 'Bus al Campus'   : 'Bus to Campus';
  String get busExit        => isEs ? 'Bus de Salida'   : 'Exit Bus';
  String get viewMore       => isEs ? '+ Ver más'       : '+ View more';
  String get viewLess       => isEs ? '- Ver menos'     : '- View less';
  String get subscribe      => isEs ? 'SUSCRIBIRSE'     : 'SUBSCRIBE';
  String get subscribed     => isEs ? '✓ SUSCRITO'      : '✓ SUBSCRIBED';
  String get monFri         => isEs ? 'Lunes a Viernes' : 'Monday to Friday';
  String get departure      => isEs ? 'Salida:'         : 'Departure:';
  String get days           => isEs ? 'Días:'           : 'Days:';
  String get capacity       => isEs ? 'Aforo'           : 'Capacity';

  // ─── Detalle de Ruta ────────────────────────────────────────────────────────
  String get routeDetail       => isEs ? 'DETALLE DE RUTA'     : 'ROUTE DETAIL';
  String get busGoingTo        => isEs ? 'Bus en camino hacia:' : 'Bus heading to:';
  String get inTransit         => isEs ? 'EN TRÁNSITO'         : 'IN TRANSIT';
  String get progressLabel     => isEs ? 'PROGRESO:'           : 'PROGRESS:';
  String get stopsLabel        => isEs ? 'paradas'             : 'stops';
  String get remainingLabel    => isEs ? 'Faltan'              : 'Remaining';
  String get stopsRemaining    => isEs ? 'paraderos'           : 'stops';
  String get conductor         => isEs ? 'CONDUCTOR'           : 'DRIVER';
  String get unit              => isEs ? 'Unidad:'             : 'Unit:';
  String get configReminder    => isEs ? 'CONFIGURAR RECORDATORIO' : 'SET REMINDER';
  String get busHere           => isEs ? 'BUS AQUÍ'            : 'BUS HERE';
  String get nextStop          => isEs ? 'Próxima parada'      : 'Next stop';
  String get estimatedTime     => isEs ? 'Tiempo estimado'     : 'Estimated time';
  String get mapView           => isEs ? 'VISTA DE MAPA'       : 'MAP VIEW';
  String get mapViewSub        => isEs ? 'Pulsa para ver tiempo real' : 'Tap to see real time';
  String get stop              => isEs ? 'Paradero'            : 'Stop';
  String get allStops          => isEs ? 'TODOS LOS PARADEROS' : 'ALL STOPS';

  // ─── Reminder ───────────────────────────────────────────────────────────────
  String get reminderTitle     => isEs ? 'CONFIGURAR RECORDATORIO' : 'SET REMINDER';
  String get reminderStop      => isEs ? 'Paradero'                : 'Stop';
  String get reminderAlertType => isEs ? 'Tipo de alerta'          : 'Alert type';
  String get reminderSound     => isEs ? 'Sonido'                  : 'Sound';
  String get reminderVibration => isEs ? 'Vibración'               : 'Vibration';
  String get reminderAdvance   => isEs ? 'Antelación:'             : 'Advance:';
  String get reminderMinutes   => isEs ? 'minutos'                 : 'minutes';
  String get reminderSelect    => isEs ? 'Seleccionar'             : 'Select';

  // ─── Mapa ───────────────────────────────────────────────────────────────────
  String get mapTitle       => isEs ? 'VISTA EN TIEMPO REAL' : 'REAL TIME VIEW';
  String get lineNorth      => isEs ? 'LÍNEA NORTE:'         : 'NORTH LINE:';
  String get lineSouth      => isEs ? 'LÍNEA SUR:'           : 'SOUTH LINE:';
  String get lineEast       => isEs ? 'LÍNEA ESTE:'          : 'EAST LINE:';
  String get lineWest       => isEs ? 'LÍNEA OESTE:'         : 'WEST LINE:';

  // ─── Acceso ─────────────────────────────────────────────────────────────────
  String get campusAccess     => isEs ? 'ACCESO AL CAMPUS'             : 'CAMPUS ACCESS';
  String get facialTitle      => isEs ? 'Acceso por reconocimiento facial' : 'Facial recognition access';
  String get facialSubtitle   => isEs ? 'El ingreso al campus se realiza mediante las cámaras ubicadas en los puntos de acceso:' : 'Campus entry is done via cameras at access points:';
  String get facialOk         => isEs ? 'Sistema facial operativo'     : 'Facial system operational';
  String get facialFail       => isEs ? 'Sistema facial no disponible' : 'Facial system unavailable';

  // ─── Cuenta ─────────────────────────────────────────────────────────────────
  String get myAccount        => isEs ? 'Mi Cuenta'               : 'My Account';
  String get general          => isEs ? 'General'                 : 'General';
  String get preferences      => isEs ? 'Preferencias'            : 'Preferences';
  String get editProfile      => isEs ? 'Editar perfil'           : 'Edit profile';
  String get notifications    => isEs ? 'Notificaciones'          : 'Notifications';
  String get language         => isEs ? 'Idioma'                  : 'Language';
  String get languageCurrent  => isEs ? 'Español'                 : 'English';
  String get myRoutes         => isEs ? 'Mis Rutas'               : 'My Routes';
  String get privacy          => isEs ? 'Privacidad y Seguridad'  : 'Privacy & Security';
  String get help             => isEs ? 'Ayuda y Soporte'         : 'Help & Support';
  String get logout           => isEs ? 'Cerrar sesión'           : 'Sign out';

  // ─── Edit Profile ───────────────────────────────────────────────────────────
  String get editProfileTitle => isEs ? 'Editar perfil'     : 'Edit profile';
  String get userName         => isEs ? 'Nombre del Usuario': 'User Name';
  String get email            => isEs ? 'Correo electrónico': 'Email';
  String get emailNote        => isEs ? 'El correo institucional no puede modificarse.' : 'Institutional email cannot be changed.';

  // ─── My Routes ──────────────────────────────────────────────────────────────
  String get myRoutesTitle    => isEs ? 'Mis Rutas'                       : 'My Routes';
  String get myRoutesEmpty    => isEs ? 'Aún no tienes rutas suscritas.'  : 'No subscribed routes yet.';
  String get myRoutesHint     => isEs ? 'Suscríbete a rutas desde la pantalla de Rutas.' : 'Subscribe to routes from the Routes screen.';
  String get unsubscribe      => isEs ? 'Desuscribirse'                   : 'Unsubscribe';

  // ─── Language Screen ────────────────────────────────────────────────────────
  String get languageTitle    => isEs ? 'Idioma'    : 'Language';
  String get langSpanish      => isEs ? 'Español'   : 'Spanish';
  String get langEnglish      => isEs ? 'Inglés'    : 'English';

  // ─── Privacy Screen ─────────────────────────────────────────────────────────
  String get privacyTitle     => isEs ? 'Privacidad y Seguridad'           : 'Privacy & Security';
  String get privacyTerms     => isEs ? 'Términos'                         : 'Terms';
  String get privacyChanges   => isEs ? 'Cambios en el Servicio y/o los Términos:' : 'Changes to the Service and/or Terms:';

  // ─── Help Screen ────────────────────────────────────────────────────────────
  String get helpTitle        => isEs ? 'Ayuda y Soporte'                    : 'Help & Support';
  String get helpSearch       => isEs ? 'Buscar ayuda...'                    : 'Search help...';
  String get helpQ1           => isEs ? '¿Qué hago si el reconocimiento facial falla?' : 'What if facial recognition fails?';
  String get helpA1           => isEs ? 'Si el sistema biométrico presenta fallas, coordine con el personal de control de acceso en la garita presentando su carnet universitario o DNI para verificar su identidad.' : 'If the biometric system fails, coordinate with the security staff at the gate by presenting your student ID card or national ID to verify your identity.';
  String get helpQ3           => isEs ? '¿Qué hacer si el bus no llega?'     : 'What if the bus doesn\'t arrive?';
  String get helpA3           => isEs ? 'Consulta el estado en tiempo real desde la pantalla de Rutas o el Mapa. Si hay una incidencia, aparecerá en tus notificaciones.' : 'Check the real-time status on the Routes or Map screen. If there is an issue, it will appear in your notifications.';
  String get helpQ4           => isEs ? '¿Cómo reporto un problema?'         : 'How do I report a problem?';
  String get helpA4           => isEs ? 'Actualmente puedes comunicarte con soporte desde esta sección. La función de reporte en tiempo real estará disponible próximamente.' : 'You can contact support from this section. Real-time reporting will be available soon.';

  // ─── Logout Dialog ──────────────────────────────────────────────────────────
  String get logoutTitle  => isEs ? '¿Estás segura de que quieres cerrar sesión?' : 'Are you sure you want to sign out?';
  String get logoutSub    => isEs ? 'Tendrás que volver a iniciar sesión para acceder a la app.' : 'You will need to sign in again to access the app.';

  // ─── Botones Globales ───────────────────────────────────────────────────────
  String get cancel   => isEs ? 'CANCELAR' : 'CANCEL';
  String get close    => isEs ? 'CERRAR'   : 'CLOSE';
  String get save     => isEs ? 'GUARDAR'  : 'SAVE';
  String get accept   => isEs ? 'ACEPTAR'  : 'ACCEPT';
  String get back     => isEs ? 'Volver'   : 'Back';

  // ─── Notificaciones ─────────────────────────────────────────────────────────
  String get notificationsTitle => isEs ? 'Notificaciones' : 'Notifications';
  String get noNotifications    => isEs ? 'Sin notificaciones nuevas' : 'No new notifications';
  String get markAllRead        => isEs ? 'Marcar todo como leído'   : 'Mark all as read';
}
