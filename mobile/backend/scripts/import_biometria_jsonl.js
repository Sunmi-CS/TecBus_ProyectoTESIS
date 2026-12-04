const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const db = require('../src/config/db');

const FIRESTORE_COLLECTION = process.env.FIRESTORE_USERS_COLLECTION || 'usuarios';

function usage() {
  console.error(
    'Uso: node scripts/import_biometria_jsonl.js <archivo.jsonl>\n' +
      'Cada linea debe tener: {"pasajero_uid":"...","embedding":[...],"dimension":128,"modelo":"mobilefacenet"}\n' +
      'Requiere FIREBASE_APPLICATION_CREDENTIALS para validar usuarios/{uid}.rol = "pasajero".'
  );
}

function parseRecord(line, lineNumber) {
  let record;
  try {
    record = JSON.parse(line);
  } catch (error) {
    throw new Error(`Linea ${lineNumber}: JSON invalido (${error.message})`);
  }

  const pasajeroUid = String(record.pasajero_uid || '').trim();
  const modelo = String(record.modelo || 'mobilefacenet').trim();
  const embedding = record.embedding;
  const dimension = record.dimension == null ? null : Number(record.dimension);

  if (!pasajeroUid) {
    throw new Error(`Linea ${lineNumber}: pasajero_uid es obligatorio`);
  }

  if (!modelo) {
    throw new Error(`Linea ${lineNumber}: modelo es obligatorio`);
  }

  if (!Array.isArray(embedding) || embedding.length < 32) {
    throw new Error(
      `Linea ${lineNumber}: embedding debe ser un arreglo numerico de al menos 32 valores`
    );
  }

  const normalizedEmbedding = embedding.map((value, index) => {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      throw new Error(
        `Linea ${lineNumber}: embedding[${index}] no es un numero valido`
      );
    }
    return number;
  });

  if (
    dimension !== null &&
    (!Number.isInteger(dimension) || dimension !== normalizedEmbedding.length)
  ) {
    throw new Error(
      `Linea ${lineNumber}: dimension debe coincidir con el tamano del embedding`
    );
  }

  return {
    pasajeroUid,
    embedding: normalizedEmbedding,
    dimension: normalizedEmbedding.length,
    modelo,
  };
}

function loadFirestore() {
  const serviceAccountPath = process.env.FIREBASE_APPLICATION_CREDENTIALS;
  if (!serviceAccountPath) {
    console.warn(
      '[WARN] FIREBASE_APPLICATION_CREDENTIALS no está configurado en backend/.env.\n' +
      '[WARN] Se omitirá la validación de roles en Firestore y se importará directamente a PostgreSQL.'
    );
    return null;
  }

  const admin = require('firebase-admin');
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccountPath),
    });
  }

  return admin.firestore();
}

async function ensurePassengerRole(firestore, pasajeroUid) {
  const snapshot = await firestore
    .collection(FIRESTORE_COLLECTION)
    .doc(pasajeroUid)
    .get();

  if (!snapshot.exists) {
    throw new Error(
      `usuarios/${pasajeroUid} no existe en Firestore; no se importa biometria.`
    );
  }

  const data = snapshot.data() || {};
  if (data.uid && data.uid !== pasajeroUid) {
    throw new Error(
      `usuarios/${pasajeroUid}.uid no coincide con el nombre del documento.`
    );
  }

  if (data.rol !== 'pasajero') {
    throw new Error(
      `usuarios/${pasajeroUid}.rol debe ser "pasajero"; valor actual: ${data.rol || 'sin rol'}.`
    );
  }
}

async function upsertBiometria(record) {
  await db.query(
    `
      INSERT INTO public.biometria_facial (
        pasajero_uid,
        embedding,
        dimension,
        modelo,
        activo,
        actualizado_en
      )
      VALUES ($1, $2::double precision[], $3, $4, true, now())
      ON CONFLICT (pasajero_uid) DO UPDATE SET
        embedding = EXCLUDED.embedding,
        dimension = EXCLUDED.dimension,
        modelo = EXCLUDED.modelo,
        activo = true,
        actualizado_en = now()
    `,
    [
      record.pasajeroUid,
      record.embedding,
      record.dimension,
      record.modelo,
    ]
  );
}

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    usage();
    process.exitCode = 1;
    return;
  }

  const absolutePath = path.resolve(process.cwd(), inputPath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`No existe el archivo: ${absolutePath}`);
  }

  const content = fs.readFileSync(absolutePath, 'utf8');
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error(`El archivo no contiene registros: ${absolutePath}`);
  }

  const firestore = loadFirestore();
  let imported = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const record = parseRecord(lines[index], index + 1);
    if (firestore) {
      await ensurePassengerRole(firestore, record.pasajeroUid);
    }
    await upsertBiometria(record);
    imported += 1;
    console.log(
      `OK ${record.pasajeroUid} (${record.dimension} dims, ${record.modelo})`
    );
  }

  console.log(`Importados: ${imported}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.pool.end();
  });
