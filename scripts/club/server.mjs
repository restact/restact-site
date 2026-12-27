// One local club, one editor, two fixed function names. Do not expose to the internet.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runtime } from './runtime.mjs';
import { shelf, refuse } from './shelf.mjs';
import { rules } from '../../src/lib/club.ts';

const token = () => randomBytes(24).toString('hex');
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.xml': 'application/xml',
};

async function payload(req) {
  if (req.headers['content-type'] !== 'application/json') refuse(415, 'Use JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    if ((size += chunk.length) > 32768) refuse(413, 'Edit too large.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); }
  catch { refuse(400, 'Invalid request.'); }
}

export async function serve(mode) {
  const engine = await runtime(mode);
  try {
    const app = await shelf(engine.request);
    const links = new Map();
    const cookie = 'editor_' + token() + '=' + token();
    const editor = req => req.headers.cookie?.split('; ').includes(cookie);
    let entry = '/open/' + token();
    let busy = false;
    async function api(req) {
      const data = await payload(req);
      const { action, rule, players, preview } = data;
      if (!rules.includes(rule)) refuse(400, 'Invalid rule.');
      if (preview !== undefined) {
        if (action !== 'view' || !preview || preview !== links.get(rule)) refuse(403, 'Preview unavailable.');
        return app.view(rule, players, true);
      }
      if (!editor(req)) refuse(403, 'Open the editor link from the terminal.');
      if (action === 'view') return { ...await app.view(rule, players), link: links.get(rule), mode };
      if (busy) refuse(409, 'Another edit is in progress. Try again.');
      busy = true;
      try {
        if (action === 'share') links.set(rule, links.get(rule) || token());
        else if (action === 'revoke') links.delete(rule);
        else await app.change(data);
        return { ok: true };
      } finally { busy = false; }
    }

    const server = createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      try {
        const path = new URL(req.url, origin).pathname;
        if (req.headers.host !== origin.slice(7)) refuse(403, 'Invalid host.');
        if (path === '/_club' && req.method === 'POST') {
          if (req.headers.origin !== origin) refuse(403, 'Invalid origin.');
          const body = await api(req);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify(body));
        }
        if (req.method !== 'GET') refuse(405, 'Method unavailable.');
        if (path === entry) {
          entry = null;
          res.writeHead(303, { Location: '/club/', 'Set-Cookie': cookie + '; HttpOnly; SameSite=Strict; Path=/' });
          return res.end();
        }
        const file = join('dist', path.endsWith('/') ? path + 'index.html' : path);
        const type = types[extname(file)];
        if (!type || !file.startsWith('dist/')) refuse(404, 'Not found.');
        let body = await readFile(file).catch(() => refuse(404, 'Not found.'));
        if (type === 'text/html') {
          const flag = editor(req) ? ' data-editor' : '';
          body = body.toString().replace('<head>', `<head><meta name="club-runtime" content="${mode}"${flag}>`);
        }
        res.writeHead(200, { 'Content-Type': type });
        res.end(body);
      } catch (error) {
        res.writeHead(error.status || 500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.status ? error.message : 'Club unavailable.' }));
      }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    return {
      origin, url: origin + entry, app, request: engine.request,
      async close() {
        server.close();
        server.closeAllConnections();
        await engine.close();
      },
    };
  } catch (error) {
    await engine.close();
    throw error;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2] || 'restactd';
  const club = await serve(mode);
  console.log('Local club · ' + mode + '\nOpen once as editor on this computer\n' + club.url);
  const stop = () => club.close().then(() => process.exit());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
