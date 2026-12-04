/** Minimal statisk server för lokal körning: node serve.mjs -> http://localhost:8788
 *  Positionering kräver https eller localhost, därför den här i stället för att
 *  öppna index.html direkt från disk. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT || 8788);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.png': 'image/png',
};
const PUBLIC_FILES = new Set([
  'index.html', 'app.js', 'sources.js', 'styles.css', 'manifest.json',
  'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
]);

createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' }).end();
    return;
  }
  const [route] = req.url.split('?');
  const file = route === '/' ? 'index.html' : route.slice(1);
  if (!PUBLIC_FILES.has(file)) {
    res.writeHead(404).end('404');
    return;
  }
  try {
    const body = await readFile(join(ROOT, file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404).end('404');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Väderdashboard på http://127.0.0.1:${PORT}`));
