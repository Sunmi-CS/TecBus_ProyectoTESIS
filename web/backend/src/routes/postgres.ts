// web/backend/src/routes/postgres.ts
// API REST COMPLETA — Abstrae TODA la base de datos tecbus_db (PostgreSQL 18)
// Tablas: rutas, paraderos, buses, buses_activos, usuarios, viajes_activos,
//         incidencias, historial_viajes, biometria_facial
// Vistas:  vw_seguimiento_buses, vw_incidencias_detalle

import { Router, Request, Response } from 'express';
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import pool, { query } from '../config/db';
import { supabaseAdmin } from '../config/supabase-admin';
import { requireRole, verifyToken, AuthRequest } from '../middleware/auth';

const router = Router();

// Función auxiliar para extraer embedding de 128-d con MobileFaceNet (Python + TFLite)
export function extractEmbeddingWithPython(base64OrPath: string): Promise<number[] | null> {
  return new Promise((resolve) => {
    let tmpImagePath: string | null = null;
    const cleanup = () => {
      if (tmpImagePath) {
        try { fs.unlinkSync(tmpImagePath); } catch { }
        tmpImagePath = null;
      }
    };

    try {
      const defaultPython = process.platform === 'win32'
        ? 'C:\\Users\\Usuario\\AppData\\Local\\Programs\\Python\\Python310\\python.exe'
        : 'python3';
      const pythonExe = process.env.PYTHON_PATH || defaultPython;
      const scriptPath = path.resolve(__dirname, '../../scripts/extract_face_embedding.py');

      const isBase64 = base64OrPath.startsWith('data:image') || base64OrPath.length > 300;
      let imageArg = base64OrPath;

      if (isBase64) {
        const rawB64 = base64OrPath.includes('base64,')
          ? base64OrPath.split('base64,')[1]
          : base64OrPath;
        tmpImagePath = path.join(
          os.tmpdir(),
          `tecbus_face_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`
        );
        fs.writeFileSync(tmpImagePath, Buffer.from(rawB64, 'base64'));
        imageArg = tmpImagePath;
      }

      const args = [scriptPath, '--image', imageArg];
      const pyProcess = spawn(pythonExe, args);
      let output = '';
      let errorOutput = '';

      pyProcess.stdout.on('data', (data) => { output += data.toString(); });
      pyProcess.stderr.on('data', (data) => { errorOutput += data.toString(); });

      pyProcess.on('close', () => {
        cleanup();
        try {
          const lines = output.trim().split('\n');
          const lastLine = lines[lines.length - 1];
          const parsed = JSON.parse(lastLine);
          if (parsed.ok && Array.isArray(parsed.embedding) && parsed.embedding.length === 128) {
            resolve(parsed.embedding);
          } else {
            console.warn('[extractEmbeddingWithPython] No embedding retornado:', parsed);
            resolve(null);
          }
        } catch (e) {
          console.warn('[extractEmbeddingWithPython] Fallo parseando JSON de Python:', output || errorOutput);
          resolve(null);
        }
      });

      pyProcess.on('error', (err) => {
        cleanup();
        console.warn('[extractEmbeddingWithPython] Error ejecutando Python:', err);
        resolve(null);
      });
    } catch (err) {
      cleanup();
      console.warn('[extractEmbeddingWithPython] Excepción:', err);
      resolve(null);
    }
  });
}

async function procesarAbordaje(viajeId: string | number, pasajeroUid: string, esSimulacion: boolean = false) {
  const client = await pool.connect();
  try {
    const vCheck = await client.query(
      `SELECT v.*, b.capacidad_maxima, b.aforo_actual, r.nombre AS ruta_nombre, b.patente_o_placa AS bus_placa
       FROM public.viajes_activos v
       JOIN public.buses b ON b.id = v.bus_id
       LEFT JOIN public.rutas r ON r.id = v.ruta_id
       WHERE v.id = $1`,
      [viajeId]
    );
    const viaje = vCheck.rows[0] || null;
    const conductorUid = viaje?.conductor_uid || null;

    try {
      const ins = await client.query(
        `INSERT INTO public.historial_viajes (viaje_activo_id, pasajero_uid, abordado_en)
         VALUES ($1, $2, NOW())
         RETURNING *`,
        [viajeId, pasajeroUid]
      );

      const pasRes = await client.query(
        `SELECT uid, nombre, codigo_institucional, tipo_institucional FROM public.vw_pasajeros WHERE uid = $1`,
        [pasajeroUid]
      );
      const pasajero = pasRes.rows[0] || { uid: pasajeroUid, nombre: pasajeroUid };

      await registrarAuditoria(client, {
        modulo: 'pasajeros',
        accion: 'otro',
        registro_id: String(viajeId),
        descripcion: `Abordaje ${esSimulacion ? '[MODO DEMO] ' : ''}validado para ${pasajero.nombre} en viaje #${viajeId}`,
        datos_nuevos: { viaje_id: viajeId, pasajero_uid: pasajeroUid, abordado_en: ins.rows[0].abordado_en },
      });

      return {
        httpCode: 201,
        body: {
          status: 'OK',
          modo: esSimulacion ? 'DEMO' : 'PRODUCCIÓN',
          resultado: 'validado',
          estado_abordaje: 'abordo',
          unidad_abordada: viaje?.bus_id,
          placa_bus: viaje?.bus_placa,
          hora_abordaje: ins.rows[0].abordado_en,
          pasajero: {
            uid: pasajero.uid,
            nombre: pasajero.nombre,
            codigo_institucional: pasajero.codigo_institucional,
            tipo_institucional: pasajero.tipo_institucional
          },
          message: `Abordaje registrado para ${pasajero.nombre} en unidad ${viaje?.bus_id || ''}.`,
          data: ins.rows[0]
        }
      };
    } catch (dbErr: any) {
      const sqlState = dbErr.code;
      let motivo = 'viaje_no_activo';
      let message = dbErr.message || 'Error al validar abordaje';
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
        motivo = dbErr.message && dbErr.message.includes('retirado') ? 'integrante_retirado' : 'integrante_inhabilitado';
        message = 'El pasajero no tiene acceso al transporte.';
        httpCode = 403;
      } else if (sqlState === 'TB004') {
        motivo = 'integrante_restringido';
        message = 'El pasajero tiene una restricción vigente.';
        httpCode = 403;
      } else if (sqlState === 'TB005') {
        motivo = 'abordaje_duplicado';
        message = 'El pasajero ya registró su abordaje en este servicio.';
        httpCode = 409;
      } else if (sqlState === 'P0001') {
        motivo = 'bus_lleno';
        message = 'Capacidad máxima de la unidad alcanzada.';
        httpCode = 409;
      }

      try {
        await client.query(
          `INSERT INTO public.abordajes_rechazados (viaje_activo_id, pasajero_uid, conductor_uid, motivo, detalle, creado_en)
           VALUES ($1, $2, $3, $4, $5, NOW())`,
          [viajeId, pasajeroUid, conductorUid, motivo, message]
        );
      } catch (logErr: any) {
        console.warn('[abordajes_rechazados] Fallo registro:', logErr.message);
      }

      return {
        httpCode,
        body: {
          status: 'ERROR',
          modo: esSimulacion ? 'DEMO' : 'PRODUCCIÓN',
          resultado: 'rechazado',
          estado_abordaje: 'no_abordo',
          motivo,
          message,
          error: message
        }
      };
    }
  } catch (err: any) {
    return {
      httpCode: 500,
      body: { status: 'ERROR', error: 'Error interno en validación de abordaje', details: err.message }
    };
  } finally {
    client.release();
  }
}


function aplicaReglaAlDia(diasStr: string, dow: number): boolean {
  if (!diasStr) return false;
  const norm = diasStr.trim().toLowerCase();
  if (norm.includes('todos los d') || norm.includes('diario') || norm.includes('diaria')) return true;
  if (norm.includes('lunes a viernes')) return dow >= 1 && dow <= 5;
  if (norm.includes('lunes a s') || norm.includes('lunes a sab')) return dow >= 1 && dow <= 6;
  if (norm.includes('fin') || norm.includes('fines de semana') || norm.includes('sábado y domingo') || norm.includes('sabado y domingo')) return dow === 0 || dow === 6;

  const diasMap: Record<number, string[]> = {
    0: ['domingo', 'dom'],
    1: ['lunes', 'lun'],
    2: ['martes', 'mar'],
    3: ['miércoles', 'miercoles', 'mie'],
    4: ['jueves', 'jue'],
    5: ['viernes', 'vie'],
    6: ['sábado', 'sabado', 'sab']
  };
  const tokens = diasMap[dow] || [];
  return tokens.some(tok => norm.includes(tok));
}


async function registrarAuditoria(
  clientOrPool: any,
  params: {
    usuario_uid?: string;
    modulo: string;
    accion: string;
    registro_id: string;
    descripcion: string;
    datos_anteriores?: any;
    datos_nuevos?: any;
  }
) {
  try {
    await clientOrPool.query(
      `INSERT INTO public.auditoria_administrativa (
         usuario_uid, modulo, accion, registro_id, descripcion, datos_anteriores, datos_nuevos, fecha
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
      [
        params.usuario_uid || 'admin_tecbus',
        params.modulo === 'integrantes' ? 'pasajeros' : params.modulo,
        params.accion,
        params.registro_id,
        params.descripcion,
        params.datos_anteriores ? JSON.stringify(params.datos_anteriores) : null,
        params.datos_nuevos ? JSON.stringify(params.datos_nuevos) : null,
      ]
    );
  } catch (e: any) {
    console.warn('[auditoria] Error al registrar evento:', e.message);
  }
}


// ─── HELPER: validación estricta de coordenadas [-90,90] / [-180,180] ────────
export const isValidCoordinate = (lat: number, lng: number): boolean =>
  typeof lat === 'number' && typeof lng === 'number' &&
  !isNaN(lat) && !isNaN(lng) &&
  lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

// ─── 1. RUTAS ─────────────────────────────────────────────────────────────────
// GET /api/pg/rutas — todas las rutas con paraderos reales y polilíneas
router.get('/rutas', async (_req: Request, res: Response) => {
  try {
    const rutasResult = await query(
      `SELECT id, nombre, zona, turno, dias, hora_salida::text, tipo_bus, activa, creado_en
       FROM public.rutas
       ORDER BY zona, turno, nombre ASC`
    );

    const paraderosResult = await query(
      `SELECT id, ruta_id, codigo, orden, nombre, especificacion,
              CAST(latitud  AS double precision) AS lat,
              CAST(longitud AS double precision) AS lng
       FROM public.paraderos
       ORDER BY ruta_id, orden ASC`
    );

    // Agrupar paraderos por ruta
    const porRuta: Record<string, any[]> = {};
    for (const p of paraderosResult.rows) {
      if (!porRuta[p.ruta_id]) porRuta[p.ruta_id] = [];
      const esp = (p.especificacion ?? '').trim();
      porRuta[p.ruta_id].push({
        id: p.id?.toString() ?? '',
        codigo: p.codigo,
        orden: p.orden,
        nombre: p.nombre,
        especificacion: esp,
        referencia: esp,
        lat: p.lat,
        lng: p.lng,
      });
    }

    const zoneColor: Record<string, string> = {
      norte: '#00b4d8', sur: '#2ecc71', este: '#f39c12', oeste: '#9b59b6'
    };

    const rutasCompletas = rutasResult.rows.map(r => {
      const stops = porRuta[r.id] ?? [];
      const validPoints = stops
        .filter(s => s.lat != null && s.lng != null)
        .map(s => [s.lat, s.lng] as [number, number]);

      return {
        id: r.id,
        nombre: r.nombre,
        zona: r.zona,
        turno: r.turno,
        dias: r.dias ?? 'Lunes a Viernes',
        horaSalida: r.hora_salida,
        tipoBus: r.tipo_bus,
        activa: r.activa,
        origen: stops[0]?.nombre ?? 'Campus TECSUP',
        destino: stops.at(-1)?.nombre ?? 'Destino',
        direccionRecorrido: stops.length > 1 ? `${stops[0].nombre} → ${stops.at(-1)!.nombre}` : r.nombre,
        paraderosCount: stops.length,
        estado: r.activa ? 'Activa' : 'Inactiva',
        paraderos: stops,
        puntos: validPoints,
        color: zoneColor[r.zona] ?? '#00b4d8',
        creadoEn: r.creado_en,
      };
    });

    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db', total: rutasCompletas.length, data: rutasCompletas });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener rutas', details: err.message });
  }
});

// GET /api/pg/rutas/:id — una ruta con sus paraderos
router.get('/rutas/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const ruta = await query(
      `SELECT id, nombre, zona, turno, dias, hora_salida::text, tipo_bus, activa FROM public.rutas WHERE id = $1`, [id]
    );
    if (!ruta.rowCount) { res.status(404).json({ error: `Ruta ${id} no encontrada` }); return; }

    const paraderos = await query(
      `SELECT id, codigo, orden, nombre, especificacion,
              CAST(latitud AS double precision) lat, CAST(longitud AS double precision) lng
       FROM public.paraderos WHERE ruta_id = $1 ORDER BY orden ASC`, [id]
    );

    res.json({ status: 'OK', data: { ...ruta.rows[0], paraderos: paraderos.rows } });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener ruta', details: err.message });
  }
});

// POST /api/pg/rutas — crear ruta y paraderos en PostgreSQL con transacción atómica
router.post('/rutas', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id, nombre, zona, turno, dias, horaSalida, hora_salida, tipoBus, tipo_bus, activa, estado, paraderos } = req.body;

  if (!nombre || !nombre.trim()) {
    res.status(400).json({ error: 'El nombre de la ruta es obligatorio' });
    return;
  }

  const zonaVal = (zona || 'norte').toLowerCase();
  const rutaId = (id || `RT-${zonaVal.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-4)}`).trim();
  const hora = horaSalida || hora_salida || '07:00:00';

  const normalizeTurno = (t?: string) => {
    if (!t) return 'manana';
    const clean = t.toLowerCase().trim();
    if (clean === 'mañana' || clean === 'manana') return 'manana';
    if (clean === 'tarde') return 'tarde';
    if (clean === 'noche') return 'noche';
    return 'manana';
  };

  const busTipo = tipoBus || tipo_bus || 'salida';
  const turnoVal = normalizeTurno(turno);
  const isActiva = activa !== undefined ? Boolean(activa) : (estado !== undefined ? estado === 'Activa' : true);

  const client = await pool.connect();
  try {
    // 1. Validar código duplicado
    const checkExists = await client.query('SELECT id FROM public.rutas WHERE id = $1', [rutaId]);
    if (checkExists.rowCount && checkExists.rowCount > 0) {
      res.status(409).json({ error: `El código de ruta "${rutaId}" ya existe en el sistema. Por favor elija un código diferente.` });
      return;
    }

    // 2. Pre-validar coordenadas de los paraderos antes de iniciar transacción
    if (Array.isArray(paraderos)) {
      for (let i = 0; i < paraderos.length; i++) {
        const p = paraderos[i];
        const orden = typeof p.orden === 'number' ? p.orden : i + 1;
        const nombreP = (p.nombre || `Paradero ${orden}`).trim();
        const latNum = Number(p.lat);
        const lngNum = Number(p.lng);
        if (!isValidCoordinate(latNum, lngNum)) {
          res.status(400).json({ error: `Coordenadas inválidas en paradero #${orden} (${nombreP}).` });
          return;
        }
      }
    }

    await client.query('BEGIN');

    // 3. Insertar la ruta
    const routeResult = await client.query(
      `INSERT INTO public.rutas (id, nombre, zona, turno, dias, hora_salida, tipo_bus, activa)
       VALUES ($1, $2, $3, $4, $5, $6::time, $7, $8)
       RETURNING *`,
      [rutaId, nombre.trim(), zonaVal, turnoVal, dias || 'Lunes a Viernes', hora, busTipo, isActiva]
    );

    const rutaCreada = routeResult.rows[0];

    // 4. Insertar paraderos si fueron proporcionados
    const paraderosCreados: any[] = [];
    if (Array.isArray(paraderos) && paraderos.length > 0) {
      for (let i = 0; i < paraderos.length; i++) {
        const p = paraderos[i];
        const orden = typeof p.orden === 'number' ? p.orden : i + 1;
        const codigo = p.codigo || `P${orden}`;
        const nombreP = (p.nombre || `Paradero ${orden}`).trim();
        const esp = (p.direccion || p.especificacion || p.referencia || '').trim();
        const latNum = Number(p.lat);
        const lngNum = Number(p.lng);

        const stopResult = await client.query(
          `INSERT INTO public.paraderos (ruta_id, codigo, orden, nombre, especificacion, latitud, longitud)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [rutaId, codigo, orden, nombreP, esp, latNum, lngNum]
        );
        paraderosCreados.push(stopResult.rows[0]);
      }
    }

    await client.query('COMMIT');
    res.status(201).json({
      status: 'OK',
      message: 'Ruta y paraderos creados en PostgreSQL',
      data: {
        ...rutaCreada,
        paraderos: paraderosCreados,
      }
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al crear ruta en PostgreSQL', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/rutas/:id — actualizar ruta (y opcionalmente sus paraderos) en PostgreSQL con transacción atómica
router.put('/rutas/:id', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { nombre, zona, turno, dias, horaSalida, hora_salida, tipoBus, tipo_bus, activa, estado, paraderos } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const updates: string[] = [];
    const params: any[] = [];

    const normalizeTurno = (t?: string) => {
      if (!t) return undefined;
      const clean = t.toLowerCase().trim();
      if (clean === 'mañana' || clean === 'manana') return 'manana';
      if (clean === 'tarde') return 'tarde';
      if (clean === 'noche') return 'noche';
      return clean;
    };

    if (nombre) { params.push(nombre); updates.push(`nombre = $${params.length}`); }
    if (zona) { params.push(zona.toLowerCase()); updates.push(`zona = $${params.length}`); }
    if (turno) { params.push(normalizeTurno(turno)); updates.push(`turno = $${params.length}`); }
    if (dias) { params.push(dias); updates.push(`dias = $${params.length}`); }
    if (horaSalida || hora_salida) { params.push(horaSalida || hora_salida); updates.push(`hora_salida = $${params.length}::time`); }
    if (tipoBus || tipo_bus) { params.push(tipoBus || tipo_bus); updates.push(`tipo_bus = $${params.length}`); }
    if (activa !== undefined) { params.push(Boolean(activa)); updates.push(`activa = $${params.length}`); }
    else if (estado !== undefined) { params.push(estado === 'Activa'); updates.push(`activa = $${params.length}`); }

    let rutaActualizada = null;
    if (updates.length > 0) {
      params.push(id);
      const result = await client.query(
        `UPDATE public.rutas SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      if (!result.rowCount) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: `Ruta ${id} no encontrada` });
        return;
      }
      rutaActualizada = result.rows[0];
    } else {
      // Verificar si existe la ruta
      const check = await client.query(`SELECT * FROM public.rutas WHERE id = $1`, [id]);
      if (!check.rowCount) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: `Ruta ${id} no encontrada` });
        return;
      }
      rutaActualizada = check.rows[0];
    }

    // Si se enviaron paraderos para actualizar integralmente:
    if (Array.isArray(paraderos)) {
      // 1. Eliminar paraderos existentes de esta ruta
      await client.query(`DELETE FROM public.paraderos WHERE ruta_id = $1`, [id]);

      // 2. Insertar paraderos en orden garantizado
      for (let i = 0; i < paraderos.length; i++) {
        const p = paraderos[i];
        const orden = typeof p.orden === 'number' ? p.orden : i + 1;
        const codigo = p.codigo || `P${orden}`;
        const nombreP = p.nombre || `Paradero ${orden}`;
        const esp = (p.direccion || p.especificacion || p.referencia || '').trim();
        const latNum = Number(p.lat);
        const lngNum = Number(p.lng);

        if (!isValidCoordinate(latNum, lngNum)) {
          await client.query('ROLLBACK');
          res.status(400).json({ error: `Coordenadas inválidas en paradero #${orden} (${nombreP}).` });
          return;
        }

        await client.query(
          `INSERT INTO public.paraderos (ruta_id, codigo, orden, nombre, especificacion, latitud, longitud)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [id, codigo, orden, nombreP, esp, latNum, lngNum]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ status: 'OK', message: 'Ruta y paraderos actualizados atómicamente en PostgreSQL', data: rutaActualizada });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al actualizar ruta en PostgreSQL', details: err.message });
  } finally {
    client.release();
  }
});

// DELETE /api/pg/rutas/:id — eliminar ruta y sus paraderos de PostgreSQL
router.delete('/rutas/:id', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const tripsCheck = await query('SELECT COUNT(*)::int AS count FROM public.viajes_activos WHERE ruta_id = $1', [id]);
    if (tripsCheck.rows[0]?.count > 0) {
      res.status(409).json({
        error: `No se puede eliminar la ruta "${id}" porque tiene ${tripsCheck.rows[0].count} servicio(s) registrados en el historial operativo. Desactívela en su lugar.`
      });
      return;
    }
    await query('DELETE FROM public.paraderos WHERE ruta_id = $1', [id]);
    const result = await query('DELETE FROM public.rutas WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) { res.status(404).json({ error: `Ruta ${id} no encontrada` }); return; }
    res.json({ status: 'OK', message: `Ruta ${id} y sus paraderos eliminados de PostgreSQL` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar ruta en PostgreSQL', details: err.message });
  }
});


// ─── 2. PARADEROS ─────────────────────────────────────────────────────────────
// GET /api/pg/paraderos?ruta_id=XXX
router.get('/paraderos', async (req: Request, res: Response) => {
  const { ruta_id } = req.query;
  try {
    let sql = `SELECT id, ruta_id, codigo, orden, nombre, especificacion,
                      CAST(latitud AS double precision) lat,
                      CAST(longitud AS double precision) lng
               FROM public.paraderos`;
    const params: any[] = [];
    if (ruta_id) { sql += ` WHERE ruta_id = $1`; params.push(ruta_id); }
    sql += ` ORDER BY ruta_id, orden ASC`;
    const result = await query(sql, params);
    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener paraderos', details: err.message });
  }
});

// POST /api/pg/paraderos — crear/actualizar paradero con coordenadas
router.post('/paraderos', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { ruta_id, codigo, orden, nombre, especificacion, lat, lng } = req.body;
  const latNum = Number(lat), lngNum = Number(lng);

  if (!isValidCoordinate(latNum, lngNum)) {
    res.status(400).json({ error: 'Coordenadas inválidas. lat ∈ [-90,90], lng ∈ [-180,180].' }); return;
  }
  if (!ruta_id || !codigo || typeof orden !== 'number' || !nombre) {
    res.status(400).json({ error: 'Faltan campos: ruta_id, codigo, orden, nombre' }); return;
  }

  try {
    const result = await query(
      `INSERT INTO public.paraderos (ruta_id, codigo, orden, nombre, especificacion, latitud, longitud)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (ruta_id, codigo) DO UPDATE SET
         orden = EXCLUDED.orden, nombre = EXCLUDED.nombre,
         especificacion = EXCLUDED.especificacion,
         latitud = EXCLUDED.latitud, longitud = EXCLUDED.longitud
       RETURNING *`,
      [ruta_id, codigo, orden, nombre, especificacion ?? '', latNum, lngNum]
    );
    res.status(201).json({ status: 'OK', message: 'Paradero guardado', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al guardar paradero', details: err.message });
  }
});

// DELETE /api/pg/paraderos/:id — eliminar un paradero en PostgreSQL
router.delete('/paraderos/:id', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const pCheck = await query('SELECT id, ruta_id, nombre FROM public.paraderos WHERE id = $1', [id]);
    if (!pCheck.rowCount) { res.status(404).json({ error: `Paradero ${id} no encontrado` }); return; }
    const rutaId = pCheck.rows[0].ruta_id;
    const tripsCheck = await query('SELECT COUNT(*)::int AS count FROM public.viajes_activos WHERE ruta_id = $1', [rutaId]);
    if (tripsCheck.rows[0]?.count > 0) {
      res.status(409).json({
        error: `No se puede eliminar el paradero "${pCheck.rows[0].nombre}" porque la ruta "${rutaId}" tiene ${tripsCheck.rows[0].count} servicio(s) asociados en el historial operativo. Desactive la ruta si ya no opera.`
      });
      return;
    }
    const result = await query('DELETE FROM public.paraderos WHERE id = $1 RETURNING id', [id]);
    res.json({ status: 'OK', message: `Paradero ${id} eliminado de PostgreSQL` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar paradero en PostgreSQL', details: err.message });
  }
});


// ─── 3. BUSES ─────────────────────────────────────────────────────────────────
// GET /api/pg/buses — todos los buses con coordenadas reales
router.get('/buses', async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT id, placa, patente_o_placa, capacidad_maxima, aforo_actual,
              CAST(latitud  AS double precision) lat,
              CAST(longitud AS double precision) lng,
              status, numero_ruta, nombre_ruta, conductor_nombre, conductor_uid, creado_en
       FROM public.buses ORDER BY id ASC`
    );

    const buses = result.rows.map(b => ({
      id: b.id,
      codigo: b.id,
      placa: b.placa ?? b.patente_o_placa,
      modelo: 'Transporte Institucional Tecsup',
      capacidad: b.capacidad_maxima,
      pasajerosActuales: b.aforo_actual,
      lat: b.lat,
      lng: b.lng,
      estado: b.status === 'en_ruta' ? 'En ruta' : b.status === 'standby' ? 'Disponible' : 'Mantenimiento',
      rutaAsignada: b.nombre_ruta ?? b.numero_ruta ?? '',
      conductorNombre: b.conductor_nombre ?? '',
      conductorUid: b.conductor_uid ?? '',
      ultimaUbicacion: b.nombre_ruta ? `En ruta: ${b.nombre_ruta}` : 'Campus TECSUP',
    }));

    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db', total: buses.length, data: buses });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener buses', details: err.message });
  }
});

// GET /api/pg/buses/:id — un bus
router.get('/buses/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const result = await query(
      `SELECT id, placa, patente_o_placa, capacidad_maxima, aforo_actual,
              CAST(latitud AS double precision) lat, CAST(longitud AS double precision) lng,
              status, numero_ruta, nombre_ruta, conductor_nombre, conductor_uid
       FROM public.buses WHERE id = $1`, [id]
    );
    if (!result.rowCount) { res.status(404).json({ error: `Bus ${id} no encontrado` }); return; }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener bus', details: err.message });
  }
});

// PUT /api/pg/buses/:id/location — actualizar coordenadas GPS del bus
// POST /api/pg/buses — crear bus en PostgreSQL
router.post('/buses', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { codigo, placa, capacidad, aforo_actual, lat, lng, estado, rutaAsignada, conductorNombre, conductorUid } = req.body;
  const busId = codigo || `BUS-${Date.now().toString().slice(-4)}`;
  const latNum = lat !== undefined && lat !== null ? Number(lat) : -12.0441;
  const lngNum = lng !== undefined && lng !== null ? Number(lng) : -76.9529;

  try {
    const result = await query(
      `INSERT INTO public.buses (id, patente_o_placa, capacidad_maxima, aforo_actual, latitud, longitud, status, nombre_ruta, conductor_nombre, conductor_uid)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        busId,
        placa || 'ABC-000',
        Number(capacidad) || 40,
        Number(aforo_actual) || 0,
        latNum,
        lngNum,
        estado === 'En ruta' ? 'en_ruta' : estado === 'Disponible' ? 'standby' : 'mantenimiento',
        rutaAsignada ? rutaAsignada : null,
        conductorNombre || null,
        conductorUid || null
      ]
    );
    if (conductorUid) {
      const rutaTxt = rutaAsignada ? ` · Ruta: ${rutaAsignada}` : '';
      await registrarNotificacionConductor(
        conductorUid,
        'Unidad asignada',
        `Se te asignó el bus ${placa || busId} (${busId})${rutaTxt}.`,
        'asignacion'
      );
    }
    res.status(201).json({ status: 'OK', message: 'Bus creado en PostgreSQL', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al crear bus en PostgreSQL', details: err.message });
  }
});

// PUT /api/pg/buses/:id — actualizar bus completo en PostgreSQL
router.put('/buses/:id', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { placa, capacidad, aforo_actual, estado, rutaAsignada, lat, lng } = req.body;
  try {
    const updates: string[] = [];
    const params: any[] = [];

    if (placa) { params.push(placa); updates.push(`patente_o_placa = $${params.length}`); }
    if (capacidad !== undefined) { params.push(Number(capacidad)); updates.push(`capacidad_maxima = $${params.length}`); }
    if (aforo_actual !== undefined) { params.push(Number(aforo_actual)); updates.push(`aforo_actual = $${params.length}`); }
    if (estado) {
      const dbStatus = estado === 'En ruta' ? 'en_ruta' : estado === 'Disponible' ? 'standby' : 'mantenimiento';
      params.push(dbStatus);
      updates.push(`status = $${params.length}`);
    }
    if (rutaAsignada !== undefined) {
      params.push(rutaAsignada ? rutaAsignada : null);
      updates.push(`nombre_ruta = $${params.length}`);
    }
    if (lat !== undefined && lng !== undefined) {
      const latNum = Number(lat);
      const lngNum = Number(lng);
      if (isValidCoordinate(latNum, lngNum)) {
        params.push(latNum); updates.push(`latitud = $${params.length}`);
        params.push(lngNum); updates.push(`longitud = $${params.length}`);
      }
    }

    if (updates.length === 0) {
      res.status(400).json({ error: 'Nada para actualizar' });
      return;
    }

    params.push(id);
    const result = await query(
      `UPDATE public.buses SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params
    );
    if (!result.rowCount) { res.status(404).json({ error: `Bus ${id} no encontrado` }); return; }
    res.json({ status: 'OK', message: 'Bus actualizado en PostgreSQL', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar bus en PostgreSQL', details: err.message });
  }
});

// DELETE /api/pg/buses/:id — eliminar bus de PostgreSQL
router.delete('/buses/:id', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    // También limpiar de buses_activos si existe
    await query('DELETE FROM public.buses_activos WHERE bus_id = $1', [id]);
    const result = await query('DELETE FROM public.buses WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) { res.status(404).json({ error: `Bus ${id} no encontrado` }); return; }
    res.json({ status: 'OK', message: `Bus ${id} eliminado de PostgreSQL` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar bus en PostgreSQL', details: err.message });
  }
});


// ─── 4. VISTA: SEGUIMIENTO EN TIEMPO REAL ─────────────────────────────────────
// GET /api/pg/seguimiento — vista enriquecida de todos los buses activos en ruta
router.get('/seguimiento', async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT bus_id, ruta_id, ruta_nombre, zona, turno, hora_salida::text,
              patente_o_placa, conductor_nombre, conductor_uid,
              CAST(latitude  AS double precision) lat,
              CAST(longitude AS double precision) lng,
              aforo_actual, capacidad_maxima, status,
              ROUND(velocidad_kmh::numeric, 1) AS velocidad_kmh,
              ultimo_paradero_codigo, siguiente_paradero_codigo,
              last_update, viaje_activo_id, viaje_estado
       FROM public.vw_seguimiento_buses
       ORDER BY ruta_id ASC`
    );
    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db (vw_seguimiento_buses)', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener seguimiento', details: err.message });
  }
});

// ─── 5. BUSES_ACTIVOS (tabla real con posición actualizada) ───────────────────
// GET /api/pg/buses-activos
router.get('/buses-activos', async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT id, bus_id, viaje_activo_id, ruta_id,
              CAST(latitude  AS double precision) lat,
              CAST(longitude AS double precision) lng,
              numero_ruta, aforo_actual, capacidad_maxima, status,
              ROUND(velocidad_kmh::numeric, 1) AS velocidad_kmh,
              ultimo_paradero_codigo, siguiente_paradero_codigo, last_update
       FROM public.buses_activos
       ORDER BY ruta_id ASC`
    );
    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db (buses_activos)', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener buses_activos', details: err.message });
  }
});

// PUT /api/pg/buses-activos/:busId — actualizar posición en buses_activos
router.put('/buses-activos/:busId', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { busId } = req.params;
  const { lat, lng, aforo_actual, velocidad_kmh, ultimo_paradero_codigo, siguiente_paradero_codigo } = req.body;

  const latVal = Number(lat), lngVal = Number(lng);
  if (!isValidCoordinate(latVal, lngVal)) {
    res.status(400).json({ error: 'Coordenadas inválidas' }); return;
  }

  try {
    const result = await query(
      `UPDATE public.buses_activos
       SET latitude = $1, longitude = $2, last_update = NOW()
           ${typeof aforo_actual === 'number' ? ', aforo_actual = $5' : ''}
           ${velocidad_kmh !== undefined ? `, velocidad_kmh = $6` : ''}
       WHERE bus_id = $3
       RETURNING *`,
      [latVal, lngVal, busId, aforo_actual, velocidad_kmh].filter(x => x !== undefined)
    );
    if (!result.rowCount) { res.status(404).json({ error: `Bus activo ${busId} no encontrado` }); return; }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar bus_activo', details: err.message });
  }
});

// ─── 6. VIAJES ACTIVOS ────────────────────────────────────────────────────────
// GET /api/pg/viajes — listar viajes con joins completos, telemetría y métricas
router.get('/viajes', async (req: Request, res: Response) => {
  const { ruta_id, bus_id, conductor_uid, estado, fecha, fecha_desde, fecha_hasta, limit } = req.query;
  try {
    const conditions: string[] = [];
    const params: any[] = [];
    if (ruta_id && ruta_id !== 'Todas') {
      params.push(ruta_id);
      conditions.push(`va.ruta_id = $${params.length}`);
    }
    if (bus_id) {
      params.push(bus_id);
      conditions.push(`va.bus_id = $${params.length}`);
    }
    if (conductor_uid) {
      params.push(conductor_uid);
      conditions.push(`va.conductor_uid = $${params.length}`);
    }
    if (estado && estado !== 'Todos') {
      let estadoNorm = String(estado).trim();
      if (estadoNorm.toLowerCase() === 'en curso' || estadoNorm.toLowerCase() === 'en ruta') {
        estadoNorm = 'en_ruta';
      } else if (estadoNorm.toLowerCase() === 'completado') {
        estadoNorm = 'finalizado';
      } else if (estadoNorm.toLowerCase() === 'programado') {
        estadoNorm = 'programado';
      } else if (estadoNorm.toLowerCase() === 'cancelado') {
        estadoNorm = 'cancelado';
      }
      params.push(estadoNorm);
      conditions.push(`va.estado = $${params.length}`);
    }
    if (fecha) {
      if (fecha === 'hoy') {
        conditions.push(`va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date`);
      } else {
        params.push(fecha);
        conditions.push(`va.fecha = $${params.length}::date`);
      }
    } else {
      if (fecha_desde) {
        params.push(fecha_desde);
        conditions.push(`va.fecha >= $${params.length}::date`);
      }
      if (fecha_hasta) {
        params.push(fecha_hasta);
        conditions.push(`va.fecha <= $${params.length}::date`);
      }
    }

    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const maxLimit = limit ? parseInt(String(limit), 10) : 100;

    const sql = `
      SELECT
        va.id,
        va.ruta_id,
        r.nombre AS ruta_nombre,
        r.zona AS ruta_zona,
        r.turno AS ruta_turno,
        va.bus_id,
        b.patente_o_placa AS bus_placa,
        COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40) AS capacidad_maxima,
        COALESCE(ba.aforo_actual, b.aforo_actual, 0) AS aforo_actual,
        va.conductor_uid,
        u.nombre AS conductor_nombre,
        c.licencia AS conductor_licencia,
        u.telefono AS conductor_telefono,
        va.fecha::text,
        va.hora_salida::text,
        va.estado,
        to_jsonb(va)->>'motivo_cancelacion' AS motivo_cancelacion,
        va.iniciado_en,
        va.finalizado_en,
        va.creado_en,
        ba.latitude AS lat,
        ba.longitude AS lng,
        COALESCE(ba.velocidad_kmh, 0) AS velocidad_kmh,
        ba.ultimo_paradero_codigo,
        ba.siguiente_paradero_codigo,
        (SELECT p.nombre FROM public.paraderos p WHERE p.ruta_id = va.ruta_id AND p.codigo = ba.ultimo_paradero_codigo LIMIT 1) AS ultimo_paradero_nombre,
        (SELECT p.nombre FROM public.paraderos p WHERE p.ruta_id = va.ruta_id AND p.codigo = ba.siguiente_paradero_codigo LIMIT 1) AS siguiente_paradero_nombre,
        (SELECT COUNT(*)::int FROM public.historial_viajes hv WHERE hv.viaje_activo_id = va.id) AS total_pasajeros_registrados
      FROM public.viajes_activos va
      LEFT JOIN public.rutas r ON r.id = va.ruta_id
      LEFT JOIN public.buses b ON b.id = va.bus_id
      LEFT JOIN public.usuarios u ON u.uid = va.conductor_uid
      LEFT JOIN public.conductores c ON c.uid = va.conductor_uid
      LEFT JOIN public.buses_activos ba ON ba.id = va.bus_id
      ${where}
      ORDER BY va.fecha DESC, va.hora_salida DESC, va.id DESC
      LIMIT ${maxLimit}
    `;

    const [result, statsRes] = await Promise.all([
      query(sql, params),
      query(`
        SELECT
          COUNT(*)::int AS total_viajes,
          COUNT(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date THEN 1 END)::int AS total_hoy,
          COUNT(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AND va.estado = 'en_ruta' THEN 1 END)::int AS en_ruta,
          COUNT(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AND va.estado = 'finalizado' THEN 1 END)::int AS completados,
          COUNT(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AND va.estado = 'programado' THEN 1 END)::int AS programados,
          COUNT(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AND va.estado = 'cancelado' THEN 1 END)::int AS cancelados,
          COALESCE(SUM(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AND va.estado = 'en_ruta' THEN GREATEST(COALESCE(ba.aforo_actual, b.aforo_actual, 0), (SELECT COUNT(*)::int FROM public.historial_viajes hv WHERE hv.viaje_activo_id = va.id)) END), 0)::int AS pax_en_ruta,
          COALESCE(SUM(CASE WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AND va.estado = 'en_ruta' THEN COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40) END), 0)::int AS cap_en_ruta,
          COUNT(
            CASE
              WHEN va.fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date
               AND va.estado = 'en_ruta'
               AND COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40) > 0
               AND (
                 GREATEST(
                   COALESCE(ba.aforo_actual, b.aforo_actual, 0),
                   (SELECT COUNT(*)::int FROM public.historial_viajes hv WHERE hv.viaje_activo_id = va.id)
                 )::float / COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40)::float
               ) >= 0.9
              THEN 1
            END
          )::int AS cerca_al_limite
        FROM public.viajes_activos va
        LEFT JOIN public.buses b ON b.id = va.bus_id
        LEFT JOIN public.buses_activos ba ON ba.id = va.bus_id
      `)
    ]);

    const sRow = statsRes.rows[0] || {};
    const totalHoy = Number(sRow.total_hoy || 0);
    const enRuta = Number(sRow.en_ruta || 0);
    const completados = Number(sRow.completados || 0);
    const programados = Number(sRow.programados || 0);
    const cancelados = Number(sRow.cancelados || 0);
    const paxEnRuta = Number(sRow.pax_en_ruta || 0);
    const capEnRuta = Number(sRow.cap_en_ruta || 0);
    const cercaAlLimite = Number(sRow.cerca_al_limite || 0);
    const ocupacionEnRuta = capEnRuta > 0 ? Math.round((paxEnRuta / capEnRuta) * 100) : null;

    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db',
      total: result.rowCount,
      stats: {
        total: totalHoy,
        total_viajes: Number(sRow.total_viajes || 0),
        total_hoy: totalHoy,
        en_ruta: enRuta,
        en_curso: enRuta,
        completados,
        programados,
        cancelados,
        pax_en_ruta: paxEnRuta,
        cap_en_ruta: capEnRuta,
        ocupacion_en_ruta: ocupacionEnRuta,
        cerca_al_limite: cercaAlLimite,
        total_pasajeros: paxEnRuta,
        total_capacidad: capEnRuta,
        ocupacion_global: ocupacionEnRuta,
        anomalias_total: 0
      },
      data: result.rows
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener viajes', details: err.message });
  }
});

// GET /api/pg/viajes/:id — detalle de un viaje con paraderos e historial de pasajeros
router.get('/viajes/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const tripRes = await query(`
      SELECT
        va.id,
        va.ruta_id,
        r.nombre AS ruta_nombre,
        r.zona AS ruta_zona,
        r.turno AS ruta_turno,
        va.bus_id,
        b.patente_o_placa AS bus_placa,
        COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40) AS capacidad_maxima,
        COALESCE(ba.aforo_actual, b.aforo_actual, 0) AS aforo_actual,
        va.conductor_uid,
        u.nombre AS conductor_nombre,
        c.licencia AS conductor_licencia,
        u.telefono AS conductor_telefono,
        va.fecha::text,
        va.hora_salida::text,
        va.estado,
        va.iniciado_en,
        va.finalizado_en,
        va.creado_en,
        ba.latitude AS lat,
        ba.longitude AS lng,
        COALESCE(ba.velocidad_kmh, 0) AS velocidad_kmh,
        ba.ultimo_paradero_codigo,
        ba.siguiente_paradero_codigo,
        (SELECT p.nombre FROM public.paraderos p WHERE p.ruta_id = va.ruta_id AND p.codigo = ba.ultimo_paradero_codigo LIMIT 1) AS ultimo_paradero_nombre,
        (SELECT p.nombre FROM public.paraderos p WHERE p.ruta_id = va.ruta_id AND p.codigo = ba.siguiente_paradero_codigo LIMIT 1) AS siguiente_paradero_nombre
      FROM public.viajes_activos va
      LEFT JOIN public.rutas r ON r.id = va.ruta_id
      LEFT JOIN public.buses b ON b.id = va.bus_id
      LEFT JOIN public.usuarios u ON u.uid = va.conductor_uid
      LEFT JOIN public.conductores c ON c.uid = va.conductor_uid
      LEFT JOIN public.buses_activos ba ON ba.id = va.bus_id
      WHERE va.id = $1
    `, [id]);

    if (!tripRes.rowCount) {
      res.status(404).json({ error: `Viaje #${id} no encontrado` });
      return;
    }
    const viaje = tripRes.rows[0];

    const paraderosRes = await query(`
      SELECT id, ruta_id, codigo, orden, nombre, especificacion, latitud, longitud
      FROM public.paraderos
      WHERE ruta_id = $1
      ORDER BY orden ASC
    `, [viaje.ruta_id]);

    const pasajerosRes = await query(`
      SELECT hv.id, hv.pasajero_uid, u.nombre AS pasajero_nombre, u.email AS pasajero_email,
             hv.abordado_en
      FROM public.historial_viajes hv
      LEFT JOIN public.usuarios u ON u.uid = hv.pasajero_uid
      WHERE hv.viaje_activo_id = $1
      ORDER BY hv.abordado_en DESC
    `, [id]);

    res.json({
      status: 'OK',
      data: {
        ...viaje,
        paraderos: paraderosRes.rows,
        pasajeros: pasajerosRes.rows,
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener detalle del viaje', details: err.message });
  }
});

// POST /api/pg/viajes — registrar / programar o iniciar nuevo viaje en PostgreSQL
router.post('/viajes', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { ruta_id, bus_id, conductor_uid, fecha, hora_salida, iniciar_inmediatamente } = req.body;

  if (!ruta_id || !bus_id || !conductor_uid || !hora_salida) {
    res.status(400).json({ error: 'Faltan campos obligatorios: ruta_id, bus_id, conductor_uid, hora_salida' });
    return;
  }

  const client = await pool.connect();
  try {
    const rutaCheck = await client.query(`SELECT id, nombre, activa FROM public.rutas WHERE id = $1`, [ruta_id]);
    if (!rutaCheck.rowCount) {
      res.status(400).json({ error: `La ruta "${ruta_id}" no existe en el sistema.` });
      return;
    }
    if (rutaCheck.rows[0].activa === false) {
      res.status(400).json({ error: `La ruta "${rutaCheck.rows[0].nombre}" se encuentra inactiva y no admite programación de viajes.` });
      return;
    }

    const busCheck = await client.query(`SELECT id, patente_o_placa, status FROM public.buses WHERE id = $1`, [bus_id]);
    if (!busCheck.rowCount) {
      res.status(400).json({ error: `El bus "${bus_id}" no existe en el sistema.` });
      return;
    }

    const condCheck = await client.query(`SELECT uid, nombre, activo FROM public.usuarios WHERE uid = $1 AND rol = 'conductor'`, [conductor_uid]);
    if (!condCheck.rowCount) {
      res.status(400).json({ error: `El conductor "${conductor_uid}" no es válido o no está registrado como conductor.` });
      return;
    }
    if (condCheck.rows[0].activo === false) {
      res.status(400).json({ error: `El conductor "${condCheck.rows[0].nombre}" se encuentra inactivo en el sistema.` });
      return;
    }

    const fechaViaje = fecha && String(fecha).trim() ? String(fecha).trim() : new Date().toISOString().slice(0, 10);
    const estadoInicial = iniciar_inmediatamente ? 'en_ruta' : 'programado';

    const conflictCheck = await client.query(
      `SELECT id FROM public.viajes_activos WHERE ruta_id = $1 AND bus_id = $2 AND fecha = $3 AND hora_salida = $4::time`,
      [ruta_id, bus_id, fechaViaje, hora_salida]
    );
    if (conflictCheck.rowCount && conflictCheck.rowCount > 0) {
      res.status(409).json({ error: `Ya existe un servicio para la ruta ${ruta_id} con el bus ${bus_id} el día ${fechaViaje} a las ${hora_salida}.` });
      return;
    }

    if (iniciar_inmediatamente) {
      const busEnRuta = await client.query(
        `SELECT id FROM public.viajes_activos WHERE bus_id = $1 AND estado = 'en_ruta'`,
        [bus_id]
      );
      if (busEnRuta.rowCount && busEnRuta.rowCount > 0) {
        res.status(400).json({ error: `El bus ${bus_id} ya se encuentra en un viaje activo en curso (Viaje #${busEnRuta.rows[0].id}).` });
        return;
      }
      const condEnRuta = await client.query(
        `SELECT id FROM public.viajes_activos WHERE conductor_uid = $1 AND estado = 'en_ruta'`,
        [conductor_uid]
      );
      if (condEnRuta.rowCount && condEnRuta.rowCount > 0) {
        res.status(400).json({ error: `El conductor ${condCheck.rows[0].nombre} ya tiene un viaje activo en curso (Viaje #${condEnRuta.rows[0].id}).` });
        return;
      }
    }

    await client.query('BEGIN');

    const insertRes = await client.query(
      `INSERT INTO public.viajes_activos (ruta_id, bus_id, conductor_uid, fecha, hora_salida, estado, iniciado_en)
       VALUES ($1, $2, $3, $4, $5::time, $6, ${iniciar_inmediatamente ? 'NOW()' : 'NULL'})
       RETURNING *`,
      [ruta_id, bus_id, conductor_uid, fechaViaje, hora_salida, estadoInicial]
    );
    const nuevoViaje = insertRes.rows[0];

    if (iniciar_inmediatamente) {
      await client.query(
        `UPDATE public.buses SET status = 'en_ruta', numero_ruta = $1, nombre_ruta = $2, conductor_uid = $3, conductor_nombre = $4 WHERE id = $5`,
        [ruta_id, rutaCheck.rows[0].nombre, conductor_uid, condCheck.rows[0].nombre, bus_id]
      );
      await client.query(
        `UPDATE public.buses_activos SET viaje_activo_id = $1, ruta_id = $2, numero_ruta = $3, status = 'en_ruta', last_update = NOW() WHERE id = $4`,
        [nuevoViaje.id, ruta_id, ruta_id, bus_id]
      );
    }

    await client.query('COMMIT');

    await registrarNotificacionConductor(
      conductor_uid,
      iniciar_inmediatamente ? 'Viaje iniciado en tu unidad' : 'Nuevo servicio programado',
      `Ruta: ${rutaCheck.rows[0].nombre} · Bus: ${bus_id} · Fecha: ${fechaViaje} · Salida: ${hora_salida}.`,
      'asignacion'
    );

    res.status(201).json({
      status: 'OK',
      message: iniciar_inmediatamente
        ? `Viaje #${nuevoViaje.id} iniciado exitosamente`
        : `Viaje #${nuevoViaje.id} programado exitosamente para el ${fechaViaje} a las ${hora_salida}`,
      data: nuevoViaje
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al registrar viaje', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/viajes/:id/iniciar — iniciar viaje programado
router.put('/viajes/:id/iniciar', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    const vCheck = await client.query(`SELECT * FROM public.viajes_activos WHERE id = $1`, [id]);
    if (!vCheck.rowCount) {
      res.status(404).json({ error: `Viaje #${id} no encontrado` });
      return;
    }
    const viaje = vCheck.rows[0];
    if (viaje.estado === 'en_ruta') {
      res.status(400).json({ error: `El viaje #${id} ya se encuentra en ruta.` });
      return;
    }
    if (viaje.estado === 'finalizado') {
      res.status(400).json({ error: `El viaje #${id} ya fue finalizado y no se puede reiniciar.` });
      return;
    }

    const busEnRuta = await client.query(
      `SELECT id FROM public.viajes_activos WHERE bus_id = $1 AND estado = 'en_ruta' AND id <> $2`,
      [viaje.bus_id, id]
    );
    if (busEnRuta.rowCount && busEnRuta.rowCount > 0) {
      res.status(400).json({ error: `El bus ${viaje.bus_id} ya se encuentra en servicio en el viaje #${busEnRuta.rows[0].id}.` });
      return;
    }

    await client.query('BEGIN');

    const updateRes = await client.query(
      `UPDATE public.viajes_activos SET estado = 'en_ruta', iniciado_en = COALESCE(iniciado_en, NOW()) WHERE id = $1 RETURNING *`,
      [id]
    );

    await client.query(`UPDATE public.buses SET status = 'en_ruta' WHERE id = $1`, [viaje.bus_id]);

    await client.query(
      `UPDATE public.buses_activos SET viaje_activo_id = $1, ruta_id = $2, status = 'en_ruta', last_update = NOW() WHERE id = $3`,
      [id, viaje.ruta_id, viaje.bus_id]
    );

    await client.query('COMMIT');

    res.json({
      status: 'OK',
      message: `Viaje #${id} iniciado correctamente. Unidad en ruta.`,
      data: updateRes.rows[0]
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al iniciar viaje', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/viajes/:id/finalizar — finalizar viaje en curso
router.put('/viajes/:id/finalizar', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    const vCheck = await client.query(`SELECT * FROM public.viajes_activos WHERE id = $1`, [id]);
    if (!vCheck.rowCount) {
      res.status(404).json({ error: `Viaje #${id} no encontrado` });
      return;
    }
    const viaje = vCheck.rows[0];

    await client.query('BEGIN');

    const updateRes = await client.query(
      `UPDATE public.viajes_activos SET estado = 'finalizado', finalizado_en = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );

    await client.query(`UPDATE public.buses SET status = 'standby', aforo_actual = 0 WHERE id = $1`, [viaje.bus_id]);

    await client.query(
      `UPDATE public.buses_activos SET viaje_activo_id = NULL, status = 'standby', aforo_actual = 0, last_update = NOW() WHERE id = $1`,
      [viaje.bus_id]
    );

    await client.query('COMMIT');

    res.json({
      status: 'OK',
      message: `Viaje #${id} finalizado correctamente. Unidad disponible en terminal.`,
      data: updateRes.rows[0]
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al finalizar viaje', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/viajes/:id/cancelar — cancelar viaje con motivo
router.put('/viajes/:id/cancelar', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { motivo } = req.body || {};
  try {
    const vCheck = await query(`SELECT * FROM public.viajes_activos WHERE id = $1`, [id]);
    if (!vCheck.rowCount) {
      res.status(404).json({ error: `Viaje #${id} no encontrado` });
      return;
    }
    const viaje = vCheck.rows[0];
    if (viaje.estado === 'finalizado') {
      res.status(400).json({ error: `No se puede cancelar un viaje que ya fue finalizado.` });
      return;
    }

    const motivoTexto = (motivo && String(motivo).trim()) || 'Cancelado por el administrador';

    let updateRes;
    try {
      updateRes = await query(
        `UPDATE public.viajes_activos SET estado = 'cancelado', finalizado_en = NOW(), motivo_cancelacion = $2 WHERE id = $1 RETURNING *`,
        [id, motivoTexto]
      );
    } catch {
      updateRes = await query(
        `UPDATE public.viajes_activos SET estado = 'cancelado', finalizado_en = NOW() WHERE id = $1 RETURNING *`,
        [id]
      );
    }

    if (viaje.estado === 'en_ruta') {
      await query(`UPDATE public.buses SET status = 'standby', aforo_actual = 0 WHERE id = $1`, [viaje.bus_id]);
      await query(`UPDATE public.buses_activos SET viaje_activo_id = NULL, status = 'standby', aforo_actual = 0 WHERE id = $1`, [viaje.bus_id]);
    }

    res.json({
      status: 'OK',
      message: `Viaje #${id} marcado como cancelado.`,
      data: updateRes.rows[0]
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al cancelar viaje', details: err.message });
  }
});

// POST /api/pg/viajes/:id/pasajeros — registrar abordaje de pasajero en el viaje

// POST /api/pg/viajes/:id/simular-reconocimiento — simulador facial DEMO
router.post('/viajes/:id/simular-reconocimiento', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { pasajero_uid } = req.body;
  if (!pasajero_uid) {
    res.status(400).json({ error: 'Se requiere el identificador del pasajero (pasajero_uid)' });
    return;
  }
  const result = await procesarAbordaje(id, pasajero_uid, true);
  res.status(result.httpCode).json(result.body);
});

router.post('/viajes/:id/pasajeros', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { pasajero_uid } = req.body;
  if (!pasajero_uid) {
    res.status(400).json({ error: 'Se requiere el UID del pasajero (pasajero_uid)' });
    return;
  }
  const client = await pool.connect();
  try {
    const vCheck = await client.query(`SELECT * FROM public.viajes_activos WHERE id = $1`, [id]);
    if (!vCheck.rowCount) {
      res.status(404).json({ error: `Viaje #${id} no encontrado` });
      return;
    }
    const viaje = vCheck.rows[0];

    const pCheck = await client.query(`SELECT uid, nombre, activo, pertenece_institucion, autorizado_transporte FROM public.usuarios WHERE uid = $1`, [pasajero_uid]);
    if (!pCheck.rowCount) {
      res.status(404).json({ error: `Pasajero "${pasajero_uid}" no encontrado en el sistema.` });
      return;
    }
    const pasajero = pCheck.rows[0];

    // Validación 1: Pertenencia institucional según el padrón de TECSUP
    if (pasajero.pertenece_institucion === false) {
      res.status(403).json({
        error: 'Acceso denegado',
        motivo: 'no_pertenece_institucion',
        message: `El usuario ${pasajero.nombre} ya no pertenece a la institución según el padrón.`
      });
      return;
    }

    // Validación 2: Autorización de beneficio de transporte
    if (pasajero.autorizado_transporte === false || pasajero.activo === false) {
      res.status(403).json({
        error: 'Acceso denegado',
        motivo: 'sin_autorizacion',
        message: `El usuario ${pasajero.nombre} no cuenta con autorización activa para el beneficio de transporte.`
      });
      return;
    }

    // Validación 3: Verificación de suspensiones temporales vigentes
    // Actualizamos automáticamente las que ya hayan expirado
    await client.query(`
      UPDATE public.sanciones_pasajeros
      SET estado = 'cumplida'
      WHERE pasajero_uid = $1 AND estado IN ('vigente', 'programada') AND NOW() > fecha_fin
    `, [pasajero_uid]);

    // Verificamos si existe alguna sanción actualmente activa dentro del rango
    const sancionVigente = await client.query(`
      SELECT id, tipo_infraccion, motivo, fecha_inicio, fecha_fin, dias_habiles
      FROM public.sanciones_pasajeros
      WHERE pasajero_uid = $1
        AND estado IN ('vigente', 'programada')
        AND NOW() >= fecha_inicio
        AND NOW() <= fecha_fin
      ORDER BY fecha_fin DESC
      LIMIT 1
    `, [pasajero_uid]);

    if (sancionVigente.rowCount && sancionVigente.rowCount > 0) {
      const s = sancionVigente.rows[0];
      const fechaFinFmt = new Date(s.fecha_fin).toLocaleDateString('es-PE', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      res.status(403).json({
        error: 'Acceso suspendido',
        motivo: 'suspension_vigente',
        sancion_id: s.id,
        fecha_fin: s.fecha_fin,
        message: `Beneficio suspendido temporalmente hasta el ${fechaFinFmt}. Medida: ${s.tipo_infraccion}.`
      });
      return;
    }

    await client.query('BEGIN');

    const ins = await client.query(
      `INSERT INTO public.historial_viajes (viaje_activo_id, bus_id, pasajero_uid, timestamp, creado_en)
       VALUES ($1, $2, $3, NOW(), NOW())
       RETURNING *`,
      [id, viaje.bus_id, pasajero_uid]
    );

    await client.query(`UPDATE public.buses SET aforo_actual = aforo_actual + 1 WHERE id = $1`, [viaje.bus_id]);
    await client.query(`UPDATE public.buses_activos SET aforo_actual = aforo_actual + 1 WHERE id = $1`, [viaje.bus_id]);

    await client.query('COMMIT');

    res.status(201).json({
      status: 'OK',
      message: `Abordaje registrado para ${pCheck.rows[0].nombre}`,
      data: ins.rows[0]
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al registrar pasajero', details: err.message });
  } finally {
    client.release();
  }
});

// ─── 6.1 PROGRAMACIONES DE OPERACIÓN RECURRENTES ─────────────────────────────
// GET /api/pg/programaciones — listar plantillas de horarios recurrentes por ruta
router.get('/programaciones', async (req: Request, res: Response) => {
  try {
    const { ruta_id, activa } = req.query;
    const conditions: string[] = [];
    const params: any[] = [];
    if (ruta_id && ruta_id !== 'Todas') {
      params.push(ruta_id);
      conditions.push(`pr.ruta_id = $${params.length}`);
    }
    if (activa !== undefined) {
      params.push(activa === 'true');
      conditions.push(`pr.activa = $${params.length}`);
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        pr.id,
        pr.ruta_id,
        r.nombre AS ruta_nombre,
        r.zona AS ruta_zona,
        pr.dias,
        pr.hora_salida::text,
        pr.turno,
        pr.bus_id,
        b.patente_o_placa AS bus_placa,
        pr.conductor_uid,
        u.nombre AS conductor_nombre,
        pr.activa,
        pr.creado_en
      FROM public.programaciones_rutas pr
      JOIN public.rutas r ON r.id = pr.ruta_id
      LEFT JOIN public.buses b ON b.id = pr.bus_id
      LEFT JOIN public.usuarios u ON u.uid = pr.conductor_uid
      ${where}
      ORDER BY r.nombre ASC, pr.hora_salida ASC
    `;
    const [result, statsRes] = await Promise.all([
      query(sql, params),
      query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(DISTINCT ruta_id)::int AS rutas_cubiertas,
          COUNT(CASE WHEN activa THEN 1 END)::int AS activas,
          COUNT(CASE WHEN bus_id IS NOT NULL THEN 1 END)::int AS con_bus_titular
        FROM public.programaciones_rutas
      `)
    ]);
    const stats = statsRes.rows[0] || {
      total: 0,
      rutas_cubiertas: 0,
      activas: 0,
      con_bus_titular: 0
    };
    res.json({ status: 'OK', total: result.rowCount, stats, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al listar programaciones', details: err.message });
  }
});

// POST /api/pg/programaciones — crear o actualizar regla recurrente
router.post('/programaciones', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { ruta_id, dias, hora_salida, turno, bus_id, conductor_uid, activa } = req.body;
  if (!ruta_id || !hora_salida) {
    res.status(400).json({ error: 'Faltan campos obligatorios: ruta_id, hora_salida' });
    return;
  }
  try {
    const rutaCheck = await query('SELECT id, nombre FROM public.rutas WHERE id = $1', [ruta_id]);
    if (!rutaCheck.rowCount) {
      res.status(404).json({ error: `Ruta ${ruta_id} no encontrada` });
      return;
    }

    const hNum = parseInt(String(hora_salida).split(':')[0], 10);
    const turnoCalculado = turno || (hNum < 12 ? 'manana' : hNum < 19 ? 'tarde' : 'noche');

    const result = await query(
      `INSERT INTO public.programaciones_rutas (ruta_id, dias, hora_salida, turno, bus_id, conductor_uid, activa)
       VALUES ($1, $2, $3::time, $4, $5, $6, $7)
       ON CONFLICT (ruta_id, hora_salida) DO UPDATE SET
         dias = EXCLUDED.dias,
         turno = EXCLUDED.turno,
         bus_id = EXCLUDED.bus_id,
         conductor_uid = EXCLUDED.conductor_uid,
         activa = EXCLUDED.activa
       RETURNING *`,
      [ruta_id, dias || 'Lunes a Viernes', hora_salida, turnoCalculado, bus_id || null, conductor_uid || null, activa !== false]
    );

    res.status(201).json({ status: 'OK', message: 'Programación de operación guardada', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al guardar programación', details: err.message });
  }
});

// PUT /api/pg/programaciones/:id — actualizar regla recurrente
router.put('/programaciones/:id', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { dias, hora_salida, turno, bus_id, conductor_uid, activa } = req.body;
  try {
    const pCheck = await query('SELECT * FROM public.programaciones_rutas WHERE id = $1', [id]);
    if (!pCheck.rowCount) {
      res.status(404).json({ error: `Programación #${id} no encontrada` });
      return;
    }
    const current = pCheck.rows[0];
    let turnoFinal = turno;
    if (!turnoFinal && hora_salida) {
      const hNum = parseInt(String(hora_salida).split(':')[0], 10);
      turnoFinal = hNum < 12 ? 'manana' : hNum < 19 ? 'tarde' : 'noche';
    }

    const result = await query(
      `UPDATE public.programaciones_rutas SET
         dias = COALESCE($2, dias),
         hora_salida = COALESCE($3::time, hora_salida),
         turno = COALESCE($4, turno),
         bus_id = $5,
         conductor_uid = $6,
         activa = COALESCE($7, activa)
       WHERE id = $1 RETURNING *`,
      [
        id,
        dias ?? null,
        hora_salida ?? null,
        turnoFinal ?? null,
        bus_id !== undefined ? (bus_id || null) : current.bus_id,
        conductor_uid !== undefined ? (conductor_uid || null) : current.conductor_uid,
        activa ?? null
      ]
    );
    res.json({ status: 'OK', message: 'Programación actualizada', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar programación', details: err.message });
  }
});

// DELETE /api/pg/programaciones/:id — eliminar regla recurrente
router.delete('/programaciones/:id', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const result = await query('DELETE FROM public.programaciones_rutas WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) {
      res.status(404).json({ error: `Programación #${id} no encontrada` });
      return;
    }
    res.json({ status: 'OK', message: `Programación #${id} eliminada` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar programación', details: err.message });
  }
});

// POST /api/pg/viajes/generar-jornada — genera las salidas concretas de hoy según programaciones activas

// GET /api/pg/viajes/generar-jornada/previa — inspeccionar qué reglas aplican a hoy y cuáles requieren asignación
router.get('/viajes/generar-jornada/previa', async (req: Request, res: Response) => {
  const { fecha } = req.query;
  try {
    let fechaTarget = fecha && String(fecha).trim() ? String(fecha).trim() : null;
    if (!fechaTarget) {
      const hoyRes = await query(`SELECT (now() AT TIME ZONE 'America/Lima')::date::text as hoy`);
      fechaTarget = hoyRes.rows[0].hoy;
    }
    const dowRes = await query(`SELECT EXTRACT(DOW FROM $1::date)::int as dow`, [fechaTarget]);
    const dow = dowRes.rows[0].dow;

    const progRes = await query(`
      SELECT
        pr.id::bigint AS id,
        pr.ruta_id,
        r.nombre AS ruta_nombre,
        r.zona AS ruta_zona,
        pr.dias,
        to_char(pr.hora_salida, 'HH24:MI:SS') AS hora_salida,
        pr.turno,
        pr.bus_id,
        b.patente_o_placa AS bus_placa,
        pr.conductor_uid,
        u.nombre AS conductor_nombre,
        pr.activa
      FROM public.programaciones_rutas pr
      JOIN public.rutas r ON r.id = pr.ruta_id
      LEFT JOIN public.buses b ON b.id = pr.bus_id
      LEFT JOIN public.usuarios u ON u.uid = pr.conductor_uid
      WHERE pr.activa = true AND r.activa = true
      ORDER BY pr.hora_salida ASC
    `);

    const existingRes = await query(`
      SELECT ruta_id, bus_id, to_char(hora_salida, 'HH24:MI:SS') AS hora_salida
      FROM public.viajes_activos
      WHERE fecha = $1::date
    `, [fechaTarget]);
    const existing = existingRes.rows;

    const listasParaCrear: any[] = [];
    const yaExisten: any[] = [];
    const pendientesAsignacion: any[] = [];

    for (const pr of progRes.rows) {
      if (!aplicaReglaAlDia(pr.dias, dow)) continue;

      const prHora = pr.hora_salida.slice(0, 5);
      const existe = existing.some((e: any) => e.ruta_id === pr.ruta_id && e.hora_salida.slice(0, 5) === prHora);
      if (existe) {
        yaExisten.push({
          regla_id: Number(pr.id),
          ruta_id: pr.ruta_id,
          ruta_nombre: pr.ruta_nombre,
          hora_salida: pr.hora_salida,
          motivo: 'Ya existe un viaje programado para esta ruta y hora hoy.'
        });
        continue;
      }
      if (!pr.bus_id || !pr.conductor_uid) {
        pendientesAsignacion.push({
          regla_id: Number(pr.id),
          ruta_id: pr.ruta_id,
          ruta_nombre: pr.ruta_nombre,
          hora_salida: pr.hora_salida,
          bus_id: pr.bus_id || null,
          bus_placa: pr.bus_placa || null,
          conductor_uid: pr.conductor_uid || null,
          conductor_nombre: pr.conductor_nombre || null
        });
      } else {
        listasParaCrear.push({
          regla_id: Number(pr.id),
          ruta_id: pr.ruta_id,
          ruta_nombre: pr.ruta_nombre,
          hora_salida: pr.hora_salida,
          bus_id: pr.bus_id,
          bus_placa: pr.bus_placa,
          conductor_uid: pr.conductor_uid,
          conductor_nombre: pr.conductor_nombre
        });
      }
    }
    res.json({
      status: 'OK',
      fecha: fechaTarget,
      dia_semana_dow: dow,
      total_aplicables: listasParaCrear.length + yaExisten.length + pendientesAsignacion.length,
      listas_para_crear: listasParaCrear,
      ya_existen: yaExisten,
      pendientes_asignacion: pendientesAsignacion
    });
  } catch (err: any) {
    res.status(500).json({ code: 'DB_ERROR', message: 'Error al consultar previa de jornada', details: err.message });
  }
});

router.post('/viajes/generar-jornada', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { fecha } = req.body || {};
  const client = await pool.connect();
  try {
    const fechaTarget = (fecha && String(fecha).trim()) || new Date().toISOString().slice(0, 10);

    const progRes = await client.query(`
      SELECT pr.*, r.nombre as ruta_nombre
      FROM public.programaciones_rutas pr
      JOIN public.rutas r ON r.id = pr.ruta_id
      WHERE pr.activa = true AND r.activa = true
      ORDER BY pr.hora_salida ASC
    `);

    if (progRes.rowCount === 0) {
      res.json({ status: 'OK', message: 'No hay programaciones activas configuradas.', generados: 0, data: [] });
      return;
    }

    const defaultBuses = await client.query("SELECT id FROM public.buses WHERE status = 'standby' ORDER BY id ASC");
    const defaultConds = await client.query("SELECT uid FROM public.usuarios WHERE rol = 'conductor' AND activo = true ORDER BY uid ASC");

    let bIdx = 0;
    let cIdx = 0;
    const creados: any[] = [];

    for (const pr of progRes.rows) {
      const busId = pr.bus_id || (defaultBuses.rows[bIdx % (defaultBuses.rowCount || 1)]?.id ?? 'BUS-001');
      const condUid = pr.conductor_uid || (defaultConds.rows[cIdx % (defaultConds.rowCount || 1)]?.uid ?? 'driver_uid_001');
      bIdx++;
      cIdx++;

      const insertRes = await client.query(
        `INSERT INTO public.viajes_activos (ruta_id, bus_id, conductor_uid, fecha, hora_salida, estado)
         VALUES ($1, $2, $3, $4::date, $5::time, 'programado')
         ON CONFLICT (ruta_id, bus_id, fecha, hora_salida) DO NOTHING
         RETURNING *`,
        [pr.ruta_id, busId, condUid, fechaTarget, pr.hora_salida]
      );
      if (insertRes.rowCount && insertRes.rowCount > 0) {
        creados.push(insertRes.rows[0]);
      }
    }

    res.json({
      status: 'OK',
      message: `Jornada sincronizada para ${fechaTarget}. ${creados.length} servicio(s) generado(s).`,
      generados: creados.length,
      data: creados
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al generar jornada de viajes', details: err.message });
  } finally {
    client.release();
  }
});

// ─── 7. INCIDENCIAS ───────────────────────────────────────────────────────────
// GET /api/pg/incidencias — vista detallada de incidencias con métricas
router.get('/incidencias', async (req: Request, res: Response) => {
  const { estado, prioridad, tipo, conductor_uid, bus_id } = req.query;
  try {
    const conditions: string[] = [];
    const params: any[] = [];
    if (conductor_uid && String(conductor_uid).trim()) {
      params.push(String(conductor_uid).trim());
      conditions.push(`conductor_uid = $${params.length}`);
    }
    if (bus_id && String(bus_id).trim()) {
      params.push(String(bus_id).trim());
      conditions.push(`bus_id = $${params.length}`);
    }
    if (estado && estado !== 'Todos') {
      let estadoNorm = String(estado).trim().toLowerCase();
      if (estadoNorm === 'pendiente' || estadoNorm === 'abierta') estadoNorm = 'open';
      else if (estadoNorm === 'en atención' || estadoNorm === 'en atencion') estadoNorm = 'in_progress';
      else if (estadoNorm === 'resuelto' || estadoNorm === 'resuelta') estadoNorm = 'resolved';
      params.push(estadoNorm);
      conditions.push(`estado = $${params.length}`);
    }
    if (prioridad && prioridad !== 'Todas') {
      let prioNorm = String(prioridad).trim().toLowerCase();
      if (prioNorm === 'alta') prioNorm = 'high';
      else if (prioNorm === 'media') prioNorm = 'medium';
      else if (prioNorm === 'baja') prioNorm = 'low';
      params.push(prioNorm);
      conditions.push(`prioridad = $${params.length}`);
    }
    if (tipo && tipo !== 'Todos') {
      params.push(tipo);
      conditions.push(`tipo = $${params.length}`);
    }

    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const [result, statsRes] = await Promise.all([
      query(
        `SELECT id, viaje_activo_id, bus_id, bus_placa, nombre_ruta, conductor_uid,
                conductor_nombre, tipo, prioridad, estado, descripcion,
                CAST(latitud AS double precision) AS latitud, CAST(longitud AS double precision) AS longitud,
                CAST(latitud AS double precision) AS lat, CAST(longitud AS double precision) AS lng,
                foto_base64,
                (SELECT i.foto_url FROM public.incidencias i WHERE i.id = vw_incidencias_detalle.id) AS foto_url,
                resuelto_en, creado_en, ruta_id, ruta_nombre
         FROM public.vw_incidencias_detalle${where}
         ORDER BY creado_en DESC`,
        params
      ),
      query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(CASE WHEN estado = 'open' THEN 1 END)::int AS abiertas,
          COUNT(CASE WHEN estado = 'in_progress' THEN 1 END)::int AS en_atencion,
          COUNT(CASE WHEN estado = 'resolved' THEN 1 END)::int AS resueltas
        FROM public.incidencias
      `)
    ]);

    const stats = statsRes.rows[0] || { total: 0, abiertas: 0, en_atencion: 0, resueltas: 0 };

    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db (vw_incidencias_detalle)',
      total: result.rowCount,
      stats,
      data: result.rows
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener incidencias', details: err.message });
  }
});

// POST /api/pg/incidencias — crear incidencia
router.post('/incidencias', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { viaje_activo_id, bus_id, conductor_uid, tipo, prioridad, descripcion, lat, lng, foto_base64 } = req.body;
  if (!bus_id || !conductor_uid || !tipo || !descripcion) {
    res.status(400).json({ error: 'Faltan campos obligatorios: bus_id, conductor_uid, tipo, descripcion' });
    return;
  }
  const latNum = lat !== undefined && lat !== null && lat !== '' ? Number(lat) : null;
  const lngNum = lng !== undefined && lng !== null && lng !== '' ? Number(lng) : null;
  if (latNum !== null && lngNum !== null && !isValidCoordinate(latNum, lngNum)) {
    res.status(400).json({ error: 'Coordenadas geográficas inválidas' });
    return;
  }
  try {
    let prioNorm = String(prioridad || 'medium').toLowerCase();
    if (prioNorm === 'alta') prioNorm = 'high';
    else if (prioNorm === 'baja') prioNorm = 'low';

    const tipoMap: Record<string, string> = {
      'Avería': 'Falla mecánica',
      'Retraso': 'Tráfico',
      'Problema de ruta': 'Desvío de ruta',
      'Problema de pasajero': 'Otro',
    };
    const tipoNorm = tipoMap[String(tipo).trim()] || String(tipo).trim();

    const result = await query(
      `INSERT INTO public.incidencias
         (viaje_activo_id, bus_id, conductor_uid, tipo, prioridad, estado, descripcion, latitud, longitud, foto_base64)
       VALUES ($1,$2,$3,$4,$5,'open',$6,$7,$8,$9)
       RETURNING *`,
      [viaje_activo_id ?? null, bus_id, conductor_uid, tipoNorm, prioNorm, descripcion, latNum, lngNum, foto_base64 || null]
    );
    res.status(201).json({ status: 'OK', message: 'Incidencia registrada en PostgreSQL', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al crear incidencia', details: err.message });
  }
});

// PUT /api/pg/incidencias/:id — actualizar estado / prioridad de incidencia
router.put('/incidencias/:id', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { estado, prioridad, descripcion } = req.body;
  try {
    let estadoNorm = estado ? String(estado).trim().toLowerCase() : undefined;
    if (estadoNorm === 'pendiente' || estadoNorm === 'abierta') estadoNorm = 'open';
    else if (estadoNorm === 'en atención' || estadoNorm === 'en atencion') estadoNorm = 'in_progress';
    else if (estadoNorm === 'resuelto' || estadoNorm === 'resuelta') estadoNorm = 'resolved';

    let prioNorm = prioridad ? String(prioridad).trim().toLowerCase() : undefined;
    if (prioNorm === 'alta') prioNorm = 'high';
    else if (prioNorm === 'media') prioNorm = 'medium';
    else if (prioNorm === 'baja') prioNorm = 'low';

    const setClauses: string[] = [];
    const params: any[] = [id];

    if (estadoNorm) {
      params.push(estadoNorm);
      setClauses.push(`estado = $${params.length}`);
      if (estadoNorm === 'resolved') {
        setClauses.push(`resuelto_en = NOW()`);
      }
    }
    if (prioNorm) {
      params.push(prioNorm);
      setClauses.push(`prioridad = $${params.length}`);
    }
    if (descripcion !== undefined) {
      params.push(descripcion);
      setClauses.push(`descripcion = $${params.length}`);
    }

    if (setClauses.length === 0) {
      res.status(400).json({ error: 'No se enviaron campos para actualizar' });
      return;
    }

    const result = await query(
      `UPDATE public.incidencias SET ${setClauses.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    if (!result.rowCount) {
      res.status(404).json({ error: `Incidencia ${id} no encontrada` });
      return;
    }
    res.json({ status: 'OK', message: `Incidencia #${id} actualizada`, data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar incidencia', details: err.message });
  }
});

// PUT /api/pg/incidencias/:id/resolver
router.put('/incidencias/:id/resolver', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const result = await query(
      `UPDATE public.incidencias SET estado = 'resolved', resuelto_en = NOW()
       WHERE id = $1 RETURNING *`, [id]
    );
    if (!result.rowCount) { res.status(404).json({ error: `Incidencia ${id} no encontrada` }); return; }
    res.json({ status: 'OK', message: `Incidencia ${id} resuelta`, data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al resolver incidencia', details: err.message });
  }
});

// DELETE /api/pg/incidencias/:id
router.delete('/incidencias/:id', verifyToken, requireRole(['administrador', 'conductor']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const result = await query('DELETE FROM public.incidencias WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) {
      res.status(404).json({ error: `Incidencia #${id} no encontrada` });
      return;
    }
    res.json({ status: 'OK', message: `Incidencia #${id} eliminada` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar incidencia', details: err.message });
  }
});

// ─── 8. USUARIOS ──────────────────────────────────────────────────────────────
// GET /api/pg/usuarios
router.get('/usuarios', verifyToken, requireRole(['administrador']), async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT uid, nombre, email, foto_url, rol, ultimo_login, creado_en
       FROM public.usuarios ORDER BY creado_en DESC`
    );
    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener usuarios', details: err.message });
  }
});

// GET /api/pg/usuarios/:uid
router.get('/usuarios/:uid', async (req: Request, res: Response) => {
  const { uid } = req.params;
  try {
    const result = await query(
      `SELECT uid, nombre, email, foto_url, rol, ultimo_login, creado_en
       FROM public.usuarios WHERE uid = $1`, [uid]
    );
    if (!result.rowCount) { res.status(404).json({ error: `Usuario ${uid} no encontrado` }); return; }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener usuario', details: err.message });
  }
});

// POST /api/pg/auth/sync-pasajero — auto-registro/login seguro desde Google Sign-In
router.post('/auth/sync-pasajero', verifyToken, async (req: AuthRequest, res: Response) => {
  const uid = req.user?.uid;
  const email = req.user?.email || req.body?.email;
  const nombre = (req.body?.nombre || email?.split('@')[0] || 'Pasajero').toString();
  const foto_url = req.body?.foto_url || null;

  if (!uid || !email) {
    res.status(400).json({ error: 'Token sin uid o email válido' });
    return;
  }

  try {
    const result = await query(
      `INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol, ultimo_login, creado_en)
       VALUES ($1, $2, $3, $4, 'pasajero', NOW(), NOW())
       ON CONFLICT (uid) DO UPDATE SET
         nombre = EXCLUDED.nombre,
         email = EXCLUDED.email,
         foto_url = COALESCE(EXCLUDED.foto_url, public.usuarios.foto_url),
         ultimo_login = NOW()
       RETURNING uid, nombre, email, foto_url, rol, ultimo_login, creado_en`,
      [uid, nombre, email, foto_url]
    );
    await query(
      `INSERT INTO public.pasajeros (uid, pertenece_institucion, autorizado_transporte)
       VALUES ($1, true, true)
       ON CONFLICT (uid) DO NOTHING`,
      [uid]
    );
    res.status(200).json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al sincronizar usuario', details: err.message });
  }
});

// POST /api/pg/usuarios — crear/sincronizar usuario (upsert)
router.post('/usuarios', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid, nombre, email, foto_url, rol } = req.body;
  if (!uid || !nombre || !email) {
    res.status(400).json({ error: 'Faltan campos: uid, nombre, email' }); return;
  }
  try {
    const result = await query(
      `INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol, ultimo_login, creado_en)
       VALUES ($1,$2,$3,$4,$5,NOW(),NOW())
       ON CONFLICT (uid) DO UPDATE SET
         nombre = EXCLUDED.nombre, email = EXCLUDED.email,
         foto_url = EXCLUDED.foto_url, ultimo_login = NOW()
       RETURNING *`,
      [uid, nombre, email, foto_url ?? null, rol ?? 'pasajero']
    );
    res.status(201).json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al guardar usuario', details: err.message });
  }
});

// ─── 8.1 CONDUCTORES ──────────────────────────────────────────────────────────

// GET /api/pg/conductores — listar todos los conductores con sus buses, rutas y estado real
router.get('/conductores', requireRole(['administrador']), async (_req: Request, res: Response) => {
  try {
    const sql = `
      SELECT
        u.uid,
        u.nombre,
        u.email,
        u.foto_url,
        COALESCE(u.telefono, '') AS telefono,
        COALESCE(c.licencia, 'A-IIIa') AS licencia,
        COALESCE(u.activo, true) AS activo,
        u.ultimo_login,
        u.creado_en,
        COALESCE(c.ruta_id, b.numero_ruta) AS ruta_id,
        COALESCE(r.nombre, b.nombre_ruta) AS ruta_nombre,
        r.zona AS ruta_zona,
        r.turno AS ruta_turno,
        b.id AS bus_id,
        b.patente_o_placa AS bus_placa,
        b.status AS bus_status,
        (SELECT COUNT(*)::int FROM public.viajes_activos va WHERE va.conductor_uid = u.uid) AS total_viajes,
        EXISTS(SELECT 1 FROM public.viajes_activos va WHERE va.conductor_uid = u.uid AND va.estado = 'en_ruta') AS tiene_viaje_activo
      FROM public.usuarios u
      LEFT JOIN public.conductores c ON c.uid = u.uid
      LEFT JOIN LATERAL (
        SELECT id, patente_o_placa, status, numero_ruta, nombre_ruta
        FROM public.buses
        WHERE conductor_uid = u.uid
        ORDER BY (status = 'en_ruta') DESC, id ASC
        LIMIT 1
      ) b ON true
      LEFT JOIN public.rutas r ON r.id = COALESCE(c.ruta_id, b.numero_ruta)
      WHERE u.rol = 'conductor'
      ORDER BY u.nombre ASC;
    `;
    const result = await query(sql);

    const conductores = result.rows.map(row => {
      let estado: 'En servicio' | 'Disponible' | 'No disponible' = 'Disponible';
      if (!row.activo) {
        estado = 'No disponible';
      } else if (row.tiene_viaje_activo || row.bus_status === 'en_ruta') {
        estado = 'En servicio';
      } else if (row.bus_status === 'fuera_de_servicio' || row.bus_status === 'mantenimiento') {
        estado = 'No disponible';
      } else {
        estado = 'Disponible';
      }

      return {
        uid: row.uid,
        id: row.uid,
        nombre: row.nombre,
        email: row.email,
        foto_url: row.foto_url,
        telefono: row.telefono,
        licencia: row.licencia,
        activo: row.activo,
        estado,
        bus_id: row.bus_id || null,
        bus_placa: row.bus_placa || null,
        bus_status: row.bus_status || null,
        ruta_id: row.ruta_id || null,
        ruta_nombre: row.ruta_nombre || null,
        ruta_zona: row.ruta_zona || null,
        ruta_turno: row.ruta_turno || null,
        total_viajes: row.total_viajes || 0,
        tiene_viaje_activo: row.tiene_viaje_activo,
        ultimo_login: row.ultimo_login,
        creado_en: row.creado_en,
      };
    });

    res.json({ status: 'OK', total: conductores.length, data: conductores });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener conductores', details: err.message });
  }
});

// GET /api/pg/conductores/:uid — detalle de conductor con viajes e incidencias
router.get('/conductores/:uid', requireRole(['administrador', 'conductor']), async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  const targetUid = req.user?.role === 'conductor' ? (req.user.uid || uid) : uid;
  try {
    const conductorRes = await query(
      `SELECT
        u.uid,
        u.nombre,
        u.email,
        u.foto_url,
        COALESCE(u.telefono, '') AS telefono,
        COALESCE(c.licencia, 'A-IIIa') AS licencia,
        COALESCE(u.activo, true) AS activo,
        u.ultimo_login,
        u.creado_en,
        COALESCE(c.ruta_id, b.numero_ruta) AS ruta_id,
        COALESCE(r.nombre, b.nombre_ruta) AS ruta_nombre,
        r.zona AS ruta_zona,
        r.turno AS ruta_turno,
        r.hora_salida::text AS ruta_hora_salida,
        b.id AS bus_id,
        b.patente_o_placa AS bus_placa,
        b.status AS bus_status,
        COALESCE(b.capacidad_maxima, 40) AS capacidad_maxima,
        COALESCE(b.aforo_actual, 0) AS aforo_actual
      FROM public.usuarios u
      LEFT JOIN public.conductores c ON c.uid = u.uid
      LEFT JOIN LATERAL (
        SELECT id, patente_o_placa, status, numero_ruta, nombre_ruta, capacidad_maxima, aforo_actual
        FROM public.buses
        WHERE conductor_uid = u.uid
        ORDER BY (status = 'en_ruta') DESC, id ASC
        LIMIT 1
      ) b ON true
      LEFT JOIN public.rutas r ON r.id = COALESCE(c.ruta_id, b.numero_ruta)
      WHERE u.uid = $1 AND u.rol = 'conductor'`,
      [targetUid]
    );

    if (!conductorRes.rowCount) {
      res.status(404).json({ error: `Conductor con identificador "${uid}" no encontrado` });
      return;
    }

    const row = conductorRes.rows[0];

    // Obtener paraderos de la ruta asignada (aunque no tenga viaje activo aún)
    let paraderos: any[] = [];
    if (row.ruta_id) {
      const paraderosRes = await query(
        `SELECT id, ruta_id, codigo, orden, nombre, especificacion,
                CAST(latitud AS double precision) AS lat,
                CAST(longitud AS double precision) AS lng
         FROM public.paraderos
         WHERE ruta_id = $1
         ORDER BY orden ASC`,
        [row.ruta_id]
      );
      paraderos = paraderosRes.rows;
    }

    // Obtener viajes asociados
    const viajesRes = await query(
      `SELECT va.id, va.ruta_id, r.nombre AS ruta_nombre, va.bus_id, b.patente_o_placa AS bus_placa,
              va.fecha::text, va.hora_salida::text, va.estado, va.iniciado_en, va.finalizado_en
       FROM public.viajes_activos va
       LEFT JOIN public.rutas r ON r.id = va.ruta_id
       LEFT JOIN public.buses b ON b.id = va.bus_id
       WHERE va.conductor_uid = $1
       ORDER BY va.fecha DESC, va.hora_salida DESC
       LIMIT 20`,
      [uid]
    );

    // Obtener incidencias asociadas
    const incidenciasRes = await query(
      `SELECT i.id, i.tipo, i.prioridad, i.estado, i.descripcion, i.creado_en, i.resuelto_en, i.bus_id
       FROM public.incidencias i
       WHERE i.conductor_uid = $1
       ORDER BY i.creado_en DESC
       LIMIT 10`,
      [uid]
    );

    let estado: 'En servicio' | 'Disponible' | 'No disponible' = 'Disponible';
    const viajeActivo = viajesRes.rows.find((v: any) => v.estado === 'en_ruta') || null;
    const tieneViajeActivo = Boolean(viajeActivo);
    if (!row.activo) {
      estado = 'No disponible';
    } else if (tieneViajeActivo || row.bus_status === 'en_ruta') {
      estado = 'En servicio';
    } else if (row.bus_status === 'fuera_de_servicio' || row.bus_status === 'mantenimiento') {
      estado = 'No disponible';
    } else {
      estado = 'Disponible';
    }

    res.json({
      status: 'OK',
      data: {
        uid: row.uid,
        id: row.uid,
        nombre: row.nombre,
        email: row.email,
        foto_url: row.foto_url || null,
        telefono: row.telefono,
        licencia: row.licencia,
        activo: row.activo,
        estado,
        bus_id: row.bus_id || null,
        bus_placa: row.bus_placa || null,
        bus_status: row.bus_status || null,
        capacidad_maxima: Number(row.capacidad_maxima) || 40,
        aforo_actual: Number(row.aforo_actual) || 0,
        ruta_id: row.ruta_id || null,
        ruta_nombre: row.ruta_nombre || null,
        ruta_zona: row.ruta_zona || null,
        ruta_turno: row.ruta_turno || null,
        hora_salida: viajeActivo?.hora_salida || row.ruta_hora_salida || null,
        viaje_activo_id: viajeActivo?.id ?? null,
        paraderos,
        viajes: viajesRes.rows,
        total_viajes: viajesRes.rowCount,
        incidencias: incidenciasRes.rows,
        ultimo_login: row.ultimo_login,
        creado_en: row.creado_en,
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener detalle del conductor', details: err.message });
  }
});

// GET /api/pg/conductores/:uid/abordajes-hoy — historial de abordajes del día (se renueva automáticamente cada día a las 00:00)
router.get('/conductores/:uid/abordajes-hoy', verifyToken, requireRole(['administrador', 'conductor']), async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  const targetUid = req.user?.role === 'conductor' ? (req.user.uid || uid) : uid;
  try {
    const result = await query(
      `SELECT
         hv.id,
         hv.viaje_activo_id,
         hv.pasajero_uid,
         hv.abordado_en,
         COALESCE(u.nombre, hv.pasajero_uid) AS nombre,
         COALESCE(p.codigo_institucional, '') AS codigo_institucional,
         COALESCE(p.tipo_institucional, 'estudiante') AS tipo_institucional,
         u.foto_url
       FROM public.historial_viajes hv
       JOIN public.viajes_activos va ON va.id = hv.viaje_activo_id
       LEFT JOIN public.usuarios u ON u.uid = hv.pasajero_uid
       LEFT JOIN public.pasajeros p ON p.uid = hv.pasajero_uid
       WHERE va.conductor_uid = $1
         AND (hv.abordado_en AT TIME ZONE 'America/Lima')::date = (NOW() AT TIME ZONE 'America/Lima')::date
       ORDER BY hv.abordado_en DESC`,
      [targetUid]
    );
    res.json({
      status: 'OK',
      total: result.rowCount,
      data: result.rows,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener abordajes de hoy', details: err.message });
  }
});

// POST /api/pg/conductores — invitar y registrar nuevo conductor con Supabase Auth + PostgreSQL
router.post('/conductores', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { nombre, email, telefono, licencia, ruta_id, bus_id } = req.body;

  if (!nombre || !nombre.trim()) {
    res.status(400).json({ error: 'El nombre del conductor es obligatorio' });
    return;
  }
  if (!email || !email.trim()) {
    res.status(400).json({ error: 'El correo electrónico es obligatorio' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    res.status(400).json({ error: 'El formato del correo electrónico es inválido' });
    return;
  }

  const client = await pool.connect();
  let supabaseUid: string | null = null;
  let emailSent = false;

  try {
    // 1. Validar duplicado por email en PostgreSQL
    const emailCheck = await client.query(
      `SELECT uid FROM public.usuarios WHERE LOWER(email) = $1`,
      [cleanEmail]
    );
    if (emailCheck.rowCount && emailCheck.rowCount > 0) {
      res.status(409).json({ error: `El correo electrónico "${cleanEmail}" ya está registrado en el sistema.` });
      return;
    }

    // 2. Invitar conductor a través de Supabase Auth (el usuario define su propia contraseña mediante email)
    try {
      const redirectUrl = process.env.INVITE_REDIRECT_URL || 'http://localhost:5173/set-password';
      const { data: inviteData, error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(cleanEmail, {
        redirectTo: redirectUrl,
        data: {
          nombre: nombre.trim(),
          rol: 'conductor',
          licencia: (licencia || 'A-IIIa').trim(),
        }
      });

      if (inviteErr) {
        // Si el usuario ya existe en Supabase Auth, recuperar su UID
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
        const existing = listData?.users?.find(u => u.email?.toLowerCase() === cleanEmail);
        if (existing) {
          supabaseUid = existing.id;
        } else {
          // Si la invitación por email arroja error por SMTP no configurado, usamos createUser para asegurar cuenta en Auth
          const { data: createData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
            email: cleanEmail,
            email_confirm: false,
            user_metadata: {
              nombre: nombre.trim(),
              rol: 'conductor',
              licencia: (licencia || 'A-IIIa').trim(),
            }
          });
          if (createErr) throw createErr;
          supabaseUid = createData.user.id;
        }
      } else {
        supabaseUid = inviteData.user.id;
        emailSent = true;
      }
    } catch (authErr: any) {
      res.status(500).json({
        error: 'Error al procesar la identidad del conductor en Supabase Auth',
        details: authErr.message
      });
      return;
    }

    // 3. Validar ruta si fue enviada
    let rutaValida: string | null = null;
    if (ruta_id && ruta_id.trim()) {
      const rutaCheck = await client.query(`SELECT id FROM public.rutas WHERE id = $1`, [ruta_id.trim()]);
      if (!rutaCheck.rowCount) {
        res.status(400).json({ error: `La ruta "${ruta_id}" no existe en el sistema.` });
        return;
      }
      rutaValida = ruta_id.trim();
    }

    // 4. Validar bus si fue enviado
    let busValido: string | null = null;
    if (bus_id && bus_id.trim()) {
      const busCheck = await client.query(`SELECT id, conductor_uid, status FROM public.buses WHERE id = $1`, [bus_id.trim()]);
      if (!busCheck.rowCount) {
        res.status(400).json({ error: `El bus "${bus_id}" no existe.` });
        return;
      }
      const bRow = busCheck.rows[0];
      if (bRow.conductor_uid && bRow.status === 'en_ruta') {
        res.status(400).json({ error: `El bus "${bus_id}" está actualmente en ruta con otro conductor.` });
        return;
      }
      busValido = bus_id.trim();
    }

    await client.query('BEGIN');

    // 5. Insertar conductor en PostgreSQL con el UID de Supabase
    const insertRes = await client.query(
      `INSERT INTO public.usuarios (uid, nombre, email, rol, telefono, activo, creado_en)
       VALUES ($1, $2, $3, 'conductor', $4, true, NOW())
       RETURNING *`,
      [supabaseUid, nombre.trim(), cleanEmail, (telefono || '').trim()]
    );

    // 5.1 Insertar o actualizar registro en la tabla conductores
    await client.query(
      `INSERT INTO public.conductores (uid, licencia, ruta_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (uid) DO UPDATE SET licencia = EXCLUDED.licencia, ruta_id = EXCLUDED.ruta_id`,
      [supabaseUid, (licencia || 'A-IIIa').trim(), rutaValida]
    );

    // 6. Asignar bus si corresponde
    if (busValido) {
      await client.query(
        `UPDATE public.buses SET conductor_uid = $1, conductor_nombre = $2 WHERE id = $3`,
        [supabaseUid, nombre.trim(), busValido]
      );
    }

    await client.query('COMMIT');

    if (supabaseUid && (rutaValida || busValido)) {
      const detalles: string[] = [];
      if (rutaValida) detalles.push(`Ruta: ${rutaValida}`);
      if (busValido) detalles.push(`Bus: ${busValido}`);
      await registrarNotificacionConductor(
        supabaseUid,
        'Asignación inicial de operación',
        `Se configuró tu asignación (${detalles.join(' · ')}).`,
        'asignacion'
      );
    }

    res.status(201).json({
      status: 'OK',
      message: emailSent
        ? `Conductor "${nombre.trim()}" registrado. Se ha enviado una invitación por correo para activar su cuenta.`
        : `Conductor "${nombre.trim()}" registrado en el sistema. Podrá establecer su contraseña vía recuperación o activación.`,
      data: insertRes.rows[0],
      uid: supabaseUid
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al registrar conductor en PostgreSQL', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/conductores/:uid — actualizar datos del conductor
router.put('/conductores/:uid', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  const { nombre, email, telefono, licencia, ruta_id, bus_id, activo } = req.body;

  const client = await pool.connect();
  try {
    // 1. Verificar existencia
    const checkCond = await client.query(`SELECT * FROM public.usuarios WHERE uid = $1 AND rol = 'conductor'`, [uid]);
    if (!checkCond.rowCount) {
      res.status(404).json({ error: `Conductor "${uid}" no encontrado.` });
      return;
    }

    // 2. Verificar duplicado de email si cambió
    if (email && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      const emailCheck = await client.query(
        `SELECT uid FROM public.usuarios WHERE LOWER(email) = $1 AND uid != $2`,
        [cleanEmail, uid]
      );
      if (emailCheck.rowCount && emailCheck.rowCount > 0) {
        res.status(409).json({ error: `El correo "${cleanEmail}" ya está registrado por otro usuario.` });
        return;
      }
    }

    // 3. Verificar si el conductor tiene viaje activo
    const tieneViajeActivo = await client.query(
      `SELECT id, ruta_id, bus_id FROM public.viajes_activos WHERE conductor_uid = $1 AND estado = 'en_ruta'`,
      [uid]
    );

    if (tieneViajeActivo.rowCount && tieneViajeActivo.rowCount > 0) {
      const vActivo = tieneViajeActivo.rows[0];
      if (ruta_id !== undefined && ruta_id !== null && ruta_id !== vActivo.ruta_id) {
        res.status(400).json({ error: 'No se puede cambiar la ruta mientras el conductor tiene un viaje activo en curso.' });
        return;
      }
      if (bus_id !== undefined && bus_id !== null && bus_id !== vActivo.bus_id) {
        res.status(400).json({ error: 'No se puede cambiar el bus mientras el conductor tiene un viaje activo en curso.' });
        return;
      }
    }

    // 4. Validar ruta si fue enviada
    if (ruta_id && ruta_id.trim()) {
      const rCheck = await client.query(`SELECT id FROM public.rutas WHERE id = $1`, [ruta_id.trim()]);
      if (!rCheck.rowCount) {
        res.status(400).json({ error: `La ruta "${ruta_id}" no existe.` });
        return;
      }
    }

    await client.query('BEGIN');

    // Construir actualización de usuarios
    const updates: string[] = [];
    const params: any[] = [];

    if (nombre && nombre.trim()) {
      params.push(nombre.trim());
      updates.push(`nombre = $${params.length}`);
    }
    if (email && email.trim()) {
      params.push(email.trim().toLowerCase());
      updates.push(`email = $${params.length}`);
    }
    if (telefono !== undefined) {
      params.push((telefono || '').trim());
      updates.push(`telefono = $${params.length}`);
    }
    if (activo !== undefined) {
      params.push(Boolean(activo));
      updates.push(`activo = $${params.length}`);
    }

    let updatedConductor = checkCond.rows[0];
    if (updates.length > 0) {
      params.push(uid);
      const resUp = await client.query(
        `UPDATE public.usuarios SET ${updates.join(', ')} WHERE uid = $${params.length} RETURNING *`,
        params
      );
      updatedConductor = resUp.rows[0];
    }

    // Actualizar datos específicos en public.conductores
    if (licencia !== undefined || ruta_id !== undefined) {
      await client.query(
        `INSERT INTO public.conductores (uid, licencia, ruta_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (uid) DO UPDATE SET
           licencia = COALESCE($2, public.conductores.licencia),
           ruta_id = $3`,
        [uid, licencia !== undefined ? (licencia || 'A-IIIa').trim() : null, ruta_id && ruta_id.trim() ? ruta_id.trim() : null]
      );
    }

    // Actualizar nombre en buses si cambió
    if (nombre && nombre.trim()) {
      await client.query(
        `UPDATE public.buses SET conductor_nombre = $1 WHERE conductor_uid = $2`,
        [nombre.trim(), uid]
      );
    }

    // Actualizar asignación de bus si fue especificada
    if (bus_id !== undefined) {
      // 1. Quitar bus anterior
      await client.query(
        `UPDATE public.buses SET conductor_uid = NULL, conductor_nombre = NULL WHERE conductor_uid = $1`,
        [uid]
      );
      // 2. Asignar nuevo bus si no es vacío
      if (bus_id && bus_id.trim()) {
        await client.query(
          `UPDATE public.buses SET conductor_uid = $1, conductor_nombre = $2 WHERE id = $3`,
          [uid, updatedConductor.nombre, bus_id.trim()]
        );
      }
    }

    await client.query('COMMIT');

    if (ruta_id !== undefined || bus_id !== undefined) {
      const cambios: string[] = [];
      if (ruta_id !== undefined) {
        cambios.push(ruta_id && ruta_id.trim() ? `Ruta asignada: ${ruta_id.trim()}` : 'Ruta desasignada');
      }
      if (bus_id !== undefined) {
        cambios.push(bus_id && bus_id.trim() ? `Bus asignado: ${bus_id.trim()}` : 'Bus desasignado');
      }
      await registrarNotificacionConductor(
        uid,
        'Actualización de ruta o unidad',
        `El administrador actualizó tu asignación operativa (${cambios.join(' · ')}).`,
        'cambio'
      );
    }

    // Sincronizar actualización con Supabase Auth
    try {
      await supabaseAdmin.auth.admin.updateUserById(uid, {
        email: email && email.trim() ? email.trim().toLowerCase() : undefined,
        user_metadata: {
          nombre: updatedConductor.nombre,
          rol: 'conductor',
          licencia: updatedConductor.licencia,
          ruta_id: updatedConductor.ruta_id,
          activo: updatedConductor.activo,
        }
      }).catch(() => { });
    } catch (syncErr: any) {
      console.warn('[PUT /conductores] Supabase sync warning:', syncErr.message);
    }

    res.json({ status: 'OK', message: 'Conductor actualizado en PostgreSQL y Supabase', data: updatedConductor });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al actualizar conductor', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/conductores/:uid/foto — subir o actualizar foto de perfil del conductor (Supabase Storage + PostgreSQL)
router.put('/conductores/:uid/foto', verifyToken, requireRole(['administrador', 'conductor']), async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  if (req.user?.role === 'conductor' && req.user.uid !== uid) {
    res.status(403).json({ error: 'Acceso denegado: solo puedes actualizar tu propia foto de perfil' });
    return;
  }

  const { foto_base64, mime_type, foto_url } = req.body || {};
  if (!foto_base64 && !foto_url) {
    res.status(400).json({ error: 'Se requiere foto_base64 o foto_url' });
    return;
  }

  try {
    const userCheck = await query(`SELECT uid, nombre, rol FROM public.usuarios WHERE uid = $1`, [uid]);
    if (!userCheck.rowCount) {
      res.status(404).json({ error: `Usuario "${uid}" no encontrado` });
      return;
    }

    let finalFotoUrl = foto_url ? String(foto_url).trim() : '';

    if (foto_base64 && !finalFotoUrl) {
      const rawBase64 = String(foto_base64).replace(/^data:image\/\w+;base64,/, '');
      const mimeType = typeof mime_type === 'string' && mime_type.startsWith('image/') ? mime_type : 'image/jpeg';
      const ext = mimeType.split('/')[1] === 'png' ? 'png' : 'jpg';
      const buffer = Buffer.from(rawBase64, 'base64');
      const bucketName = 'avatars';
      const filePath = `conductores/${uid}_${Date.now()}.${ext}`;

      try {
        const { data: buckets } = await supabaseAdmin.storage.listBuckets();
        const exists = buckets?.some(b => b.name === bucketName);
        if (!exists) {
          await supabaseAdmin.storage.createBucket(bucketName, { public: true });
        }

        const { error: uploadErr } = await supabaseAdmin.storage
          .from(bucketName)
          .upload(filePath, buffer, { contentType: mimeType, upsert: true });

        if (uploadErr) throw uploadErr;

        const { data: pubData } = supabaseAdmin.storage.from(bucketName).getPublicUrl(filePath);
        finalFotoUrl = pubData.publicUrl;
      } catch (storageErr: any) {
        console.warn('[PUT /conductores/:uid/foto] Storage fallback a data URI:', storageErr?.message || storageErr);
        finalFotoUrl = `data:${mimeType};base64,${rawBase64}`;
      }
    }

    const upd = await query(
      `UPDATE public.usuarios SET foto_url = $1 WHERE uid = $2 RETURNING uid, nombre, email, foto_url`,
      [finalFotoUrl, uid]
    );

    // Sincronizar en Supabase Auth metadata
    try {
      const { data: existingAuth } = await supabaseAdmin.auth.admin.getUserById(uid);
      await supabaseAdmin.auth.admin.updateUserById(uid, {
        user_metadata: {
          ...(existingAuth?.user?.user_metadata || {}),
          foto_url: finalFotoUrl,
        }
      });
    } catch (_) { }

    res.json({
      status: 'OK',
      message: 'Foto de perfil actualizada correctamente',
      foto_url: finalFotoUrl,
      data: upd.rows[0],
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar la foto de perfil', details: err.message });
  }
});

// DELETE /api/pg/conductores/:uid — eliminar o desactivar conductor de forma segura
router.delete('/conductores/:uid', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  const client = await pool.connect();
  try {
    // 1. Verificar existencia
    const condCheck = await client.query(`SELECT * FROM public.usuarios WHERE uid = $1 AND rol = 'conductor'`, [uid]);
    if (!condCheck.rowCount) {
      res.status(404).json({ error: `Conductor "${uid}" no encontrado.` });
      return;
    }

    // 2. Comprobar si tiene viaje activo en curso
    const viajeActivo = await client.query(
      `SELECT id FROM public.viajes_activos WHERE conductor_uid = $1 AND estado = 'en_ruta'`,
      [uid]
    );
    if (viajeActivo.rowCount && viajeActivo.rowCount > 0) {
      res.status(400).json({ error: 'No se puede eliminar o desactivar un conductor con un viaje activo en curso.' });
      return;
    }

    // 3. Comprobar registros históricos (viajes e incidencias)
    const viajesCountRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM public.viajes_activos WHERE conductor_uid = $1`,
      [uid]
    );
    const incidenciasCountRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM public.incidencias WHERE conductor_uid = $1`,
      [uid]
    );
    const totalHistorico = (viajesCountRes.rows[0]?.count || 0) + (incidenciasCountRes.rows[0]?.count || 0);

    await client.query('BEGIN');

    // Desvincular de cualquier bus
    await client.query(
      `UPDATE public.buses SET conductor_uid = NULL, conductor_nombre = NULL WHERE conductor_uid = $1`,
      [uid]
    );

    if (totalHistorico > 0) {
      // Conservar historial: desactivación lógica
      await client.query(
        `UPDATE public.usuarios SET activo = false, ruta_id = NULL WHERE uid = $1`,
        [uid]
      );
      await client.query('COMMIT');

      // Bloquear acceso en Supabase Auth (baja lógica / suspensión)
      try {
        await supabaseAdmin.auth.admin.updateUserById(uid, {
          ban_duration: '876000h'
        }).catch(() => { });
      } catch { }

      res.json({
        status: 'OK',
        action: 'deactivated',
        message: `El conductor tiene ${totalHistorico} registros históricos (viajes/incidencias). Se desactivó lógicamente para preservar la integridad del historial.`
      });
    } else {
      // Sin historial: eliminación física segura
      await client.query(`DELETE FROM public.usuarios WHERE uid = $1 AND rol = 'conductor'`, [uid]);
      await client.query('COMMIT');

      // Eliminar de Supabase Auth
      try {
        await supabaseAdmin.auth.admin.deleteUser(uid).catch(() => { });
      } catch { }

      res.json({
        status: 'OK',
        action: 'deleted',
        message: `Conductor "${condCheck.rows[0].nombre}" eliminado correctamente del sistema.`
      });
    }
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al procesar la eliminación del conductor', details: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/pg/conductores/:uid/asignar-ruta — acción de modal: asignar o cambiar ruta
router.put('/conductores/:uid/asignar-ruta', requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  const { ruta_id } = req.body;

  const client = await pool.connect();
  try {
    // 1. Validar conductor
    const condCheck = await client.query(`SELECT * FROM public.usuarios WHERE uid = $1 AND rol = 'conductor'`, [uid]);
    if (!condCheck.rowCount) {
      res.status(404).json({ error: `Conductor "${uid}" no encontrado.` });
      return;
    }
    const conductor = condCheck.rows[0];

    // 2. Si se asigna una ruta, validar que exista
    let rutaData: any = null;
    if (ruta_id && ruta_id.trim()) {
      const rutaCheck = await client.query(`SELECT id, nombre, zona FROM public.rutas WHERE id = $1`, [ruta_id.trim()]);
      if (!rutaCheck.rowCount) {
        res.status(400).json({ error: `La ruta "${ruta_id}" no existe en el sistema.` });
        return;
      }
      rutaData = rutaCheck.rows[0];
    }

    // 3. Comprobar restricciones de viaje activo
    const viajeActivo = await client.query(
      `SELECT id, ruta_id FROM public.viajes_activos WHERE conductor_uid = $1 AND estado = 'en_ruta'`,
      [uid]
    );
    if (viajeActivo.rowCount && viajeActivo.rowCount > 0) {
      const rutaActualViaje = viajeActivo.rows[0].ruta_id;
      if (rutaData?.id !== rutaActualViaje) {
        res.status(400).json({ error: `No se puede modificar la ruta: el conductor tiene un viaje activo en curso en la ruta ${rutaActualViaje}.` });
        return;
      }
    }

    await client.query('BEGIN');

    const nuevaRutaId = rutaData ? rutaData.id : null;

    // Actualizar ruta en usuarios
    await client.query(`UPDATE public.usuarios SET ruta_id = $1 WHERE uid = $2`, [nuevaRutaId, uid]);

    // Si tiene bus asignado, sincronizar número y nombre de ruta en el bus
    if (nuevaRutaId) {
      await client.query(
        `UPDATE public.buses SET numero_ruta = $1, nombre_ruta = $2 WHERE conductor_uid = $3`,
        [nuevaRutaId, rutaData.nombre, uid]
      );
    } else {
      await client.query(
        `UPDATE public.buses SET numero_ruta = NULL, nombre_ruta = NULL WHERE conductor_uid = $1`,
        [uid]
      );
    }

    await client.query('COMMIT');

    res.json({
      status: 'OK',
      message: nuevaRutaId
        ? `Ruta "${rutaData.nombre}" asignada correctamente al conductor ${conductor.nombre}`
        : `Se desasignó la ruta al conductor ${conductor.nombre}`,
      data: {
        uid,
        ruta_id: nuevaRutaId,
        ruta_nombre: rutaData ? rutaData.nombre : null,
        ruta_zona: rutaData ? rutaData.zona : null,
      }
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error al asignar ruta al conductor', details: err.message });
  } finally {
    client.release();
  }
});

// ─── 8.2 PASAJEROS ────────────────────────────────────────────────────────────


/**
 * Función utilitaria para calcular la fecha final de una suspensión
 * basada en días hábiles (excluyendo sábados y domingos).
 * El primer día cuenta como día hábil. Termina a las 23:59:59 del último día hábil.
 */
function calcularFechaFinHabiles(fechaInicio: Date, diasHabiles: number): Date {
  const cur = new Date(fechaInicio);
  let habilesContados = 0;

  while (habilesContados < diasHabiles) {
    const day = cur.getDay(); // 0 = Domingo, 6 = Sábado
    if (day !== 0 && day !== 6) {
      habilesContados++;
      if (habilesContados === diasHabiles) {
        break;
      }
    }
    cur.setDate(cur.getDate() + 1);
  }
  cur.setHours(23, 59, 59, 999);
  return cur;
}

// POST /api/pg/pasajeros/validar-rostro — validación facial de pasajero con pgvector y registro de abordaje
router.post('/pasajeros/validar-rostro', async (req: Request, res: Response) => {
  const { embedding, viaje_activo_id, bus_id, threshold = 0.60 } = req.body;

  if (!embedding || !Array.isArray(embedding) || embedding.length !== 128) {
    res.status(400).json({ error: 'Se requiere un vector de embedding válido de 128 dimensiones' });
    return;
  }

  try {
    const vecStr = '[' + embedding.map(Number).join(',') + ']';
    // Traer los TOP 3 candidatos para diagnóstico
    const matchRes = await query(`
      SELECT u.uid, u.nombre, u.email, u.foto_url, u.activo,
             COALESCE(p.codigo_institucional, u.codigo, '') AS codigo,
             COALESCE(p.tipo_institucional, 'estudiante') AS tipo,
             COALESCE(p.carrera, u.carrera, 'Estudiante') AS carrera,
             COALESCE(p.ciclo, u.ciclo, '') AS ciclo,
             COALESCE(p.autorizado_transporte, true) AS autorizado_transporte,
             COALESCE(p.pertenece_institucion, true) AS pertenece_institucion,
             1 - (u.biometria_embedding <=> $1::vector) AS similitud
      FROM public.usuarios u
      LEFT JOIN public.pasajeros p ON p.uid = u.uid
      WHERE u.rol = 'pasajero' AND u.biometria_embedding IS NOT NULL
      ORDER BY u.biometria_embedding <=> $1::vector ASC
      LIMIT 3
    `, [vecStr]);

    // Log de diagnóstico detallado con top 3
    console.log('[VALIDAR-ROSTRO] ─── Top candidatos ───');
    matchRes.rows.forEach((r: any, i: number) => {
      console.log(`  ${i + 1}. ${r.nombre.padEnd(30)} | similitud: ${Number(r.similitud).toFixed(5)}`);
    });
    console.log(`  Threshold usado: ${threshold}`);

    const best = matchRes.rows[0];
    const bestScore = best ? Number(best.similitud) : 0;

    if (!best || bestScore < Number(threshold)) {
      res.status(401).json({
        status: 'ERROR',
        message: 'Rostro no reconocido. Acceso denegado.',
        similitud: bestScore,
        mejor_candidato: best?.nombre || null,
        threshold_usado: threshold,
      });
      return;
    }

    const pasajero = best;

    // Verificar si el usuario está inactivo, inhabilitado o tiene sanción vigente
    const sancionRes = await query(`
      SELECT id, tipo_infraccion, motivo, fecha_fin
      FROM public.sanciones_pasajeros
      WHERE pasajero_uid = $1
        AND estado NOT IN ('levantada', 'cumplida')
        AND NOW() >= fecha_inicio
        AND NOW() <= fecha_fin
      ORDER BY fecha_fin DESC
      LIMIT 1
    `, [pasajero.uid]);
    const sancionVigente = sancionRes.rows[0] || null;

    let motivoRechazo: string | null = null;
    if (pasajero.pertenece_institucion === false) {
      motivoRechazo = 'Ya no pertenece a TECSUP';
    } else if (pasajero.activo === false || pasajero.autorizado_transporte === false) {
      motivoRechazo = 'Pasajero inhabilitado para el servicio de transporte';
    } else if (sancionVigente) {
      motivoRechazo = `Sanción activa (${sancionVigente.tipo_infraccion}): ${sancionVigente.motivo}`;
    }

    if (motivoRechazo) {
      res.status(403).json({
        status: 'RECHAZADO',
        motivo: motivoRechazo,
        message: `Acceso denegado (${pasajero.nombre}): ${motivoRechazo}`,
        pasajero_uid: pasajero.uid,
        nombre: pasajero.nombre
      });
      return;
    }

    // Verificar si hay viaje activo para registrar abordaje
    let viajeId = viaje_activo_id ? Number(viaje_activo_id) : null;
    let busIdentificador = bus_id ? String(bus_id) : null;

    if (!viajeId && busIdentificador) {
      // Buscar viaje activo para este bus hoy
      const vActivo = await query(`
        SELECT id FROM public.viajes_activos
        WHERE bus_id = $1 AND fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date
        ORDER BY id DESC LIMIT 1
      `, [busIdentificador]);
      if (vActivo.rowCount) {
        viajeId = vActivo.rows[0].id;
      }
    }

    if (viajeId) {
      // Validar si ya abordó este viaje (duplicado)
      const dupAbordaje = await query(`
        SELECT id FROM public.historial_viajes
        WHERE viaje_activo_id = $1 AND pasajero_uid = $2
        LIMIT 1
      `, [viajeId, pasajero.uid]);

      if (dupAbordaje.rowCount && dupAbordaje.rowCount > 0) {
        res.json({
          duplicate: true,
          status: 'DUPLICADO',
          message: 'Pasajero ya abordó esta unidad en este viaje.',
          pasajero_uid: pasajero.uid,
          nombre: pasajero.nombre,
          foto_url: pasajero.foto_url,
          codigo: pasajero.codigo,
          carrera: pasajero.carrera,
          similitud: pasajero.similitud
        });
        return;
      }

      // Validar aforo si bus_id está presente
      if (busIdentificador) {
        const busCap = await query(`SELECT capacidad_maxima, aforo_actual FROM public.buses WHERE id = $1`, [busIdentificador]);
        if (busCap.rowCount) {
          const capMax = busCap.rows[0].capacidad_maxima || 40;
          const aforo = busCap.rows[0].aforo_actual || 0;
          if (aforo >= capMax) {
            res.status(400).json({
              error: 'Bus lleno. Capacidad máxima alcanzada.',
              message: 'La unidad ha alcanzado su capacidad máxima.',
              capacidad: capMax,
              aforo_actual: aforo
            });
            return;
          }
        }
      }

      // Registrar abordaje en historial_viajes (con columnas correctas)
      try {
        await query(`
          INSERT INTO public.historial_viajes (viaje_activo_id, pasajero_uid, abordado_en)
          VALUES ($1, $2, NOW())
        `, [viajeId, pasajero.uid]);
      } catch (insertErr: any) {
        console.warn('[VALIDAR-ROSTRO] historial_viajes insert fallback:', insertErr.message);
        // Intentar sin bus_id por si la tabla no tiene esa columna
        try {
          await query(`
            INSERT INTO public.historial_viajes (viaje_activo_id, pasajero_uid, abordado_en)
            VALUES ($1, $2, NOW())
            ON CONFLICT DO NOTHING
          `, [viajeId, pasajero.uid]);
        } catch (_) { }
      }

      // Incrementar aforo en buses
      if (busIdentificador) {
        try {
          await query(`
            UPDATE public.buses
            SET aforo_actual = aforo_actual + 1
            WHERE id = $1
          `, [busIdentificador]);
        } catch (aforoErr: any) {
          console.warn('[VALIDAR-ROSTRO] aforo update error:', aforoErr.message);
        }
      }
    } else {
      // Sin viaje activo: igual responder con éxito (el conductor puede no tener viaje iniciado)
      console.log(`[VALIDAR-ROSTRO] Sin viaje activo para bus="${busIdentificador || 'N/A'}". Respondiendo OK sin registrar abordaje.`);
    }

    res.json({
      status: 'OK',
      pasajero_uid: pasajero.uid,
      nombre: pasajero.nombre,
      email: pasajero.email,
      foto_url: pasajero.foto_url,
      codigo: pasajero.codigo,
      carrera: pasajero.carrera,
      ciclo: pasajero.ciclo,
      tipo_institucional: pasajero.tipo,
      similitud: pasajero.similitud
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al validar rostro', details: err.message });
  }
});

// Helper + endpoint para notificaciones en tiempo real al pasajero
async function registrarNotificacionPasajero(
  pasajeroUid: string,
  titulo: string,
  cuerpo: string,
  tipo = 'comunicado'
) {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS public.notificaciones_pasajeros (
        id bigserial PRIMARY KEY,
        pasajero_uid text NOT NULL,
        titulo text NOT NULL,
        cuerpo text NOT NULL,
        tipo text NOT NULL DEFAULT 'comunicado',
        leida boolean NOT NULL DEFAULT false,
        creado_en timestamptz NOT NULL DEFAULT now()
      )
    `);
    await query(
      `INSERT INTO public.notificaciones_pasajeros (pasajero_uid, titulo, cuerpo, tipo)
       VALUES ($1, $2, $3, $4)`,
      [pasajeroUid, titulo, cuerpo, tipo]
    );
  } catch (err: any) {
    console.warn('[NotificacionesPasajero] Error guardando notificación:', err.message);
  }
}

async function registrarNotificacionConductor(
  conductorUid: string,
  titulo: string,
  cuerpo: string,
  tipo = 'asignacion'
) {
  if (!conductorUid) return;
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS public.notificaciones_conductores (
        id bigserial PRIMARY KEY,
        conductor_uid text NOT NULL,
        titulo text NOT NULL,
        cuerpo text NOT NULL,
        tipo text NOT NULL DEFAULT 'asignacion',
        leida boolean NOT NULL DEFAULT false,
        creado_en timestamptz NOT NULL DEFAULT now()
      )
    `);
    await query(
      `INSERT INTO public.notificaciones_conductores (conductor_uid, titulo, cuerpo, tipo)
       VALUES ($1, $2, $3, $4)`,
      [conductorUid, titulo, cuerpo, tipo]
    );
  } catch (err: any) {
    console.warn('[NotificacionesConductor] Error guardando notificación:', err.message);
  }
}

// GET /api/pg/pasajeros/notificaciones?uid=...&email=...
router.get('/pasajeros/notificaciones', async (req: Request, res: Response) => {
  const uidParam = String(req.query.uid || '').trim();
  const emailParam = String(req.query.email || '').trim().toLowerCase();
  if (!uidParam && !emailParam) {
    res.json({ status: 'OK', data: [] });
    return;
  }

  try {
    await query(`
      CREATE TABLE IF NOT EXISTS public.notificaciones_pasajeros (
        id bigserial PRIMARY KEY,
        pasajero_uid text NOT NULL,
        titulo text NOT NULL,
        cuerpo text NOT NULL,
        tipo text NOT NULL DEFAULT 'comunicado',
        leida boolean NOT NULL DEFAULT false,
        creado_en timestamptz NOT NULL DEFAULT now()
      )
    `);

    let targetUid = uidParam;
    if (emailParam) {
      const uRes = await query(
        `SELECT uid FROM public.usuarios WHERE uid = $1 OR LOWER(email) = $2 LIMIT 1`,
        [uidParam, emailParam]
      );
      if (uRes.rowCount && uRes.rows[0].uid) {
        targetUid = uRes.rows[0].uid;
      }
    }

    const notifsRes = await query(
      `SELECT id, pasajero_uid, titulo, cuerpo, tipo, leida, creado_en::text
       FROM public.notificaciones_pasajeros
       WHERE pasajero_uid = $1
       ORDER BY creado_en DESC
       LIMIT 25`,
      [targetUid]
    );

    res.json({ status: 'OK', data: notifsRes.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener notificaciones del pasajero', details: err.message });
  }
});

let autoEnrolInProgress = false;
let lastAutoEnrolAt = 0;

async function autoEnrolarFotosFaltantes() {
  const now = Date.now();
  if (autoEnrolInProgress || now - lastAutoEnrolAt < 30000) return;
  autoEnrolInProgress = true;
  lastAutoEnrolAt = now;
  try {
    const pendientes = await query(`
      SELECT u.uid, u.foto_url
      FROM public.usuarios u
      LEFT JOIN public.biometria_facial bf
        ON bf.pasajero_uid = u.uid AND bf.activo = true AND bf.dimension = 128
      WHERE u.rol = 'pasajero'
        AND u.foto_url IS NOT NULL
        AND TRIM(u.foto_url) <> ''
        AND bf.pasajero_uid IS NULL
      LIMIT 20
    `);
    for (const row of pendientes.rows) {
      try {
        const emb = await extractEmbeddingWithPython(String(row.foto_url));
        if (emb && emb.length === 128) {
          const vecStr = '[' + emb.join(',') + ']';
          await query(`UPDATE public.usuarios SET biometria_embedding = $1::vector WHERE uid = $2`, [vecStr, row.uid]);
          await query(`
            INSERT INTO public.biometria_facial (pasajero_uid, embedding, dimension, modelo, activo, actualizado_en)
            VALUES ($1, $2, 128, 'mobilefacenet', true, NOW())
            ON CONFLICT (pasajero_uid) DO UPDATE
            SET embedding = EXCLUDED.embedding, dimension = 128, modelo = 'mobilefacenet', activo = true, actualizado_en = NOW()
          `, [row.uid, emb]);
          console.log(`[AutoEnrol] Biometría enrolada automáticamente desde foto_url para ${row.uid}`);
        }
      } catch (innerErr: any) {
        console.warn(`[AutoEnrol] No se pudo procesar foto de ${row.uid}:`, innerErr?.message || innerErr);
      }
    }
  } catch (err: any) {
    console.warn('[AutoEnrol] Error buscando fotos pendientes:', err?.message || err);
  } finally {
    autoEnrolInProgress = false;
  }
}

setTimeout(() => { autoEnrolarFotosFaltantes(); }, 4000);

// GET /api/pg/pasajeros — listar padrón de pasajeros con ruta, métricas, estado institucional y suspensión
router.get('/pasajeros', async (req: Request, res: Response) => {
  autoEnrolarFotosFaltantes();
  const { tipo_institucional, estado_institucional, acceso_transporte, search } = req.query;
  try {
    await query(`
      UPDATE public.sanciones_pasajeros
      SET estado = 'cumplida'
      WHERE estado IN ('vigente', 'programada') AND NOW() > fecha_fin
    `);

    const conditions: string[] = [];
    const params: any[] = [];

    if (tipo_institucional && tipo_institucional !== 'Todos') {
      params.push(tipo_institucional);
      conditions.push(`v.tipo_institucional = $` + params.length);
    }
    if (estado_institucional && estado_institucional !== 'Todos') {
      params.push(String(estado_institucional).toLowerCase());
      conditions.push(`v.estado_institucional = $` + params.length);
    }
    if (search && String(search).trim() !== '') {
      params.push(`%` + String(search).trim() + `%`);
      const p = `$` + params.length;
      conditions.push(`(v.nombre ILIKE ` + p + ` OR v.email ILIKE ` + p + ` OR COALESCE(v.codigo_institucional, '') ILIKE ` + p + `)`);
    }

    const where = conditions.length > 0 ? `WHERE ` + conditions.join(' AND ') : '';
    const sql = `
      SELECT
        v.uid,
        v.nombre,
        v.email,
        v.foto_url,
        COALESCE(v.codigo_institucional, '') AS codigo_institucional,
        COALESCE(v.tipo_institucional, 'estudiante') AS tipo_institucional,
        p.pertenece_institucion,
        p.autorizado_transporte,
        COALESCE(v.telefono, '') AS telefono,
        v.cuenta_activa AS activo,
        v.sincronizado_en,
        v.creado_en,
        v.estado_institucional,
        v.acceso_transporte,
        v.motivo_acceso,
        v.restriccion_inicio,
        v.restriccion_fin,
        (SELECT COUNT(*)::int FROM public.historial_viajes hv WHERE hv.pasajero_uid = v.uid) AS total_viajes,
        (SELECT hv.abordado_en FROM public.historial_viajes hv WHERE hv.pasajero_uid = v.uid ORDER BY hv.abordado_en DESC LIMIT 1) AS ultimo_viaje,
        (
          SELECT json_build_object(
            'id', sp.id,
            'tipo_infraccion', sp.tipo_infraccion,
            'motivo', sp.motivo,
            'fecha_inicio', sp.fecha_inicio,
            'fecha_fin', sp.fecha_fin,
            'dias_habiles', sp.dias_habiles,
            'estado', sp.estado,
            'admin_nombre', sp.admin_nombre
          )
          FROM public.sanciones_pasajeros sp
          WHERE sp.pasajero_uid = v.uid
            AND sp.estado IN ('vigente', 'programada')
            AND NOW() <= sp.fecha_fin
          ORDER BY sp.fecha_fin DESC
          LIMIT 1
        ) AS suspension_activa,
        (SELECT COUNT(*)::int FROM public.sanciones_pasajeros sp WHERE sp.pasajero_uid = v.uid) AS total_sanciones
      FROM public.vw_pasajeros v
      JOIN public.pasajeros p ON p.uid = v.uid
      ` + where + `
      ORDER BY v.nombre ASC
    `;

    const [result, statsRes, syncRes] = await Promise.all([
      query(sql, params),
      query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(CASE WHEN acceso_transporte = 'habilitado' THEN 1 END)::int AS habilitados,
          COUNT(CASE WHEN acceso_transporte = 'restringido' THEN 1 END)::int AS restringidos,
          COUNT(CASE WHEN acceso_transporte = 'inhabilitado' THEN 1 END)::int AS inhabilitados
        FROM public.vw_pasajeros
      `),
      query(`
        SELECT id, iniciado_en, finalizado_en, estado, total_sincronizados, total_errores, detalle_error
        FROM public.sincronizaciones_institucionales
        ORDER BY iniciado_en DESC
        LIMIT 1
      `)
    ]);

    let rows = result.rows;
    if (acceso_transporte && acceso_transporte !== 'Todos') {
      rows = rows.filter((r: any) => r.acceso_transporte?.toLowerCase() === String(acceso_transporte).toLowerCase());
    }

    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db',
      total: rows.length,
      stats: statsRes.rows[0] || { total: 0, habilitados: 0, restringidos: 0, inhabilitados: 0 },
      sincronizacion: syncRes.rows[0] || null,
      data: rows
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener pasajeros', details: err.message });
  }
});


// GET /api/pg/pasajeros/:uid/detalle — detalle completo del integrante
router.get('/pasajeros/:uid/detalle', async (req: Request, res: Response) => {
  const { uid } = req.params;
  try {
    const pRes = await query(`
      SELECT
        v.uid, v.nombre, v.email, v.telefono, v.foto_url,
        COALESCE(v.codigo_institucional, '') AS codigo_institucional,
        COALESCE(v.tipo_institucional, 'estudiante') AS tipo_institucional,
        p.pertenece_institucion,
        p.autorizado_transporte,
        v.cuenta_activa AS activo,
        v.sincronizado_en,
        v.creado_en,
        v.estado_institucional,
        v.acceso_transporte,
        v.motivo_acceso,
        v.restriccion_inicio,
        v.restriccion_fin,
        v.sancion_vigente_id
      FROM public.vw_pasajeros v
      JOIN public.pasajeros p ON p.uid = v.uid
      WHERE v.uid = $1
    `, [uid]);

    if (!pRes.rowCount) {
      res.status(404).json({ error: `Integrante con UID "${uid}" no encontrado` });
      return;
    }
    const user = pRes.rows[0];

    const sancionVigenteRes = await query(`
      SELECT id, tipo_infraccion, motivo, fecha_inicio, fecha_fin, dias_habiles, estado, admin_nombre
      FROM public.sanciones_pasajeros
      WHERE pasajero_uid = $1
        AND estado NOT IN ('levantada', 'cumplida')
        AND NOW() >= fecha_inicio
        AND NOW() <= fecha_fin
      ORDER BY fecha_fin DESC
      LIMIT 1
    `, [uid]);
    const sancionVigente = sancionVigenteRes.rows[0] || null;

    let motivoAcceso = user.motivo_acceso;
    let restriccionInicio = user.restriccion_inicio;
    let restriccionFin = user.restriccion_fin;

    if (!user.pertenece_institucion) {
      motivoAcceso = 'Ya no pertenece a TECSUP';
    } else if (!user.autorizado_transporte) {
      motivoAcceso = 'Sin autorización institucional de transporte';
    } else if (sancionVigente) {
      motivoAcceso = sancionVigente.motivo;
      restriccionInicio = sancionVigente.fecha_inicio;
      restriccionFin = sancionVigente.fecha_fin;
    }

    const abordajesRes = await query(`
      SELECT
        va.id AS viaje_id,
        va.fecha::text,
        r.nombre AS ruta_nombre,
        b.patente_o_placa AS unidad_abordada,
        hv.abordado_en::text AS hora_abordaje,
        'validado' AS resultado_validacion,
        'abordo' AS estado_abordaje,
        NULL AS motivo_rechazo
      FROM public.historial_viajes hv
      JOIN public.viajes_activos va ON va.id = hv.viaje_activo_id
      LEFT JOIN public.rutas r ON r.id = va.ruta_id
      LEFT JOIN public.buses b ON b.id = va.bus_id
      WHERE hv.pasajero_uid = $1

      UNION ALL

      SELECT
        va.id AS viaje_id,
        va.fecha::text,
        r.nombre AS ruta_nombre,
        NULL AS unidad_abordada,
        ar.creado_en::text AS hora_abordaje,
        'rechazado' AS resultado_validacion,
        'no_abordo' AS estado_abordaje,
        ar.motivo AS motivo_rechazo
      FROM public.abordajes_rechazados ar
      LEFT JOIN public.viajes_activos va ON va.id = ar.viaje_activo_id
      LEFT JOIN public.rutas r ON r.id = va.ruta_id
      WHERE ar.pasajero_uid = $1

      ORDER BY hora_abordaje DESC
      LIMIT 50
    `, [uid]);

    const [incidenciasRes, sancionesRes] = await Promise.all([
      query(`
        SELECT i.id, i.tipo, i.prioridad, i.estado, i.descripcion, i.creado_en::text, i.resuelto_en::text,
               b.patente_o_placa AS bus_placa, r.nombre AS ruta_nombre
        FROM public.incidencias i
        LEFT JOIN public.buses b ON b.id = i.bus_id
        LEFT JOIN public.viajes_activos va ON va.id = i.viaje_activo_id
        LEFT JOIN public.rutas r ON r.id = va.ruta_id
        WHERE i.pasajero_uid = $1
        ORDER BY i.creado_en DESC
      `, [uid]),
      query(`
        SELECT sp.id, sp.tipo_infraccion, sp.motivo, sp.fecha_inicio::text, sp.dias_habiles, sp.fecha_fin::text,
               sp.estado, sp.admin_nombre, sp.motivo_levantamiento, sp.levantado_por, sp.levantado_en::text, sp.creado_en::text
        FROM public.sanciones_pasajeros sp
        WHERE sp.pasajero_uid = $1
        ORDER BY sp.creado_en DESC
      `, [uid])
    ]);

    res.json({
      status: 'OK',
      data: {
        info_institucional: {
          uid: user.uid,
          nombre: user.nombre,
          codigo_institucional: user.codigo_institucional,
          tipo_institucional: user.tipo_institucional,
          email: user.email,
          telefono: user.telefono,
          foto_url: user.foto_url,
          estado_institucional: user.estado_institucional,
          pertenece_institucion: user.pertenece_institucion,
          autorizado_transporte: user.autorizado_transporte,
          sincronizado_en: user.sincronizado_en,
          creado_en: user.creado_en
        },
        acceso_transporte: {
          estado: user.acceso_transporte,
          motivo: motivoAcceso,
          restriccion_inicio: restriccionInicio,
          restriccion_fin: restriccionFin,
          sancion_vigente: sancionVigente
        },
        historial_abordajes: abordajesRes.rows,
        historial_incidencias_sanciones: {
          incidencias: incidenciasRes.rows,
          sanciones: sancionesRes.rows
        }
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener detalle del integrante', details: err.message });
  }
});

router.post('/pasajeros', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const {
    uid,
    nombre,
    email,
    telefono,
    ruta_id,
    codigo_institucional,
    tipo_institucional,
    carrera,
    ciclo,
    foto_base64
  } = req.body;
  if (!nombre || !email) {
    res.status(400).json({ error: 'Nombre y correo son obligatorios' });
    return;
  }
  const emailNorm = String(email).trim().toLowerCase();
  const pasajeroUid = uid && String(uid).trim() ? String(uid).trim() : `pasajero_${Date.now()}`;
  const codigo = codigo_institucional && String(codigo_institucional).trim()
    ? String(codigo_institucional).trim()
    : `TEC-${Math.floor(100000 + Math.random() * 900000)}`;

  const tipo = ['estudiante', 'docente', 'administrativo'].includes(tipo_institucional)
    ? tipo_institucional
    : 'estudiante';

  try {
    const dupEmail = await query(`SELECT uid FROM public.usuarios WHERE LOWER(email) = $1`, [emailNorm]);
    if (dupEmail.rowCount && dupEmail.rowCount > 0) {
      res.status(409).json({ error: `El correo "${emailNorm}" ya está registrado en el sistema.` });
      return;
    }
    const dupUid = await query(`SELECT uid FROM public.usuarios WHERE uid = $1`, [pasajeroUid]);
    if (dupUid.rowCount && dupUid.rowCount > 0) {
      res.status(409).json({ error: `El identificador "${pasajeroUid}" ya existe.` });
      return;
    }

    let finalFotoUrl: string | null = null;
    let embeddingGenerado: number[] | null = null;

    if (foto_base64) {
      try {
        const rawBase64 = String(foto_base64).replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(rawBase64, 'base64');
        const bucketName = 'fotos_pasajeros';
        const filePath = `pasajeros/${pasajeroUid}_${Date.now()}.jpg`;

        const { data: buckets } = await supabaseAdmin.storage.listBuckets();
        const exists = buckets?.some(b => b.name === bucketName);
        if (!exists) {
          await supabaseAdmin.storage.createBucket(bucketName, { public: true });
        }

        const { error: uploadErr } = await supabaseAdmin.storage
          .from(bucketName)
          .upload(filePath, buffer, { contentType: 'image/jpeg', upsert: true });

        if (!uploadErr) {
          const { data: pubData } = supabaseAdmin.storage.from(bucketName).getPublicUrl(filePath);
          finalFotoUrl = pubData.publicUrl;
        }

        embeddingGenerado = await extractEmbeddingWithPython(foto_base64);
      } catch (errFoto: any) {
        console.warn('[POST /pasajeros] Error procesando foto o embedding:', errFoto?.message || errFoto);
      }
    }

    const ins = await query(
      `INSERT INTO public.usuarios (
         uid, nombre, email, telefono, ruta_id, rol, activo,
         codigo, carrera, ciclo, foto_url, biometria_embedding, creado_en
       )
       VALUES ($1, $2, $3, $4, $5, 'pasajero', true, $6, $7, $8, $9, $10, NOW())
       RETURNING *`,
      [
        pasajeroUid,
        String(nombre).trim(),
        emailNorm,
        telefono || null,
        ruta_id || null,
        codigo,
        carrera || null,
        ciclo || null,
        finalFotoUrl,
        embeddingGenerado && embeddingGenerado.length === 128 ? '[' + embeddingGenerado.join(',') + ']' : null
      ]
    );

    await query(
      `INSERT INTO public.pasajeros (
         uid, codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte,
         carrera, ciclo, ruta_id, sincronizado_en
       )
       VALUES ($1, $2, $3, true, true, $4, $5, $6, NOW())
       ON CONFLICT (uid) DO UPDATE SET
         codigo_institucional = EXCLUDED.codigo_institucional,
         tipo_institucional = EXCLUDED.tipo_institucional,
         carrera = EXCLUDED.carrera,
         ciclo = EXCLUDED.ciclo,
         ruta_id = EXCLUDED.ruta_id,
         pertenece_institucion = true,
         autorizado_transporte = true`,
      [pasajeroUid, codigo, tipo, carrera || null, ciclo || null, ruta_id || null]
    );

    if (embeddingGenerado && embeddingGenerado.length === 128) {
      await query(`
        INSERT INTO public.biometria_facial (pasajero_uid, embedding, dimension, modelo, activo, actualizado_en)
        VALUES ($1, $2, 128, 'mobilefacenet', true, NOW())
        ON CONFLICT (pasajero_uid) DO UPDATE
        SET embedding = EXCLUDED.embedding, dimension = 128, modelo = 'mobilefacenet', activo = true, actualizado_en = NOW()
      `, [pasajeroUid, embeddingGenerado]);
    }

    res.status(201).json({
      status: 'OK',
      message: `Pasajero "${nombre}" registrado con éxito en PostgreSQL`,
      data: {
        ...ins.rows[0],
        codigo_institucional: codigo,
        tipo_institucional: tipo,
        carrera: carrera || null,
        ciclo: ciclo || null,
        tiene_biometria: embeddingGenerado !== null
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al registrar pasajero', details: err.message });
  }
});

// PUT /api/pg/pasajeros/:uid — actualizar datos del padrón institucional
router.put('/pasajeros/:uid', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  const {
    nombre, email, telefono, ruta_id, activo,
    codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte,
    carrera, ciclo
  } = req.body;

  try {
    const userCheck = await query(`SELECT * FROM public.usuarios WHERE uid = $1 AND rol = 'pasajero'`, [uid]);
    if (!userCheck.rowCount) {
      res.status(404).json({ error: `Pasajero "${uid}" no encontrado` });
      return;
    }

    const setClauses: string[] = [];
    const params: any[] = [uid];

    if (nombre !== undefined) {
      params.push(String(nombre).trim());
      setClauses.push(`nombre = $${params.length}`);
    }
    if (email !== undefined) {
      const emailNorm = String(email).trim().toLowerCase();
      const dup = await query(`SELECT uid FROM public.usuarios WHERE LOWER(email) = $1 AND uid <> $2`, [emailNorm, uid]);
      if (dup.rowCount && dup.rowCount > 0) {
        res.status(409).json({ error: `El correo "${emailNorm}" ya está registrado por otro usuario.` });
        return;
      }
      params.push(emailNorm);
      setClauses.push(`email = $${params.length}`);
    }
    if (telefono !== undefined) {
      params.push(telefono);
      setClauses.push(`telefono = $${params.length}`);
    }
    if (ruta_id !== undefined) {
      params.push(ruta_id || null);
      setClauses.push(`ruta_id = $${params.length}`);
    }
    if (activo !== undefined) {
      params.push(Boolean(activo));
      setClauses.push(`activo = $${params.length}`);
    }
    if (codigo_institucional !== undefined) {
      params.push(String(codigo_institucional).trim());
      setClauses.push(`codigo = $${params.length}`);
    }
    if (carrera !== undefined) {
      params.push(String(carrera).trim());
      setClauses.push(`carrera = $${params.length}`);
    }
    if (ciclo !== undefined) {
      params.push(String(ciclo).trim());
      setClauses.push(`ciclo = $${params.length}`);
    }

    let resultUser = userCheck.rows[0];
    if (setClauses.length > 0) {
      const result = await query(
        `UPDATE public.usuarios SET ${setClauses.join(', ')} WHERE uid = $1 RETURNING *`,
        params
      );
      resultUser = result.rows[0];
    }

    // Actualizar también en public.pasajeros
    const pSetClauses: string[] = [];
    const pParams: any[] = [uid];
    if (codigo_institucional !== undefined) {
      pParams.push(String(codigo_institucional).trim());
      pSetClauses.push(`codigo_institucional = $${pParams.length}`);
    }
    if (tipo_institucional !== undefined) {
      pParams.push(String(tipo_institucional).trim().toLowerCase());
      pSetClauses.push(`tipo_institucional = $${pParams.length}`);
    }
    if (pertenece_institucion !== undefined) {
      pParams.push(Boolean(pertenece_institucion));
      pSetClauses.push(`pertenece_institucion = $${pParams.length}`);
    }
    if (autorizado_transporte !== undefined) {
      pParams.push(Boolean(autorizado_transporte));
      pSetClauses.push(`autorizado_transporte = $${pParams.length}`);
    }
    if (ruta_id !== undefined) {
      pParams.push(ruta_id || null);
      pSetClauses.push(`ruta_id = $${pParams.length}`);
    }
    if (carrera !== undefined) {
      pParams.push(String(carrera).trim());
      pSetClauses.push(`carrera = $${pParams.length}`);
    }
    if (ciclo !== undefined) {
      pParams.push(String(ciclo).trim());
      pSetClauses.push(`ciclo = $${pParams.length}`);
    }

    if (pSetClauses.length > 0) {
      await query(
        `UPDATE public.pasajeros SET ${pSetClauses.join(', ')} WHERE uid = $1`,
        pParams
      );
    }

    if (activo !== undefined || autorizado_transporte !== undefined) {
      const habilitado = (activo !== undefined ? Boolean(activo) : true) &&
        (autorizado_transporte !== undefined ? Boolean(autorizado_transporte) : true);
      await registrarNotificacionPasajero(
        uid,
        habilitado ? 'Acceso al transporte habilitado' : 'Acceso al transporte inhabilitado',
        habilitado
          ? 'Tu cuenta y acceso al servicio de transporte TecBus han sido habilitados.'
          : 'Tu acceso al servicio de transporte TecBus ha sido inhabilitado por el administrador.',
        'comunicado'
      );
    }

    res.json({
      status: 'OK',
      message: `Pasajero actualizado correctamente`,
      data: resultUser
    });
  } catch (err: any) {
    console.error('[PUT /pasajeros/:uid] Error:', err.message);
    res.status(500).json({ error: `Error al actualizar pasajero: ${err.message}` });
  }
});

// PUT /api/pg/pasajeros/:uid/foto — subir foto de pasajero a Supabase Storage y guardar URL
router.put('/pasajeros/:uid/foto', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  const { foto_base64, mime_type, foto_url } = req.body || {};

  if (!foto_base64 && !foto_url) {
    res.status(400).json({ error: 'Se requiere foto_base64 o foto_url' });
    return;
  }

  try {
    const userCheck = await query(`SELECT uid, nombre, rol FROM public.usuarios WHERE uid = $1`, [uid]);
    if (!userCheck.rowCount) {
      res.status(404).json({ error: `Usuario "${uid}" no encontrado` });
      return;
    }

    let finalFotoUrl = foto_url ? String(foto_url).trim() : '';

    if (foto_base64 && !finalFotoUrl) {
      const rawBase64 = String(foto_base64).replace(/^data:image\/\w+;base64,/, '');
      const mimeType = typeof mime_type === 'string' && mime_type.startsWith('image/') ? mime_type : 'image/jpeg';
      const ext = mimeType.split('/')[1] === 'png' ? 'png' : 'jpg';
      const buffer = Buffer.from(rawBase64, 'base64');
      const bucketName = 'fotos_pasajeros';
      const filePath = `pasajeros/${uid}_${Date.now()}.${ext}`;

      try {
        const { data: buckets } = await supabaseAdmin.storage.listBuckets();
        const exists = buckets?.some(b => b.name === bucketName);
        if (!exists) {
          await supabaseAdmin.storage.createBucket(bucketName, { public: true });
        }

        const { error: uploadErr } = await supabaseAdmin.storage
          .from(bucketName)
          .upload(filePath, buffer, { contentType: mimeType, upsert: true });

        if (uploadErr) {
          // Intento de fallback en bucket 'avatars'
          const { error: fallbackErr } = await supabaseAdmin.storage
            .from('avatars')
            .upload(filePath, buffer, { contentType: mimeType, upsert: true });
          if (fallbackErr) throw uploadErr;
          const { data: pubData } = supabaseAdmin.storage.from('avatars').getPublicUrl(filePath);
          finalFotoUrl = pubData.publicUrl;
        } else {
          const { data: pubData } = supabaseAdmin.storage.from(bucketName).getPublicUrl(filePath);
          finalFotoUrl = pubData.publicUrl;
        }
      } catch (storageErr: any) {
        console.warn('[PUT /pasajeros/:uid/foto] Storage fallback a data URI:', storageErr?.message || storageErr);
        finalFotoUrl = `data:${mimeType};base64,${rawBase64}`;
      }
    }

    const upd = await query(
      `UPDATE public.usuarios SET foto_url = $1 WHERE uid = $2 RETURNING uid, nombre, email, foto_url`,
      [finalFotoUrl, uid]
    );

    // Extraer y enrolar automáticamente el vector biométrico real con MobileFaceNet (Python)
    let embeddingGenerado: number[] | null = null;
    if (foto_base64) {
      try {
        embeddingGenerado = await extractEmbeddingWithPython(foto_base64);
        if (embeddingGenerado && embeddingGenerado.length === 128) {
          const vecStr = '[' + embeddingGenerado.join(',') + ']';
          await query(`UPDATE public.usuarios SET biometria_embedding = $1::vector WHERE uid = $2`, [vecStr, uid]);
          await query(`
            INSERT INTO public.biometria_facial (pasajero_uid, embedding, dimension, modelo, activo, actualizado_en)
            VALUES ($1, $2, 128, 'mobilefacenet', true, NOW())
            ON CONFLICT (pasajero_uid) DO UPDATE
            SET embedding = EXCLUDED.embedding, dimension = 128, modelo = 'mobilefacenet', activo = true, actualizado_en = NOW()
          `, [uid, embeddingGenerado]);
          console.log(`[PUT /pasajeros/:uid/foto] Embedding real MobileFaceNet extraído y guardado para ${uid}`);
        }
      } catch (embErr) {
        console.warn('[PUT /pasajeros/:uid/foto] Error extrayendo embedding facial:', embErr);
      }
    }

    res.json({
      status: 'OK',
      message: 'Foto de pasajero y biometría MobileFaceNet actualizadas correctamente',
      data: upd.rows[0],
      foto_url: finalFotoUrl,
      tiene_biometria: embeddingGenerado !== null
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar foto del pasajero', details: err.message });
  }
});

// PUT /api/pg/pasajeros/:uid/biometria — guardar o enrolar embedding biométrico (pgvector + biometria_facial)
router.put('/pasajeros/:uid/biometria', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  let { embedding, foto_base64, modelo = 'mobilefacenet' } = req.body;

  // Si se envió foto_base64, extraer vector real con Python MobileFaceNet
  if ((!embedding || !Array.isArray(embedding) || embedding.length !== 128) && foto_base64) {
    embedding = await extractEmbeddingWithPython(foto_base64);
  }

  if (!embedding || !Array.isArray(embedding) || embedding.length !== 128) {
    res.status(400).json({ error: 'No se pudo extraer o no se proporcionó un vector embedding válido de 128 dimensiones' });
    return;
  }

  try {
    const userCheck = await query(`SELECT uid, nombre FROM public.usuarios WHERE uid = $1`, [uid]);
    if (!userCheck.rowCount) {
      res.status(404).json({ error: `Pasajero "${uid}" no encontrado` });
      return;
    }

    const vecStr = '[' + embedding.map(Number).join(',') + ']';

    // 1. Guardar vector en public.usuarios (para pgvector cos_sim)
    await query(`UPDATE public.usuarios SET biometria_embedding = $1::vector WHERE uid = $2`, [vecStr, uid]);

    // 2. Guardar o actualizar en public.biometria_facial para retrocompatibilidad
    await query(`
      INSERT INTO public.biometria_facial (pasajero_uid, embedding, dimension, modelo, activo, actualizado_en)
      VALUES ($1, $2, 128, $3, true, NOW())
      ON CONFLICT (pasajero_uid) DO UPDATE
      SET embedding = EXCLUDED.embedding,
          dimension = 128,
          modelo = EXCLUDED.modelo,
          activo = true,
          actualizado_en = NOW()
    `, [uid, embedding, modelo]);

    res.json({
      status: 'OK',
      message: 'Biometría facial enrolada exitosamente en PostgreSQL',
      uid
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al guardar biometría facial', details: err.message });
  }
});

// POST /api/pg/pasajeros/:uid/suspender — registrar suspensión temporal del beneficio de transporte
router.post('/pasajeros/:uid/suspender', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid } = req.params;
  const {
    tipo_infraccion,
    motivo,
    dias_habiles,
    fecha_inicio,
    admin_uid,
    admin_nombre
  } = req.body;

  if (!tipo_infraccion || !motivo) {
    res.status(400).json({ error: 'El tipo de infracción y el motivo justificativo son obligatorios.' });
    return;
  }
  const dias = parseInt(dias_habiles, 10);
  if (!dias || dias <= 0) {
    res.status(400).json({ error: 'La duración debe ser al menos de 1 día hábil.' });
    return;
  }

  const fInicio = fecha_inicio ? new Date(fecha_inicio) : new Date();
  if (isNaN(fInicio.getTime())) {
    res.status(400).json({ error: 'Fecha de inicio no válida.' });
    return;
  }

  const fFin = calcularFechaFinHabiles(fInicio, dias);
  const adminId = admin_uid || 'admin_tecbus';
  const adminNom = admin_nombre || 'Administrador TecBus';

  try {
    const userCheck = await query(`SELECT uid, nombre FROM public.usuarios WHERE uid = $1 AND rol = 'pasajero'`, [uid]);
    if (!userCheck.rowCount) {
      res.status(404).json({ error: `Pasajero "${uid}" no encontrado.` });
      return;
    }

    // Verificar si ya existe una suspensión vigente que se solape
    const activeCheck = await query(`
      SELECT id, fecha_inicio, fecha_fin, tipo_infraccion
      FROM public.sanciones_pasajeros
      WHERE pasajero_uid = $1
        AND estado IN ('vigente', 'programada')
        AND NOW() <= fecha_fin
    `, [uid]);

    if (activeCheck.rowCount && activeCheck.rowCount > 0) {
      const s = activeCheck.rows[0];
      const ff = new Date(s.fecha_fin).toLocaleDateString('es-PE');
      res.status(409).json({
        error: `El pasajero ya cuenta con una suspensión activa (#${s.id} - ${s.tipo_infraccion}) vigente hasta el ${ff}. Levántela primero si desea emitir una nueva medida.`
      });
      return;
    }

    const estadoInicial = fInicio <= new Date() ? 'vigente' : 'programada';

    const ins = await query(`
      INSERT INTO public.sanciones_pasajeros (
        pasajero_uid, tipo_infraccion, motivo, fecha_inicio, dias_habiles, fecha_fin,
        estado, admin_uid, admin_nombre, creado_en
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
      RETURNING *
    `, [uid, tipo_infraccion, motivo, fInicio, dias, fFin, estadoInicial, adminId, adminNom]);

    res.status(201).json({
      status: 'OK',
      message: `Suspensión de ${dias} días hábiles registrada para ${userCheck.rows[0].nombre}`,
      data: ins.rows[0]
    });
    await registrarNotificacionPasajero(
      uid,
      `Sanción aplicada: ${tipo_infraccion}`,
      `${motivo} (Vigencia: ${dias} días hábiles)`,
      'comunicado'
    );
  } catch (err: any) {
    res.status(500).json({ error: 'Error al registrar suspensión', details: err.message });
  }
});

// GET /api/pg/pasajeros/:uid/sanciones — historial disciplinario del pasajero
router.get('/pasajeros/:uid/sanciones', async (req: Request, res: Response) => {
  const { uid } = req.params;
  try {
    await query(`
      UPDATE public.sanciones_pasajeros
      SET estado = 'cumplida'
      WHERE pasajero_uid = $1 AND estado IN ('vigente', 'programada') AND NOW() > fecha_fin
    `, [uid]);

    const result = await query(`
      SELECT
        id, pasajero_uid, tipo_infraccion, motivo,
        fecha_inicio, dias_habiles, fecha_fin, estado,
        admin_uid, admin_nombre, motivo_levantamiento,
        levantado_por, levantado_en, creado_en
      FROM public.sanciones_pasajeros
      WHERE pasajero_uid = $1
      ORDER BY creado_en DESC
    `, [uid]);

    res.json({
      status: 'OK',
      total: result.rowCount,
      data: result.rows
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener historial disciplinario', details: err.message });
  }
});

// PUT /api/pg/pasajeros/:uid/sanciones/:id/levantar — levantar anticipadamente una suspensión
router.put('/pasajeros/:uid/sanciones/:id/levantar', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { uid, id } = req.params;
  const { motivo_levantamiento, levantado_por } = req.body;

  if (!motivo_levantamiento || String(motivo_levantamiento).trim().length < 5) {
    res.status(400).json({ error: 'Se requiere una justificación detallada para el levantamiento anticipado.' });
    return;
  }

  try {
    const sCheck = await query(`
      SELECT * FROM public.sanciones_pasajeros
      WHERE id = $1 AND pasajero_uid = $2
    `, [id, uid]);

    if (!sCheck.rowCount) {
      res.status(404).json({ error: 'Medida disciplinaria no encontrada.' });
      return;
    }

    const sancion = sCheck.rows[0];
    if (sancion.estado === 'levantada') {
      res.status(400).json({ error: 'Esta medida disciplinaria ya fue levantada previamente.' });
      return;
    }
    if (sancion.estado === 'cumplida') {
      res.status(400).json({ error: 'Esta medida disciplinaria ya ha cumplido su periodo de vigencia.' });
      return;
    }

    const admin = levantado_por || 'Administrador TecBus';

    const upd = await query(`
      UPDATE public.sanciones_pasajeros
      SET estado = 'levantada',
          motivo_levantamiento = $1,
          levantado_por = $2,
          levantado_en = NOW()
      WHERE id = $3
      RETURNING *
    `, [motivo_levantamiento.trim(), admin, id]);

    await registrarNotificacionPasajero(
      uid,
      'Sanción levantada',
      `Tu suspensión ha sido levantada: ${motivo_levantamiento.trim()}`,
      'comunicado'
    );

    res.json({
      status: 'OK',
      message: 'La suspensión del beneficio de transporte ha sido levantada con éxito.',
      data: upd.rows[0]
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al levantar suspensión', details: err.message });
  }
});

// POST /api/pg/pasajeros/importar-padron — importación / actualización masiva del padrón institucional
router.post('/pasajeros/importar-padron', verifyToken, requireRole(['administrador']), async (req: Request, res: Response) => {
  const { registros } = req.body;
  if (!Array.isArray(registros) || registros.length === 0) {
    res.status(400).json({ error: 'Se requiere un arreglo con al menos un registro para importar.' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let insertados = 0;
    let actualizados = 0;

    for (let idx = 0; idx < registros.length; idx++) {
      const r = registros[idx];
      const email = String(r.email || '').trim().toLowerCase();
      if (!email || !r.nombre) continue;

      const codigo = r.codigo_institucional ? String(r.codigo_institucional).trim() : null;
      const tipo = ['estudiante', 'docente', 'administrativo'].includes(String(r.tipo_institucional || '').toLowerCase())
        ? String(r.tipo_institucional).toLowerCase()
        : 'estudiante';
      const pertenece = r.pertenece_institucion !== undefined ? Boolean(r.pertenece_institucion) : true;
      const autorizado = r.autorizado_transporte !== undefined ? Boolean(r.autorizado_transporte) : true;
      const uid = r.uid ? String(r.uid).trim() : `padron_${Date.now()}_${idx}_${Math.floor(Math.random() * 10000)}`;

      const exist = await client.query(`
        SELECT u.uid
        FROM public.usuarios u
        LEFT JOIN public.pasajeros p ON p.uid = u.uid
        WHERE LOWER(u.email) = $1
           OR ($2::text IS NOT NULL AND p.codigo_institucional = $2)
        LIMIT 1
      `, [email, codigo]);

      if (exist.rowCount && exist.rowCount > 0) {
        const existUid = exist.rows[0].uid;
        await client.query(`
          UPDATE public.usuarios
          SET nombre = $1,
              email = $2,
              telefono = COALESCE($3, telefono)
          WHERE uid = $4
        `, [r.nombre.trim(), email, r.telefono || null, existUid]);
        await client.query(`
          INSERT INTO public.pasajeros (uid, codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (uid) DO UPDATE SET
            codigo_institucional = COALESCE(EXCLUDED.codigo_institucional, public.pasajeros.codigo_institucional),
            tipo_institucional = EXCLUDED.tipo_institucional,
            pertenece_institucion = EXCLUDED.pertenece_institucion,
            autorizado_transporte = EXCLUDED.autorizado_transporte
        `, [existUid, codigo, tipo, pertenece, autorizado]);
        actualizados++;
      } else {
        await client.query(`
          INSERT INTO public.usuarios (uid, nombre, email, telefono, rol, activo, creado_en)
          VALUES ($1, $2, $3, $4, 'pasajero', true, NOW())
        `, [uid, r.nombre.trim(), email, r.telefono || null]);
        await client.query(`
          INSERT INTO public.pasajeros (uid, codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (uid) DO UPDATE SET
            codigo_institucional = COALESCE(EXCLUDED.codigo_institucional, public.pasajeros.codigo_institucional),
            tipo_institucional = EXCLUDED.tipo_institucional,
            pertenece_institucion = EXCLUDED.pertenece_institucion,
            autorizado_transporte = EXCLUDED.autorizado_transporte
        `, [uid, codigo, tipo, pertenece, autorizado]);
        insertados++;
      }
    }

    await client.query('COMMIT');
    res.json({
      status: 'OK',
      message: `Padrón procesado correctamente: ${insertados} nuevos registros, ${actualizados} actualizados.`,
      resultado: { insertados, actualizados, total_procesados: insertados + actualizados }
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Error durante la importación del padrón', details: err.message });
  } finally {
    client.release();
  }
});

// GET /api/pg/pasajeros/:uid/historial — historial de viajes abordados por el pasajero
router.get('/pasajeros/:uid/historial', async (req: Request, res: Response) => {
  const { uid } = req.params;
  try {
    const hist = await query(
      `SELECT hv.id, hv.viaje_activo_id, hv.bus_id, b.patente_o_placa AS bus_placa,
              va.ruta_id, r.nombre AS ruta_nombre, hv.abordado_en
       FROM public.historial_viajes hv
       LEFT JOIN public.viajes_activos va ON va.id = hv.viaje_activo_id
       LEFT JOIN public.rutas r ON r.id = va.ruta_id
       LEFT JOIN public.buses b ON b.id = hv.bus_id
       WHERE hv.pasajero_uid = $1
       ORDER BY hv.abordado_en DESC LIMIT 50`,
      [uid]
    );
    res.json({ status: 'OK', total: hist.rowCount, data: hist.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener historial del pasajero', details: err.message });
  }
});


// ─── 9. HISTORIAL DE VIAJES ───────────────────────────────────────────────────
// GET /api/pg/historial?uid=xxx
router.get('/historial', async (req: Request, res: Response) => {
  const { uid, bus_id, viaje_activo_id } = req.query;
  try {
    const conditions: string[] = [];
    const params: any[] = [];
    if (uid) { params.push(uid); conditions.push(`pasajero_uid = $${params.length}`); }
    if (bus_id) { params.push(bus_id); conditions.push(`bus_id = $${params.length}`); }
    if (viaje_activo_id) { params.push(viaje_activo_id); conditions.push(`viaje_activo_id = $${params.length}`); }

    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT id, viaje_activo_id, bus_id, pasajero_uid, creado_en, timestamp
       FROM public.historial_viajes${where}
       ORDER BY timestamp DESC LIMIT 100`,
      params
    );
    res.json({ status: 'OK', source: 'PostgreSQL tecbus_db', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener historial', details: err.message });
  }
});

// ─── 10. BIOMETRÍA FACIAL ─────────────────────────────────────────────────────
// GET /api/pg/biometria/:uid — obtener embedding del pasajero
router.get('/biometria/:uid', async (req: Request, res: Response) => {
  const { uid } = req.params;
  try {
    const result = await query(
      `SELECT pasajero_uid, dimension, modelo, activo, creado_en, actualizado_en
       FROM public.biometria_facial WHERE pasajero_uid = $1`, [uid]
    );
    if (!result.rowCount) { res.status(404).json({ error: `Biometría de ${uid} no encontrada` }); return; }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener biometría', details: err.message });
  }
});

// PUT /api/pg/biometria/:uid — actualizar estado de biometría
router.put('/biometria/:uid', async (req: Request, res: Response) => {
  const { uid } = req.params;
  const { activo } = req.body;
  try {
    const result = await query(
      `UPDATE public.biometria_facial
       SET activo = $1, actualizado_en = NOW()
       WHERE pasajero_uid = $2 RETURNING pasajero_uid, activo, actualizado_en`,
      [Boolean(activo), uid]
    );
    if (!result.rowCount) { res.status(404).json({ error: `Biometría de ${uid} no encontrada` }); return; }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar biometría', details: err.message });
  }
});

// ─── 11. DASHBOARD STATS ──────────────────────────────────────────────────────
// GET /api/pg/stats — métricas generales del sistema en tiempo real
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const [buses, rutasActivas, viajesHoy, incidenciasAbiertas, usuarios] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total,
                    COALESCE(SUM(CASE WHEN status='en_ruta' THEN 1 ELSE 0 END), 0)::int AS en_ruta,
                    COALESCE(SUM(aforo_actual), 0)::int AS pasajeros_totales
             FROM public.buses`),
      query(`SELECT COUNT(*)::int AS total FROM public.rutas WHERE activa = true`),
      query(`SELECT COUNT(*)::int AS total FROM public.viajes_activos WHERE fecha = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date`),
      query(`SELECT COUNT(*)::int AS total FROM public.incidencias WHERE estado IN ('open', 'abierta')`),
      query(`SELECT COUNT(*)::int AS total FROM public.vw_pasajeros`),
    ]);

    res.json({
      status: 'OK',
      source: 'PostgreSQL tecbus_db',
      data: {
        buses: {
          total: Number(buses.rows[0].total),
          en_ruta: Number(buses.rows[0].en_ruta),
          pasajerosTotales: Number(buses.rows[0].pasajeros_totales ?? 0),
        },
        rutas: { activas: Number(rutasActivas.rows[0].total) },
        viajes: { hoy: Number(viajesHoy.rows[0].total) },
        incidencias: { abiertas: Number(incidenciasAbiertas.rows[0].total) },
        usuarios: { total: Number(usuarios.rows[0].total) },
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener estadísticas', details: err.message });
  }
});

// ═══ 12. ETA DE PARADEROS — cálculo de hora estimada de llegada ══════════════
// GET /api/pg/rutas/:id/eta
// Calcula la hora estimada de llegada a cada paradero de la ruta, acumulando
// las duraciones de los tramos en orden.
//
// Fuente de duraciones (por prioridad):
//   1. OSRM Route API (router.project-osrm.org) — tiempos reales por calles.
//   2. Fallback Haversine: distancia geodésica / velocidad promedio configurable.
//
// Parámetros opcionales (query):
//   ?speed=30       — velocidad promedio en km/h para el fallback (default: 25)
//   ?dwell=60       — tiempo de detención por paradero en segundos (default: 60)
//
// No modifica PostgreSQL. Los ETAs se calculan on-demand.

// ── Helper: obtener duración en segundos entre dos puntos vía OSRM Route API ──
async function osrmRouteDuration(
  fromLat: number, fromLng: number,
  toLat: number, toLng: number,
  timeoutMs = 4000
): Promise<number | null> {
  try {
    // OSRM usa formato lng,lat (longitud primero)
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${fromLng},${fromLat};${toLng},${toLat}` +
      `?overview=false&steps=false`;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);

    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'TecBus-App/1.0 (admin@tecsup.edu.pe)' },
    });
    clearTimeout(timer);

    if (!resp.ok) return null;
    const data = await resp.json() as any;
    if (data.code !== 'Ok' || !data.routes?.length) return null;
    // duration está en segundos
    return Math.round(data.routes[0].duration);
  } catch {
    return null; // timeout o red no disponible → fallback
  }
}

// ── Helper: añadir segundos a "HH:MM" y devolver "HH:MM" ────────────────────
function addSecondsToTime(timeHHMM: string, seconds: number): string {
  const [h, m] = timeHHMM.split(':').map(Number);
  const totalMin = h * 60 + m + Math.round(seconds / 60);
  const hh = Math.floor(totalMin / 60) % 24;
  const mm = totalMin % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// ── Endpoint ─────────────────────────────────────────────────────────────────
router.get('/rutas/:id/eta', async (req: Request, res: Response) => {
  const { id } = req.params;

  // Velocidad fallback (km/h) y tiempo de parada en paradero (segundos)
  const speedKmh = Math.max(5, Math.min(120, Number(req.query.speed) || 25));
  const dwellSecs = Math.max(0, Math.min(600, Number(req.query.dwell) || 60));

  try {
    // 1. Leer ruta y hora de salida desde PostgreSQL
    const rutaResult = await query(
      `SELECT id, nombre, hora_salida::text AS hora_salida FROM public.rutas WHERE id = $1`,
      [id]
    );
    if (!rutaResult.rowCount) {
      res.status(404).json({ error: `Ruta ${id} no encontrada` });
      return;
    }

    const rutaRow = rutaResult.rows[0];
    const horaSalida: string | null = rutaRow.hora_salida; // "HH:MM:SS" o null

    if (!horaSalida) {
      res.json({
        ruta_id: id,
        paraderos: [],
        metodo: 'sin_hora_salida',
        advertencia: 'La ruta no tiene hora de salida configurada. No es posible calcular ETAs.',
      });
      return;
    }

    // Normalizar a "HH:MM"
    const salidaHHMM = horaSalida.slice(0, 5); // "07:10"

    // 2. Leer paraderos ordenados con coordenadas
    const paradResult = await query(
      `SELECT id, codigo, orden, nombre,
              CAST(latitud  AS double precision) lat,
              CAST(longitud AS double precision) lng
       FROM public.paraderos
       WHERE ruta_id = $1 AND latitud IS NOT NULL AND longitud IS NOT NULL
       ORDER BY orden ASC`,
      [id]
    );

    const stops = paradResult.rows;

    if (stops.length === 0) {
      res.json({
        ruta_id: id,
        hora_salida: salidaHHMM,
        paraderos: [],
        metodo: 'sin_paraderos',
        advertencia: 'La ruta no tiene paraderos con coordenadas válidas.',
      });
      return;
    }

    // 3. Calcular duraciones tramo a tramo (acumulando, no desde el origen)
    let usedOsrm = false;
    let osrmFailed = false;
    const etaParaderos: {
      id: string; codigo: string; orden: number; nombre: string;
      lat: number; lng: number;
      eta: string;                  // "HH:MM"
      duracion_tramo_seg: number;   // duración del tramo anterior hasta este paradero
      distancia_tramo_m: number;    // metros (Haversine del tramo)
      metodo_tramo: 'osrm' | 'fallback';
    }[] = [];

    // El primer paradero es el punto de partida: su ETA = hora_salida
    let acumuladoSecs = 0;

    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];

      if (i === 0) {
        etaParaderos.push({
          id: stop.id.toString(),
          codigo: stop.codigo,
          orden: stop.orden,
          nombre: stop.nombre,
          lat: stop.lat,
          lng: stop.lng,
          eta: salidaHHMM,
          duracion_tramo_seg: 0,
          distancia_tramo_m: 0,
          metodo_tramo: 'fallback',
        });
        continue;
      }

      const prev = stops[i - 1];
      const distM = calculateHaversineDistanceMeters(prev.lat, prev.lng, stop.lat, stop.lng);

      // Intentar OSRM solo si el tramo anterior no falló (evitar cascada de timeouts)
      let tramoDurSecs: number | null = null;
      let metodoTramo: 'osrm' | 'fallback' = 'fallback';

      if (!osrmFailed) {
        tramoDurSecs = await osrmRouteDuration(prev.lat, prev.lng, stop.lat, stop.lng);
        if (tramoDurSecs !== null) {
          usedOsrm = true;
          metodoTramo = 'osrm';
        } else {
          osrmFailed = true; // un timeout indica red no disponible; usar fallback para el resto
        }
      }

      if (tramoDurSecs === null) {
        // Fallback: distancia_haversine / velocidad_promedio
        tramoDurSecs = Math.round((distM / 1000) / speedKmh * 3600);
        metodoTramo = 'fallback';
      }

      // Añadir tiempo de parada del paradero anterior
      acumuladoSecs += tramoDurSecs + dwellSecs;

      etaParaderos.push({
        id: stop.id.toString(),
        codigo: stop.codigo,
        orden: stop.orden,
        nombre: stop.nombre,
        lat: stop.lat,
        lng: stop.lng,
        eta: addSecondsToTime(salidaHHMM, acumuladoSecs),
        duracion_tramo_seg: tramoDurSecs,
        distancia_tramo_m: Math.round(distM),
        metodo_tramo: metodoTramo,
      });
    }

    const metodoGlobal = usedOsrm
      ? (osrmFailed ? 'osrm_parcial_con_fallback' : 'osrm')
      : 'fallback_haversine';

    res.json({
      ruta_id: id,
      ruta_nombre: rutaRow.nombre,
      hora_salida: salidaHHMM,
      velocidad_fallback_kmh: speedKmh,
      parada_paradero_seg: dwellSecs,
      metodo: metodoGlobal,
      paraderos: etaParaderos,
    });
  } catch (err: any) {
    console.error(`[ETA] Error calculando ETAs para ruta ${id}:`, err.message);
    res.status(500).json({ error: 'Error al calcular ETAs', details: err.message });
  }
});

// ═══ 12b. GEOCODIFICACIÓN — proxy Nominatim (OpenStreetMap) ════════════════════
// GET /api/pg/geocode?q=texto+de+busqueda
// Retorna hasta 5 resultados con lat, lon, display_name, class, type
// El proxy añade el User-Agent requerido por Nominatim.
// ¡Sólo búsqueda explícita! No usar para autocompletado/debounce.
router.get('/geocode', async (req: Request, res: Response) => {
  const q = (req.query.q as string || '').trim();
  if (!q || q.length < 3) {
    res.status(400).json({ error: 'Parámetro "q" requerido (mínimo 3 caracteres)' });
    return;
  }
  try {
    const params = new URLSearchParams({
      q,
      format: 'json',
      countrycodes: 'pe',
      limit: '5',
      addressdetails: '1',
    });
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
    const resp = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'TecBus-App/1.0 (admin@tecsup.edu.pe)',
        'Accept-Language': 'es',
      },
    });
    if (!resp.ok) {
      res.status(502).json({ error: 'Error al consultar Nominatim', status: resp.status });
      return;
    }
    const data = await resp.json() as any[];
    // Devuelve sólo los campos necesarios al frontend
    const results = data.map((r: any) => ({
      place_id: r.place_id,
      display_name: r.display_name,
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon),
      class: r.class,
      type: r.type,
      address: r.address,
    }));
    res.json({ status: 'OK', source: 'Nominatim/OSM', data: results });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al geocodificar', details: err.message });
  }
});

// Helper: fórmula Haversine para cálculo de distancia geodésica exacta en metros
function calculateHaversineDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Radio de la Tierra en metros
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// ═══ 13. FOTO REFERENCIAL DEL PARADERO — proxy Mapillary ═════════════════════
// GET /api/pg/paraderos/:id/foto
// Consulta Mapillary usando las coordenadas exactas de PostgreSQL.
// Radio de búsqueda estricto: 20 metros (configurable por query param ?radius=20, máx 20m).
// Valida distancia geodésica de cada imagen y descarta las que superen el radio.
router.get('/paraderos/:id/foto', async (req: Request, res: Response) => {
  const paraderoId = parseInt(req.params.id, 10);
  if (isNaN(paraderoId)) {
    res.status(400).json({ error: 'ID de paradero inválido' });
    return;
  }

  const token = process.env.MAPILLARY_TOKEN?.trim();
  if (!token) {
    res.json({ foto: null, razon: 'MAPILLARY_TOKEN no configurado en backend/.env' });
    return;
  }

  try {
    // 1. Obtener coordenadas del paradero directamente de PostgreSQL (fuente única de verdad)
    const result = await query(
      `SELECT id, nombre,
              CAST(latitud  AS double precision) AS lat,
              CAST(longitud AS double precision) AS lng
       FROM public.paraderos WHERE id = $1`,
      [paraderoId]
    );

    if (!result.rowCount) {
      res.status(404).json({ error: `Paradero ${paraderoId} no encontrado en PostgreSQL` });
      return;
    }

    const { lat, lng, nombre } = result.rows[0];

    // Validar validez estricta de las coordenadas numéricas
    if (lat === null || lng === null || !isValidCoordinate(lat, lng)) {
      res.json({ foto: null, razon: 'El paradero no tiene coordenadas geográficas válidas registradas en PostgreSQL' });
      return;
    }

    // Radio estricto de búsqueda: 20 metros (no se amplía automáticamente)
    const reqRadius = req.query.radius ? parseInt(req.query.radius as string, 10) : 20;
    const maxRadiusMeters = Math.min(Math.max(reqRadius, 5), 20);

    // 2. Consulta a Mapillary usando parámetros geográficos oficiales (lat, lng, radius)
    const url = `https://graph.mapillary.com/images?fields=id,computed_geometry,geometry,thumb_1024_url,captured_at,sequence&access_token=${token}&lat=${lat}&lng=${lng}&radius=${maxRadiusMeters}&limit=10`;

    const mpResp = await fetch(url, { headers: { Accept: 'application/json' } });

    if (!mpResp.ok) {
      const errText = await mpResp.text();
      console.error(`[Mapillary] Error HTTP ${mpResp.status} para paradero ${paraderoId}:`, errText.slice(0, 150));
      res.json({ foto: null, razon: 'No se pudo consultar el servicio de Mapillary' });
      return;
    }

    const mpData = await mpResp.json() as { data?: any[] };
    const rawImages = mpData.data || [];

    // 3. Verificación geométrica individual y cálculo de distancia geodésica
    const calculatedDistances: { id: string; distancia: number }[] = [];
    const validImages: {
      id: string;
      url: string;
      capturada_en?: string;
      sequence_id?: string;
      distancia_metros: number;
      imgLat: number;
      imgLng: number;
    }[] = [];

    let discardedCount = 0;

    for (const img of rawImages) {
      // Priorizar computed_geometry (coordenadas corregidas por Structure-from-Motion de Mapillary)
      // o geometry (coordenadas GPS originales del dispositivo)
      const coords = img.computed_geometry?.coordinates || img.geometry?.coordinates;
      if (!coords || coords.length < 2) {
        discardedCount++;
        continue;
      }

      // GeoJSON standard: [longitude, latitude]
      const imgLng = Number(coords[0]);
      const imgLat = Number(coords[1]);

      if (isNaN(imgLat) || isNaN(imgLng) || !isValidCoordinate(imgLat, imgLng)) {
        discardedCount++;
        continue;
      }

      const dist = calculateHaversineDistanceMeters(lat, lng, imgLat, imgLng);
      calculatedDistances.push({ id: img.id, distancia: dist });

      if (dist <= maxRadiusMeters) {
        validImages.push({
          id: img.id,
          url: img.thumb_1024_url,
          capturada_en: img.captured_at ? new Date(img.captured_at).toISOString() : undefined,
          sequence_id: img.sequence,
          distancia_metros: dist,
          imgLat,
          imgLng,
        });
      } else {
        discardedCount++;
      }
    }

    // Logging detallado en consola sin exponer tokens
    console.log(
      `[Mapillary] Paradero ID: ${paraderoId} ("${nombre}") | Coords PG: [${lat}, ${lng}] | ` +
      `Imágenes recibidas: ${rawImages.length} | Descartadas: ${discardedCount} | ` +
      `Válidas (<= ${maxRadiusMeters}m): ${validImages.length} | ` +
      `Distancias: [${calculatedDistances.map(d => `${d.id}:${d.distancia}m`).join(', ')}]`
    );

    if (validImages.length === 0) {
      res.json({
        foto: null,
        paradero_id: paraderoId,
        coords_consultadas: { lat, lng },
        radio_busqueda_metros: maxRadiusMeters,
        imagenes_evaluadas: rawImages.length,
        descartadas: discardedCount,
        razon: 'No se encontraron imágenes verificables de este paradero en la ubicación registrada'
      });
      return;
    }

    // Ordenar por cercanía (menor distancia en metros)
    validImages.sort((a, b) => a.distancia_metros - b.distancia_metros);
    const bestMatch = validImages[0];

    res.json({
      foto: {
        id: bestMatch.id,
        url: bestMatch.url,
        capturada_en: bestMatch.capturada_en,
        sequence_id: bestMatch.sequence_id,
        distancia_metros: bestMatch.distancia_metros,
        radio_maximo: maxRadiusMeters,
        fuente: 'Mapillary (CC BY-SA 4.0)',
        attribution: '© Mapillary contributors',
        paradero: nombre,
        paradero_id: paraderoId,
        coords_paradero: { lat, lng },
        coords_imagen: { lat: bestMatch.imgLat, lng: bestMatch.imgLng },
      }
    });
  } catch (err: any) {
    console.error(`[Mapillary] Error en consulta para paradero ${paraderoId}:`, err.message);
    res.status(500).json({ error: 'Error al obtener foto del paradero', details: err.message });
  }
});

// GET /api/pg/reportes?periodo=hoy|semana|mes
router.get('/reportes', async (req: Request, res: Response) => {
  const periodo = (req.query.periodo as string) || 'mes';

  // Date range filters — separate per table
  let viajesDateFilter: string;
  let incidenciasDateFilter: string;

  if (periodo === 'hoy') {
    viajesDateFilter = `va.fecha = CURRENT_DATE`;
    incidenciasDateFilter = `DATE(creado_en) = CURRENT_DATE`;
  } else if (periodo === 'semana') {
    viajesDateFilter = `va.fecha >= CURRENT_DATE - INTERVAL '7 days'`;
    incidenciasDateFilter = `DATE(creado_en) >= CURRENT_DATE - INTERVAL '7 days'`;
  } else {
    viajesDateFilter = `va.fecha >= CURRENT_DATE - INTERVAL '30 days'`;
    incidenciasDateFilter = `DATE(creado_en) >= CURRENT_DATE - INTERVAL '30 days'`;
  }

  try {
    const [viajesRes, ocupacionRes, incidenciasRes, resumenRes] = await Promise.all([
      // Viajes por día (last 7 days always for chart)
      query(`
        SELECT
          TO_CHAR(va.fecha, 'Dy') AS dia,
          COUNT(*)::int AS viajes
        FROM public.viajes_activos va
        WHERE va.fecha >= CURRENT_DATE - INTERVAL '7 days'
        GROUP BY va.fecha, TO_CHAR(va.fecha, 'Dy')
        ORDER BY va.fecha ASC
      `),
      // Ocupación por zona (% promedio de aforo respecto a capacidad_maxima)
      query(`
        SELECT
          COALESCE(r.zona, 'Sin zona') AS ruta,
          ROUND(
            AVG(
              LEAST(
                100,
                (
                  GREATEST(
                    (SELECT COUNT(*)::int FROM public.historial_viajes hv WHERE hv.viaje_activo_id = va.id),
                    CASE WHEN va.estado = 'en_ruta' THEN COALESCE(ba.aforo_actual, b.aforo_actual, 0) ELSE 0 END
                  )::numeric / NULLIF(COALESCE(ba.capacidad_maxima, b.capacidad_maxima, 40), 0)
                ) * 100
              )
            ),
            0
          )::int AS ocupacion
        FROM public.viajes_activos va
        JOIN public.rutas r ON r.id = va.ruta_id
        LEFT JOIN public.buses b ON b.id = va.bus_id
        LEFT JOIN public.buses_activos ba ON ba.id = va.bus_id
        WHERE ${viajesDateFilter}
        GROUP BY r.zona
        ORDER BY r.zona
      `),
      // Incidencias por tipo
      query(`
        SELECT
          tipo AS name,
          COUNT(*)::int AS value
        FROM public.incidencias
        WHERE ${incidenciasDateFilter}
        GROUP BY tipo
        ORDER BY value DESC
      `),
      // Resumen por ruta
      query(`
        SELECT
          COALESCE(r.nombre, va.ruta_id) AS ruta,
          COUNT(va.id)::int AS viajes,
          COALESCE(SUM(
            (SELECT COUNT(*)::int FROM public.historial_viajes hv WHERE hv.viaje_activo_id = va.id)
          ), 0)::int AS pasajeros,
          COALESCE(
            (SELECT COUNT(*)::int FROM public.incidencias i JOIN public.viajes_activos v2 ON v2.id = i.viaje_activo_id WHERE v2.ruta_id = va.ruta_id AND DATE(i.creado_en) >= CURRENT_DATE - INTERVAL '30 days'),
            0
          ) AS incidencias
        FROM public.viajes_activos va
        JOIN public.rutas r ON r.id = va.ruta_id
        WHERE ${viajesDateFilter}
        GROUP BY va.ruta_id, r.nombre
        ORDER BY viajes DESC
      `)
    ]);

    // Build stats summaries
    const totalViajes = resumenRes.rows.reduce((acc: number, r: any) => acc + (r.viajes || 0), 0);
    const totalPasajeros = resumenRes.rows.reduce((acc: number, r: any) => acc + (r.pasajeros || 0), 0);
    const totalIncidencias = incidenciasRes.rows.reduce((acc: number, r: any) => acc + (r.value || 0), 0);
    const avgOcupacion = ocupacionRes.rows.length > 0
      ? Math.round(ocupacionRes.rows.reduce((acc: number, r: any) => acc + (r.ocupacion || 0), 0) / ocupacionRes.rows.length)
      : 0;

    // Build incidencias color map
    const colors = ['#f1c40f', '#e74c3c', '#08B8E8', '#182B5C', '#2ecc71', '#9b59b6'];
    const incidenciasConColor = incidenciasRes.rows.map((row: any, i: number) => ({
      ...row,
      color: colors[i % colors.length]
    }));

    res.json({
      status: 'OK',
      periodo,
      stats: {
        totalViajes,
        totalPasajeros,
        totalIncidencias,
        avgOcupacion,
      },
      data: {
        viajesPorDia: viajesRes.rows,
        ocupacionPorRuta: ocupacionRes.rows,
        incidenciasPorTipo: incidenciasConColor,
        resumenRutas: resumenRes.rows
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener reportes', details: err.message });
  }
});


// POST /api/pg/sincronizaciones/ejecutar-demo — ejecutar sincronización simulada DEMO
router.post('/sincronizaciones/ejecutar-demo', async (_req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const iniciadoEn = new Date();

    const upd = await client.query(`
      UPDATE public.pasajeros
      SET sincronizado_en = NOW()
      RETURNING uid
    `);

    const finalizadoEn = new Date();
    const sincIns = await client.query(`
      INSERT INTO public.sincronizaciones_institucionales (
        iniciado_en, finalizado_en, estado, total_sincronizados, total_errores, detalle_error
      )
      VALUES ($1, $2, 'exitosa', $3, 0, 'Sincronización institucional simulada con el Directorio Institucional TECSUP. Registros actualizados y validados correctamente.')
      RETURNING *
    `, [iniciadoEn, finalizadoEn, upd.rowCount || 11]);

    await registrarAuditoria(client, {
      modulo: 'pasajeros',
      accion: 'sincronizar',
      registro_id: 'sync_demo_' + sincIns.rows[0].id,
      descripcion: `Sincronización simulada de padrón institucional TECSUP (${upd.rowCount || 11} integrantes procesados).`,
      datos_nuevos: sincIns.rows[0]
    });

    await client.query('COMMIT');
    res.json({
      status: 'OK',
      message: 'Sincronización institucional simulada ejecutada exitosamente.',
      data: sincIns.rows[0]
    });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => { });
    res.status(500).json({ error: 'Error al ejecutar sincronización DEMO', details: err.message });
  } finally {
    client.release();
  }
});

// GET /api/pg/sincronizaciones/ultima — consultar última sincronización registrada
router.get('/sincronizaciones/ultima', async (_req: Request, res: Response) => {
  try {
    const r = await query(`
      SELECT id, iniciado_en, finalizado_en, estado, total_sincronizados, total_errores, detalle_error
      FROM public.sincronizaciones_institucionales
      ORDER BY iniciado_en DESC
      LIMIT 1
    `);
    res.json({ status: 'OK', data: r.rows[0] || null });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al consultar última sincronización', details: err.message });
  }
});

// GET /api/pg/aforo/:id — consultar ocupación y aforo de un viaje específico
router.get('/aforo/:id', async (req: Request, res: Response) => {
  const viajeId = req.params.id;
  try {
    const result = await query(
      `SELECT v.id,
              COALESCE(b.capacidad_maxima, 40) AS capacidad,
              COUNT(hv.id)::int AS abordados
         FROM public.viajes_activos v
    LEFT JOIN public.buses b ON v.bus_id = b.id
    LEFT JOIN public.historial_viajes hv ON hv.viaje_activo_id = v.id
        WHERE v.id = $1
        GROUP BY v.id, b.capacidad_maxima`,
      [viajeId]
    );

    if (!result.rowCount) {
      res.status(404).json({ error: 'Viaje no encontrado' });
      return;
    }

    const row = result.rows[0];
    const capacidad = Number(row.capacidad) || 40;
    const abordados = Number(row.abordados) || 0;
    const disponible = Math.max(capacidad - abordados, 0);
    const porcentaje = capacidad ? Math.round((abordados / capacidad) * 100) : 0;

    res.json({ capacidad, abordados, disponible, porcentaje });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener aforo', details: err.message });
  }
});

export default router;
