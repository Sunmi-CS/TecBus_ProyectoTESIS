// src/routes/historial_viajes.js
// REST API para historial de abordajes válidos (historial_viajes)

const express = require('express');
const router = express.Router();
const db = require('../config/db');

// POST /historial_viajes — Registrar un abordaje válido
router.post('/', async (req, res) => {
  try {
    let { viaje_activo_id, bus_id, pasajero_uid } = req.body;

    if (!pasajero_uid) {
      return res.status(400).json({ error: 'pasajero_uid es requerido' });
    }

    let conductorUid = null;

    // Si no se proporcionó viaje_activo_id pero sí bus_id, buscar el viaje activo actual
    if (!viaje_activo_id && bus_id) {
      const activeTrip = await db.query(
        `SELECT id, conductor_uid FROM public.viajes_activos
         WHERE bus_id = $1 AND estado = 'en_ruta'
         ORDER BY iniciado_en DESC NULLS LAST, creado_en DESC
         LIMIT 1`,
        [bus_id]
      );
      if (activeTrip.rows[0]) {
        viaje_activo_id = activeTrip.rows[0].id;
        conductorUid = activeTrip.rows[0].conductor_uid;
      }
    } else if (viaje_activo_id) {
      const trip = await db.query(
        `SELECT conductor_uid FROM public.viajes_activos WHERE id = $1`,
        [viaje_activo_id]
      );
      if (trip.rows[0]) conductorUid = trip.rows[0].conductor_uid;
    }

    if (!viaje_activo_id) {
      try {
        await db.query(
          `INSERT INTO public.abordajes_rechazados (viaje_activo_id, pasajero_uid, conductor_uid, motivo, detalle)
           VALUES ($1, $2, $3, 'viaje_no_activo', 'No hay viaje activo para registrar el abordaje.')`,
          [null, pasajero_uid, conductorUid]
        );
      } catch (logErr) {
        console.warn('Error al registrar rechazo:', logErr.message);
      }
      return res.status(400).json({ error: 'El viaje no está activo.' });
    }

    try {
      const result = await db.query(
        'INSERT INTO public.historial_viajes (viaje_activo_id, pasajero_uid) VALUES ($1, $2) RETURNING *',
        [viaje_activo_id, pasajero_uid]
      );
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      const sqlState = err.code;
      let motivo = 'viaje_no_activo';
      let message = err.message || 'Error al validar abordaje';
      let httpCode = 400;

      if (sqlState === 'TB001') {
        motivo = 'viaje_no_activo';
        message = 'El viaje no está activo.';
        httpCode = 400;
      } else if (sqlState === 'TB002') {
        motivo = 'pasajero_no_encontrado';
        message = 'Pasajero no encontrado.';
        httpCode = 404;
      } else if (sqlState === 'TB003') {
        motivo = err.message && err.message.includes('retirado') ? 'pasajero_retirado' : 'pasajero_inhabilitado';
        message = 'El pasajero no tiene acceso al transporte.';
        httpCode = 403;
      } else if (sqlState === 'TB004') {
        motivo = 'integrante_restringido';
        message = 'El pasajero tiene una restricción vigente.';
        httpCode = 403;
      } else if (sqlState === 'TB005') {
        motivo = 'abordaje_duplicado';
        message = 'El pasajero ya registró su abordaje.';
        httpCode = 409;
      } else if (sqlState === 'P0001') {
        motivo = 'bus_lleno';
        message = 'Capacidad máxima alcanzada.';
        httpCode = 409;
      }

      // Registrar rechazo en abordajes_rechazados
      try {
        await db.query(
          `INSERT INTO public.abordajes_rechazados (viaje_activo_id, pasajero_uid, conductor_uid, motivo, detalle)
           VALUES ($1, $2, $3, $4, $5)`,
          [viaje_activo_id, pasajero_uid, conductorUid, motivo, message]
        );
      } catch (logErr) {
        console.warn('Error al registrar rechazo:', logErr.message);
      }

      return res.status(httpCode).json({ error: message, code: sqlState, motivo });
    }
  } catch (err) {
    console.error('POST /historial_viajes error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /historial_viajes — Listar historial de abordajes
router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const result = await db.query(
      `SELECT hv.id, hv.viaje_activo_id, va.bus_id, hv.pasajero_uid, hv.abordado_en, hv.abordado_en AS timestamp
       FROM public.historial_viajes hv
       LEFT JOIN public.viajes_activos va ON va.id = hv.viaje_activo_id
       ORDER BY hv.abordado_en DESC
       LIMIT $1`,
      [limit]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('GET /historial_viajes error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /historial_viajes — Limpiar historial (dev only)
router.delete('/', async (req, res) => {
  try {
    const result = await db.query('DELETE FROM public.historial_viajes');
    res.json({ message: 'Historial limpiado', deleted: result.rowCount });
  } catch (err) {
    console.error('DELETE /historial_viajes error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
