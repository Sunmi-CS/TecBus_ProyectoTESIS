const express = require('express');
const router = express.Router();
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Helper: Parse PostgREST-style filter params
 */
function parseFilters(query) {
  const conditions = [];
  const values = [];
  let idx = 1;

  for (const [key, rawVal] of Object.entries(query)) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'offset') continue;

    const str = String(rawVal);
    const dotIndex = str.indexOf('.');
    if (dotIndex === -1) {
      conditions.push(`${key} = $${idx}`);
      values.push(rawVal);
      idx++;
      continue;
    }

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

// GET / — List/filter routes
router.get('/', asyncHandler(async (req, res) => {
  const { conditions, values } = parseFilters(req.query);
  let sql = 'SELECT * FROM public.rutas';
  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  let orderBy = 'id';
  if (req.query.order) {
    const parts = String(req.query.order).split('.');
    if (parts.length === 2) {
      const col = parts[0];
      const direction = parts[1].toLowerCase() === 'desc' ? 'DESC' : 'ASC';
      const allowedColumns = ['id', 'nombre', 'zona', 'turno', 'dias', 'hora_salida', 'tipo_bus', 'activa'];
      if (allowedColumns.includes(col)) {
        orderBy = `${col} ${direction}`;
      }
    }
  }
  sql += ` ORDER BY ${orderBy}`;

  const result = await db.query(sql, values);
  res.json(result.rows);
}));

router.get('/:id/paraderos', asyncHandler(async (req, res) => {
  const rutaId = String(req.params.id || '').trim();

  if (!rutaId) {
    return res.status(400).json({ error: 'Route id is required' });
  }

  const routeResult = await db.query(
    'SELECT id, nombre, zona, turno, dias, hora_salida, tipo_bus, activa FROM public.rutas WHERE id = $1',
    [rutaId]
  );

  if (routeResult.rowCount === 0) {
    return res.status(404).json({ error: 'Route not found' });
  }

  const stopsResult = await db.query(
    `
      SELECT
        id,
        ruta_id,
        codigo,
        orden,
        nombre,
        especificacion,
        latitud,
        longitud
      FROM public.paraderos
      WHERE ruta_id = $1
      ORDER BY orden ASC
    `,
    [rutaId]
  );

  return res.status(200).json({
    ruta: routeResult.rows[0],
    paraderos: stopsResult.rows,
  });
}));

module.exports = router;

