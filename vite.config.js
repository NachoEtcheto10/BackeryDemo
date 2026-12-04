import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Copia assets/images al dist/ en build para rutas dinámicas (/assets/images/...)
function copyRuntimeImages() {
  let config;
  return {
    name: 'copy-runtime-images',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      cpSync(
        resolve(config.root, 'assets/images'),
        resolve(config.root, config.build.outDir, 'assets/images'),
        { recursive: true }
      );
    }
  };
}

// Sirve /api/* localmente usando la misma Express app que Vercel Serverless
function localApiMiddleware() {
  return {
    name: 'local-api-middleware',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api')) {
          return next();
        }
        try {
          const mod = await import('./server/app.js');
          return mod.default(req, res, next);
        } catch (err) {
          console.error('[Dev API Error]', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Error cargando la API local.' }));
          return undefined;
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), copyRuntimeImages(), localApiMiddleware()]
});
