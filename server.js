/**
 * Минимальный статический сервер без зависимостей: npm start.
 * Служит файлы проекта и открывает index.html по адресу /.
 */

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 3000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let relPath = normalize(pathname).replace(/^([/\\])+/, '');
    if (relPath === '' || relPath === '.') relPath = 'index.html';

    const filePath = join(ROOT, relPath);
    // Защита от выхода за пределы каталога проекта.
    if (!filePath.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) {
      return send(res, 403, 'Доступ запрещён');
    }

    let target = filePath;
    const info = await stat(target).catch(() => null);
    if (info?.isDirectory()) {
      target = join(target, 'index.html');
    } else if (!info) {
      return send(res, 404, 'Страница не найдена');
    }

    const type = CONTENT_TYPES[extname(target).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    createReadStream(target).pipe(res);
  } catch {
    send(res, 500, 'Внутренняя ошибка сервера');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Генератор паролей запущен: http://localhost:${PORT}`);
});
