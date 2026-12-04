const express = require('express');
const router = express.Router();
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { buildWhereClause, parsePositiveInt } = require('../utils/filters');

const allowedFilters = {
  id: 'ba.id',
  bus_id: 'ba.bus_id',
  ruta_id: 'ba.ruta_id',
  numero_ruta: 'ba.numero_ruta',
  status: 'ba.status',
};

// Campos permitidos para PATCH — incluye latitud/longitud además de latitude/longitude
const allowedUpdateFields = new Set([
  'latitude',
  'longitude',
  'latitud',
  'longitud',
  'ruta_id',
  'viaje_activo_id',
  'numero_ruta',
  'aforo_actual',
  'capacidad_maxima',
  'status',
  'velocidad_kmh',
  'ultimo_paradero_codigo',
  'siguiente_paradero_codigo',
]);

// Cache de columnas GENERATED en buses_activos — se carga lazily
let _generatedActivosCols = null;

async function getGeneratedActivosCols() {
  if (_generatedActivosCols) return _generatedActivosCols;
  try {
    const r = await db.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'buses_activos'
         AND is_generated = 'ALWAYS'`
    );
    _generatedActivosCols = new Set(r.rows.map(row => row.column_name));
  } catch {
    _generatedActivosCols = new Set();
  }
  return _generatedActivosCols;
}

router.get('/', asyncHandler(async (req, res) => {
  const { clause, invalidFilters, values } = buildWhereClause(req.query, allowedFilters);
  const limit = parsePositiveInt(req.query.limit, 100, 500);

  if (invalidFilters.length > 0) {
    return res.status(400).json({ error: `Invalid filter operator for: ${invalidFilters.join(', ')}` });
  }

  const result = await db.query(
    `
      SELECT
        ba.id,
        ba.bus_id,
        ba.viaje_activo_id,
        ba.ruta_id,
        ba.latitude,
        ba.longitude,
        ba.latitud,
        ba.longitud,
        ba.numero_ruta,
        ba.aforo_actual,
        ba.capacidad_maxima,
        ba.status,
        ba.velocidad_kmh,
        ba.ultimo_paradero_codigo,
        ba.siguiente_paradero_codigo,
        ba.last_update
      FROM public.buses_activos ba
      ${clause}
      ORDER BY ba.last_update DESC, ba.id ASC
      LIMIT $${values.length + 1}
    `,
    [...values, limit]
  );

  return res.status(200).json(result.rows);
}));

router.patch('/', asyncHandler(async (req, res) => {
  const { clause, invalidFilters, values, nextIndex } = buildWhereClause(req.query, allowedFilters);
  if (invalidFilters.length > 0) {
    return res.status(400).json({ error: `Invalid filter operator for: ${invalidFilters.join(', ')}` });
  }

  if (!clause) {
    return res.status(400).json({ error: 'At least one valid filter is required' });
  }

  // Obtener columnas GENERATED para excluirlas del UPDATE
  const generatedCols = await getGeneratedActivosCols();

  const setClauses = [];
  let index = nextIndex;

  for (const [key, value] of Object.entries(req.body)) {
    if (!allowedUpdateFields.has(key)) continue;
    // Nunca escribir columnas GENERATED ALWAYS
    if (generatedCols.has(key)) continue;
    setClauses.push(`${key} = $${index}`);
    values.push(value);
    index += 1;
  }

  if (setClauses.length === 0) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }

  setClauses.push('last_update = NOW()');

  const result = await db.query(
    `
      UPDATE public.buses_activos AS ba
      SET ${setClauses.join(', ')}
      ${clause}
      RETURNING *
    `,
    values
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'Active bus not found' });
  }

  return res.status(200).json(result.rows);
}));

module.exports = router;
