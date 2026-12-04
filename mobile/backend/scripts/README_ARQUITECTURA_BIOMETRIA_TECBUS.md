# TecBus - Arquitectura final de reconocimiento facial

## Reglas obligatorias

- El pasajero no registra su rostro desde la app.
- El pasajero no toma fotografias desde la app.
- No existe modulo de autoregistro facial.
- No existe panel administrativo para registrar rostros.
- Firestore no guarda embeddings, vectores ni fotos para reconocimiento.
- PostgreSQL es la unica fuente biometrica.
- Las fotografias institucionales de TECSUP se usan solo para generar embeddings iniciales.
- El conductor solo usa la camara para validar al pasajero durante el abordaje.

## Fuentes de datos

```text
Firebase Auth
  UID

Firestore
  uid, email, displayName, photoURL, rol

PostgreSQL.biometria_facial
  pasajero_uid = UID Firebase
  embedding, dimension, modelo, activo, creado_en, actualizado_en

PostgreSQL.historial_viajes
  abordajes validados
```

## Tabla biometria_facial

```sql
CREATE TABLE public.biometria_facial (
  pasajero_uid text PRIMARY KEY,
  embedding double precision[] NOT NULL,
  dimension integer NOT NULL,
  modelo text NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_biometria_facial_dimension
    CHECK (dimension > 0 AND array_length(embedding, 1) = dimension)
);
```

No contiene `foto_url`.

## Carga institucional inicial

Las fotos oficiales deben nombrarse con el UID:

```text
backend/fotos/ljt2AWvh0SS8jSO8xW2iHU.jpg
backend/fotos/ljt2AWvh0SS8jSO8xW2iHUhoXR93.jpeg
```

Generar embeddings con MobileFaceNet:

```powershell
cd E:\tecbus\backend
python scripts\generate_mobilefacenet_embeddings.py
```

Importar a PostgreSQL:

```powershell
cd E:\tecbus\backend
npm run import:biometria -- biometria_facial.jsonl
```

El importador valida en Firestore que `usuarios/{uid}.rol` sea `pasajero` y luego
hace UPSERT directo en `public.biometria_facial`.

## Escaneo durante abordaje

```text
Conductor abre camara
MobileFaceNet genera embedding temporal
POST /api/viajes/identificar-rostro
Backend compara contra public.biometria_facial
Backend identifica pasajero_uid
Backend inserta en historial_viajes
Trigger incrementa aforo o rechaza si bus lleno
```

Request:

```json
{
  "bus_id": "BUS-001",
  "embedding": [0.123, -0.456],
  "threshold": 0.85
}
```

## Endpoints permitidos para biometria

```text
POST /api/biometria-facial/identificar
POST /api/viajes/identificar-rostro
GET  /api/biometria-facial
```

No existe endpoint de autoregistro facial desde app.

## Condicion tecnica clave

El mismo modelo debe usarse en ambos momentos:

```text
Carga institucional: MobileFaceNet TFLite
Escaneo del conductor: MobileFaceNet TFLite
```

Si se usan modelos distintos, los embeddings no seran comparables.
