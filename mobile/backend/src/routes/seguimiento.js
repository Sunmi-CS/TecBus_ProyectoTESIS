const express = require('express');
const router = express.Router();
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { buildWhereClause, parsePositiveInt } = require('../utils/filters');

const allowedFilters = {
  bus_id: 's.bus_id',
  ruta_id: 's.ruta_id',
  status: 's.status',
  zona: 's.zona',
  turno: 's.turno',
  viaje_estado: 's.viaje_estado',
};

router.get('/', asyncHandler(async (req, res) => {
  const { clause, invalidFilters, values } = buildWhereClause(req.query, allowedFilters);
  const limit = parsePositiveInt(req.query.limit, 100, 500);

  if (invalidFilters.length > 0) {
    return res.status(400).json({ error: `Invalid filter operator for: ${invalidFilters.join(', ')}` });
  }

  const result = await db.query(
    `
      SELECT
        s.bus_id,
        s.ruta_id,
        s.ruta_nombre,
        s.zona,
        s.turno,
        s.hora_salida,
        s.patente_o_placa,
        s.conductor_nombre,
        s.conductor_uid,
        s.latitude,
        s.longitude,
        s.aforo_actual,
        s.capacidad_maxima,
        s.status,
        s.velocidad_kmh,
        s.ultimo_paradero_codigo,
        s.siguiente_paradero_codigo,
        s.last_update,
        s.viaje_activo_id,
        s.viaje_estado
      FROM public.vw_seguimiento_buses s
      ${clause}
      ORDER BY s.last_update DESC, s.bus_id ASC
      LIMIT $${values.length + 1}
    `,
    [...values, limit]
  );

  return res.status(200).json(result.rows);
}));

module.exports = router;
