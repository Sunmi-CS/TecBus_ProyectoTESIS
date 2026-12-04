const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Helper: Parse PostgREST-style or plain filter parameters
function parseFilters(query) {
  const conditions = [];
  const values = [];
  let idx = 1;

  // List of valid columns in vw_incidencias_detalle to filter by
  const allowedFilters = [
    'id', 'viaje_activo_id', 'bus_id', 'bus_placa', 'nombre_ruta', 
    'conductor_uid', 'conductor_nombre', 'tipo', 'prioridad', 'estado', 
    'latitud', 'longitud', 'foto_url', 'resuelto_en', 'creado_en', 'ruta_id', 'ruta_nombre'
  ];

  for (const [key, rawVal] of Object.entries(query)) {
    if (!allowedFilters.includes(key)) continue;

    const str = String(rawVal);
    let operator = 'eq';
    let value = str;

    const dotIndex = str.indexOf('.');
    if (dotIndex !== -1) {
      const possibleOp = str.substring(0, dotIndex);
      const ops = ['eq', 'neq', 'gt', 'lt', 'gte', 'lte', 'like', 'ilike'];
      if (ops.includes(possibleOp)) {
        operator = possibleOp;
        value = str.substring(dotIndex + 1);
      }
    }

    const opsMapping = {
      'eq': '=', 'neq': '!=', 'gt': '>', 'lt': '<',
      'gte': '>=', 'lte': '<=', 'like': 'LIKE', 'ilike': 'ILIKE',
    };

    conditions.push(`"${key}" ${opsMapping[operator]} $${idx}`);
    values.push(value);
    idx++;
  }

  return { conditions, values };
}

// GET /incidencias
// Obtener todas las incidencias de la vista vw_incidencias_detalle con filtros
router.get('/', async (req, res) => {
  try {
    let queryStr = 'SELECT * FROM public.vw_incidencias_detalle';
    const { conditions, values } = parseFilters(req.query);

    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }

    queryStr += ' ORDER BY creado_en DESC';

    const result = await db.query(queryStr, values);
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error('Error fetching incidencias:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /incidencias/:id
// Obtener una incidencia específica por ID de la vista
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const query = 'SELECT * FROM public.vw_incidencias_detalle WHERE id = $1 LIMIT 1';
    const result = await db.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Incidencia no encontrada' });
    }

    return res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching incidencia by ID:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /incidencias
// Crear una nueva incidencia
router.post('/', async (req, res) => {
  try {
    const {
      viaje_activo_id,
      bus_id,
      conductor_uid,
      tipo,
      prioridad,
      estado,
      descripcion,
      latitud,
      longitud,
      foto_url,
      foto_base64
    } = req.body;

    if (!bus_id || !conductor_uid || !tipo || !descripcion) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }

    const imagenUrl = foto_url || foto_base64 || null;

    const query = `
      INSERT INTO public.incidencias (
        viaje_activo_id, bus_id, conductor_uid, tipo, prioridad, estado, 
        descripcion, latitud, longitud, foto_url
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const params = [
      viaje_activo_id || null,
      bus_id,
      conductor_uid,
      tipo,
      prioridad || 'media',
      estado || 'abierta',
      descripcion,
      latitud || null,
      longitud || null,
      imagenUrl
    ];

    const result = await db.query(query, params);
    const insertedId = result.rows[0].id;
    const viewResult = await db.query('SELECT * FROM public.vw_incidencias_detalle WHERE id = $1 LIMIT 1', [insertedId]);

    return res.status(201).json(viewResult.rows[0] || result.rows[0]);
  } catch (err) {
    console.error('Error creating incidencia:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /incidencias/:id
// Actualizar parcialmente una incidencia
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const fields = { ...req.body };
    
    if (fields.foto_base64 && !fields.foto_url) {
      fields.foto_url = fields.foto_base64;
      delete fields.foto_base64;
    }

    const allowedFields = ['tipo', 'prioridad', 'estado', 'descripcion', 'latitud', 'longitud', 'foto_url', 'resuelto_en'];
    const updates = [];
    const params = [];
    let idx = 1;

    for (const [key, val] of Object.entries(fields)) {
      if (allowedFields.includes(key)) {
        updates.push(`"${key}" = $${idx}`);
        params.push(val);
        idx++;
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No se enviaron campos válidos para actualizar' });
    }

    params.push(id);
    const query = `
      UPDATE public.incidencias 
      SET ${updates.join(', ')} 
      WHERE id = $${idx}
      RETURNING *
    `;

    const result = await db.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Incidencia no encontrada' });
    }

    const viewResult = await db.query('SELECT * FROM public.vw_incidencias_detalle WHERE id = $1 LIMIT 1', [id]);
    return res.status(200).json(viewResult.rows[0] || result.rows[0]);
  } catch (err) {
    console.error('Error updating incidencia:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /incidencias/:id
// Eliminar una incidencia
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('DELETE FROM public.incidencias WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Incidencia no encontrada' });
    }

    return res.status(200).json({ success: true, message: 'Incidencia eliminada exitosamente', id: id });
  } catch (err) {
    console.error('Error deleting incidencia:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
