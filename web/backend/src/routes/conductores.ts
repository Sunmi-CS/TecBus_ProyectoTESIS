import { Router, Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

const router = Router();
const COLLECTION = 'conductores';

// GET all conductores with user info
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const result = await query(`
      SELECT c.uid, c.licencia, c.ruta_id,
             u.nombre, u.email, u.foto_url, u.rol, u.telefono, u.activo
      FROM public.conductores c
      JOIN public.usuarios u ON u.uid = c.uid
      ORDER BY u.nombre ASC`
    );
    res.json({ status: 'OK', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener conductores', details: err.message });
  }
});

// GET conductor by UID
router.get('/:uid', async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  try {
    const result = await query(`
      SELECT c.uid, c.licencia, c.ruta_id,
             u.nombre, u.email, u.foto_url, u.rol, u.telefono, u.activo
      FROM public.conductores c
      JOIN public.usuarios u ON u.uid = c.uid
      WHERE c.uid = $1`, [uid]
    );
    if (!result.rowCount) {
      res.status(404).json({ error: `Conductor ${uid} no encontrado` });
      return;
    }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener conductor', details: err.message });
  }
});

// POST create conductor (basic fields, expects uid matches user already created)
router.post('/', async (req: AuthRequest, res: Response) => {
  const { uid, licencia, ruta_id } = req.body;
  if (!uid) {
    res.status(400).json({ error: 'uid es obligatorio' });
    return;
  }
  try {
    const result = await query(
      `INSERT INTO public.conductores (uid, licencia, ruta_id) VALUES ($1, $2, $3) RETURNING *`,
      [uid, licencia || null, ruta_id || null]
    );
    res.status(201).json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al crear conductor', details: err.message });
  }
});

// PUT update conductor
router.put('/:uid', async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  const { licencia, ruta_id } = req.body;
  const updates: string[] = [];
  const params: any[] = [];
  if (licencia !== undefined) { params.push(licencia); updates.push(`licencia = $${params.length}`); }
  if (ruta_id !== undefined) { params.push(ruta_id); updates.push(`ruta_id = $${params.length}`); }
  if (updates.length === 0) {
    res.status(400).json({ error: 'No hay campos para actualizar' });
    return;
  }
  params.push(uid);
  try {
    const result = await query(`UPDATE public.conductores SET ${updates.join(', ')} WHERE uid = $${params.length} RETURNING *`, params);
    if (!result.rowCount) {
      res.status(404).json({ error: `Conductor ${uid} no encontrado` });
      return;
    }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar conductor', details: err.message });
  }
});

// DELETE conductor
router.delete('/:uid', async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  try {
    const result = await query('DELETE FROM public.conductores WHERE uid = $1 RETURNING uid', [uid]);
    if (!result.rowCount) {
      res.status(404).json({ error: `Conductor ${uid} no encontrado` });
      return;
    }
    res.json({ status: 'OK', message: `Conductor ${uid} eliminado` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar conductor', details: err.message });
  }
});

export default router;
