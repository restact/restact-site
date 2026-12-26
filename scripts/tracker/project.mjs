import { createHash } from 'node:crypto';
import { modulePath, initial, issues, maxViews, original, validName, validResult } from '../../src/lib/issues.ts';

export function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

const json = data => ({
  method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
});
const script = { 'Content-Type': 'text/javascript' };

export async function project(request, { object = 'issues', sample = false } = {}) {
  const audience = sample ? ['public'] : ['owner'];
  const noun = '/act/' + object;
  const prefix = object + ':';
  const previous = new Map();
  const names = new Set();
  async function checked(path, init, who) {
    let response;
    try { response = await request(path, init, who); }
    catch { fail(503, 'The live server is unavailable. Try again shortly.'); }
    if (!response.ok) {
      const problem = await response.json().catch(() => ({}));
      // A rule that exhausted its own CPU allowance needs an edit, not a retry.
      if (response.status === 429 && problem.restact_code === 'cpu-budget') {
        fail(422, 'The rule exceeded its CPU budget. Check for loops or reduce the work it does.');
      }
      if (response.status === 429 || response.status === 503) fail(503, 'The live server is busy. Try again shortly.');
      fail(response.status, problem.detail?.slice(0, 300) || 'The server refused this request.');
    }
    return response;
  }
  const discover = async () => (await checked('/.well-known/restact')).json();
  const { service } = await discover();
  if (!service.features.includes('verb-private-default')) {
    fail(503, 'Live projects require private uploads.');
  }
  const conditional = service.features.includes('verb-conditional-requests');
  await checked(noun, json({ items: issues, $policy: { read: audience, write: ['owner'] } }));

  async function create(name, body) {
    if (!validName(name)) fail(400, 'Start the name with a lowercase letter. Use up to 24 letters or digits.');
    if (names.has(name)) fail(409, 'This name is taken. Choose another name.');
    if (names.size >= maxViews) fail(409, 'This project has six views. Edit an existing one.');
    await checked(modulePath(name).replace('verb=issues:', 'verb=' + prefix), {
      method: 'POST', body, headers: conditional ? { ...script, 'If-None-Match': '*' } : script,
    });
    await checked(noun + ':' + name + '/policy', json({ execute: audience, read: sample ? 'public' : 'owner', write: 'owner' }));
    names.add(name);
  }
  await create(initial, original);

  async function definition(name) {
    if (!names.has(name)) fail(404, 'This view is unavailable.');
    const path = noun + ':' + name;
    const meta = await (await checked(path + '/meta')).json();
    if (meta.route !== prefix + name || meta.verb.kind !== 'function') fail(409, 'Expected a local function.');
    const code = await checked(path + '/code', { headers: { Accept: 'text/javascript' } });
    const tag = code.headers.get('etag');
    if (conditional && !tag) fail(409, 'Missing source version.');
    const source = await code.text();
    // A single writer can compare a source digest on hosts without conditional writes.
    const version = conditional ? tag : '"' + createHash('sha256').update(source).digest('hex') + '"';
    return { source, tag: version, previous: previous.get(name) };
  }

  async function change({ action, name, source, tag }) {
    if (typeof source !== 'string' || !source.trim() || Buffer.byteLength(source) > 4096) {
      fail(400, 'Use a JavaScript function of up to 4 KiB.');
    }
    if (action === 'create') return create(name, source);
    if (action !== 'save') fail(400, 'Unknown change.');
    const current = await definition(name);
    if (tag !== current.tag) fail(412, 'The saved rule has changed.');
    await checked(noun + ':' + name + '/code', {
      method: 'PUT', body: source, headers: conditional ? { ...script, 'If-Match': current.tag } : script,
    });
    previous.set(name, current.source);
  }

  async function run(name, principal = 'editor') {
    if (!names.has(name)) fail(404, 'This view is unavailable.');
    try {
      const output = await checked(noun + ':' + name, {}, principal);
      const ids = await output.json();
      if (!validResult(ids)) throw Error('Return a list of unique numeric IDs from the issue catalog.');
      return ids;
    } catch (error) {
      if (error.status === 503) throw error;
      fail(422, error.message);
    }
  }

  // Editor state only. A view is never executed while describing the project.
  async function describe() {
    const { verbs } = await discover();
    const views = [];
    for (const { route } of verbs) {
      if (!route.startsWith(prefix)) continue;
      const name = route.slice(prefix.length);
      if (names.has(name)) views.push({ name, ...await definition(name) });
    }
    if (views.length !== names.size) fail(503, 'The server has not listed all views yet. Reload to check again.');
    return views;
  }
  return { describe, run, change, has: name => names.has(name) };
}
