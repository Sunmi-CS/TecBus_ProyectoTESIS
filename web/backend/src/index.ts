import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { verifyToken, verifyTokenOptional } from './middleware/auth';
import busesRouter from './routes/buses';
import rutasRouter from './routes/rutas';
import conductoresRouter from './routes/conductores';
import pasajerosRouter from './routes/pasajeros';
import viajesRouter from './routes/viajes';
import incidenciasRouter from './routes/incidencias';
import postgresRouter from './routes/postgres';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globales
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Ruta de health check (pública)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'API Backend TecBus funcionando correctamente con PostgreSQL y Supabase Auth',
    supabaseUrlConfigured: Boolean(process.env.SUPABASE_URL),
    timestamp: new Date().toISOString(),
  });
});

// Rutas PostgreSQL: verifyTokenOptional extrae usuario si hay token,
// pero no bloquea rutas públicas (seguimiento, buses-activos GET, rutas GET).
// Las rutas que requieren auth usan requireRole() internamente.
app.use('/api/pg', verifyTokenOptional, postgresRouter);

// Rutas con Firebase Admin
app.use('/api/buses', verifyToken, busesRouter);
app.use('/api/rutas', verifyToken, rutasRouter);
app.use('/api/conductores', verifyToken, conductoresRouter);
app.use('/api/pasajeros', verifyToken, pasajerosRouter);
app.use('/api/viajes', verifyToken, viajesRouter);
app.use('/api/incidencias', verifyToken, incidenciasRouter);

// Manejador de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Iniciar el servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor backend TecBus escuchando en http://localhost:${PORT}`);
  console.log(`🐘 Rutas PostgreSQL activas en http://localhost:${PORT}/api/pg`);
});
