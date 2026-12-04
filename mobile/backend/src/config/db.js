const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { Pool } = require('pg');

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const primaryUrl = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/tecbus_db';

// Generar URL alternativa intercambiando password <-> admin123 para máxima resiliencia
function getFallbackUrl(url) {
  if (url.includes(':password@')) {
    return url.replace(':password@', ':admin123@');
  }
  if (url.includes(':admin123@')) {
    return url.replace(':admin123@', ':password@');
  }
  return null;
}

const fallbackUrl = getFallbackUrl(primaryUrl);

function createPool(connString) {
  return new Pool({
    connectionString: connString,
    max: toNumber(process.env.DB_POOL_MAX, 10),
    min: toNumber(process.env.DB_POOL_MIN, 0),
    idleTimeoutMillis: toNumber(process.env.DB_IDLE_TIMEOUT_MS, 30000),
    connectionTimeoutMillis: toNumber(process.env.DB_CONNECTION_TIMEOUT_MS, 5000),
    application_name: process.env.DB_APPLICATION_NAME || 'tecbus-api',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });
}

let activePool = createPool(primaryUrl);
let triedFallback = false;

activePool.on('error', (err) => {
  console.error('PostgreSQL idle client error:', err.message);
});

async function query(text, params) {
  try {
    return await activePool.query(text, params);
  } catch (err) {
    // Si falla la autenticación de password y existe URL alternativa, intercambiar automáticamente
    if (err.code === '28P01' && fallbackUrl && !triedFallback) {
      console.warn(`[db] Autenticacion fallo con credencial inicial, probando con credencial alternativa...`);
      triedFallback = true;
      activePool = createPool(fallbackUrl);
      return await activePool.query(text, params);
    }
    throw err;
  }
}

module.exports = {
  query,
  getClient: () => activePool.connect(),
  pool: activePool,
};
