"""
TecBus - Generador institucional de embeddings MobileFaceNet.

Entrada:
  - Carpeta con fotos institucionales nombradas por UID de Firebase:
      fotos/ljt2AWvh0SS8jSO8xW2iHU.jpg
      fotos/ljt2AWvh0SS8jSO8xW2iHUhoXR93.jpeg
  - Modelo TFLite MobileFaceNet:
      models/mobilefacenet.tflite

Salida:
  - biometria_facial.jsonl

Cada linea:
  {"pasajero_uid":"...","embedding":[...],"dimension":128,"modelo":"mobilefacenet"}

Notas:
  - Las fotos deben venir institucionales, frontales y con un solo rostro.
  - Este script no pertenece a la app movil ni crea autoregistro.
  - Usa el mismo modelo MobileFaceNet que debe usar el escaneo del conductor.
"""

import argparse
import json
from pathlib import Path

import cv2
import numpy as np

try:
    import tflite_runtime.interpreter as tflite
except ImportError:
    try:
        import tensorflow.lite as tflite
    except ImportError as exc:
        raise SystemExit(
            "Instala tflite_runtime o tensorflow para ejecutar este script."
        ) from exc


SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def l2_normalize(vector: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(vector)
    if norm == 0:
        raise ValueError("El modelo devolvio un embedding con norma cero.")
    return vector / norm


def crop_face(image: np.ndarray) -> np.ndarray:
    cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
    face_cascade = cv2.CascadeClassifier(cascade_path)
    
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))
    
    if len(faces) == 0:
        print("WARNING: No se detectó rostro en la foto con OpenCV. Usando imagen completa.")
        return image
        
    faces = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)
    x, y, w, h = faces[0]
    
    padding_x = w * 0.18
    padding_y = h * 0.24
    
    x1 = max(0, int(np.floor(x - padding_x)))
    y1 = max(0, int(np.floor(y - padding_y)))
    x2 = min(image.shape[1], int(np.ceil(x + w + padding_x)))
    y2 = min(image.shape[0], int(np.ceil(y + h + padding_y)))
    
    return image[y1:y2, x1:x2]


def prepare_image(image_path: Path, input_shape) -> np.ndarray:
    image = cv2.imread(str(image_path))
    if image is None:
        raise ValueError("No se pudo leer la imagen.")

    _, height, width, channels = input_shape
    if channels != 3:
        raise ValueError(f"El modelo espera {channels} canales; se requieren 3.")

    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    image = crop_face(image)
    image = cv2.resize(image, (width, height), interpolation=cv2.INTER_AREA)
    image = image.astype(np.float32)

    # Normalizacion habitual para modelos FaceNet/MobileFaceNet TFLite.
    image = (image - 127.5) / 128.0
    return np.expand_dims(image, axis=0)


def generate_embedding(interpreter, input_details, output_details, image_path: Path):
    input_tensor = prepare_image(image_path, input_details[0]["shape"])
    input_dtype = input_details[0]["dtype"]

    if input_dtype == np.uint8:
        scale, zero_point = input_details[0]["quantization"]
        input_tensor = input_tensor / scale + zero_point
        input_tensor = input_tensor.astype(np.uint8)

    interpreter.set_tensor(input_details[0]["index"], input_tensor)
    interpreter.invoke()

    output = interpreter.get_tensor(output_details[0]["index"])[0]
    output = output.astype(np.float32).reshape(-1)
    output = l2_normalize(output)
    return output.tolist()


def main():
    project_backend_dir = Path(__file__).resolve().parents[1]
    default_photos_dir = project_backend_dir / "fotos"
    default_model_path = project_backend_dir / "models" / "mobilefacenet.tflite"
    default_output_path = project_backend_dir / "biometria_facial.jsonl"

    parser = argparse.ArgumentParser()
    parser.add_argument("--photos-dir", default=str(default_photos_dir))
    parser.add_argument("--model", default=str(default_model_path))
    parser.add_argument("--output", default=str(default_output_path))
    args = parser.parse_args()

    photos_dir = Path(args.photos_dir)
    model_path = Path(args.model)
    output_path = Path(args.output)

    if not photos_dir.exists():
        raise SystemExit(f"No existe la carpeta de fotos: {photos_dir}")
    if not model_path.exists():
        raise SystemExit(f"No existe el modelo TFLite: {model_path}")

    interpreter = tflite.Interpreter(model_path=str(model_path))
    interpreter.allocate_tensors()
    input_details = interpreter.get_input_details()
    output_details = interpreter.get_output_details()

    photos = sorted(
        path for path in photos_dir.iterdir()
        if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    )

    imported = 0
    errors = []

    with output_path.open("w", encoding="utf-8") as output:
        for photo in photos:
            pasajero_uid = photo.stem
            try:
                embedding = generate_embedding(
                    interpreter,
                    input_details,
                    output_details,
                    photo,
                )
                record = {
                    "pasajero_uid": pasajero_uid,
                    "embedding": embedding,
                    "dimension": len(embedding),
                    "modelo": "mobilefacenet",
                }
                output.write(json.dumps(record, ensure_ascii=False) + "\n")
                imported += 1
                print(f"OK {pasajero_uid} ({len(embedding)} dims)")
            except Exception as exc:
                errors.append((photo.name, str(exc)))
                print(f"ERROR {photo.name}: {exc}")

    print(f"Generados: {imported}")
    if errors:
        print("Errores:")
        for filename, message in errors:
            print(f" - {filename}: {message}")


if __name__ == "__main__":
    main()
