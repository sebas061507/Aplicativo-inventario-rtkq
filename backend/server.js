require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { testConnection, syncDatabase } = require('./config/database');
require('./models');

const authRoutes = require('./routes/authRoutes');
const bibliotecarioRoutes = require('./routes/bibliotecarioRoutes');
const auxiliarRoutes = require('./routes/auxiliarRoutes');
const clienteRoutes = require('./routes/clienteRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const isTestEnv = process.env.NODE_ENV === 'test';
let server = null;
let serverReadyPromise = Promise.resolve();

app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    const configuredOrigins = (process.env.CORS_ORIGINS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const allowedOrigins = [process.env.FRONTEND_URL, ...configuredOrigins].filter(Boolean);
    const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2)(:\d+)?$/;
    const privateNetworkOrigins = [
      /^https?:\/\/192\.168\.\d+\.\d+(?::\d+)?$/,
      /^https?:\/\/10\.\d+\.\d+\.\d+(?::\d+)?$/,
      /^https?:\/\/172\.(?:1[6-9]|2\d|3[0-1])\.\d+\.\d+(?::\d+)?$/
    ];

    if (!origin || allowedOrigins.includes(origin)
      || localOrigin.test(origin)
      || privateNetworkOrigins.some((regex) => regex.test(origin))) {
      return callback(null, true);
    }

    return callback(new Error('CORS policy: origin not allowed'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: process.env.EXPRESS_JSON_LIMIT || '2gb' }));
app.use(express.urlencoded({
  extended: true,
  limit: process.env.EXPRESS_URLENCODED_LIMIT || '2gb'
}));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use(async (req, res, next) => {
  try {
    await serverReadyPromise;
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Servidor funcionando correctamente',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    database: 'connected',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/bibliotecario', bibliotecarioRoutes);
app.use('/api/auxiliar', auxiliarRoutes);
app.use('/api', clienteRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Ruta no encontrada',
    path: req.path
  });
});

app.use((error, req, res, next) => {
  const status = error.name === 'MulterError' ? 400 : error.status || 500;
  res.status(status).json({
    success: false,
    message: error.name === 'MulterError' ? 'Error al subir archivo' : error.message || 'Error interno del servidor',
    ...(error.name === 'MulterError' && { error: error.message }),
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
  });
});

async function initializeApp() {
  const connected = await testConnection();
  if (!connected) {
    throw new Error('No se pudo conectar a la base de datos');
  }

  const synchronized = await syncDatabase(isTestEnv, false);
  if (!synchronized) {
    throw new Error('Error al sincronizar la base de datos');
  }

  if (!isTestEnv && process.env.NODE_ENV !== 'production') {
    const result = spawnSync(process.execPath, [path.join(__dirname, 'seeders', 'seedAll.js')], {
      cwd: __dirname,
      stdio: 'inherit'
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Error al ejecutar los seeders');
  }
}

async function startServer() {
  try {
    await initializeApp();
    server = app.listen(PORT, '0.0.0.0', () => {
      app.server = server;
      console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Error al iniciar el servidor:', error.message);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  if (server) {
    server.close(() => process.exit(0));
    return;
  }
  process.exit(0);
});

process.on('unhandledRejection', (error) => {
  console.error('Error no manejado:', error);
  process.exit(1);
});

serverReadyPromise = isTestEnv ? initializeApp() : startServer();

module.exports = app;
module.exports.serverReadyPromise = serverReadyPromise;
module.exports.server = server;
