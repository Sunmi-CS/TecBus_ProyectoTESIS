const express = require('express');
const router = express.Router();
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const {
  normalizeEmbedding,
  findBestFaceMatch,
  cosineSimilarity,
} = require('../utils/faceMath');

const resolveBusId = async (busIdOrPlate) => {
  const result = await db.query(
    `
      SELECT id
      FROM public.buses
      WHERE id = $1 OR patente_o_placa = $1
      LIMIT 1
    `,
    [busIdOrPlate]
  );

  return result.rows[0]?.id || null;
};

const getViajeActivo = async (viajeActivoId, busId) => {
  if (!viajeActivoId) {
    let activeResult = await db.query(
      `
        SELECT id, ruta_id, bus_id, conductor_uid, estado
        FROM public.viajes_activos
        WHERE bus_id = $1
          AND estado = 'en_ruta'
          AND fecha = current_date
        ORDER BY iniciado_en DESC NULLS LAST, creado_en DESC
        LIMIT 1
      `,
      [busId]
    );

    if (activeResult.rows[0]) {
      return activeResult.rows[0];
    }

    activeResult = await db.query(
      `
        SELECT id, ruta_id, bus_id, conductor_uid, estado
        FROM public.viajes_activos
        WHERE bus_id = $1
          AND estado = 'en_ruta'
        ORDER BY iniciado_en DESC NULLS LAST, creado_en DESC
        LIMIT 1
      `,
      [busId]
    );

    return activeResult.rows[0] || null;
  }

  const result = await db.query(
    `
      SELECT id, ruta_id, bus_id, conductor_uid, estado
      FROM public.viajes_activos
      WHERE id = $1
        AND bus_id = $2
      LIMIT 1
    `,
    [viajeActivoId, busId]
  );

  return result.rows[0] || null;
};

const getFaceCandidates = async (dimension) => {
  const candidates = await db.query(
    `
      SELECT
        b.pasajero_uid,
        b.embedding,
        b.dimension,
        b.modelo
      FROM public.biometria_facial b
      JOIN public.usuarios u ON u.uid = b.pasajero_uid
      WHERE b.activo = true
        AND b.dimension = $1
        AND u.foto_url IS NOT NULL
        AND TRIM(u.foto_url) <> ''
    `,
    [dimension]
  );

  return candidates.rows;
};

const registrarRechazo = async ({ viaje_activo_id, pasajero_uid, conductor_uid, motivo, detalle }) => {
  try {
    await db.query(
      `
        INSERT INTO public.abordajes_rechazados (
          viaje_activo_id, pasajero_uid, conductor_uid, motivo, detalle
        )
        VALUES ($1, $2, $3, $4, $5)
      `,
      [
        viaje_activo_id || null,
        pasajero_uid || null,
        conductor_uid || null,
        motivo,
        detalle || null,
      ]
    );
  } catch (err) {
    console.error('[ABORDAGES-RECHAZADOS] Error al registrar rechazo:', err.message);
  }
};

const traducirErrorAbordaje = (err) => {
  const code = err.code;
  const msg = (err.message || '').toLowerCase();

  if (code === 'TB001' || msg.includes('no está activo') || msg.includes('no esta activo')) {
    return {
      status: 409,
      code: 'TB001',
      motivo: 'viaje_no_activo',
      message: 'El viaje seleccionado no se encuentra activo.',
    };
  }
  if (code === 'TB002' || msg.includes('solo los usuarios con rol') || msg.includes('pasajero pueden abordar')) {
    return {
      status: 403,
      code: 'TB002',
      motivo: 'pasajero_inhabilitado',
      message: 'El usuario no posee el rol de pasajero para abordar el transporte.',
    };
  }
  if (code === 'TB003' || msg.includes('no tiene acceso al servicio') || msg.includes('acceso_transporte')) {
    if (msg.includes('sancion') || msg.includes('sanción') || msg.includes('restringido')) {
      return {
        status: 403,
        code: 'TB003',
        motivo: 'integrante_restringido',
        message: 'Acceso restringido: el pasajero registra una sanción disciplinaria activa.',
      };
    }
    if (msg.includes('retirado') || msg.includes('pertenece_institucion')) {
      return {
        status: 403,
        code: 'TB003',
        motivo: 'integrante_retirado',
        message: 'Acceso denegado: el pasajero no pertenece a la institución o está retirado.',
      };
    }
    return {
      status: 403,
      code: 'TB003',
      motivo: 'pasajero_inhabilitado',
      message: 'Acceso al transporte inhabilitado o no autorizado para este pasajero.',
    };
  }
  if (code === '23505' || code === 'TB004' || msg.includes('ya abordó') || msg.includes('ya abordo') || msg.includes('duplicado') || msg.includes('uq_abordaje_viaje_pasajero')) {
    return {
      status: 409,
      code: 'TB004',
      duplicate: true,
      motivo: 'abordaje_duplicado',
      message: 'Abordaje duplicado: el pasajero ya abordó este viaje activo.',
    };
  }
  if (code === 'TB005' || msg.includes('capacidad máxima') || msg.includes('capacidad maxima') || msg.includes('aforo') || msg.includes('bus lleno')) {
    return {
      status: 409,
      code: 'TB005',
      motivo: 'bus_lleno',
      message: 'Abordaje denegado: capacidad máxima alcanzada en el bus.',
    };
  }
  if (code === 'P0001') {
    return {
      status: 409,
      code: 'P0001',
      motivo: 'pasajero_inhabilitado',
      message: err.message || 'Restricción de transporte no permitida.',
    };
  }

  return null;
};

const identificarRostro = asyncHandler(async (req, res) => {
  const { viaje_activo_id, bus_id } = req.body;
  const rawEmbedding = req.body.embedding;
  const normalizedEmbedding = normalizeEmbedding(rawEmbedding);
  const threshold = Number(req.body.threshold) || 0.55;

  if (!bus_id) {
    return res.status(400).json({
      success: false,
      message: 'Falta el dato obligatorio: bus_id.',
    });
  }

  if (!normalizedEmbedding) {
    return res.status(400).json({
      success: false,
      message: 'embedding facial valido es obligatorio.',
    });
  }

  const resolvedBusId = await resolveBusId(bus_id);
  if (!resolvedBusId) {
    return res.status(404).json({
      success: false,
      message: 'No se encontro el bus indicado.',
    });
  }

  let viajeActivo = await getViajeActivo(viaje_activo_id, resolvedBusId);

  if (!viajeActivo) {
    try {
      const busResult = await db.query(
        `SELECT numero_ruta, conductor_uid FROM public.buses WHERE id = $1`,
        [resolvedBusId]
      );
      if (busResult.rows[0]) {
        const bus = busResult.rows[0];
        const routeId = bus.numero_ruta || 'RT-NORTE-T-01';
        const conductorUid = bus.conductor_uid || null;

        const insertResult = await db.query(
          `
            INSERT INTO public.viajes_activos (
              ruta_id, bus_id, conductor_uid, fecha, hora_salida, estado, iniciado_en
            )
            VALUES ($1, $2, $3, current_date, '18:10', 'en_ruta', now())
            ON CONFLICT (ruta_id, bus_id, fecha, hora_salida) 
            DO UPDATE SET 
              estado = 'en_ruta',
              iniciado_en = COALESCE(public.viajes_activos.iniciado_en, now())
            RETURNING id, ruta_id, bus_id, conductor_uid, estado
          `,
          [routeId, resolvedBusId, conductorUid]
        );
        viajeActivo = insertResult.rows[0];
      }
    } catch (createErr) {
      console.error('[FACE-DEBUG] Error creando viaje activo dinamicamente:', createErr.message);
    }
  }

  if (!viajeActivo) {
    return res.status(404).json({
      success: false,
      message: 'No se encontro un viaje activo para el bus indicado.',
    });
  }

  const candidates = await getFaceCandidates(normalizedEmbedding.length);
  const faceMatch = findBestFaceMatch(
    normalizedEmbedding,
    candidates,
    threshold
  );

  if (!faceMatch) {
    await registrarRechazo({
      viaje_activo_id: viajeActivo.id,
      pasajero_uid: null,
      conductor_uid: viajeActivo.conductor_uid || null,
      motivo: 'reconocimiento_no_valido',
      detalle: 'Rostro no reconocido o coincidencia insuficiente con biometría registrada.',
    });

    return res.status(401).json({
      success: false,
      message: 'Rostro no reconocido. Acceso denegado.',
    });
  }

  // Obtener datos del pasajero y validar si está habilitado o sancionado
  const passengerResult = await db.query(
    `
      SELECT u.nombre, u.email, u.foto_url, u.activo,
             p.codigo_institucional AS codigo,
             p.autorizado_transporte,
             p.pertenece_institucion,
             to_jsonb(p)->>'estado_acceso' AS estado_acceso,
             to_jsonb(p)->>'motivo_inhabilitacion' AS motivo_inhabilitacion,
             (
               SELECT sp.motivo
               FROM public.sanciones_pasajeros sp
               WHERE sp.pasajero_uid = u.uid
                 AND sp.estado NOT IN ('levantada', 'cumplida')
                 AND NOW() >= sp.fecha_inicio
                 AND NOW() <= sp.fecha_fin
               ORDER BY sp.fecha_fin DESC
               LIMIT 1
             ) AS sancion_motivo
      FROM public.usuarios u
      LEFT JOIN public.pasajeros p ON p.uid = u.uid
      WHERE u.uid = $1
    `,
    [faceMatch.pasajero_uid]
  );
  const passenger = passengerResult.rows[0] || {};
  const fullName = passenger.nombre || faceMatch.pasajero_uid;

  if (
    passenger.pertenece_institucion === false ||
    passenger.activo === false ||
    passenger.estado_acceso === 'inhabilitado' ||
    passenger.autorizado_transporte === false
  ) {
    const motivoMsg = passenger.motivo_inhabilitacion
      ? `Acceso inhabilitado: ${passenger.motivo_inhabilitacion}`
      : (passenger.pertenece_institucion === false
        ? 'Acceso denegado: ya no pertenece a TECSUP.'
        : 'Acceso al transporte inhabilitado para este pasajero.');
    await registrarRechazo({
      viaje_activo_id: viajeActivo.id,
      pasajero_uid: faceMatch.pasajero_uid,
      conductor_uid: viajeActivo.conductor_uid || null,
      motivo: 'pasajero_inhabilitado',
      detalle: motivoMsg,
    });
    return res.status(403).json({
      success: false,
      code: 'TB003',
      nombre: fullName,
      message: motivoMsg,
    });
  }

  if (passenger.sancion_motivo) {
    const sancionMsg = `Acceso restringido por sanción: ${passenger.sancion_motivo}`;
    await registrarRechazo({
      viaje_activo_id: viajeActivo.id,
      pasajero_uid: faceMatch.pasajero_uid,
      conductor_uid: viajeActivo.conductor_uid || null,
      motivo: 'integrante_restringido',
      detalle: sancionMsg,
    });
    return res.status(403).json({
      success: false,
      code: 'TB003',
      nombre: fullName,
      message: sancionMsg,
    });
  }

  try {
    const insertResult = await db.query(
      `
        INSERT INTO public.historial_viajes (
          viaje_activo_id,
          pasajero_uid
        )
        VALUES ($1, $2)
        RETURNING id, abordado_en
      `,
      [viajeActivo.id, faceMatch.pasajero_uid]
    );

    return res.status(201).json({
      success: true,
      message: 'Abordaje autorizado por reconocimiento facial.',
      pasajero_uid: faceMatch.pasajero_uid,
      nombre: fullName,
      email: passenger.email || '',
      foto_url: passenger.foto_url || null,
      codigo: passenger.codigo || null,
      data: {
        id: insertResult.rows[0].id,
        abordado_en: insertResult.rows[0].abordado_en,
        similarity: Number(faceMatch.score.toFixed(6)),
        threshold,
        pasajero_uid: faceMatch.pasajero_uid,
        modelo: faceMatch.modelo,
        dimension: faceMatch.dimension,
      },
    });
  } catch (error) {
    const mapped = traducirErrorAbordaje(error);
    if (mapped) {
      await registrarRechazo({
        viaje_activo_id: viajeActivo.id,
        pasajero_uid: faceMatch.pasajero_uid,
        conductor_uid: viajeActivo.conductor_uid || null,
        motivo: mapped.motivo,
        detalle: mapped.message,
      });

      return res.status(mapped.status).json({
        success: false,
        code: mapped.code,
        duplicate: Boolean(mapped.duplicate),
        message: mapped.message,
      });
    }

    throw error;
  }
});

router.post('/identificar-rostro', identificarRostro);

// ══════════════════════════════════════════════════════════════
// DELETE /limpiar-historial
// ══════════════════════════════════════════════════════════════
router.delete('/limpiar-historial', asyncHandler(async (req, res) => {
  const { pasajero_uid, viaje_activo_id } = req.query;

  let sql = 'DELETE FROM public.historial_viajes';
  const params = [];
  const conditions = [];

  if (pasajero_uid) {
    params.push(pasajero_uid);
    conditions.push(`pasajero_uid = $${params.length}`);
  }
  if (viaje_activo_id) {
    params.push(viaje_activo_id);
    conditions.push(`viaje_activo_id = $${params.length}`);
  }
  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  const result = await db.query(sql, params);
  return res.status(200).json({
    success: true,
    message: `Historial limpiado (PostgreSQL). ${result.rowCount} registro(s) eliminado(s).`,
    eliminados: result.rowCount,
  });
}));

router.identificarRostro = identificarRostro;
module.exports = router;
