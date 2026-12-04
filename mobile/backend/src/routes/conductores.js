// src/routes/conductores.js
// Vista de usuarios con rol='conductor', relacionados a conductores y buses

const express = require('express');
const router = express.Router();
const db = require('../config/db');

function parseFilters(query) {
  const conditions = [];
  const values = [];
  let idx = 1;

  for (const [key, rawVal] of Object.entries(query)) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'offset') continue;

    const str = String(rawVal);
    const dotIndex = str.indexOf('.');
    if (dotIndex === -1) {
      conditions.push(`u.${key} = $${idx}`);
      values.push(rawVal);
      idx++;
      continue;
    }

    const operator = str.substring(0, dotIndex);
    const value = str.substring(dotIndex + 1);
    const ops = { 'eq': '=', 'neq': '!=', 'gt': '>', 'lt': '<', 'gte': '>=', 'lte': '<=' };

    if (ops[operator]) {
      conditions.push(`u.${key} ${ops[operator]} $${idx}`);
      values.push(value);
      idx++;
    }
  }

  return { conditions, values };
}

// GET /conductores — lista conductores con el bus asignado y licencia/ruta
router.get('/', async (req, res) => {
  try {
    const { conditions, values } = parseFilters(req.query);
    let sql = `
      SELECT
        u.uid,
        u.nombre,
        u.email,
        u.foto_url,
        u.telefono,
        u.activo,
        u.ultimo_login,
        u.creado_en,
        COALESCE(c.licencia, 'A-IIIa') AS licencia,
        COALESCE(c.ruta_id, b.numero_ruta) AS ruta_id,
        b.id          AS bus_id,
        b.patente_o_placa,
        b.numero_ruta,
        b.nombre_ruta,
        b.status      AS bus_status
      FROM public.usuarios u
      LEFT JOIN public.conductores c ON c.uid = u.uid
      LEFT JOIN public.buses b ON b.conductor_uid = u.uid
      WHERE u.rol = 'conductor'
    `;
    if (conditions.length > 0) {
      sql += ' AND ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY u.nombre';

    const result = await db.query(sql, values);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /conductores error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /conductores/:uid — obtener conductor con su bus asignado
router.get('/:uid', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         u.uid,
         u.nombre,
         u.email,
         u.foto_url,
         u.telefono,
         u.activo,
         u.ultimo_login,
         u.creado_en,
         COALESCE(c.licencia, 'A-IIIa') AS licencia,
         COALESCE(c.ruta_id, b.numero_ruta) AS ruta_id,
         b.id          AS bus_id,
         b.patente_o_placa,
         b.numero_ruta,
         b.nombre_ruta,
         b.status      AS bus_status,
         b.aforo_actual,
         b.capacidad_maxima
       FROM public.usuarios u
       LEFT JOIN public.conductores c ON c.uid = u.uid
       LEFT JOIN public.buses b ON b.conductor_uid = u.uid
       WHERE u.uid = $1 AND u.rol = 'conductor'`,
      [req.params.uid]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Conductor no encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('GET /conductores/:uid error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
