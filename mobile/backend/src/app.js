// mobile/backend/src/app.js
// Punto de entrada del Backend Mobile de TecBus
// Sirve datos reales desde PostgreSQL tecbus_db

const express = require('express');
const cors = require('cors');
const path = require('path');
const os = require('os');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// Detecta la IP local WiFi automáticamente para mostrarlo en consola
function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const iface of Object.values(nets)) {
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

const db = require('./config/db');
const { initializeDatabase } = require('./db/init');

// ─── Routers ─────────────────────────────────────────────────────────────────
const busesRouter          = require('./routes/buses');
const busesActivosRouter   = require('./routes/buses_activos');
const historialRouter      = require('./routes/historial_viajes');
const usuariosRouter       = require('./routes/usuarios');
const pasajerosRouter      = require('./routes/pasajeros');
const conductoresRouter    = require('./routes/conductores');
const seguimientoRouter    = require('./routes/seguimiento');
const rutasRouter          = require('./routes/rutas');
const paraderosRouter      = require('./routes/paraderos');
const viajesRouter         = require('./routes/viajes');
const biometriaFacialRouter = require('./routes/biometria_facial');
const incidenciasRouter    = require('./routes/incidencias');
const pgRouter             = require('./routes/pg');

const app = express();

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept', 'Prefer', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use('/fotos', express.static(path.join(__dirname, '..', 'fotos')));

// Logger de requests
app.use((req, res, next) => {
  const timestamp = new Date().toISOString().substring(11, 19);
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
});

// ─── Rutas ───────────────────────────────────────────────────────────────────
// Rutas PostgREST-compatible (legado)
app.use('/buses',           busesRouter);
app.use('/buses_activos',   busesActivosRouter);
app.use('/seguimiento',     seguimientoRouter);
app.use('/rutas',           rutasRouter);
app.use('/paraderos',       paraderosRouter);
app.use('/historial_viajes', historialRouter);
app.use('/usuarios',        usuariosRouter);
app.use('/pasajeros',       pasajerosRouter);
app.use('/conductores',     conductoresRouter);
app.use('/incidencias',     incidenciasRouter);

// Rutas API primarias (consumidas por Flutter)
app.use('/api/viajes',         viajesRouter);
app.use('/api/biometria-facial', biometriaFacialRouter);
app.use('/api/pg',             pgRouter);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'TecBus Backend Mobile API',
      database: 'available',
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      service: 'TecBus Backend Mobile API',
      database: 'unavailable',
      error: err.message,
    });
  }
});

// ─── Root ─────────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.status(200).json({
    service: 'TecBus Backend Mobile API',
    version: '2.0.0',
    database: 'PostgreSQL tecbus_db',
    endpoints: {
      // API principal (Flutter)
      '/api/pg/rutas':                   'GET — Rutas con paraderos embebidos',
      '/api/pg/rutas/:id':               'GET — Detalle de ruta',
      '/api/pg/paraderos':               'GET — Paraderos (filtrable por ?ruta_id=)',
      '/api/pg/buses':                   'GET — Lista de buses',
      '/api/pg/buses/:id':               'GET — Detalle de bus',
      '/api/pg/buses/:id/location':      'PUT — Actualizar GPS del bus',
      '/api/pg/seguimiento':             'GET — Seguimiento en tiempo real',
      '/api/pg/viajes':                  'GET/POST — Viajes activos',
      '/api/pg/viajes/:id/finalizar':    'PUT — Finalizar viaje',
      '/api/pg/incidencias':             'GET/POST — Incidencias',
      '/api/pg/incidencias/:id/resolver': 'PUT — Resolver incidencia',
      '/api/pg/usuarios':                'GET/POST — Usuarios',
      '/api/pg/usuarios/:uid':           'GET — Usuario por UID',
      '/api/pg/conductores/:uid':        'GET — Conductor con bus y viaje',
      '/api/pg/historial':               'GET — Historial de abordajes',
      '/api/pg/stats':                   'GET — Estadísticas del sistema',
      // Viajes y biometría
      '/api/viajes/identificar-rostro':  'POST — Identificación facial y abordaje',
      '/api/biometria-facial/identificar': 'POST — Identificar por embedding',
      // Health
      '/api/health':                     'GET — Estado del servicio',
    },
  });
});

// ─── 404 ─────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.originalUrl });
});

// ─── Error handler ────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  return res.status(500).json({ error: 'Internal server error', details: err.message });
});

// ─── Startup ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

async function start() {
  // Solo verificar conexión — NUNCA ejecutar scripts SQL externos
  await initializeDatabase();

  app.listen(PORT, '0.0.0.0', () => {
    const localIP = getLocalIP();
    console.log('');
    console.log('═══════════════════════════════════════════════════');
    console.log(`  TecBus Backend Mobile API — Puerto ${PORT}`);
    console.log('═══════════════════════════════════════════════════');
    console.log(`  Local:   http://localhost:${PORT}`);
    console.log(`  Red:     http://${localIP}:${PORT}`);
    console.log('');
    console.log('  Endpoints Flutter principales:');
    console.log(`    GET  http://${localIP}:${PORT}/api/pg/rutas`);
    console.log(`    PUT  http://${localIP}:${PORT}/api/pg/buses/:id/location`);
    console.log(`    GET  http://${localIP}:${PORT}/api/pg/seguimiento`);
    console.log(`    GET  http://${localIP}:${PORT}/api/pg/viajes`);
    console.log(`    POST http://${localIP}:${PORT}/api/pg/viajes`);
    console.log(`    GET  http://${localIP}:${PORT}/api/health`);
    console.log('═══════════════════════════════════════════════════');
    console.log('');
    console.log(`  ⚠️  Configura Flutter con: http://${localIP}:${PORT}`);
    console.log('');
  });
}

if (require.main === module) {
  start();
}

module.exports = app;
