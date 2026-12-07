// mobile/backend/src/routes/pg.js
// Router unificado para la API /api/pg consumida por TecbusApiService en Flutter
// Provee datos reales de PostgreSQL tecbus_db con tipado numérico estricto y estructura { data: ... }
//
// CORRECCIONES APLICADAS:
//  - Error 428C9: latitud/longitud en buses pueden ser columnas generadas.
//    Se actualiza SOLO geo_point (columna fuente real de tipo geometry/point) cuando existe,
//    o las columnas de doble precisión directas cuando latitud/longitud no son generadas.
//    Se detecta dinámicamente al iniciar consultando information_schema.
//  - Error 42P08: cast explícito $2::double precision / $2::numeric según columna destino.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const viajesRouter = require('./viajes');

// ─── Cache de estructura de buses ────────────────────────────────────────────
// Se llena la primera vez que se llama al endpoint GPS.
// Evita consultar information_schema en cada request.
let _busesSchema = null; // null = no cargado aún

async function getBusesSchema() {
  if (_busesSchema) return _busesSchema;

  try {
    const colsRes = await db.query(`
      SELECT column_name, data_type, is_generated, generation_expression
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'buses'
      ORDER BY ordinal_position
    `);

    const cols = {};
    for (const row of colsRes.rows) {
      cols[row.column_name] = {
        type: row.data_type,
        isGenerated: row.is_generated === 'ALWAYS',
        expr: row.generation_expression,
      };
    }

    // Detectar cuáles columnas GPS pueden actualizarse directamente
    const latCol = cols['latitud'];
    const lngCol = cols['longitud'];
    const latDirecta = latCol && !latCol.isGenerated;
    const lngDirecta = lngCol && !lngCol.isGenerated;

    // ¿Existe columna geometry o punto fuente?
    const hasGeoPoint = !!cols['geo_point'];
    const hasLocation = !!cols['location'];

    _busesSchema = {
      cols,
      latDirecta,
      lngDirecta,
      hasGeoPoint,
      hasLocation,
      colNames: Object.keys(cols),
    };

    console.log('[pg.js] Schema buses cargado:',
      `latitud.generada=${!latDirecta}`,
      `longitud.generada=${!lngDirecta}`,
      `hasGeoPoint=${hasGeoPoint}`,
    );
  } catch (err) {
    console.error('[pg.js] No se pudo cargar schema de buses:', err.message);
    // Esquema por defecto seguro: no tocar latitud/longitud si hay dudas
    _busesSchema = {
      cols: {},
      latDirecta: false,
      lngDirecta: false,
      hasGeoPoint: false,
      hasLocation: false,
      colNames: [],
    };
  }

  return _busesSchema;
}

// Cache estructura buses_activos
let _busesActivosSchema = null;

async function getBusesActivosSchema() {
  if (_busesActivosSchema) return _busesActivosSchema;

  try {
    const colsRes = await db.query(`
      SELECT column_name, data_type, is_generated
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'buses_activos'
      ORDER BY ordinal_position
    `);
    const cols = {};
    for (const row of colsRes.rows) {
      cols[row.column_name] = {
        type: row.data_type,
        isGenerated: row.is_generated === 'ALWAYS',
      };
    }
    _busesActivosSchema = { cols };
    console.log('[pg.js] Schema buses_activos cargado. Columnas:', Object.keys(cols).join(', '));
  } catch (err) {
    console.error('[pg.js] No se pudo cargar schema de buses_activos:', err.message);
    _busesActivosSchema = { cols: {} };
  }
  return _busesActivosSchema;
}

// ─── Helper: validar coordenadas ──────────────────────────────────────────────
function isValidCoord(lat, lng) {
  return (
    typeof lat === 'number' && typeof lng === 'number' &&
    !isNaN(lat) && !isNaN(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180
  );
}

// ─── 1. RUTAS ─────────────────────────────────────────────────────────────────
// GET /api/pg/rutas — Lista completa de rutas con paraderos embebidos
router.get('/rutas', async (req, res) => {
  try {
    const rutasRes = await db.query(
      `SELECT id, nombre, zona, turno, dias, hora_salida::text, tipo_bus, activa, creado_en
       FROM public.rutas
       ORDER BY zona, turno, nombre ASC`
    );

    const paraderosRes = await db.query(
      `SELECT id, ruta_id, codigo, orden, nombre, especificacion,
              CAST(latitud AS double precision) AS lat,
              CAST(longitud AS double precision) AS lng
       FROM public.paraderos
       ORDER BY ruta_id, orden ASC`
    );

    const porRuta = {};
    for (const p of paraderosRes.rows) {
      if (!porRuta[p.ruta_id]) porRuta[p.ruta_id] = [];
      const latVal = typeof p.lat === 'number' ? p.lat : (parseFloat(p.lat) || 0.0);
      const lngVal = typeof p.lng === 'number' ? p.lng : (parseFloat(p.lng) || 0.0);
      porRuta[p.ruta_id].push({
        id: p.id ? String(p.id) : '',
        codigo: p.codigo,
        code: p.codigo,
        orden: Number(p.orden) || 0,
        nombre: p.nombre,
        name: p.nombre,
        especificacion: p.especificacion || '',
        specification: p.especificacion || '',
        horaEstimada: null,
        lat: latVal,
        latitud: latVal,
        lng: lngVal,
        longitud: lngVal,
      });
    }

    const rutasCompletas = rutasRes.rows.map((r) => {
      const stops = porRuta[r.id] || [];
      return {
        id: r.id,
        nombre: r.nombre,
        name: r.nombre,
        zona: r.zona,
        zone: r.zona,
        turno: r.turno,
        turn: r.turno,
        horaSalida: r.hora_salida,
        departureTime: r.hora_salida,
        dias: r.dias || 'Lunes a Viernes',
        days: r.dias || 'Lunes a Viernes',
        tipoBus: r.tipo_bus,
        tipo_bus: r.tipo_bus,
        busType: r.tipo_bus,
        activa: r.activa,
        conductor: 'Conductor TecBus',
        driverName: 'Conductor TecBus',
        driverPhotoUrl: '',
        placa: '',
        busPlate: '',
        paraderos: stops,
        stops,
      };
    });

    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db',
      total: rutasCompletas.length,
      data: rutasCompletas,
    });
  } catch (err) {
    console.error('[GET /api/pg/rutas] error:', err);
    res.status(500).json({ error: 'Error al obtener rutas', details: err.message });
  }
});

// GET /api/pg/rutas/:id — Detalle de una ruta
router.get('/rutas/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const rutaRes = await db.query(
      `SELECT id, nombre, zona, turno, dias, hora_salida::text, tipo_bus, activa
       FROM public.rutas WHERE id = $1`,
      [id]
    );
    if (!rutaRes.rowCount) {
      return res.status(404).json({ error: `Ruta ${id} no encontrada` });
    }

    const paraderosRes = await db.query(
      `SELECT id, ruta_id, codigo, orden, nombre, especificacion,
              CAST(latitud AS double precision) AS lat,
              CAST(longitud AS double precision) AS lng
       FROM public.paraderos WHERE ruta_id = $1
       ORDER BY orden ASC`,
      [id]
    );

    const stops = paraderosRes.rows.map((p) => ({
      id: p.id ? String(p.id) : '',
      codigo: p.codigo,
      code: p.codigo,
      orden: Number(p.orden) || 0,
      nombre: p.nombre,
      name: p.nombre,
      especificacion: p.especificacion || '',
      specification: p.especificacion || '',
      lat: typeof p.lat === 'number' ? p.lat : (parseFloat(p.lat) || 0.0),
      latitud: typeof p.lat === 'number' ? p.lat : (parseFloat(p.lat) || 0.0),
      lng: typeof p.lng === 'number' ? p.lng : (parseFloat(p.lng) || 0.0),
      longitud: typeof p.lng === 'number' ? p.lng : (parseFloat(p.lng) || 0.0),
    }));

    const r = rutaRes.rows[0];
    res.json({
      status: 'OK',
      data: {
        id: r.id,
        nombre: r.nombre,
        name: r.nombre,
        zona: r.zona,
        zone: r.zona,
        turno: r.turno,
        turn: r.turno,
        horaSalida: r.hora_salida,
        departureTime: r.hora_salida,
        dias: r.dias,
        days: r.dias,
        tipoBus: r.tipo_bus,
        busType: r.tipo_bus,
        activa: r.activa,
        paraderos: stops,
        stops,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener ruta', details: err.message });
  }
});

// GET /api/pg/rutas/:id/paraderos — Paraderos ordenados de una ruta
router.get('/rutas/:id/paraderos', async (req, res) => {
  const { id } = req.params;
  try {
    const paraderosRes = await db.query(
      `SELECT id, ruta_id, codigo, nombre, especificacion, orden,
              CAST(latitud AS double precision) AS latitud,
              CAST(longitud AS double precision) AS longitud
       FROM public.paraderos
       WHERE ruta_id = $1
       ORDER BY orden ASC`,
      [id]
    );
    const stops = paraderosRes.rows.map((p) => ({
      id: p.id ? String(p.id) : '',
      ruta_id: p.ruta_id,
      codigo: p.codigo,
      nombre: p.nombre,
      especificacion: p.especificacion || '',
      orden: Number(p.orden) || 0,
      latitud: parseFloat(p.latitud) || 0,
      longitud: parseFloat(p.longitud) || 0,
      lat: parseFloat(p.latitud) || 0,
      lng: parseFloat(p.longitud) || 0,
    }));
    res.json({ status: 'OK', total: stops.length, paraderos: stops, data: stops });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener paraderos de la ruta', details: err.message });
  }
});

// ─── 2. PARADEROS ─────────────────────────────────────────────────────────────
// GET /api/pg/paraderos — Lista de paraderos (filtrable por ruta_id)
router.get('/paraderos', async (req, res) => {
  const { ruta_id } = req.query;
  try {
    let sql = `SELECT id, ruta_id, codigo, orden, nombre, especificacion,
                      CAST(latitud AS double precision) AS lat,
                      CAST(longitud AS double precision) AS lng
               FROM public.paraderos`;
    const params = [];
    if (ruta_id) {
      params.push(ruta_id);
      sql += ` WHERE ruta_id = $1`;
    }
    sql += ` ORDER BY ruta_id, orden ASC`;

    const result = await db.query(sql, params);
    const paraderos = result.rows.map((p) => ({
      id: p.id ? String(p.id) : '',
      ruta_id: p.ruta_id,
      codigo: p.codigo,
      code: p.codigo,
      orden: Number(p.orden) || 0,
      nombre: p.nombre,
      name: p.nombre,
      especificacion: p.especificacion || '',
      lat: typeof p.lat === 'number' ? p.lat : (parseFloat(p.lat) || 0.0),
      latitud: typeof p.lat === 'number' ? p.lat : (parseFloat(p.lat) || 0.0),
      lng: typeof p.lng === 'number' ? p.lng : (parseFloat(p.lng) || 0.0),
      longitud: typeof p.lng === 'number' ? p.lng : (parseFloat(p.lng) || 0.0),
    }));

    res.json({ status: 'OK', total: paraderos.length, data: paraderos });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener paraderos', details: err.message });
  }
});

// ─── 3. BUSES ─────────────────────────────────────────────────────────────────
// GET /api/pg/buses — Lista de buses
router.get('/buses', async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT id, placa, patente_o_placa, capacidad_maxima, aforo_actual,
              CAST(latitud AS double precision) AS lat,
              CAST(longitud AS double precision) AS lng,
              status, numero_ruta, nombre_ruta, conductor_nombre, conductor_uid, creado_en
       FROM public.buses ORDER BY id ASC`
    );

    const buses = result.rows.map((b) => ({
      id: b.id,
      placa: b.placa || b.patente_o_placa || '',
      patente_o_placa: b.placa || b.patente_o_placa || '',
      capacidad: Number(b.capacidad_maxima) || 40,
      capacidad_maxima: Number(b.capacidad_maxima) || 40,
      aforoActual: Number(b.aforo_actual) || 0,
      aforo_actual: Number(b.aforo_actual) || 0,
      pasajerosActuales: Number(b.aforo_actual) || 0,
      lat: typeof b.lat === 'number' ? b.lat : (parseFloat(b.lat) || null),
      lng: typeof b.lng === 'number' ? b.lng : (parseFloat(b.lng) || null),
      estado: b.status === 'en_ruta' ? 'En ruta' : b.status === 'standby' ? 'Disponible' : 'Mantenimiento',
      status: b.status || 'standby',
      rutaAsignada: b.nombre_ruta || b.numero_ruta || '',
      numero_ruta: b.numero_ruta || '',
      conductorNombre: b.conductor_nombre || '',
      conductor_nombre: b.conductor_nombre || '',
      conductorUid: b.conductor_uid || '',
      conductor_uid: b.conductor_uid || '',
    }));

    res.json({ status: 'OK', total: buses.length, data: buses });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener buses', details: err.message });
  }
});

// GET /api/pg/buses/:id — Detalle de un bus
router.get('/buses/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query(
      `SELECT id, placa, patente_o_placa, capacidad_maxima, aforo_actual,
              CAST(latitud AS double precision) AS lat,
              CAST(longitud AS double precision) AS lng,
              status, numero_ruta, nombre_ruta, conductor_nombre, conductor_uid
       FROM public.buses WHERE id = $1`,
      [id]
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: `Bus ${id} no encontrado` });
    }
    const b = result.rows[0];
    res.json({
      status: 'OK',
      data: {
        id: b.id,
        placa: b.placa || b.patente_o_placa || '',
        patente_o_placa: b.placa || b.patente_o_placa || '',
        capacidad: Number(b.capacidad_maxima) || 40,
        capacidad_maxima: Number(b.capacidad_maxima) || 40,
        aforoActual: Number(b.aforo_actual) || 0,
        aforo_actual: Number(b.aforo_actual) || 0,
        lat: typeof b.lat === 'number' ? b.lat : (parseFloat(b.lat) || null),
        lng: typeof b.lng === 'number' ? b.lng : (parseFloat(b.lng) || null),
        estado: b.status === 'en_ruta' ? 'En ruta' : b.status === 'standby' ? 'Disponible' : 'Mantenimiento',
        status: b.status || 'standby',
        rutaAsignada: b.nombre_ruta || b.numero_ruta || '',
        numero_ruta: b.numero_ruta || '',
        conductorNombre: b.conductor_nombre || '',
        conductorUid: b.conductor_uid || '',
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener bus', details: err.message });
  }
});

// PUT /api/pg/buses/:id/location — Actualización GPS
// CORRECCIÓN 428C9 + 42P08:
//   - Consulta el schema real de buses/buses_activos antes de actualizar
//   - Solo actualiza columnas no generadas
//   - Aplica casts explícitos según tipo real de cada columna
router.put('/buses/:id/location', async (req, res) => {
  const { id } = req.params;
  const { lat, lng, status, aforo_actual, velocidad_kmh } = req.body;

  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);

  if (!isValidCoord(latNum, lngNum)) {
    return res.status(400).json({ error: 'Coordenadas invalidas' });
  }

  const busStatus = status === 'En ruta' ? 'en_ruta'
    : status === 'Disponible' ? 'standby'
      : (status || 'en_ruta');
  const aforoVal = aforo_actual !== undefined ? parseInt(aforo_actual, 10) : null;
  const speedVal = velocidad_kmh !== undefined ? parseFloat(velocidad_kmh) : 32.0;

  try {
    // Cargar schema dinámico de buses
    const schema = await getBusesSchema();
    const baSchema = await getBusesActivosSchema();

    // ── Actualizar public.buses ──────────────────────────────────────────────
    // Solo tocar latitud/longitud si NO son columnas generadas
    let busesResult;
    const setClauses = [];
    const busParams = [];

    if (schema.latDirecta && schema.lngDirecta) {
      // latitud y longitud son columnas directas: actualizar con cast según tipo
      const latType = schema.cols['latitud']?.type || 'numeric';
      const lngType = schema.cols['longitud']?.type || 'numeric';
      busParams.push(latNum, lngNum);
      setClauses.push(`latitud = $1::${latType}`);
      setClauses.push(`longitud = $2::${lngType}`);
    } else if (schema.hasGeoPoint) {
      // Si hay columna geometry/geo_point: actualizar con ST_Point
      busParams.push(lngNum, latNum); // PostGIS: ST_Point(lng, lat)
      setClauses.push(`geo_point = ST_SetSRID(ST_Point($1::double precision, $2::double precision), 4326)`);
    } else if (!schema.latDirecta && !schema.lngDirecta) {
      // latitud y longitud son generadas y no hay geo_point: buscar columnas de origen
      // Intentar con columnas lat_real/lng_real o latitude/longitude directas
      if (schema.cols['latitude'] && !schema.cols['latitude'].isGenerated) {
        busParams.push(latNum, lngNum);
        setClauses.push(`latitude = $1::double precision`);
        setClauses.push(`longitude = $2::double precision`);
      }
      // Si ninguna columna fuente existe, solo actualizar status/aforo
    }

    // Siempre actualizar status y aforo si están disponibles y no son generados
    const nextIdx = busParams.length + 1;
    if (!schema.cols['status']?.isGenerated) {
      busParams.push(busStatus);
      setClauses.push(`status = COALESCE($${busParams.length}, status)`);
    }
    if (aforoVal !== null && !schema.cols['aforo_actual']?.isGenerated) {
      busParams.push(aforoVal);
      setClauses.push(`aforo_actual = COALESCE($${busParams.length}, aforo_actual)`);
    }

    if (setClauses.length > 0) {
      busParams.push(id);
      busesResult = await db.query(
        `UPDATE public.buses SET ${setClauses.join(', ')} WHERE id = $${busParams.length} RETURNING *`,
        busParams
      );
    } else {
      // No hay nada que actualizar en buses: solo leer el registro actual
      busesResult = await db.query(`SELECT * FROM public.buses WHERE id = $1`, [id]);
    }

    // ── Upsert en public.buses_activos ───────────────────────────────────────
    // CORRECCIÓN 42P08: detectar qué columnas existen y cuáles son generadas
    const ba = baSchema.cols;
    const baSetClauses = [];
    const baInsertCols = ['id'];
    const baInsertVals = ['$1'];
    const baParams = [id];
    let baIdx = 2;

    // Columnas de coordenadas double precision
    if (ba['latitude'] && !ba['latitude'].isGenerated) {
      baInsertCols.push('latitude'); baInsertVals.push(`$${baIdx}::double precision`);
      baSetClauses.push(`latitude = $${baIdx}::double precision`);
      baParams.push(latNum); baIdx++;
    }
    if (ba['longitude'] && !ba['longitude'].isGenerated) {
      baInsertCols.push('longitude'); baInsertVals.push(`$${baIdx}::double precision`);
      baSetClauses.push(`longitude = $${baIdx}::double precision`);
      baParams.push(lngNum); baIdx++;
    }
    // Columnas de coordenadas numeric
    if (ba['latitud'] && !ba['latitud'].isGenerated) {
      baInsertCols.push('latitud'); baInsertVals.push(`$${baIdx}::numeric`);
      baSetClauses.push(`latitud = $${baIdx}::numeric`);
      baParams.push(latNum); baIdx++;
    }
    if (ba['longitud'] && !ba['longitud'].isGenerated) {
      baInsertCols.push('longitud'); baInsertVals.push(`$${baIdx}::numeric`);
      baSetClauses.push(`longitud = $${baIdx}::numeric`);
      baParams.push(lngNum); baIdx++;
    }
    // numero_ruta desde buses
    baInsertCols.push('numero_ruta');
    baInsertVals.push(`COALESCE((SELECT numero_ruta FROM public.buses WHERE id = $1), 'SIN-RUTA')`);
    // aforo_actual
    if (ba['aforo_actual'] && !ba['aforo_actual'].isGenerated) {
      baParams.push(aforoVal !== null ? aforoVal : 0); baIdx++;
      baInsertCols.push('aforo_actual'); baInsertVals.push(`COALESCE($${baIdx - 1}, 0)`);
      baSetClauses.push(`aforo_actual = COALESCE($${baIdx - 1}, public.buses_activos.aforo_actual)`);
    }
    // capacidad_maxima
    if (ba['capacidad_maxima'] && !ba['capacidad_maxima'].isGenerated) {
      baInsertCols.push('capacidad_maxima'); baInsertVals.push('40');
    }
    // status
    if (ba['status'] && !ba['status'].isGenerated) {
      baParams.push(busStatus); baIdx++;
      baInsertCols.push('status'); baInsertVals.push(`COALESCE($${baIdx - 1}, 'en_ruta')`);
      baSetClauses.push(`status = COALESCE($${baIdx - 1}, public.buses_activos.status)`);
    }
    // velocidad_kmh
    if (ba['velocidad_kmh'] && !ba['velocidad_kmh'].isGenerated) {
      baParams.push(speedVal); baIdx++;
      baInsertCols.push('velocidad_kmh'); baInsertVals.push(`$${baIdx - 1}`);
      baSetClauses.push(`velocidad_kmh = $${baIdx - 1}`);
    }
    // last_update
    if (ba['last_update'] && !ba['last_update'].isGenerated) {
      baInsertCols.push('last_update'); baInsertVals.push('NOW()');
      baSetClauses.push('last_update = NOW()');
    }

    if (baSetClauses.length > 0) {
      await db.query(
        `INSERT INTO public.buses_activos (${baInsertCols.join(', ')})
         VALUES (${baInsertVals.join(', ')})
         ON CONFLICT (id) DO UPDATE SET ${baSetClauses.join(', ')}`,
        baParams
      );
    }

    res.json({
      status: 'OK',
      message: 'Ubicacion GPS actualizada en PostgreSQL',
      data: busesResult?.rows?.[0] || null,
    });
  } catch (err) {
    console.error(`[PUT /api/pg/buses/${id}/location] error:`, err);
    res.status(500).json({ error: 'Error al actualizar GPS', details: err.message, code: err.code });
  }
});

// ─── 4. SEGUIMIENTO EN TIEMPO REAL ───────────────────────────────────────────
// GET /api/pg/seguimiento — Vista en vivo de unidades en ruta
router.get('/seguimiento', async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT bus_id, ruta_id, ruta_nombre, zona, turno, hora_salida::text,
              patente_o_placa, conductor_nombre, conductor_uid,
              CAST(latitude AS double precision) AS lat,
              CAST(longitude AS double precision) AS lng,
              aforo_actual, capacidad_maxima, status,
              COALESCE(velocidad_kmh, 0)::float AS velocidad_kmh,
              ultimo_paradero_codigo, siguiente_paradero_codigo,
              last_update, viaje_activo_id, viaje_estado
       FROM public.vw_seguimiento_buses
       ORDER BY ruta_id ASC`
    );

    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db (vw_seguimiento_buses)',
      total: result.rowCount,
      data: result.rows,
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener seguimiento', details: err.message });
  }
});

// ─── 5. VIAJES ────────────────────────────────────────────────────────────────
// GET /api/pg/viajes — Lista de viajes filtrables
router.get('/viajes', async (req, res) => {
  const { ruta_id, bus_id, estado, conductor_uid } = req.query;
  try {
    const conditions = [];
    const params = [];

    if (ruta_id) {
      params.push(ruta_id);
      conditions.push(`va.ruta_id = $${params.length}`);
    }
    if (bus_id) {
      params.push(bus_id);
      conditions.push(`va.bus_id = $${params.length}`);
    }
    if (conductor_uid) {
      params.push(conductor_uid);
      conditions.push(`va.conductor_uid = $${params.length}`);
    }
    if (estado) {
      let estadoNorm = String(estado).trim();
      // Normalizar variantes de estado
      if (['en curso', 'en ruta', 'en_curso'].includes(estadoNorm.toLowerCase())) {
        estadoNorm = 'en_ruta';
      }
      params.push(estadoNorm);
      conditions.push(`va.estado = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT va.id, va.ruta_id, r.nombre AS ruta_nombre,
             va.bus_id, b.patente_o_placa AS bus_placa,
             va.conductor_uid, u.nombre AS conductor_nombre,
             va.fecha::text, va.hora_salida::text,
             va.estado, va.iniciado_en, va.finalizado_en, va.creado_en
      FROM public.viajes_activos va
      LEFT JOIN public.rutas r     ON r.id = va.ruta_id
      LEFT JOIN public.buses b     ON b.id = va.bus_id
      LEFT JOIN public.usuarios u  ON u.uid = va.conductor_uid
      ${where}
      ORDER BY va.fecha DESC, va.hora_salida DESC, va.id DESC
      LIMIT 100
    `;

    const result = await db.query(sql, params);
    res.json({ status: 'OK', total: result.rowCount, data: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener viajes', details: err.message });
  }
});

// POST /api/pg/viajes — Iniciar viaje activo
router.post('/viajes', async (req, res) => {
  const { ruta_id, bus_id, conductor_uid, hora_salida, fecha } = req.body;

  if (!ruta_id || !bus_id || !conductor_uid) {
    return res.status(400).json({ error: 'Faltan campos obligatorios: ruta_id, bus_id, conductor_uid' });
  }

  const horaSalidaVal = hora_salida || new Date().toTimeString().substring(0, 5);
  const fechaVal = fecha || new Date().toISOString().slice(0, 10);

  try {
    const insertRes = await db.query(
      `INSERT INTO public.viajes_activos (ruta_id, bus_id, conductor_uid, fecha, hora_salida, estado, iniciado_en)
       VALUES ($1, $2, $3, $4, $5::time, 'en_ruta', NOW())
       ON CONFLICT (ruta_id, bus_id, fecha, hora_salida) DO UPDATE SET
         estado = 'en_ruta',
         conductor_uid = EXCLUDED.conductor_uid,
         iniciado_en = NOW()
       RETURNING *`,
      [ruta_id, bus_id, conductor_uid, fechaVal, horaSalidaVal]
    );

    const nuevoViaje = insertRes.rows[0];

    // Actualizar estado del bus a en_ruta
    await db.query(
      `UPDATE public.buses SET status = 'en_ruta', conductor_uid = $1 WHERE id = $2`,
      [conductor_uid, bus_id]
    );

    // Actualizar buses_activos si el registro existe
    await db.query(
      `UPDATE public.buses_activos
       SET viaje_activo_id = $1, ruta_id = $2, status = 'en_ruta', last_update = NOW()
       WHERE id = $3`,
      [nuevoViaje.id, ruta_id, bus_id]
    );

    res.status(201).json({ status: 'OK', message: 'Viaje iniciado', data: nuevoViaje });
  } catch (err) {
    console.error('[POST /api/pg/viajes] error:', err);
    res.status(500).json({ error: 'Error al iniciar viaje', details: err.message });
  }
});

// PUT /api/pg/viajes/:id/finalizar — Finalizar viaje
router.put('/viajes/:id/finalizar', async (req, res) => {
  const { id } = req.params;
  try {
    const updateRes = await db.query(
      `UPDATE public.viajes_activos
       SET estado = 'finalizado', finalizado_en = NOW()
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    if (updateRes.rowCount > 0) {
      const v = updateRes.rows[0];
      await db.query(
        `UPDATE public.buses SET status = 'standby' WHERE id = $1`,
        [v.bus_id]
      );
      await db.query(
        `UPDATE public.buses_activos SET status = 'standby', viaje_activo_id = NULL WHERE id = $1`,
        [v.bus_id]
      );
    }

    res.json({
      status: 'OK',
      message: 'Viaje finalizado exitosamente',
      data: updateRes.rows[0] || null,
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al finalizar viaje', details: err.message });
  }
});

// ─── 6. INCIDENCIAS ───────────────────────────────────────────────────────────
// GET /api/pg/incidencias — Lista de incidencias
router.get('/incidencias', async (req, res) => {
  const { estado, prioridad, bus_id, conductor_uid } = req.query;
  try {
    const conditions = [];
    const params = [];

    if (estado) {
      params.push(estado);
      conditions.push(`estado = $${params.length}`);
    }
    if (prioridad) {
      params.push(prioridad);
      conditions.push(`prioridad = $${params.length}`);
    }
    if (bus_id) {
      params.push(bus_id);
      conditions.push(`bus_id = $${params.length}`);
    }
    if (conductor_uid) {
      params.push(conductor_uid);
      conditions.push(`conductor_uid = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT id, viaje_activo_id, bus_id, conductor_uid, tipo, prioridad, estado, descripcion,
             CAST(latitud AS double precision) AS latitud,
             CAST(longitud AS double precision) AS longitud,
             foto_url, resuelto_en, creado_en
      FROM public.incidencias
      ${where}
      ORDER BY creado_en DESC
      LIMIT 100
    `;

    const result = await db.query(sql, params);
    // Normalizar campos para Flutter
    const data = result.rows.map((r) => ({
      ...r,
      lat: r.latitud,
      lng: r.longitud,
      status: r.estado,
      type: r.tipo,
      priority: r.prioridad,
      description: r.descripcion,
      creado_en: r.creado_en,
    }));

    res.json({ status: 'OK', total: result.rowCount, data });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener incidencias', details: err.message });
  }
});

// POST /api/pg/incidencias — Crear incidencia
router.post('/incidencias', async (req, res) => {
  const { bus_id, conductor_uid, tipo, descripcion, prioridad, viaje_activo_id, lat, lng, latitud, longitud, estado, foto_url, foto_base64 } = req.body;

  if (!bus_id || !conductor_uid || !tipo) {
    return res.status(400).json({ error: 'Faltan campos: bus_id, conductor_uid, tipo' });
  }

  const latNum = lat !== undefined ? parseFloat(lat) : (latitud !== undefined ? parseFloat(latitud) : null);
  const lngNum = lng !== undefined ? parseFloat(lng) : (longitud !== undefined ? parseFloat(longitud) : null);
  // Normalizar estado al valor correcto de la tabla
  const estadoNorm = estado || 'abierta';
  const imagenUrl = foto_url || foto_base64 || null;

  try {
    const result = await db.query(
      `INSERT INTO public.incidencias (
         bus_id, conductor_uid, tipo, descripcion, prioridad, viaje_activo_id, latitud, longitud, estado, foto_url
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        bus_id,
        conductor_uid,
        tipo,
        descripcion || '',
        prioridad || 'media',
        viaje_activo_id || null,
        latNum,
        lngNum,
        estadoNorm,
        imagenUrl,
      ]
    );

    const row = result.rows[0];
    res.status(201).json({
      status: 'OK',
      message: 'Incidencia creada',
      data: { ...row, lat: row.latitud, lng: row.longitud },
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear incidencia', details: err.message });
  }
});

// PUT /api/pg/incidencias/:id/resolver — Resolver incidencia
router.put('/incidencias/:id/resolver', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query(
      `UPDATE public.incidencias
       SET estado = 'resuelta', resuelto_en = NOW()
       WHERE id = $1
       RETURNING *`,
      [id]
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: `Incidencia ${id} no encontrada` });
    }
    res.json({ status: 'OK', message: 'Incidencia resuelta', data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Error al resolver incidencia', details: err.message });
  }
});

// ─── 7. USUARIOS ──────────────────────────────────────────────────────────────
// GET /api/pg/usuarios — Lista de usuarios
router.get('/usuarios', async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT uid, nombre, email, foto_url, rol, ultimo_login, creado_en
       FROM public.usuarios ORDER BY nombre ASC`
    );
    res.json({ status: 'OK', total: result.rowCount, data: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener usuarios', details: err.message });
  }
});

// GET /api/pg/usuarios/:uid — Un usuario por UID
router.get('/usuarios/:uid', async (req, res) => {
  const { uid } = req.params;
  try {
    const result = await db.query(
      `SELECT uid, nombre, email, foto_url, rol, ultimo_login, creado_en
       FROM public.usuarios WHERE uid = $1`,
      [uid]
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: `Usuario ${uid} no encontrado` });
    }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener usuario', details: err.message });
  }
});

// POST /api/pg/usuarios — Upsert usuario (login sync)
router.post('/usuarios', async (req, res) => {
  const { uid, nombre, email, foto_url, rol } = req.body;
  if (!uid || !nombre || !email) {
    return res.status(400).json({ error: 'Faltan campos: uid, nombre, email' });
  }

  try {
    const result = await db.query(
      `INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol, ultimo_login)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (uid) DO UPDATE SET
         nombre = EXCLUDED.nombre,
         email = EXCLUDED.email,
         foto_url = COALESCE(EXCLUDED.foto_url, public.usuarios.foto_url),
         rol = COALESCE(EXCLUDED.rol, public.usuarios.rol),
         ultimo_login = NOW()
       RETURNING *`,
      [uid, nombre, email, foto_url || null, rol || 'pasajero']
    );
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Error al upsert usuario', details: err.message });
  }
});

// ─── 8. CONDUCTORES (extendido) ───────────────────────────────────────────────
// GET /api/pg/conductores/:uid — Conductor con bus asignado, ruta, paraderos y viaje activo
router.get('/conductores/:uid', async (req, res) => {
  const { uid } = req.params;
  try {
    // Info del conductor
    const condRes = await db.query(
      `SELECT u.uid, u.nombre, u.email, u.telefono, u.foto_url, u.rol, u.activo,
              COALESCE(c.licencia, 'A-IIIa') AS licencia,
              COALESCE(c.ruta_id, b.numero_ruta) AS ruta_id,
              b.id AS bus_id, b.patente_o_placa, b.patente_o_placa AS bus_placa,
              b.numero_ruta, b.nombre_ruta,
              b.status AS bus_status,
              COALESCE(ba.aforo_actual, b.aforo_actual, 0)::int AS aforo_actual,
              COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40)::int AS capacidad_maxima
       FROM public.usuarios u
       LEFT JOIN public.conductores c ON c.uid = u.uid
       LEFT JOIN public.buses b ON b.conductor_uid = u.uid
       LEFT JOIN public.buses_activos ba ON ba.id = b.id
       WHERE u.uid = $1 AND u.rol = 'conductor'`,
      [uid]
    );

    if (!condRes.rowCount) {
      return res.status(404).json({ error: `Conductor ${uid} no encontrado` });
    }

    const conductor = condRes.rows[0];

    // Buscar viaje activo (priorizar en_ruta, luego programado)
    const viajeRes = await db.query(
      `SELECT id, ruta_id, bus_id, conductor_uid, fecha::text, hora_salida::text,
              estado, iniciado_en, finalizado_en
       FROM public.viajes_activos
       WHERE conductor_uid = $1
         AND estado IN ('en_ruta', 'programado')
       ORDER BY (CASE WHEN estado = 'en_ruta' THEN 0 ELSE 1 END), iniciado_en DESC NULLS LAST, creado_en DESC
       LIMIT 1`,
      [uid]
    );

    const viajeActivo = viajeRes.rows[0] || null;
    const rutaIdEfectiva = viajeActivo?.ruta_id || conductor.ruta_id || conductor.numero_ruta || '';

    let rutaInfo = null;
    let paraderos = [];
    if (rutaIdEfectiva) {
      const [rutaRes, paraderosRes] = await Promise.all([
        db.query(
          `SELECT id, nombre, zona, turno, hora_salida::text
           FROM public.rutas
           WHERE id = $1`,
          [rutaIdEfectiva]
        ),
        db.query(
          `SELECT id, ruta_id, codigo, nombre, especificacion, orden,
                  CAST(latitud AS double precision) AS latitud,
                  CAST(longitud AS double precision) AS longitud
           FROM public.paraderos
           WHERE ruta_id = $1
           ORDER BY orden ASC`,
          [rutaIdEfectiva]
        ),
      ]);
      rutaInfo = rutaRes.rows[0] || null;
      paraderos = paraderosRes.rows.map((p) => ({
        id: p.id ? String(p.id) : '',
        ruta_id: p.ruta_id,
        codigo: p.codigo,
        nombre: p.nombre,
        especificacion: p.especificacion || '',
        orden: Number(p.orden) || 0,
        latitud: parseFloat(p.latitud) || 0,
        longitud: parseFloat(p.longitud) || 0,
        lat: parseFloat(p.latitud) || 0,
        lng: parseFloat(p.longitud) || 0,
      }));
    }

    res.json({
      status: 'OK',
      data: {
        ...conductor,
        ruta_id: rutaIdEfectiva,
        ruta_nombre: rutaInfo?.nombre || conductor.nombre_ruta || '',
        ruta_zona: rutaInfo?.zona || '',
        ruta_turno: rutaInfo?.turno || '',
        hora_salida: viajeActivo?.hora_salida || rutaInfo?.hora_salida || '',
        viaje_activo_id: viajeActivo?.id || null,
        viaje_activo: viajeActivo,
        paraderos,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener conductor', details: err.message });
  }
});

// ─── 9. HISTORIAL ─────────────────────────────────────────────────────────────
// GET /api/pg/historial — Historial de abordajes
router.get('/historial', async (req, res) => {
  const { uid, bus_id } = req.query;
  try {
    const conditions = [];
    const params = [];

    if (uid) {
      params.push(uid);
      conditions.push(`hv.pasajero_uid = $${params.length}`);
    }
    if (bus_id) {
      params.push(bus_id);
      conditions.push(`hv.bus_id = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT hv.id, hv.viaje_activo_id, hv.bus_id, hv.pasajero_uid,
             hv.creado_en, hv.timestamp,
             u.nombre AS pasajero_nombre
      FROM public.historial_viajes hv
      LEFT JOIN public.usuarios u ON u.uid = hv.pasajero_uid
      ${where}
      ORDER BY hv.creado_en DESC
      LIMIT 100
    `;

    const result = await db.query(sql, params);
    res.json({ status: 'OK', total: result.rowCount, data: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener historial', details: err.message });
  }
});

// ─── 10. ESTADÍSTICAS ─────────────────────────────────────────────────────────
// GET /api/pg/stats — Métricas del sistema en tiempo real
router.get('/stats', async (_req, res) => {
  try {
    const [busesRes, rutasRes, viajesRes, incidenciasRes, usuariosRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total,
                       COALESCE(SUM(CASE WHEN status='en_ruta' THEN 1 ELSE 0 END), 0)::int AS en_ruta
                FROM public.buses`),
      db.query(`SELECT COUNT(*)::int AS total FROM public.rutas WHERE activa = true`),
      db.query(`SELECT COUNT(*)::int AS total FROM public.viajes_activos
                WHERE fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date`),
      db.query(`SELECT COUNT(*)::int AS total FROM public.incidencias
                WHERE estado IN ('open', 'abierta', 'in_progress', 'en_progreso')`),
      db.query(`SELECT COUNT(*)::int AS total FROM public.usuarios`),
    ]);

    const b = busesRes.rows[0] || {};
    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db',
      data: {
        buses: {
          total: Number(b.total) || 0,
          en_ruta: Number(b.en_ruta) || 0,
        },
        rutas: {
          activas: Number(rutasRes.rows[0]?.total) || 0,
        },
        viajes: {
          hoy: Number(viajesRes.rows[0]?.total) || 0,
        },
        incidencias: {
          abiertas: Number(incidenciasRes.rows[0]?.total) || 0,
        },
        usuarios: {
          total: Number(usuariosRes.rows[0]?.total) || 0,
        },
      },
    });
  } catch (err) {
    console.error('[GET /api/pg/stats] error:', err);
    res.status(500).json({ error: 'Error al obtener estadisticas', details: err.message });
  }
});

// POST /api/pg/pasajeros/validar-rostro — alias para validación facial desde la app del conductor
router.post('/pasajeros/validar-rostro', viajesRouter.identificarRostro);

// GET /api/pg/pasajeros/notificaciones?uid=...&email=... — historial y tiempo real para pasajero
router.get('/pasajeros/notificaciones', async (req, res) => {
  const uidParam = String(req.query.uid || '').trim();
  const emailParam = String(req.query.email || '').trim().toLowerCase();
  if (!uidParam && !emailParam) {
    return res.json({ status: 'OK', data: [] });
  }

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS public.notificaciones_pasajeros (
        id bigserial PRIMARY KEY,
        pasajero_uid text NOT NULL,
        titulo text NOT NULL,
        cuerpo text NOT NULL,
        tipo text NOT NULL DEFAULT 'comunicado',
        leida boolean NOT NULL DEFAULT false,
        creado_en timestamptz NOT NULL DEFAULT now()
      )
    `);

    let targetUid = uidParam;
    if (emailParam || uidParam) {
      const uRes = await db.query(
        `SELECT uid FROM public.usuarios WHERE uid = $1 OR ($2 <> '' AND LOWER(email) = $2) LIMIT 1`,
        [uidParam, emailParam]
      );
      if (uRes.rowCount && uRes.rows[0].uid) {
        targetUid = uRes.rows[0].uid;
      }
    }

    const notifsRes = await db.query(
      `SELECT id, pasajero_uid, titulo, cuerpo, tipo, leida, creado_en::text
       FROM public.notificaciones_pasajeros
       WHERE pasajero_uid = $1
       ORDER BY creado_en DESC
       LIMIT 100`,
      [targetUid]
    );

    res.json({ status: 'OK', data: notifsRes.rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener notificaciones del pasajero', details: err.message });
  }
});

// PUT /api/pg/pasajeros/notificaciones/:id/leer — marcar una notificación como leída
router.put('/pasajeros/notificaciones/:id/leer', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query(
      `UPDATE public.notificaciones_pasajeros SET leida = true WHERE id = $1`,
      [id]
    );
    res.json({ status: 'OK' });
  } catch (err) {
    res.status(500).json({ error: 'Error al marcar notificación como leída', details: err.message });
  }
});

// PUT /api/pg/pasajeros/notificaciones/leer-todas — marcar todas como leídas
router.put('/pasajeros/notificaciones/leer-todas', async (req, res) => {
  const uidParam = String(req.body?.uid || '').trim();
  const emailParam = String(req.body?.email || '').trim().toLowerCase();
  if (!uidParam && !emailParam) {
    return res.json({ status: 'OK' });
  }
  try {
    let targetUid = uidParam;
    if (emailParam || uidParam) {
      const uRes = await db.query(
        `SELECT uid FROM public.usuarios WHERE uid = $1 OR ($2 <> '' AND LOWER(email) = $2) LIMIT 1`,
        [uidParam, emailParam]
      );
      if (uRes.rowCount && uRes.rows[0].uid) {
        targetUid = uRes.rows[0].uid;
      }
    }
    await db.query(
      `UPDATE public.notificaciones_pasajeros SET leida = true WHERE pasajero_uid = $1`,
      [targetUid]
    );
    res.json({ status: 'OK' });
  } catch (err) {
    res.status(500).json({ error: 'Error al marcar notificaciones como leídas', details: err.message });
  }
});

// GET /api/pg/pasajeros/suscripciones?uid=...&email=... — rutas suscritas del pasajero
router.get('/pasajeros/suscripciones', async (req, res) => {
  const uidParam = String(req.query.uid || '').trim();
  const emailParam = String(req.query.email || '').trim().toLowerCase();
  if (!uidParam && !emailParam) {
    return res.json({ status: 'OK', route_ids: [] });
  }
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS public.pasajero_rutas_suscritas (
        pasajero_uid text PRIMARY KEY,
        route_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
        actualizado_en timestamptz NOT NULL DEFAULT now()
      )
    `);
    let targetUid = uidParam;
    if (emailParam || uidParam) {
      const uRes = await db.query(
        `SELECT uid FROM public.usuarios WHERE uid = $1 OR ($2 <> '' AND LOWER(email) = $2) LIMIT 1`,
        [uidParam, emailParam]
      );
      if (uRes.rowCount && uRes.rows[0].uid) {
        targetUid = uRes.rows[0].uid;
      }
    }
    const r = await db.query(
      `SELECT route_ids FROM public.pasajero_rutas_suscritas WHERE pasajero_uid = $1`,
      [targetUid]
    );
    const routeIds = r.rowCount && Array.isArray(r.rows[0].route_ids) ? r.rows[0].route_ids : [];
    res.json({ status: 'OK', route_ids: routeIds });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener suscripciones', details: err.message });
  }
});

// PUT /api/pg/pasajeros/suscripciones — guardar rutas suscritas del pasajero
router.put('/pasajeros/suscripciones', async (req, res) => {
  const uidParam = String(req.body?.uid || '').trim();
  const emailParam = String(req.body?.email || '').trim().toLowerCase();
  const rawIds = Array.isArray(req.body?.route_ids) ? req.body.route_ids : [];
  const routeIds = [...new Set(rawIds.map((x) => String(x)).filter(Boolean))];
  if (!uidParam && !emailParam) {
    return res.json({ status: 'OK', route_ids: routeIds });
  }
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS public.pasajero_rutas_suscritas (
        pasajero_uid text PRIMARY KEY,
        route_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
        actualizado_en timestamptz NOT NULL DEFAULT now()
      )
    `);
    let targetUid = uidParam;
    if (emailParam || uidParam) {
      const uRes = await db.query(
        `SELECT uid FROM public.usuarios WHERE uid = $1 OR ($2 <> '' AND LOWER(email) = $2) LIMIT 1`,
        [uidParam, emailParam]
      );
      if (uRes.rowCount && uRes.rows[0].uid) {
        targetUid = uRes.rows[0].uid;
      }
    }
    await db.query(
      `INSERT INTO public.pasajero_rutas_suscritas (pasajero_uid, route_ids, actualizado_en)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (pasajero_uid) DO UPDATE
       SET route_ids = EXCLUDED.route_ids, actualizado_en = NOW()`,
      [targetUid, JSON.stringify(routeIds)]
    );
    res.json({ status: 'OK', route_ids: routeIds });
  } catch (err) {
    res.status(500).json({ error: 'Error al guardar suscripciones', details: err.message });
  }
});

// GET /api/pg/conductores/:uid/notificaciones — historial y tiempo real de notificaciones del conductor
router.get('/conductores/:uid/notificaciones', async (req, res) => {
  const uidParam = String(req.params.uid || '').trim();
  const emailParam = String(req.query.email || '').trim().toLowerCase();
  if (!uidParam && !emailParam) {
    return res.json({ status: 'OK', data: [] });
  }
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS public.notificaciones_conductores (
        id bigserial PRIMARY KEY,
        conductor_uid text NOT NULL,
        titulo text NOT NULL,
        cuerpo text NOT NULL,
        tipo text NOT NULL DEFAULT 'asignacion',
        leida boolean NOT NULL DEFAULT false,
        creado_en timestamptz NOT NULL DEFAULT now()
      )
    `);
    let targetUid = uidParam;
    if (emailParam || uidParam) {
      const uRes = await db.query(
        `SELECT uid FROM public.usuarios WHERE uid = $1 OR ($2 <> '' AND LOWER(email) = $2) LIMIT 1`,
        [uidParam, emailParam]
      );
      if (uRes.rowCount && uRes.rows[0].uid) {
        targetUid = uRes.rows[0].uid;
      }
    }
    const r = await db.query(
      `SELECT id, conductor_uid, titulo, cuerpo, tipo, leida, creado_en::text
       FROM public.notificaciones_conductores
       WHERE conductor_uid = $1
       ORDER BY creado_en DESC
       LIMIT 100`,
      [targetUid]
    );
    res.json({ status: 'OK', data: r.rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener notificaciones del conductor', details: err.message });
  }
});

// PUT /api/pg/conductores/notificaciones/:id/leer — marcar notificación del conductor como leída
router.put('/conductores/notificaciones/:id/leer', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query(
      `UPDATE public.notificaciones_conductores SET leida = true WHERE id = $1`,
      [id]
    );
    res.json({ status: 'OK' });
  } catch (err) {
    res.status(500).json({ error: 'Error al marcar notificación como leída', details: err.message });
  }
});

module.exports = router;
