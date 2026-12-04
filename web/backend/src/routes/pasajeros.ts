import { Router, Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

const router = Router();
const COLLECTION = 'pasajeros';

// GET all pasajeros with user info
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const result = await query(`
      SELECT p.uid, p.codigo_institucional, p.tipo_institucional, p.pertenece_institucion, p.autorizado_transporte, p.sincronizado_en,
             u.nombre, u.email, u.foto_url, u.rol, u.telefono, u.activo
      FROM public.pasajeros p
      JOIN public.usuarios u ON u.uid = p.uid
      ORDER BY u.nombre ASC`
    );
    res.json({ status: 'OK', total: result.rowCount, data: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener pasajeros', details: err.message });
  }
});

// GET pasajero by UID
router.get('/:uid', async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  try {
    const result = await query(`
      SELECT p.uid, p.codigo_institucional, p.tipo_institucional, p.pertenece_institucion, p.autorizado_transporte, p.sincronizado_en,
             u.nombre, u.email, u.foto_url, u.rol, u.telefono, u.activo
      FROM public.pasajeros p
      JOIN public.usuarios u ON u.uid = p.uid
      WHERE p.uid = $1`, [uid]
    );
    if (!result.rowCount) {
      res.status(404).json({ error: `Pasajero ${uid} no encontrado` });
      return;
    }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener pasajero', details: err.message });
  }
});

// POST create pasajero (assumes user already exists in usuarios)
router.post('/', async (req: AuthRequest, res: Response) => {
  const { uid, codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte, sincronizado_en } = req.body;
  if (!uid) {
    res.status(400).json({ error: 'uid es obligatorio' });
    return;
  }
  try {
    const result = await query(
      `INSERT INTO public.pasajeros (uid, codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte, sincronizado_en)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [uid, codigo_institucional || null, tipo_institucional || null, pertenece_institucion || null, autorizado_transporte || null, sincronizado_en || null]
    );
    res.status(201).json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al crear pasajero', details: err.message });
  }
});

// PUT update pasajero fields
router.put('/:uid', async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  const { codigo_institucional, tipo_institucional, pertenece_institucion, autorizado_transporte, sincronizado_en } = req.body;
  const updates: string[] = [];
  const params: any[] = [];
  if (codigo_institucional !== undefined) { params.push(codigo_institucional); updates.push(`codigo_institucional = $${params.length}`); }
  if (tipo_institucional !== undefined) { params.push(tipo_institucional); updates.push(`tipo_institucional = $${params.length}`); }
  if (pertenece_institucion !== undefined) { params.push(pertenece_institucion); updates.push(`pertenece_institucion = $${params.length}`); }
  if (autorizado_transporte !== undefined) { params.push(autorizado_transporte); updates.push(`autorizado_transporte = $${params.length}`); }
  if (sincronizado_en !== undefined) { params.push(sincronizado_en); updates.push(`sincronizado_en = $${params.length}`); }
  if (updates.length === 0) {
    res.status(400).json({ error: 'No hay campos para actualizar' });
    return;
  }
  params.push(uid);
  try {
    const result = await query(`UPDATE public.pasajeros SET ${updates.join(', ')} WHERE uid = $${params.length} RETURNING *`, params);
    if (!result.rowCount) {
      res.status(404).json({ error: `Pasajero ${uid} no encontrado` });
      return;
    }
    res.json({ status: 'OK', data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar pasajero', details: err.message });
  }
});

// DELETE pasajero
router.delete('/:uid', async (req: AuthRequest, res: Response) => {
  const { uid } = req.params;
  try {
    const result = await query('DELETE FROM public.pasajeros WHERE uid = $1 RETURNING uid', [uid]);
    if (!result.rowCount) {
      res.status(404).json({ error: `Pasajero ${uid} no encontrado` });
      return;
    }
    res.json({ status: 'OK', message: `Pasajero ${uid} eliminado` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar pasajero', details: err.message });
  }
});

export default router;
