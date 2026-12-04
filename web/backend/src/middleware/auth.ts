import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../config/supabase-admin';
import { adminAuth } from '../config/firebase-admin';
import pool from '../config/db';

export interface AuthRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    role?: string;
    authProvider?: 'supabase' | 'firebase';
  };
}

/**
 * Middleware para verificar token de autenticación.
 * Valida primero contra Supabase Auth. Si falla o no aplica, intenta con Firebase Auth
 * para garantizar compatibilidad continua durante la migración progresiva.
 */
export const verifyToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No autorizado: token faltante' });
    return;
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    res.status(401).json({ error: 'No autorizado: token vacío' });
    return;
  }

  // 1. Intentar validar con Supabase Auth
  try {
    const { data: { user }, error: sbError } = await supabaseAdmin.auth.getUser(token);
    if (user && !sbError) {
      req.user = {
        uid: user.id,
        email: user.email,
        role: (user.user_metadata?.rol as string) || (user.user_metadata?.role as string) || 'usuario',
        authProvider: 'supabase',
      };
      return next();
    }
  } catch (sbErr) {
    // Continuar al fallback de Firebase si Supabase arroja error de validación
  }

  // 2. Fallback de transición: Firebase Auth
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      authProvider: 'firebase',
    };
    return next();
  } catch (fbErr) {
    res.status(401).json({ error: 'No autorizado: token inválido o expirado en Supabase y Firebase' });
  }
};

/**
 * Middleware opcional: intenta extraer y validar el token si está presente,
 * pero NO rechaza la petición si no hay token. Útil para rutas públicas
 * que mejoran su respuesta cuando el usuario está autenticado.
 */
export const verifyTokenOptional = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(); // Sin token: continuar sin usuario
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) return next();

  // 1. Intentar Supabase Auth
  try {
    const { data: { user }, error: sbError } = await supabaseAdmin.auth.getUser(token);
    if (user && !sbError) {
      req.user = {
        uid: user.id,
        email: user.email,
        role: (user.user_metadata?.rol as string) || (user.user_metadata?.role as string) || 'usuario',
        authProvider: 'supabase',
      };
      return next();
    }
  } catch (_) { /* continuar al fallback */ }

  // 2. Fallback Firebase Auth
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      authProvider: 'firebase',
    };
  } catch (_) { /* token inválido pero no bloqueamos */ }

  return next();
};

/**
 * Middleware para validar roles específicos contra la base de datos PostgreSQL.
 * Nunca confía únicamente en valores provistos por el cliente en el cuerpo o headers.
 */
export const requireRole = (allowedRoles: string[]) => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user?.uid) {
      res.status(401).json({ error: 'No autorizado: usuario no identificado' });
      return;
    }

    try {
      const client = await pool.connect();
      try {
        let result = await client.query(
          'SELECT uid, rol, activo FROM public.usuarios WHERE uid = $1',
          [req.user.uid]
        );

        // Respaldo por email durante transición Firebase -> Supabase
        if (result.rowCount === 0 && req.user.email) {
          result = await client.query(
            'SELECT uid, rol, activo FROM public.usuarios WHERE LOWER(email) = $1',
            [req.user.email.trim().toLowerCase()]
          );
        }

        if (result.rowCount === 0) {
          res.status(403).json({ error: 'Acceso denegado: usuario no registrado en el sistema' });
          return;
        }

        const userRow = result.rows[0];
        if (userRow.activo === false) {
          res.status(403).json({ error: 'Acceso denegado: cuenta suspendida o inactiva' });
          return;
        }

        const userRole = (userRow.rol || '').toLowerCase();
        req.user.role = userRole;
        req.user.uid = userRow.uid || req.user.uid;

        const isAllowed = allowedRoles.map(r => r.toLowerCase()).includes(userRole);
        if (!isAllowed) {
          res.status(403).json({
            error: `Acceso denegado: rol '${userRole}' no autorizado para esta operación`,
          });
          return;
        }

        next();
      } finally {
        client.release();
      }
    } catch (err: any) {
      res.status(500).json({ error: 'Error interno al verificar permisos de usuario', details: err.message });
    }
  };
};
