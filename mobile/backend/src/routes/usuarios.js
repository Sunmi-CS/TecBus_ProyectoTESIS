// src/routes/usuarios.js
// REST API para la tabla usuarios (pasajeros, conductores y administradores)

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
    if (dotIndex === -1) {
      // Filtro simple key=value
      conditions.push(`${key} = $${idx}`);
      values.push(rawVal);
      idx++;
      continue;
    }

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

// GET /usuarios — lista todos los usuarios (soporta filtros PostgREST-style)
router.get('/', async (req, res) => {
  try {
    const { conditions, values } = parseFilters(req.query);
    let sql = 'SELECT * FROM public.usuarios';
    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY nombre';

    const result = await db.query(sql, values);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /usuarios error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /usuarios/:uid — obtener usuario por uid con perfil completo
router.get('/:uid', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.*, c.licencia, c.ruta_id,
              p.codigo_institucional, p.tipo_institucional
       FROM public.usuarios u
       LEFT JOIN public.conductores c ON c.uid = u.uid
       LEFT JOIN public.pasajeros   p ON p.uid = u.uid
       WHERE u.uid = $1`,
      [req.params.uid]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('GET /usuarios/:uid error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /usuarios — crear o actualizar usuario (upsert por uid)
router.post('/', async (req, res) => {
  try {
    const { uid, nombre, email, foto_url, rol, ultimo_login } = req.body;
    if (!uid || !nombre || !email || !rol) {
      return res.status(400).json({ error: 'uid, nombre, email y rol son requeridos' });
    }
    if (!['pasajero', 'conductor', 'administrador'].includes(rol)) {
      return res.status(400).json({ error: 'rol debe ser "pasajero", "conductor" o "administrador"' });
    }

    const result = await db.query(
      `INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol, ultimo_login)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (uid) DO UPDATE SET
         nombre = EXCLUDED.nombre,
         email  = EXCLUDED.email,
         foto_url = EXCLUDED.foto_url,
         rol = EXCLUDED.rol,
         ultimo_login = EXCLUDED.ultimo_login
       RETURNING *`,
      [uid, nombre, email, foto_url || null, rol, ultimo_login || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('POST /usuarios error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /usuarios/:uid — actualizar campos parciales
router.patch('/:uid', async (req, res) => {
  try {
    const fields = ['nombre', 'email', 'foto_url', 'rol', 'ultimo_login'];
    const updates = [];
    const values = [];
    let idx = 1;

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = $${idx}`);
        values.push(req.body[field]);
        idx++;
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No hay campos para actualizar' });
    }

    values.push(req.params.uid);
    const result = await db.query(
      `UPDATE public.usuarios SET ${updates.join(', ')} WHERE uid = $${idx} RETURNING *`,
      values
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH /usuarios/:uid error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /usuarios/:uid — eliminar usuario
router.delete('/:uid', async (req, res) => {
  try {
    const result = await db.query(
      'DELETE FROM public.usuarios WHERE uid = $1 RETURNING *',
      [req.params.uid]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ message: 'Usuario eliminado', usuario: result.rows[0] });
  } catch (err) {
    console.error('DELETE /usuarios/:uid error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
