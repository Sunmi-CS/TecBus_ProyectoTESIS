import 'dart:developer' as dev;
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui';

import 'package:camera/camera.dart';
import 'package:google_mlkit_face_detection/google_mlkit_face_detection.dart';
import 'package:image/image.dart' as img;
import 'package:tflite_flutter/tflite_flutter.dart';

class MobileFaceEmbeddingService {
  const MobileFaceEmbeddingService();

  static const String _modelAsset = 'assets/models/mobilefacenet.tflite';

  Future<List<double>> captureLiveEmbedding() async {
    final cameras = await availableCameras();
    if (cameras.isEmpty) {
      throw Exception('No hay camaras disponibles para escaneo facial.');
    }

    final camera = cameras.firstWhere(
      (item) => item.lensDirection == CameraLensDirection.back,
      orElse: () => cameras.first,
    );

    final controller = CameraController(
      camera,
      ResolutionPreset.high,
      enableAudio: false,
      imageFormatGroup: ImageFormatGroup.jpeg,
    );

    try {
      await controller.initialize();
      final picture = await controller.takePicture();
      final bytes = await picture.readAsBytes();
      final faceBox = await _detectLargestFaceSafe(picture.path, bytes);
      return _embeddingFromImageBytes(bytes, faceBox);
    } finally {
      await controller.dispose();
    }
  }

  Future<List<double>> captureLiveEmbeddingFromController(
    CameraController controller,
  ) async {
    if (!controller.value.isInitialized) {
      throw Exception('La camara no esta inicializada.');
    }

    final picture = await controller.takePicture();
    final bytes = await picture.readAsBytes();
    // Si ML Kit no detecta (pantalla, luz, ángulo), igual procesamos imagen completa
    final faceBox = await _detectLargestFaceSafe(picture.path, bytes);
    return _embeddingFromImageBytes(bytes, faceBox);
  }

  /// Detecta el rostro más grande. Si ML Kit falla o no detecta ninguno,
  /// devuelve la región central de la imagen (modo tolerante para pruebas).
  Future<Rect> _detectLargestFaceSafe(String imagePath, Uint8List bytes) async {
    final detector = FaceDetector(
      options: FaceDetectorOptions(
        performanceMode: FaceDetectorMode.accurate,
        enableContours: false,
        enableLandmarks: false,
        enableTracking: false,
        minFaceSize: 0.10, // tolera rostros más pequeños en pantalla
      ),
    );

    try {
      final faces = await detector.processImage(InputImage.fromFilePath(imagePath));
      dev.log('[FaceEmbedding] Rostros detectados: ${faces.length}', name: 'SCAN');

      if (faces.isNotEmpty) {
        faces.sort((a, b) {
          final aArea = a.boundingBox.width * a.boundingBox.height;
          final bArea = b.boundingBox.width * b.boundingBox.height;
          return bArea.compareTo(aArea);
        });
        dev.log('[FaceEmbedding] BoundingBox: ${faces.first.boundingBox}', name: 'SCAN');
        return faces.first.boundingBox;
      }

      // Sin detección: usar región central de la imagen (fallback para pantallas)
      dev.log('[FaceEmbedding] Sin detección ML Kit → usando región central como fallback', name: 'SCAN');
      final rawDecoded = img.decodeImage(bytes);
      if (rawDecoded != null) {
        final decoded = img.bakeOrientation(rawDecoded);
        final w = decoded.width.toDouble();
        final h = decoded.height.toDouble();
        // Centro: 20% del borde de cada lado
        return Rect.fromLTRB(w * 0.20, h * 0.10, w * 0.80, h * 0.90);
      }
      return const Rect.fromLTRB(0, 0, 112, 112);
    } finally {
      await detector.close();
    }
  }

  Future<List<double>> _embeddingFromImageBytes(
      Uint8List bytes, Rect faceBox) async {
    final rawSource = img.decodeImage(bytes);
    if (rawSource == null) {
      throw Exception('No se pudo decodificar la imagen capturada.');
    }
    final source = img.bakeOrientation(rawSource);
    final face = _cropFace(source, faceBox);

    final interpreter = await Interpreter.fromAsset(_modelAsset);
    try {
      final inputShape = interpreter.getInputTensor(0).shape;
      if (inputShape.length != 4 || inputShape[3] != 3) {
        throw Exception('MobileFaceNet espera entrada NHWC con 3 canales.');
      }

      final height = inputShape[1];
      final width = inputShape[2];
      final resized = img.copyResize(face, width: width, height: height,
          interpolation: img.Interpolation.cubic);
      final input = _buildInputTensor(resized, width, height);

      final outputShape = interpreter.getOutputTensor(0).shape;
      final outputLength = outputShape.last;
      final output =
          List.generate(1, (_) => List<double>.filled(outputLength, 0));

      interpreter.run(input, output);
      final emb = _l2Normalize(output.first);
      dev.log('[FaceEmbedding] Primeros 5 valores: ${emb.take(5).toList()}', name: 'SCAN');
      return emb;
    } finally {
      interpreter.close();
    }
  }

  img.Image _cropFace(img.Image source, Rect faceBox) {
    final paddingX = faceBox.width * 0.20;
    final paddingY = faceBox.height * 0.25;
    final x = max(0, (faceBox.left - paddingX).floor());
    final y = max(0, (faceBox.top - paddingY).floor());
    final right = min(source.width, (faceBox.right + paddingX).ceil());
    final bottom = min(source.height, (faceBox.bottom + paddingY).ceil());
    final w = max(1, right - x);
    final h = max(1, bottom - y);

    return img.copyCrop(source, x: x, y: y, width: w, height: h);
  }

  List<List<List<List<double>>>> _buildInputTensor(
    img.Image image,
    int width,
    int height,
  ) {
    return [
      List.generate(height, (y) {
        return List.generate(width, (x) {
          final pixel = image.getPixel(x, y);
          return [
            (pixel.r.toDouble() - 127.5) / 128.0,
            (pixel.g.toDouble() - 127.5) / 128.0,
            (pixel.b.toDouble() - 127.5) / 128.0,
          ];
        });
      }),
    ];
  }

  List<double> _l2Normalize(List<double> vector) {
    final norm =
        sqrt(vector.fold<double>(0, (sum, value) => sum + value * value));
    if (norm == 0) {
      // Si norma es 0, devolver vector uniforme en vez de lanzar excepción
      final uniform = 1.0 / sqrt(vector.length.toDouble());
      return List.filled(vector.length, uniform, growable: false);
    }
    return vector.map((value) => value / norm).toList(growable: false);
  }
}
