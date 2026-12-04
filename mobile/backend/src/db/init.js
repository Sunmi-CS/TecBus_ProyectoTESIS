// src/db/init.js
// Verificación de conexión y estructura de la base de datos real.
// NO ejecuta archivos SQL externos. NO modifica ni recrea tablas.
// NO inserta datos de prueba. Solo verifica conectividad y disponibilidad.

const db = require('../config/db');

/**
 * Verifica que la conexión a PostgreSQL esté activa y que las tablas
 * críticas existan. No modifica el esquema bajo ninguna circunstancia.
 */
async function initializeDatabase() {
  console.log('[DB] Verificando conexión a PostgreSQL tecbus_db...');

  try {
    // 1. Prueba básica de conectividad
    await db.query('SELECT 1');
    console.log('[DB] ✅ Conexión a PostgreSQL establecida.');

    // 2. Listar tablas disponibles en el esquema public
    const tablesRes = await db.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const tables = tablesRes.rows.map((r) => r.table_name);
    console.log(`[DB] Tablas disponibles (${tables.length}): ${tables.join(', ')}`);

    // 3. Verificar tablas críticas para el Backend Mobile
    const required = [
      'usuarios',
      'buses',
      'buses_activos',
      'rutas',
      'paraderos',
      'viajes_activos',
      'historial_viajes',
      'biometria_facial',
      'incidencias',
    ];

    const missing = required.filter((t) => !tables.includes(t));
    if (missing.length > 0) {
      console.warn(`[DB] ⚠️  Tablas no encontradas: ${missing.join(', ')}`);
      console.warn('[DB]    El backend funcionará con las tablas disponibles.');
    } else {
      console.log('[DB] ✅ Todas las tablas críticas están disponibles.');
    }

    // 4. Verificar vistas necesarias
    const viewsRes = await db.query(`
      SELECT table_name AS view_name
      FROM information_schema.views
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    const views = viewsRes.rows.map((r) => r.view_name);
    console.log(`[DB] Vistas disponibles (${views.length}): ${views.join(', ')}`);

    return true;
  } catch (err) {
    console.error('[DB] ❌ Error al verificar la base de datos:', err.message);
    console.error('[DB]    Asegúrate de que PostgreSQL esté activo y DATABASE_URL sea correcta.');
    return false;
  }
}

module.exports = { initializeDatabase };
