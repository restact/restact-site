// Read-only smoke test. No cookie, session creation, uploads or challenge requests.
import { request } from 'node:http';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export async function probe(origin, mode, local) {
  const url = new URL(origin);
  assert(url.protocol === 'https:' && url.origin === origin && ['guided','live'].includes(mode),
    'Use https://demo.restact.org guided|live [loopback-port]');
  const get = async path => {
    if (!local) return fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    return new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: Number(local), path, headers: { Host: url.host },
        signal: AbortSignal.timeout(12000) }, res => {
        resolve(new Response(res, { status: res.statusCode, headers: res.headers }));
      });
      req.on('error', reject);
      req.end();
    });
  };
  for (const path of ['/issues/?implement=122', '/act/issues:priority']) {
    const page = path.startsWith('/issues/');
    const response = await get(path);
    assert.equal(response.status, page ? 200 : mode === 'guided' ? 503 : 410, path);
    assert.match(response.headers.get('cache-control') ?? '', /\bno-store\b/i);
    assert.match(response.headers.get('x-robots-tag') ?? '', /\bnoindex\b/i);
    assert(!response.headers.has('set-cookie') && !response.headers.has('x-acorn-report'));
    assert(!response.headers.has('age') || response.headers.get('age') === '0');
    const edge = response.headers.get('cf-cache-status');
    if (edge) assert.match(edge, /^(DYNAMIC|BYPASS)$/i);
    if (page) {
      const html = await response.text();
      assert(html.includes('id="editor"'));
      assert.equal(html.includes('name="tracker-runtime"'), mode === 'live');
      assert.equal(html.includes('data-site-key='), mode === 'live');
      assert(!html.includes('data-resume'));
    } else {
      const { error } = await response.json();
      assert.match(error, mode === 'guided' ? /paused/ : /expired/);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await probe(...process.argv.slice(2));
  console.log('Acorn HTML and anonymous request checks passed.');
}
