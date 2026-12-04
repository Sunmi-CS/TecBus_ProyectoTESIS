// config/db.js
// Database adapter — supports PostgreSQL or in-memory fallback
// If PostgreSQL is not available, uses in-memory arrays for development

const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
});

// ══════════════════════════════════════════════════════════════
// IN-MEMORY DATABASE (works without PostgreSQL installed)
// ══════════════════════════════════════════════════════════════

const memoryDB = {
  buses: [
    { id: 'BUS-001', placa: 'ABC-789', numero_ruta: 'RT-M01', nombre_ruta: 'Ruta Miraflores - Campus', conductor_nombre: 'Carlos Mendoza Torres', conductor_uid: 'qtYCrOD1z8P5lOhMSIexekqKn8o2', aforo_actual: 12, capacidad_maxima: 40, status: 'en_ruta' },
    { id: 'BUS-002', placa: 'DEF-456', numero_ruta: 'RT-SJ02', nombre_ruta: 'Ruta San Juan - Campus', conductor_nombre: 'Miguel Ángel Rodríguez', conductor_uid: 'driver_uid_002', aforo_actual: 25, capacidad_maxima: 40, status: 'en_ruta' },
    { id: 'BUS-003', placa: 'GHI-123', numero_ruta: 'RT-VES03', nombre_ruta: 'Ruta Villa El Salvador - Campus', conductor_nombre: 'Roberto Sánchez', conductor_uid: 'driver_uid_003', aforo_actual: 8, capacidad_maxima: 35, status: 'en_ruta' },
    { id: 'BUS-004', placa: 'JKL-321', numero_ruta: 'RT-CH04', nombre_ruta: 'Ruta Chorrillos - Campus', conductor_nombre: 'Pedro Castillo', conductor_uid: 'driver_uid_004', aforo_actual: 38, capacidad_maxima: 40, status: 'en_ruta' },
    { id: 'BUS-005', placa: 'MNO-654', numero_ruta: 'RT-SB05', nombre_ruta: 'Ruta San Borja - Campus', conductor_nombre: 'Eduardo Vega', conductor_uid: 'driver_uid_005', aforo_actual: 0, capacidad_maxima: 40, status: 'standby' },
  ],
  // Tabla usuarios: pasajeros y conductores (alineado con Firebase)
  usuarios: [
    { uid: 'qtYCrOD1z8P5lOhMSIexekqKn8o2', nombre: 'Carlos Mendoza Torres', email: 'conductor01@tecsup.edu.pe', foto_url: null, rol: 'conductor', ultimo_login: '2026-05-30T20:15:00Z' },
    { uid: '86UXtE8m8RSltBscmPhUeDz68k52', nombre: 'Sunmi Casaño Suarez', email: 'sunmi.casano@tecsup.edu.pe', foto_url: 'https://i.pravatar.cc/150?img=47', rol: 'pasajero', ultimo_login: '2026-06-09T19:09:25Z' },
    { uid: 'ljt2AWvh0SS8jSO8xW2iHUhoXR93', nombre: 'Naudy Domi Noa Laura', email: 'naudy.noa@tecsup.edu.pe', foto_url: 'https://lh3.googleusercontent.com/a/ACg8ocKMzhQv4BfadO-DeoS=s96-c', rol: 'pasajero', ultimo_login: '2026-06-03T23:29:02Z' },
    { uid: 'driver_uid_002', nombre: 'Miguel Rodriguez', email: 'conductor02@tecsup.edu.pe', foto_url: null, rol: 'conductor', ultimo_login: null },
    { uid: 'driver_uid_003', nombre: 'Roberto Sanchez', email: 'conductor03@tecsup.edu.pe', foto_url: null, rol: 'conductor', ultimo_login: null },
  ],
  buses_activos: [
    { id: 'BUS-001', latitude: -12.0420, longitude: -77.0380, numero_ruta: 'RT-M01', aforo_actual: 12, capacidad_maxima: 40, status: 'en_ruta', velocidad_kmh: 35.5 },
    { id: 'BUS-002', latitude: -12.0510, longitude: -77.0490, numero_ruta: 'RT-SJ02', aforo_actual: 25, capacidad_maxima: 40, status: 'en_ruta', velocidad_kmh: 28.0 },
    { id: 'BUS-003', latitude: -12.0350, longitude: -77.0520, numero_ruta: 'RT-VES03', aforo_actual: 8, capacidad_maxima: 35, status: 'en_ruta', velocidad_kmh: 42.0 },
    { id: 'BUS-004', latitude: -12.0550, longitude: -77.0350, numero_ruta: 'RT-CH04', aforo_actual: 38, capacidad_maxima: 40, status: 'en_ruta', velocidad_kmh: 15.0 },
  ],
  historial_viajes: [],
  viajes_activos: [
    { id: 1, ruta_id: 'RT-M01', bus_id: 'BUS-001', conductor_uid: 'qtYCrOD1z8P5lOhMSIexekqKn8o2', fecha: new Date().toISOString().split('T')[0], hora_salida: '18:10', estado: 'en_ruta' },
    { id: 2, ruta_id: 'RT-SJ02', bus_id: 'BUS-002', conductor_uid: 'driver_uid_002', fecha: new Date().toISOString().split('T')[0], hora_salida: '18:10', estado: 'en_ruta' },
  ],
  biometria_facial: [],
  _historialIdCounter: 1,
  _viajesActivosIdCounter: 3,
};

// Cargar biometria_facial desde el archivo .jsonl si existe
try {
  const fs = require('fs');
  const jsonlPath = path.resolve(__dirname, '../biometria_facial.jsonl');
  if (fs.existsSync(jsonlPath)) {
    const lines = fs.readFileSync(jsonlPath, 'utf8').split('\n').filter(l => l.trim());
    memoryDB.biometria_facial = lines.map(line => {
      const row = JSON.parse(line);
      return {
        pasajero_uid: row.pasajero_uid,
        embedding: row.embedding,
        dimension: row.dimension || row.embedding.length,
        modelo: row.modelo || 'mobilefacenet',
        activo: true,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString(),
      };
    });
    console.log(`✅ Biometria facial cargada: ${memoryDB.biometria_facial.length} registro(s) desde ${jsonlPath}`);
  } else {
    console.log('⚠️  No se encontró biometria_facial.jsonl, tabla biometria vacía.');
  }
} catch (e) {
  console.error('⚠️  Error cargando biometria_facial.jsonl:', e.message);
}

/**
 * In-memory query engine that simulates PostgreSQL result format
 */
function memoryQuery(sql, params = []) {
  const sqlLower = sql.toLowerCase().trim();

  // ── SELECT ──
  if (sqlLower.startsWith('select')) {
    // Soporta tanto "FROM tabla" como "FROM public.tabla"
    const rawTable = sqlLower.match(/from\s+([\w.]+)/);
    if (!rawTable) return { rows: [], rowCount: 0 };
    const table = rawTable[1].includes('.') ? rawTable[1].split('.').pop() : rawTable[1];

    if (!memoryDB[table]) return { rows: [], rowCount: 0 };

    let rows = [...memoryDB[table]];

    // Parse WHERE clauses
    const whereMatch = sqlLower.match(/where\s+(.+?)(?:\s+order|\s+limit|\s*$)/);
    if (whereMatch) {
      const conditions = whereMatch[1].split(/\s+and\s+/);
      for (const cond of conditions) {
        const eqMatch = cond.match(/(\w+)\s*=\s*\$(\d+)/);
        if (eqMatch) {
          const field = eqMatch[1];
          const paramIdx = parseInt(eqMatch[2]) - 1;
          const value = params[paramIdx];
          rows = rows.filter(r => String(r[field]) === String(value));
        }
      }
    }

    // COUNT
    if (sqlLower.includes('count(*)')) {
      return { rows: [{ count: rows.length }], rowCount: 1 };
    }

    return { rows, rowCount: rows.length };
  }

  // ── INSERT ──
  if (sqlLower.startsWith('insert')) {
    // Soporta tanto "INTO tabla" como "INTO public.tabla"
    const rawInto = sqlLower.match(/into\s+([\w.]+)/);
    if (!rawInto) return { rows: [], rowCount: 0 };
    const table = rawInto[1].includes('.') ? rawInto[1].split('.').pop() : rawInto[1];

    if (table === 'historial_viajes') {
      // INSERT INTO historial_viajes (viaje_activo_id, bus_id, pasajero_uid)
      // VALUES ($1, $2, $3)
      const newRow = {
        id: memoryDB._historialIdCounter++,
        viaje_activo_id: params[0],
        bus_id: params[1],
        pasajero_uid: params[2],
        timestamp: new Date().toISOString(),
      };
      memoryDB.historial_viajes.push(newRow);
      return { rows: [newRow], rowCount: 1 };
    }

    return { rows: [], rowCount: 0 };
  }

  // ── UPDATE ──
  if (sqlLower.startsWith('update')) {
    const tableMatch = sqlLower.match(/update\s+(\w+)/);
    if (!tableMatch) return { rows: [] };
    const table = tableMatch[1];

    if (!memoryDB[table]) return { rows: [] };

    // Parse SET clauses
    const setMatch = sqlLower.match(/set\s+(.+?)\s+where/);
    const whereMatch = sqlLower.match(/where\s+(.+?)(?:\s+returning|\s*$)/);

    if (!setMatch || !whereMatch) return { rows: [] };

    // Find matching rows
    const conditions = whereMatch[1].split(/\s+and\s+/);
    let matchingRows = memoryDB[table];

    for (const cond of conditions) {
      const eqMatch = cond.match(/(\w+)\s*=\s*\$(\d+)/);
      if (eqMatch) {
        const field = eqMatch[1];
        const paramIdx = parseInt(eqMatch[2]) - 1;
        const value = params[paramIdx];
        matchingRows = matchingRows.filter(r => String(r[field]) === String(value));
      }
    }

    // Parse and apply SET values
    const setClauses = setMatch[1].split(',');
    for (const clause of setClauses) {
      const setParse = clause.trim().match(/(\w+)\s*=\s*\$(\d+)/);
      if (setParse) {
        const field = setParse[1];
        const paramIdx = parseInt(setParse[2]) - 1;
        const value = params[paramIdx];
        for (const row of matchingRows) {
          row[field] = typeof row[field] === 'number' ? Number(value) : value;
        }
      }
    }

    return { rows: matchingRows };
  }

  // ── Information schema (for init verification) ──
  if (sqlLower.includes('information_schema')) {
    return {
      rows: Object.keys(memoryDB)
        .filter(k => !k.startsWith('_'))
        .map(t => ({ table_name: t }))
    };
  }

  return { rows: [] };
}

// ══════════════════════════════════════════════════════════════
// TRY PostgreSQL, FALLBACK to in-memory
// ══════════════════════════════════════════════════════════════

let usePostgres = false;
let pool = null;

try {
  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  pool.on('error', (err) => {
    console.error('⚠️  PostgreSQL idle client error:', err.message);
    console.log('   Switching to in-memory mode...');
    usePostgres = false;
  });
} catch (e) {
  console.log('ℹ️  pg module not available, using in-memory database');
}

// Test PostgreSQL connection
async function testConnection() {
  if (!pool) return false;
  try {
    await pool.query('SELECT 1');
    usePostgres = true;
    console.log('✅ Connected to PostgreSQL');
    return true;
  } catch (err) {
    console.log('⚠️  PostgreSQL not available:', err.message);
    console.log('   → Using IN-MEMORY database (no install needed!)');
    usePostgres = false;
    return false;
  }
}

// Initialize on first load
testConnection();

module.exports = {
  query: async (text, params) => {
    if (usePostgres && pool) {
      return pool.query(text, params);
    }
    return memoryQuery(text, params);
  },
  getClient: () => {
    if (usePostgres && pool) {
      return pool.connect();
    }
    return null;
  },
  isPostgres: () => usePostgres,
  getMemoryDB: () => memoryDB,
};
