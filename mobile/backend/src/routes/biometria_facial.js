const express = require('express');
const router = express.Router();
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const {
  normalizeEmbedding,
  findBestFaceMatch,
} = require('../utils/faceMath');

const DEFAULT_THRESHOLD = Number(process.env.FACE_MATCH_THRESHOLD || 0.82);

// Solo identificacion/consulta. La carga biometrica inicial se hace por script
// institucional directo a PostgreSQL, nunca desde la app movil.
router.post('/identificar', asyncHandler(async (req, res) => {
  const normalizedEmbedding = normalizeEmbedding(req.body.embedding);
  const threshold = Number(req.body.threshold || DEFAULT_THRESHOLD);

  if (!normalizedEmbedding) {
    return res.status(400).json({
      success: false,
      message: 'embedding valido es obligatorio.',
    });
  }

  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    return res.status(400).json({
      success: false,
      message: 'threshold debe ser un numero entre 0 y 1.',
    });
  }

  const result = await db.query(
    `
      SELECT
        b.pasajero_uid,
        b.embedding,
        b.dimension,
        b.modelo
      FROM public.biometria_facial b
      WHERE b.activo = true
        AND b.dimension = $1
    `,
    [normalizedEmbedding.length]
  );

  const match = findBestFaceMatch(
    normalizedEmbedding,
    result.rows,
    threshold
  );

  if (!match) {
    return res.status(404).json({
      success: false,
      message: 'No se encontro una coincidencia facial confiable.',
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Pasajero identificado correctamente.',
    data: {
      pasajero_uid: match.pasajero_uid,
      score: Number(match.score.toFixed(6)),
      threshold,
      modelo: match.modelo,
      dimension: match.dimension,
    },
  });
}));

router.get('/', asyncHandler(async (req, res) => {
  const result = await db.query(
    `
      SELECT
        b.pasajero_uid,
        b.dimension,
        b.modelo,
        b.activo,
        b.creado_en,
        b.actualizado_en
      FROM public.biometria_facial b
      ORDER BY b.actualizado_en DESC
    `
  );

  return res.status(200).json({
    success: true,
    count: result.rowCount,
    data: result.rows,
  });
}));

module.exports = router;
