# TecBus - Carga institucional con MobileFaceNet

Este proceso registra biometria facial sin app de pasajero y sin panel admin.

## 1. Preparar usuarios pasajeros

Cada UID debe existir en Firestore:

```text
usuarios/{uid}
  uid = {uid}
  rol = "pasajero"
```

Firestore no guarda embeddings ni se usa para comparar rostros. El importador
solo lo consulta para validar que el UID pertenece a un pasajero.

## 2. Preparar fotos institucionales

Guarda las fotos en una carpeta y nombra cada archivo con el UID Firebase:

```text
E:\tecbus\backend\fotos\ljt2AWvh0SS8jSO8xW2iHUhoXR93.jpeg
```

Las fotos deben ser claras, frontales y de un solo rostro.

## 3. Generar embeddings con MobileFaceNet

Coloca el modelo:

```text
E:\tecbus\backend\models\mobilefacenet.tflite
```

Ejecuta:

```powershell
cd E:\tecbus\backend
python scripts\generate_mobilefacenet_embeddings.py
```

El resultado sera:

```text
E:\tecbus\backend\biometria_facial.jsonl
```

## 4. Importar a PostgreSQL

Configura `FIREBASE_APPLICATION_CREDENTIALS` en `backend/.env` para validar
`usuarios/{uid}.rol = "pasajero"`.

```powershell
cd E:\tecbus\backend
npm run import:biometria -- biometria_facial.jsonl
```

Este comando hace UPSERT directo en:

```text
public.biometria_facial
```

No usa fotos, `photoURL` ni tablas secundarias para reconocimiento facial.

## 5. Verificar carga

```sql
SELECT
  pasajero_uid,
  dimension,
  modelo,
  activo,
  actualizado_en
FROM public.biometria_facial
ORDER BY actualizado_en DESC;
```

## 6. Uso durante abordaje

El conductor captura rostro.
La app genera un embedding temporal con el mismo MobileFaceNet.
El backend compara contra `public.biometria_facial`.
Si coincide, registra `public.historial_viajes`.
