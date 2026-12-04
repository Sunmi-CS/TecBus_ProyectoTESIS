// src/routes/estudiantes.js
// REST API for students/passengers

const express = require('express');
const router = express.Router();
const db = require('../config/db');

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
    if (dotIndex === -1) continue;

    const operator = str.substring(0, dotIndex);
    const value = str.substring(dotIndex + 1);

    const ops = {
      'eq': '=', 'neq': '!=', 'gt': '>', 'lt': '<',
      'gte': '>=', 'lte': '<=',
    };

    if (ops[operator]) {
      conditions.push(`${key} ${ops[operator]} $${idx}`);
      values.push(value);
      idx++;
    }
  }

  return { conditions, values };
}

// GET /estudiantes — Query students, supports PostgREST-style filters
router.get('/', async (req, res) => {
  try {
    const { conditions, values } = parseFilters(req.query);
    let sql = 'SELECT * FROM estudiantes';
    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY nombre';

    const result = await db.query(sql, values);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /estudiantes error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
