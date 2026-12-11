import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

const assets = new URL('../', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.mpeg': 'audio/mpeg'
};

export function openServer({publicTracks = true} = {}) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const root = '/Portfolio/';
    let path;
    try { path = decodeURIComponent(url.pathname.slice(root.length)) || 'index.html'; }
    catch { res.writeHead(400).end(); return; }
    if (!url.pathname.startsWith(root) || !/^[a-z0-9._/ -]+$/i.test(path) || path.split('/').includes('..')) {
      res.writeHead(404).end();
      return;
    }
    try {
      const file = await readFile(new URL(path, assets));
      const body = !publicTracks && path === 'js/site-config.js'
        ? Buffer.from(file.toString().replace(/approvedTracks: \[[\s\S]*?\],/, 'approvedTracks: [],'))
        : file;
      const headers = {'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes'};
      const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      if (range) {
        const start = Number(range[1]);
        const end = Math.min(body.length - 1, Number(range[2] || body.length - 1));
        if (start >= body.length || end < start) {
          res.writeHead(416, {'Content-Range': 'bytes */' + body.length}).end();
          return;
        }
        const slice = body.subarray(start, end + 1);
        res.writeHead(206, {...headers, 'Content-Length':slice.length, 'Content-Range':'bytes ' + start + '-' + end + '/' + body.length}).end(slice);
        return;
      }
      res.writeHead(200, {...headers, 'Content-Length':body.length}).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port + '/Portfolio/'}));
  });
}
