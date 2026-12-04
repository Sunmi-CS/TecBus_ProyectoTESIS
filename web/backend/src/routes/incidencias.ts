import { Router, Response } from 'express';
import { adminDb } from '../config/firebase-admin';
import { AuthRequest } from '../middleware/auth';

const router = Router();
const COLLECTION = 'incidencias';

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const snapshot = await adminDb.collection(COLLECTION).orderBy('fecha', 'desc').get();
    const data = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener incidencias' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const doc = await adminDb.collection(COLLECTION).doc(req.params.id).get();
    if (!doc.exists) { res.status(404).json({ error: 'Incidencia no encontrada' }); return; }
    res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener incidencia' });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const payload = { ...req.body, creadoEn: new Date().toISOString() };
    const ref = await adminDb.collection(COLLECTION).add(payload);
    res.status(201).json({ id: ref.id, ...payload });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear incidencia' });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const payload = { ...req.body, actualizadoEn: new Date().toISOString() };
    await adminDb.collection(COLLECTION).doc(req.params.id).update(payload);
    res.json({ id: req.params.id, ...payload });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar incidencia' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    await adminDb.collection(COLLECTION).doc(req.params.id).delete();
    res.json({ message: 'Incidencia eliminada correctamente' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar incidencia' });
  }
});

export default router;
