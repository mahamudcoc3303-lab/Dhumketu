import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-raw-pwa-assets',
        apply: 'serve',
        configureServer(server) {
          const rawFiles: Record<string, { path: string; mime: string }> = {
            '/styles.css': { path: path.resolve(__dirname, 'styles.css'), mime: 'text/css; charset=utf-8' },
            '/app.js': { path: path.resolve(__dirname, 'app.js'), mime: 'application/javascript; charset=utf-8' },
            '/sw.js': { path: path.resolve(__dirname, 'sw.js'), mime: 'application/javascript; charset=utf-8' },
            '/manifest.json': { path: path.resolve(__dirname, 'manifest.json'), mime: 'application/manifest+json; charset=utf-8' },
            '/RDS-Library.apk': {
              path: path.resolve(__dirname, 'downloads/RDS-Library.apk'),
              mime: 'application/vnd.android.package-archive',
            },
            '/RDS-Library-v1.4.apk': {
              path: path.resolve(__dirname, 'downloads/RDS-Library.apk'),
              mime: 'application/vnd.android.package-archive',
            },
            '/RDS-Library-v1.5.apk': {
              path: path.resolve(__dirname, 'downloads/RDS-Library.apk'),
              mime: 'application/vnd.android.package-archive',
            },
            '/RDS-Library-v1.6.apk': {
              path: path.resolve(__dirname, 'downloads/RDS-Library.apk'),
              mime: 'application/vnd.android.package-archive',
            },
          };
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            const entry = rawFiles[urlPath];
            if (entry && fs.existsSync(entry.path)) {
              res.statusCode = 200;
              res.setHeader('Content-Type', entry.mime);
              if (urlPath.endsWith('.apk')) {
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Content-Disposition', 'attachment; filename="RDS-Library-v1.6.apk"');
                const stat = fs.statSync(entry.path);
                res.setHeader('Content-Length', String(stat.size));
                fs.createReadStream(entry.path).pipe(res);
                return;
              }
              res.setHeader('Cache-Control', 'no-cache');
              res.end(fs.readFileSync(entry.path));
              return;
            }
            next();
          });
        },
      },
      {
        name: 'copy-pwa-static-assets',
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
          const rootStaticFiles = [
            'styles.css',
            'app.js',
            'sw.js',
            'manifest.json',
            'icon.svg',
            'icon-192.png',
            'icon-512.png',
            'icon-maskable-512.png',
            'apple-touch-icon.png',
          ];
          for (const file of rootStaticFiles) {
            const srcFile = path.resolve(__dirname, file);
            const destFile = path.resolve(distDir, file);
            if (fs.existsSync(srcFile)) {
              fs.copyFileSync(srcFile, destFile);
            }
          }
          const distIndex = path.resolve(distDir, 'index.html');
          if (fs.existsSync(distIndex)) {
            const html = fs.readFileSync(distIndex, 'utf8')
              .replace(/href="(?:\.?\/)?assets\/manifest-[^"]+\.json"/g, 'href="./manifest.json"')
              .replace(/href="(?:\.?\/)?assets\/icon-192-[^"]+\.png"/g, 'href="./icon-192.png"')
              .replace(/href="(?:\.?\/)?assets\/apple-touch-icon-[^"]+\.png"/g, 'href="./apple-touch-icon.png"');
            fs.writeFileSync(distIndex, html, 'utf8');
          }
          const appsScriptSrc = path.resolve(__dirname, 'apps-script');
          const appsScriptDest = path.resolve(distDir, 'apps-script');
          if (fs.existsSync(distDir) && fs.existsSync(appsScriptSrc)) {
            fs.cpSync(appsScriptSrc, appsScriptDest, {recursive: true, force: true});
          }
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '', 'utf8');
          }
          if (process.env.CAP_SYNC !== '1') {
            const apkSrc = path.resolve(__dirname, 'downloads/RDS-Library.apk');
            const apkDest = path.resolve(distDir, 'RDS-Library.apk');
            if (fs.existsSync(apkSrc)) {
              fs.copyFileSync(apkSrc, apkDest);
            }
          }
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
