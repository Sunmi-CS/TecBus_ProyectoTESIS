// src/routes/pasajeros.js
// Vista de pasajeros a través de la vista vw_pasajeros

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
      conditions.push(`${key} = $${idx}`);
      values.push(rawVal);
      idx++;
      continue;
    }

    const operator = str.substring(0, dotIndex);
    const value = str.substring(dotIndex + 1);
    const ops = { 'eq': '=', 'neq': '!=', 'gt': '>', 'lt': '<', 'gte': '>=', 'lte': '<=' };

    if (ops[operator]) {
      conditions.push(`${key} ${ops[operator]} $${idx}`);
      values.push(value);
      idx++;
    }
  }

  return { conditions, values };
}

// GET /pasajeros — lista pasajeros desde vw_pasajeros
router.get('/', async (req, res) => {
  try {
    const { conditions, values } = parseFilters(req.query);
    let sql = 'SELECT * FROM public.vw_pasajeros';
    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY nombre';

    const result = await db.query(sql, values);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /pasajeros error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /pasajeros/:uid — obtener pasajero por uid
router.get('/:uid', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM public.vw_pasajeros WHERE uid = $1',
      [req.params.uid]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Pasajero no encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('GET /pasajeros/:uid error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
