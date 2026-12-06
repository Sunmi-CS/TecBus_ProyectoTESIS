import argparse
import base64
import json
import os
import sys
from pathlib import Path

# Silence TensorFlow verbose logs
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'

import cv2
import numpy as np

Interpreter = None
try:
    from ai_edge_litert.interpreter import Interpreter as _LiteRTInterpreter
    Interpreter = _LiteRTInterpreter
except Exception:
    try:
        from tflite_runtime.interpreter import Interpreter as _TFLiteInterpreter
        Interpreter = _TFLiteInterpreter
    except Exception:
        try:
            import tensorflow as tf
            Interpreter = tf.lite.Interpreter
        except Exception as e:
            print(json.dumps({"ok": False, "error": f"Error importando intérprete TFLite/TensorFlow: {str(e)}"}))
            sys.exit(1)

def l2_normalize(vector: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(vector)
    if norm == 0:
        return vector
    return vector / norm

def crop_face(image: np.ndarray) -> np.ndarray:
    try:
        cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        face_cascade = cv2.CascadeClassifier(cascade_path)
        gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(30, 30))
        
        if len(faces) == 0:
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
    except Exception:
        return image

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", default="", help="Ruta de archivo de imagen")
    parser.add_argument("--base64", default="", help="Imagen en formato base64")
    parser.add_argument("--model", default="", help="Ruta del modelo TFLite")
    args = parser.parse_args()

    # Resolver ruta de modelo
    model_path = args.model
    if not model_path:
        current_dir = Path(__file__).resolve().parent
        # Probar en mobile/assets/models o mobile/backend/models
        possible_paths = [
            current_dir.parents[2] / "mobile" / "assets" / "models" / "mobilefacenet.tflite",
            current_dir.parents[2] / "mobile" / "backend" / "models" / "mobilefacenet.tflite",
            current_dir.parent / "models" / "mobilefacenet.tflite",
        ]
        if len(current_dir.parents) > 2:
            possible_paths.extend([
                current_dir.parents[2] / "mobile" / "assets" / "models" / "mobilefacenet.tflite",
                current_dir.parents[2] / "mobile" / "backend" / "models" / "mobilefacenet.tflite",
            ])
        for p in possible_paths:
            if p.exists():
                model_path = str(p)
                break

    if not model_path or not os.path.exists(model_path):
        print(json.dumps({"ok": False, "error": f"Modelo TFLite no encontrado en {model_path}"}))
        sys.exit(1)

    # Cargar imagen
    image = None
    if args.base64:
        raw_b64 = args.base64
        if "base64," in raw_b64:
            raw_b64 = raw_b64.split("base64,")[1]
        img_bytes = base64.b64decode(raw_b64)
        nparr = np.frombuffer(img_bytes, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    elif args.image:
        if args.image.startswith("http://") or args.image.startswith("https://"):
            try:
                import urllib.request
                req = urllib.request.Request(args.image, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=10) as response:
                    img_bytes = response.read()
                    nparr = np.frombuffer(img_bytes, np.uint8)
                    image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            except Exception as dl_err:
                print(json.dumps({"ok": False, "error": f"Error descargando imagen desde URL: {str(dl_err)}"}))
                sys.exit(1)
        elif os.path.exists(args.image):
            image = cv2.imread(args.image)

    if image is None:
        print(json.dumps({"ok": False, "error": "No se pudo leer ni decodificar la imagen"}))
        sys.exit(1)

    # Procesar imagen para MobileFaceNet (RGB, 112x112, normalizado [-1, 1])
    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    face = crop_face(image)
    face = cv2.resize(face, (112, 112), interpolation=cv2.INTER_AREA)
    face = face.astype(np.float32)
    face = (face - 127.5) / 128.0
    input_tensor = np.expand_dims(face, axis=0)

    # Inferencia TFLite
    interpreter = Interpreter(model_path=model_path)
    interpreter.allocate_tensors()
    input_details = interpreter.get_input_details()
    output_details = interpreter.get_output_details()

    interpreter.set_tensor(input_details[0]["index"], input_tensor)
    interpreter.invoke()

    output = interpreter.get_tensor(output_details[0]["index"])[0].reshape(-1)
    output = l2_normalize(output)

    embedding = [float(round(x, 6)) for x in output.tolist()]

    print(json.dumps({"ok": True, "embedding": embedding, "dimension": len(embedding)}))

if __name__ == "__main__":
    main()
