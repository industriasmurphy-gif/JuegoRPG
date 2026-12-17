import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Bitácora de monitoreo local: registra secuencia real de carga y eventos del cliente
      // en bitacora/monitoreo/eventos.log (solo en servidor de desarrollo).
      {
        name: 'bitacora-monitoreo',
        configureServer(server) {
          const logDir = path.resolve(__dirname, 'bitacora/monitoreo');
          const logFile = path.resolve(logDir, 'eventos.log');
          const ensureLogDir = () => {
            if (!fs.existsSync(logDir)) {
              fs.mkdirSync(logDir, {recursive: true});
            }
          };
          const appendLine = (line: string) => {
            try {
              ensureLogDir();
              // Cap log size (~128 KB) so monitoring never bloats the workspace
              if (fs.existsSync(logFile) && fs.statSync(logFile).size > 131072) {
                const tail = fs.readFileSync(logFile, 'utf8').split('\n').slice(-150).join('\n');
                fs.writeFileSync(logFile, `${tail}\n`, 'utf8');
              }
              fs.appendFileSync(logFile, `${line}\n`, 'utf8');
            } catch {
              // Ignore filesystem write errors
            }
          };

          appendLine(`[${new Date().toISOString()}] [SERVER] Vite dev server iniciado en puerto 3000`);

          server.middlewares.use((req, res, next) => {
            const url = req.url || '';
            if (url.startsWith('/__monitor')) {
              let body = '';
              req.on('data', (chunk) => {
                if (body.length < 4096) body += String(chunk);
              });
              req.on('end', () => {
                try {
                  const data = JSON.parse(body || '{}') as {
                    step?: string;
                    detail?: string;
                    ms?: number;
                  };
                  const step = typeof data.step === 'string' ? data.step : 'unknown';
                  const detail = typeof data.detail === 'string' ? data.detail : '';
                  const ms = typeof data.ms === 'number' ? `+${Math.round(data.ms)}ms` : '';
                  appendLine(
                    `[${new Date().toISOString()}] [CLIENT] ${ms} ${step}${detail ? ` | ${detail}` : ''}`,
                  );
                } catch {
                  appendLine(`[${new Date().toISOString()}] [CLIENT] raw=${body.slice(0, 200)}`);
                }
                res.statusCode = 204;
                res.end();
              });
              return;
            }

            // Log key entry & source module requests (skip noisy favicon/map polls)
            if (
              url === '/' ||
              url.startsWith('/index.html') ||
              url.startsWith('/src/') ||
              url.startsWith('/node_modules/.vite/deps/')
            ) {
              const t0 = Date.now();
              const ua = String(req.headers['user-agent'] || '');
              const uaHint = url === '/' ? (/Android|iPhone|iPad|Mobile/i.test(ua) ? ' [MOBILE]' : ' [DESKTOP]') : '';
              res.on('finish', () => {
                const dur = Date.now() - t0;
                const cleanUrl = url.split('?')[0];
                appendLine(
                  `[${new Date().toISOString()}] [HTTP ${res.statusCode}] ${dur}ms ${cleanUrl}${uaHint}`,
                );
              });
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
