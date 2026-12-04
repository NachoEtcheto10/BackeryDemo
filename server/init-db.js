import { ensureDatabaseReady, isDatabaseConfigured } from './db.js';

async function run() {
  if (!isDatabaseConfigured()) {
    console.error('Falta configurar DATABASE_URL en .env o .env.local');
    process.exit(1);
  }
  await ensureDatabaseReady();
  console.log('Base de datos Neon inicializada correctamente (tablas y seed listos).');
}

run().catch((err) => {
  console.error('Error inicializando Neon:', err);
  process.exit(1);
});
