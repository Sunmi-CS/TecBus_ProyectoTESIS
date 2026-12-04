// src/routes/buses.js
// REST API routes for buses table — mimics PostgREST query syntax

const express = require('express');
const router = express.Router();
const db = require('../config/db');

/**
 * Helper: Parse PostgREST-style filter params
 * Supports: eq, gt, lt, gte, lte, neq, like, ilike
 * Example: ?id=eq.BUS-001&status=eq.en_ruta
 */
function parseFilters(query) {
  const conditions = [];
  const values = [];
  let idx = 1;

  for (const [key, rawVal] of Object.entries(query)) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'offset') continue;

    const str = String(rawVal);
    const dotIndex = str.indexOf('.');
    if (dotIndex === -1) continue;

    const operator = str.substring(0, dotIndex);
    const value = str.substring(dotIndex + 1);

    const ops = {
      'eq': '=', 'neq': '!=', 'gt': '>', 'lt': '<',
      'gte': '>=', 'lte': '<=', 'like': 'LIKE', 'ilike': 'ILIKE',
    };

    if (ops[operator]) {
      conditions.push(`${key} ${ops[operator]} $${idx}`);
      values.push(value);
      idx++;
    }
  }

  return { conditions, values };
}

// ─── Cache de esquema (lazy, se llena la primera vez que se llama al GPS) ──────
let _busesSchema = null;
let _busesActivosSchema = null;

async function getBusesSchemaLocal() {
  if (_busesSchema) return _busesSchema;
  const r = await db.query(
    `SELECT column_name, is_generated, data_type
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'buses'`
  );
  _busesSchema = r.rows;
  return _busesSchema;
}

async function getBusesActivosSchemaLocal() {
  if (_busesActivosSchema) return _busesActivosSchema;
  const r = await db.query(
    `SELECT column_name, is_generated, data_type
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'buses_activos'`
  );
  _busesActivosSchema = r.rows;
  return _busesActivosSchema;
}

// GET /buses — List/filter buses
router.get('/', async (req, res) => {
  try {
    const { conditions, values } = parseFilters(req.query);
    let sql = 'SELECT * FROM buses';
    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY id';
    
    let result = await db.query(sql, values);

    // FALLBACK: Si se buscó por "id" (placa/patente) y no se encontró nada, intentar buscar por "patente_o_placa"
    if (result.rows.length === 0 && req.query.id && String(req.query.id).startsWith('eq.')) {
      const plateValue = String(req.query.id).substring(3); // quitar el 'eq.'
      const fallbackResult = await db.query(
        'SELECT * FROM buses WHERE patente_o_placa = $1 ORDER BY id',
        [plateValue]
      );
      if (fallbackResult.rows.length > 0) {
        result = fallbackResult;
      }
    }
    
    res.json(result.rows);
  } catch (err) {
    console.error('GET /buses error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /buses — Update bus (supports PostgREST-style filters)
router.patch('/', async (req, res) => {
  try {
    const { conditions, values } = parseFilters(req.query);
    if (conditions.length === 0) {
      return res.status(400).json({ error: 'Filter required for PATCH' });
    }

    const body = req.body;
    const setClauses = [];
    let idx = values.length + 1;

    for (const [key, value] of Object.entries(body)) {
      setClauses.push(`${key} = $${idx}`);
      values.push(value);
      idx++;
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    let sql = `UPDATE buses SET ${setClauses.join(', ')} WHERE ${conditions.join(' AND ')}`;
    
    // Check for Prefer: return=representation header
    const prefer = req.headers['prefer'] || '';
    if (prefer.includes('return=representation')) {
      sql += ' RETURNING *';
    }

    const result = await db.query(sql, values);

    if (prefer.includes('return=representation')) {
      res.json(result.rows);
    } else {
      res.status(204).end();
    }
  } catch (err) {
    console.error('PATCH /buses error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// PUT /buses/:id/location — Actualización GPS schema-aware (evita 428C9 y 42P08)
router.put('/:id/location', async (req, res) => {
  const { id } = req.params;
  const { lat, lng, status, aforo_actual, velocidad_kmh } = req.body;

  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);

  if (isNaN(latNum) || isNaN(lngNum)) {
    return res.status(400).json({ error: 'Coordenadas invalidas' });
  }

  const busStatus = status === 'En ruta' ? 'en_ruta' : status === 'Disponible' ? 'standby' : status || 'en_ruta';
  const aforoVal = aforo_actual !== undefined ? parseInt(aforo_actual, 10) : null;
  const speedVal = velocidad_kmh !== undefined ? parseFloat(velocidad_kmh) : 32.0;

  try {
    // ── Paso 1: Actualizar tabla buses evitando columnas GENERATED ─────────────
    const busesColumns = await getBusesSchemaLocal();
    const generatedInBuses = new Set(
      busesColumns.filter(c => c.is_generated === 'ALWAYS').map(c => c.column_name)
    );
    const busColType = new Map(busesColumns.map(c => [c.column_name, c.data_type.toLowerCase()]));

    const setClauses = [];
    const setValues = [];
    let idx = 1;

    // latitud y longitud: solo si no son GENERATED
    if (busColType.has('latitud') && !generatedInBuses.has('latitud')) {
      const cast = busColType.get('latitud').includes('double') ? '::double precision' : '::numeric';
      setClauses.push(`latitud = $${idx}${cast}`); setValues.push(latNum); idx++;
    }
    if (busColType.has('longitud') && !generatedInBuses.has('longitud')) {
      const cast = busColType.get('longitud').includes('double') ? '::double precision' : '::numeric';
      setClauses.push(`longitud = $${idx}${cast}`); setValues.push(lngNum); idx++;
    }
    // latitude / longitude (double precision) — columnas alternativas
    if (busColType.has('latitude') && !generatedInBuses.has('latitude')) {
      setClauses.push(`latitude = $${idx}::double precision`); setValues.push(latNum); idx++;
    }
    if (busColType.has('longitude') && !generatedInBuses.has('longitude')) {
      setClauses.push(`longitude = $${idx}::double precision`); setValues.push(lngNum); idx++;
    }
    if (busColType.has('status') && !generatedInBuses.has('status')) {
      setClauses.push(`status = COALESCE($${idx}, status)`); setValues.push(busStatus); idx++;
    }
    if (busColType.has('aforo_actual') && !generatedInBuses.has('aforo_actual') && aforoVal !== null) {
      setClauses.push(`aforo_actual = COALESCE($${idx}, aforo_actual)`); setValues.push(aforoVal); idx++;
    }

    let busRow = null;
    if (setClauses.length > 0) {
      setValues.push(id);
      const updateBuses = await db.query(
        `UPDATE public.buses SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING *`,
        setValues
      );
      busRow = updateBuses.rows[0] || null;
    }

    // ── Paso 2: Upsert en buses_activos schema-aware ───────────────────────────
    const activosColumns = await getBusesActivosSchemaLocal();
    const generatedInActivos = new Set(
      activosColumns.filter(c => c.is_generated === 'ALWAYS').map(c => c.column_name)
    );
    const activosColType = new Map(activosColumns.map(c => [c.column_name, c.data_type.toLowerCase()]));

    const insCols = ['id'];
    const insVals = [id];
    const insPlaceholders = ['$1'];
    const conflictSet = [];
    let aidx = 2;

    function addCol(col, val, cast) {
      if (!activosColType.has(col) || generatedInActivos.has(col)) return;
      insCols.push(col);
      insPlaceholders.push(`$${aidx}${cast}`);
      insVals.push(val);
      conflictSet.push(`${col} = $${aidx}${cast}`);
      aidx++;
    }

    // latitude/longitude siempre double precision
    addCol('latitude', latNum, '::double precision');
    addCol('longitude', lngNum, '::double precision');

    // latitud/longitud: cast según tipo real
    if (activosColType.has('latitud') && !generatedInActivos.has('latitud')) {
      const cast = activosColType.get('latitud').includes('double') ? '::double precision' : '::numeric';
      insCols.push('latitud'); insPlaceholders.push(`$${aidx}${cast}`);
      insVals.push(latNum); conflictSet.push(`latitud = $${aidx}${cast}`); aidx++;
    }
    if (activosColType.has('longitud') && !generatedInActivos.has('longitud')) {
      const cast = activosColType.get('longitud').includes('double') ? '::double precision' : '::numeric';
      insCols.push('longitud'); insPlaceholders.push(`$${aidx}${cast}`);
      insVals.push(lngNum); conflictSet.push(`longitud = $${aidx}${cast}`); aidx++;
    }

    // numero_ruta: subconsulta directa (sin parámetro extra)
    if (activosColType.has('numero_ruta') && !generatedInActivos.has('numero_ruta')) {
      insCols.push('numero_ruta');
      insPlaceholders.push(`COALESCE((SELECT numero_ruta FROM public.buses WHERE id = $1), 'SIN-RUTA')`);
      conflictSet.push(`numero_ruta = COALESCE((SELECT numero_ruta FROM public.buses WHERE id = $1), buses_activos.numero_ruta, 'SIN-RUTA')`);
    }

    addCol('aforo_actual', aforoVal ?? 0, '');
    addCol('capacidad_maxima', 40, '');
    addCol('status', busStatus, '');
    addCol('velocidad_kmh', speedVal, '');

    if (activosColType.has('last_update') && !generatedInActivos.has('last_update')) {
      insCols.push('last_update');
      insPlaceholders.push('NOW()');
      conflictSet.push('last_update = NOW()');
    }

    if (insCols.length > 1) {
      await db.query(
        `INSERT INTO public.buses_activos (${insCols.join(', ')})
         VALUES (${insPlaceholders.join(', ')})
         ON CONFLICT (id) DO UPDATE SET ${conflictSet.join(', ')}`,
        insVals
      );
    }

    res.json({
      status: 'OK',
      message: 'Ubicacion GPS actualizada',
      data: busRow,
    });
  } catch (err) {
    console.error(`[PUT /buses/${id}/location] error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
