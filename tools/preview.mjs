import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8'
};
export async function preview(port = 0) {
  const root = fileURLToPath(new URL('../dist/', import.meta.url));
  const mount = '/songling/';
  const files = new Set((await readdir(root, { recursive: true })).map((s) => s.replaceAll('\\', '/')));
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/' || path === mount.slice(0, -1)) {
        res.writeHead(302, { Location: mount }).end();
        return;
      }
      const key = path.slice(mount.length) || 'index.html';
      const type = types[extname(key)];
      if (!path.startsWith(mount) || !type || !files.has(key)) {
        res.writeHead(404).end();
        return;
      }
      const data = await readFile(resolve(root, key));
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': data.length,
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(data);
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
  const url = 'http://127.0.0.1:' + server.address().port + mount;
  return { url, close: () => server.close() };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await preview(Number(process.env.PORT || 4173));
  console.log('Songling Mountain  ' + url);
}
