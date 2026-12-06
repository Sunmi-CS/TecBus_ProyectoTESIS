import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'package:camera/camera.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/utils/auth_headers.dart';
import '../../../data/mock/mock_data.dart';
import '../../../data/models/models.dart';
import '../../../shared/widgets/tecsup_header.dart';
import '../../providers/driver_scan_provider.dart';
import '../../providers/conductor_state_provider.dart';
import '../../data/driver_repository.dart';
import '../../services/mobile_face_embedding_service.dart';
import '../notifications/notifications_screen.dart';

class FacialScanScreen extends ConsumerStatefulWidget {
  final bool isActive;
  const FacialScanScreen({super.key, this.isActive = true});

  @override
  ConsumerState<FacialScanScreen> createState() => _FacialScanScreenState();
}

class _FacialScanScreenState extends ConsumerState<FacialScanScreen>
    with TickerProviderStateMixin {
  final MobileFaceEmbeddingService _faceEmbeddingService =
      const MobileFaceEmbeddingService();

  bool _isScanning = false;
  bool _isSwitchingCamera = false;
  CameraLensDirection _lensDirection = CameraLensDirection.back;
  String? _cameraError;
  CameraController? _cameraController;
  Future<void>? _cameraInitFuture;
  late AnimationController _laserCtrl;
  bool _isAutoScanning = false;
  bool _loopRunning = false;
  bool _dialogOpen = false;

  @override
  void initState() {
    super.initState();
    _isAutoScanning = widget.isActive;
    _laserCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    );
    _cameraInitFuture = _initCameraPreview();
    _loadTodayBoardings();
  }

  Future<void> _loadTodayBoardings() async {
    try {
      final uid = Supabase.instance.client.auth.currentUser?.id ??
          FirebaseAuth.instance.currentUser?.uid ?? '';
      if (uid.isEmpty) return;

      final url = Uri.parse(
        '${AppConstants.postgrestBaseUrl}/api/pg/conductores/$uid/abordajes-hoy',
      );
      final headers = await buildAuthHeaders();
      final res = await http.get(url, headers: headers).timeout(AppConstants.networkTimeout);
      if (res.statusCode == 200) {
        final decoded = json.decode(res.body);
        final list = (decoded is Map<String, dynamic> && decoded['data'] is List)
            ? decoded['data'] as List<dynamic>
            : const [];
        final mapped = list.map((item) {
          final m = item as Map<String, dynamic>;
          final dt = DateTime.tryParse((m['abordado_en'] ?? '').toString())?.toLocal();
          final timeStr = dt != null
              ? "${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}:${dt.second.toString().padLeft(2, '0')}"
              : '--:--:--';
          return <String, dynamic>{
            'name': (m['nombre'] ?? 'Pasajero').toString(),
            'code': (m['codigo_institucional'] ?? '').toString(),
            'career': (m['tipo_institucional'] ?? 'Estudiante').toString(),
            'time': timeStr,
            'mode': 'FACIAL',
            'status': 'PERMITIDO',
          };
        }).toList();
        if (mounted) {
          MockData.scanHistory.value = mapped;
        }
      }
    } catch (e) {
      debugPrint('[FacialScanScreen] Error cargando abordajes de hoy: $e');
    }
  }

  @override
  void didUpdateWidget(covariant FacialScanScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isActive != oldWidget.isActive) {
      if (widget.isActive) {
        // Refrescar historial del día y reanudar escaneo al volver a la pestaña
        _loadTodayBoardings();
        if (!_isAutoScanning) {
          _isAutoScanning = true;
          _autoScanLoop();
        }
      } else {
        // Detener escaneo y ocultar alertas al salir de la pestaña
        _isAutoScanning = false;
        _isScanning = false;
        ScaffoldMessenger.of(context).hideCurrentSnackBar();
      }
    }
  }

  @override
  void dispose() {
    _isAutoScanning = false;
    _isScanning = false;
    _laserCtrl.dispose();
    _cameraController?.dispose();
    super.dispose();
  }

  Future<void> _toggleCamera() async {
    if (_isSwitchingCamera) return;
    setState(() {
      _isSwitchingCamera = true;
      _isScanning = false;
      _lensDirection = _lensDirection == CameraLensDirection.back
          ? CameraLensDirection.front
          : CameraLensDirection.back;
    });

    final oldController = _cameraController;
    _cameraController = null;
    await oldController?.dispose();

    if (!mounted) return;
    setState(() {
      _cameraInitFuture = _initCameraPreview();
    });
    await _cameraInitFuture;

    if (mounted) {
      setState(() => _isSwitchingCamera = false);
    }
  }

  Future<void> _initCameraPreview() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        throw Exception('No hay camaras disponibles.');
      }

      final camera = cameras.firstWhere(
        (item) => item.lensDirection == _lensDirection,
        orElse: () => cameras.first,
      );

      final controller = CameraController(
        camera,
        ResolutionPreset.medium,
        enableAudio: false,
        imageFormatGroup: ImageFormatGroup.jpeg,
      );

      await controller.initialize();
      if (!mounted) {
        await controller.dispose();
        return;
      }

      setState(() {
        _cameraController = controller;
        _cameraError = null;
      });

      // Iniciar el bucle de escaneo automático solo si la pestaña está activa
      if (_isAutoScanning && widget.isActive) {
        _autoScanLoop();
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _cameraError = error.toString().replaceAll('Exception:', '').trim();
      });
    }
  }

  Future<void> _autoScanLoop() async {
    if (_loopRunning) return;
    _loopRunning = true;
    try {
      while (mounted && _isAutoScanning && widget.isActive) {
        // Loop continuo con pausa segura para evitar saturar ImageCapture en Android
        await Future.delayed(const Duration(milliseconds: 1500));
        if (!mounted || !_isAutoScanning || !widget.isActive) break;
        if (!(ModalRoute.of(context)?.isCurrent ?? true)) continue;

        final controller = _cameraController;
        if (controller == null || !controller.value.isInitialized) continue;
        if (controller.value.isTakingPicture) continue;
        if (_isScanning || _isSwitchingCamera) continue;
        if (_dialogOpen) continue;

        final scanState = ref.read(driverScanProvider);
        if (scanState.isLoading) continue;

        // Ejecutar el escaneo
        await _triggerScan();
      }
    } finally {
      _loopRunning = false;
    }
  }

  Future<void> _triggerScan() async {
    if (_isScanning || _isSwitchingCamera || !widget.isActive) return;
    if (!(ModalRoute.of(context)?.isCurrent ?? true)) return;
    final controller = _cameraController;

    if (controller == null || !controller.value.isInitialized) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('La camara aun no esta lista.'),
          backgroundColor: AppColors.error,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }
    if (controller.value.isTakingPicture) return;

    final count = ref.read(driverAforoProvider);
    final conductorData = ref.read(conductorStateProvider).valueOrNull;
    final capacity = conductorData?.capacidadMaxima ?? 40;

    if (count >= capacity) {
      _showSobreaforoAlert();
      return;
    }

    setState(() {
      _isScanning = true;
    });

    // Animación visual de rayo láser no bloqueante
    _laserCtrl.forward(from: 0.0).then((_) {
      if (mounted) _laserCtrl.reverse();
    });

    try {
      // Usar el busId real del conductor autenticado
      final busId = conductorData?.busId ?? '';
      final embedding = await _faceEmbeddingService
          .captureLiveEmbeddingFromController(controller);

      await ref
          .read(driverScanProvider.notifier)
          .scanFaceEmbedding(embedding, busId, viajeActivoId: conductorData?.viajeActivoId);

      final scanState = ref.read(driverScanProvider);
      final student = scanState.valueOrNull;

      if (student != null && mounted && widget.isActive && (ModalRoute.of(context)?.isCurrent ?? true)) {
        // Registrar en historial visual
        final now = DateTime.now();
        final timeStr =
            "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}";

        final newScan = {
          'name': student.name,
          'code': student.code,
          'career': student.career,
          'time': timeStr,
          'mode': 'FACIAL',
          'status': 'PERMITIDO',
        };

        final currentHistory =
            List<Map<String, dynamic>>.from(MockData.scanHistory.value);
        currentHistory.insert(0, newScan);
        MockData.scanHistory.value = currentHistory;

        // Mostrar tarjeta de validación de 3.5 segundos
        _showVerificationModal(student);
        ref.read(driverScanProvider.notifier).reset();
      }
    } catch (error) {
      if (!mounted || !widget.isActive || !(ModalRoute.of(context)?.isCurrent ?? true)) return;
      final errorMsg = error.toString();
      if (errorMsg.contains('No se detecto un rostro') ||
          errorMsg.contains('ImageCaptureException') ||
          errorMsg.contains('Failed to submit capture request')) {
        // Silenciar avisos transitorios de cámara / sin rostro en auto-escaneo
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(errorMsg.replaceAll('Exception:', '').trim()),
          backgroundColor: AppColors.error,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted) {
        setState(() {
          _isScanning = false;
        });
      }
    }
  }

  void _showVerificationModal(PasajeroModel student) {
    if (_dialogOpen) return;
    _dialogOpen = true;
    Timer? autoCloseTimer;

    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) {
        autoCloseTimer = Timer(const Duration(milliseconds: 3500), () {
          if (ctx.mounted) {
            Navigator.maybePop(ctx);
          }
        });
        return AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          backgroundColor: Colors.white,
          contentPadding: const EdgeInsets.all(20),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Círculo de validado con Checkmark
              Container(
                width: 56,
                height: 56,
                decoration: const BoxDecoration(
                  color: AppColors.success,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.check_rounded,
                    color: Colors.white, size: 36),
              ).animate().scale(duration: 300.ms, curve: Curves.bounceOut),

              const SizedBox(height: 14),

              Text('ABORDAJE AUTORIZADO',
                  style: GoogleFonts.poppins(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: AppColors.success,
                      letterSpacing: 0.5)),

              const SizedBox(height: 18),

              _buildPassengerAvatar(student, size: 88),

              const SizedBox(height: 12),

              Text(student.name,
                  style: GoogleFonts.poppins(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary),
                  textAlign: TextAlign.center),

              const SizedBox(height: 4),

              Text('ID: ${student.code}',
                  style: GoogleFonts.poppins(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textMuted)),

              const SizedBox(height: 6),

              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(student.career,
                    style: GoogleFonts.poppins(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppColors.primary)),
              ),

              const SizedBox(height: 20),

              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => Navigator.pop(ctx),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8)),
                  ),
                  child: Text('CONTINUAR',
                      style: GoogleFonts.poppins(
                          fontWeight: FontWeight.w700, color: Colors.white)),
                ),
              ),
            ],
          ),
        );
      },
    ).then((_) {
      autoCloseTimer?.cancel();
      _dialogOpen = false;
    });
  }

  void _showSobreaforoAlert() {
    final conductorData = ref.read(conductorStateProvider).valueOrNull;
    final capacity = conductorData?.capacidadMaxima ?? 40;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            const Icon(Icons.error_outline_rounded, color: AppColors.error),
            const SizedBox(width: 8),
            Text('SOBREAFORO',
                style: GoogleFonts.poppins(
                    fontWeight: FontWeight.w800, color: AppColors.error)),
          ],
        ),
        content: Text(
          'La unidad ha alcanzado su capacidad maxima ($capacity pasajeros). No es posible abordar mas pasajeros.',
          style:
              GoogleFonts.poppins(fontSize: 13, color: AppColors.textSecondary),
        ),
        actions: [
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
            child: Text('ENTENDIDO',
                style: GoogleFonts.poppins(
                    fontWeight: FontWeight.w700, color: Colors.white)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Escuchar el provider de escaneo para reaccionar a éxito o error
    ref.listen<AsyncValue<PasajeroModel?>>(driverScanProvider, (prev, next) {
      next.when(
        data: (student) {
          if (student != null) {
            // Registrar en historial visual local
            final now = DateTime.now();
            final timeStr =
                "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}";

            final newScan = {
              'name': student.name,
              'code': student.code,
              'career': student.career,
              'time': timeStr,
              'mode': 'FACIAL',
              'status': 'PERMITIDO',
            };

            final currentHistory =
                List<Map<String, dynamic>>.from(MockData.scanHistory.value);
            currentHistory.insert(0, newScan);
            MockData.scanHistory.value = currentHistory;

            // Mostrar modal con los datos del alumno verificado
            _showVerificationModal(student);
            ref.read(driverScanProvider.notifier).reset();
          }
        },
        loading: () {},
        error: (err, stack) {
          String errorMessage = 'Error al procesar abordaje';
          if (err is BusLlenoException) {
            errorMessage = 'Capacidad maxima alcanzada';
            _showSobreaforoAlert();
          } else if (err.toString().toLowerCase().contains('duplicate')) {
            errorMessage = 'Pasajero ya registrado';
          } else if (err is TimeoutException ||
              err.toString().contains('TimeoutException') ||
              err.toString().contains('conexión') ||
              err.toString().contains('connection')) {
            errorMessage =
                'No se pudo conectar con el servidor. Verifica la IP del backend.';
          } else {
            errorMessage = err.toString().replaceAll('Exception:', '').trim();
          }

          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Row(
                children: [
                  const Icon(Icons.error_outline, color: Colors.white),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      errorMessage,
                      style: GoogleFonts.poppins(
                          fontWeight: FontWeight.w600, color: Colors.white),
                    ),
                  ),
                ],
              ),
              backgroundColor: AppColors.error,
              behavior: SnackBarBehavior.floating,
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10)),
            ),
          );
          ref.read(driverScanProvider.notifier).reset();
        },
      );
    });

    ref.watch(driverScanProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [
          // Header institucional
          _buildHeader(context),

          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              child: Column(
                children: [
                  // Viewport del Escáner
                  _buildScannerViewport(),

                  const SizedBox(height: 16),

                  // Tarjeta en vivo de Aforo del Bus
                  _buildLiveAforoIndicator(),

                  const SizedBox(height: 20),

                  // Historial de Accesos
                  _buildHistoryHeader(),
                  const SizedBox(height: 10),
                  _buildHistoryList(),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLiveAforoIndicator() {
    final conductorState = ref.watch(conductorStateProvider).valueOrNull;
    final capacity = (conductorState?.capacidadMaxima != null && conductorState!.capacidadMaxima > 0)
        ? conductorState.capacidadMaxima
        : 40;
    final count = ref.watch(driverAforoProvider);
    final ratio = capacity > 0 ? (count / capacity).clamp(0.0, 1.0) : 0.0;
    final Color afoColor = ratio >= 1.0
        ? AppColors.error
        : ratio >= 0.8
            ? AppColors.warning
            : AppColors.success;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      color: afoColor.withValues(alpha: 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.people_alt_rounded, color: afoColor, size: 18),
                  ),
                  const SizedBox(width: 10),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('AFORO DE LA UNIDAD',
                          style: GoogleFonts.poppins(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textMuted,
                              letterSpacing: 0.5)),
                      Text('${conductorState?.busPlaca ?? conductorState?.busId ?? "Bus asignado"}',
                          style: GoogleFonts.poppins(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary)),
                    ],
                  ),
                ],
              ),
              RichText(
                text: TextSpan(
                  children: [
                    TextSpan(
                      text: '$count',
                      style: GoogleFonts.poppins(
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                          color: afoColor),
                    ),
                    TextSpan(
                      text: ' / $capacity',
                      style: GoogleFonts.poppins(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: ratio,
              minHeight: 6,
              backgroundColor: Colors.grey[200],
              valueColor: AlwaysStoppedAnimation<Color>(afoColor),
            ),
          ),
        ],
      ),
    );
  }

  // ——————————————————————————————————————————————————————————————————————————
  Widget _buildHeader(BuildContext context) {
    final unread = MockData.notifications.where((n) => !n.isRead).length;
    return TecsupHeader(
      gpsOn: true,
      unreadCount: unread,
      onNotificationTap: () => Navigator.push(context,
          MaterialPageRoute(builder: (_) => const NotificationsScreen())),
      onProfileTap: () {},
      subtitle: 'ACCESO AL CAMPUS',
      routeName: 'Reconocimiento facial',
    );
  }



  Widget _buildScannerViewport() {
    return Container(
      width: double.infinity,
      height: 280,
      decoration: BoxDecoration(
        color: Colors.black,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.primary, width: 2),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Stack(
          children: [
            Positioned.fill(child: _buildCameraPreview()),

            // Líneas de Encuadre (Esquinas)
            Positioned.fill(child: CustomPaint(painter: _ViewfinderPainter())),

            // Laser animado de Escaneo
            if (_isScanning)
              AnimatedBuilder(
                animation: _laserCtrl,
                builder: (ctx, child) {
                  return Positioned(
                    top: 280 * _laserCtrl.value,
                    left: 20,
                    right: 20,
                    child: Container(
                      height: 3,
                      decoration: BoxDecoration(
                        color: AppColors.limeAccent,
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.limeAccent.withValues(alpha: 0.8),
                            blurRadius: 8,
                            spreadRadius: 2,
                          )
                        ],
                      ),
                    ),
                  );
                },
              ),

            // Texto de ayuda
            Positioned(
              bottom: 16,
              left: 16,
              right: 16,
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.6),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  'Alinee el rostro del pasajero dentro del recuadro',
                  style: GoogleFonts.poppins(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
            ),

            // Estado Cámara / Scanner
            Positioned(
              top: 16,
              left: 16,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: _isScanning ? AppColors.limeAccent : Colors.grey[850],
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 4,
                      backgroundColor:
                          _isScanning ? Colors.black : Colors.green,
                    ),
                    const SizedBox(width: 6),
                    Text(
                _isScanning ? 'ESCANEANDO...' : 'CAMARA ACTIVA',
                style: GoogleFonts.poppins(
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    color: _isScanning ? Colors.black : Colors.white,
                ),
            ),
                  ],
                ),
              ),
            ),

            // Botón para voltear cámara (Frontal / Trasera)
            Positioned(
              top: 12,
              right: 12,
              child: Material(
                color: Colors.black.withValues(alpha: 0.55),
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: _isSwitchingCamera ? null : _toggleCamera,
                  child: Padding(
                    padding: const EdgeInsets.all(8),
                    child: _isSwitchingCamera
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(
                            Icons.cameraswitch_rounded,
                            color: Colors.white,
                            size: 20,
                          ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }



  Widget _buildCameraPreview() {
    return FutureBuilder<void>(
      future: _cameraInitFuture,
      builder: (context, snapshot) {
        final controller = _cameraController;

        if (_cameraError != null) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Text(
                _cameraError!,
                style: GoogleFonts.poppins(
                  color: Colors.white,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
                textAlign: TextAlign.center,
              ),
            ),
          );
        }

        if (controller == null ||
            !controller.value.isInitialized ||
            controller.value.previewSize == null) {
          return const Center(
            child: CircularProgressIndicator(color: AppColors.limeAccent),
          );
        }

        final previewSize = controller.value.previewSize!;
        return FittedBox(
          fit: BoxFit.cover,
          child: SizedBox(
            width: previewSize.height,
            height: previewSize.width,
            child: CameraPreview(controller),
          ),
        );
      },
    );
  }

  Widget _buildHistoryHeader() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text('Historial de abordaje',
            style: GoogleFonts.poppins(
                fontSize: 14,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary)),
        ValueListenableBuilder<List<Map<String, dynamic>>>(
          valueListenable: MockData.scanHistory,
          builder: (ctx, history, _) {
            return Text('${history.length} hoy',
                style: GoogleFonts.poppins(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textMuted));
          },
        ),
      ],
    );
  }

  Widget _buildHistoryList() {
    return ValueListenableBuilder<List<Map<String, dynamic>>>(
      valueListenable: MockData.scanHistory,
      builder: (ctx, history, _) {
        if (history.isEmpty) {
          return Container(
            width: double.infinity,
            padding: const EdgeInsets.all(32),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              children: [
                const Icon(Icons.people_alt_outlined,
                    color: AppColors.textMuted, size: 40),
                const SizedBox(height: 10),
                Text('Sin abordajes registrados hoy',
                    style: GoogleFonts.poppins(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textMuted)),
                Text('Escanee un pasajero para iniciar el aforo.',
                    style: GoogleFonts.poppins(
                        fontSize: 10, color: AppColors.textMuted),
                    textAlign: TextAlign.center),
              ],
            ),
          );
        }

        return ListView.separated(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: min(history.length, 30),
          separatorBuilder: (_, __) => const SizedBox(height: 10),
          itemBuilder: (ctx, idx) {
            final scan = history[idx];
            return Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                children: [
                  _buildPassengerAvatar(
                    PasajeroModel(
                      uid: '',
                      nombre: scan['name']?.toString() ?? 'Pasajero',
                      email: '',
                      fotoUrl: '',
                    ),
                    size: 38,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(scan['name'],
                            style: GoogleFonts.poppins(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.textPrimary)),
                        Text('${scan['career']}',
                            style: GoogleFonts.poppins(
                                fontSize: 10, color: AppColors.textMuted)),
                      ],
                    ),
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: AppColors.success.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(scan['status'],
                            style: GoogleFonts.poppins(
                                fontSize: 9,
                                fontWeight: FontWeight.w800,
                                color: AppColors.success)),
                      ),
                      const SizedBox(height: 4),
                      Text('FACIAL - ${scan['time']}',
                          style: GoogleFonts.poppins(
                              fontSize: 8,
                              color: AppColors.textMuted,
                              fontWeight: FontWeight.w600)),
                    ],
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildPassengerAvatar(PasajeroModel student, {required double size}) {
    final fotoUrl = student.photoUrl;
    final hasPhoto = fotoUrl.isNotEmpty && (fotoUrl.startsWith('http://') || fotoUrl.startsWith('https://') || fotoUrl.startsWith('data:image'));

    final initial = student.name.trim().isEmpty
        ? 'P'
        : student.name.trim().characters.first.toUpperCase();

    Widget placeholder = Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: AppColors.success.withValues(alpha: 0.12),
        border: Border.all(color: AppColors.success, width: size > 40 ? 2.5 : 1.5),
      ),
      child: Center(
        child: Text(
          initial,
          style: GoogleFonts.poppins(
            fontSize: size * 0.38,
            fontWeight: FontWeight.w800,
            color: AppColors.success,
          ),
        ),
      ),
    );

    if (!hasPhoto) {
      return placeholder;
    }

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.success, width: size > 40 ? 2.5 : 1.5),
      ),
      child: ClipOval(
        child: Image.network(
          fotoUrl,
          width: size,
          height: size,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => placeholder,
        ),
      ),
    );
  }
}

class _ViewfinderPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final paint = Paint()
      ..color = AppColors.limeAccent
      ..strokeWidth = 3
      ..style = PaintingStyle.stroke;

    const cornerSize = 24.0;
    const padding = 20.0;

    // Top-Left
    canvas.drawPath(
      Path()
        ..moveTo(padding, padding + cornerSize)
        ..lineTo(padding, padding)
        ..lineTo(padding + cornerSize, padding),
      paint,
    );

    // Top-Right
    canvas.drawPath(
      Path()
        ..moveTo(w - padding - cornerSize, padding)
        ..lineTo(w - padding, padding)
        ..lineTo(w - padding, padding + cornerSize),
      paint,
    );

    // Bottom-Left
    canvas.drawPath(
      Path()
        ..moveTo(padding, h - padding - cornerSize)
        ..lineTo(padding, h - padding)
        ..lineTo(padding + cornerSize, h - padding),
      paint,
    );

    // Bottom-Right
    canvas.drawPath(
      Path()
        ..moveTo(w - padding - cornerSize, h - padding)
        ..lineTo(w - padding, h - padding)
        ..lineTo(w - padding, h - padding - cornerSize),
      paint,
    );
  }

  @override
  bool shouldRepaint(_) => false;
}
