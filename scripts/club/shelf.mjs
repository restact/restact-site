import { games, rules, starter, valid } from '../../src/lib/club.ts';

export function refuse(status, message) {
  throw Object.assign(Error(message), { status });
}

const audience = ['owner', 'sub:reader'];
const json = data => ({
  method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
});
const script = { 'Content-Type': 'text/javascript' };

export async function shelf(request) {
  async function checked(path, init, who) {
    const res = await request('/act/' + path, init, who);
    if (!res.ok) {
      const problem = await res.json().catch(() => ({}));
      refuse(res.status, problem.detail?.slice(0, 300) || 'The club server refused the request.');
    }
    return res;
  }
  const discovery = await (await request('/.well-known/restact')).json();
  const features = discovery.service.features;
  const conditional = features.includes('verb-conditional-requests');
  const privateUpload = features.includes('verb-private-default');
  const previous = new Map();
  const installed = new Set();
  const policy = { read: audience, write: ['owner'] };
  const record = lastPlayed => checked('shelf', json({ games, lastPlayed, $policy: policy }));
  await record('Kites');
  await checked('reserve', json({ id: 'members-only', $policy: { read: ['owner'], write: ['owner'] } }));

  async function create(rule, body) {
    if (installed.has(rule)) refuse(412, 'That rule already exists.');
    const path = 'modules?verb=shelf:' + rule + '&kind=function&lang=text/javascript&produces=application/json&exec=owner&compose=deny';
    await checked(path, {
      method: 'POST', body, headers: conditional ? { ...script, 'If-None-Match': '*' } : script,
    });
    installed.add(rule);
    await checked('shelf:' + rule + '/policy', json({ execute: audience, read: 'owner', write: 'owner' }));
  }
  await create('fits', starter);

  async function definition(rule) {
    const path = 'shelf:' + rule;
    const meta = await (await checked(path + '/meta')).json();
    if (meta.route !== path || meta.verb.kind !== 'function') refuse(409, 'Expected a local function.');
    const code = await checked(path + '/code', { headers: { Accept: 'text/javascript' } });
    const tag = code.headers.get('etag');
    if (conditional && !tag) refuse(409, 'Missing code version.');
    return { source: await code.text(), tag };
  }

  async function change({ action, rule, source, tag, original, last }) {
    if (action === 'record' && games.some(g => g.title === last)) return record(last);
    if (!rules.includes(rule)) refuse(400, 'Unknown rule.');
    if (action === 'restore') source = previous.get(rule);
    if (typeof source !== 'string' || !source.trim() || Buffer.byteLength(source) > 4096) {
      refuse(400, 'Use a JavaScript function of up to 4 KiB.');
    }
    if (action === 'create' && rule === 'roomForOneMore') return create(rule, source);
    if (!installed.has(rule) || !['save', 'restore'].includes(action)) refuse(400, 'Unknown edit.');
    const current = await definition(rule);
    if (conditional ? tag !== current.tag : original !== current.source) {
      refuse(412, 'The saved rule has changed.');
    }
    await checked('shelf:' + rule + '/code', {
      method: 'PUT', body: source, headers: conditional ? { ...script, 'If-Match': current.tag } : script,
    });
    previous.set(rule, current.source);
  }

  async function view(rule, players, reader) {
    if (!installed.has(rule) || !Number.isInteger(players) || players < 2 || players > 8) {
      refuse(400, 'Check the rule and player count.');
    }
    const who = reader ? 'reader' : 'editor';
    const { lastPlayed } = await (await checked('shelf', {}, who)).json();
    const state = reader ? {} : {
      ...await definition(rule), conditional, privateUpload,
      restore: previous.has(rule), added: installed.has('roomForOneMore'),
    };
    try {
      const output = await checked('shelf:' + rule + '?input=' + players, {}, who);
      const ids = await output.json();
      if (!valid(ids)) throw Error('Return a list of unique IDs from the three games on the shelf.');
      return { ...state, last: lastPlayed, ids };
    } catch (error) {
      return { ...state, last: lastPlayed, ids: [], error: reader ? 'Suggestions unavailable.' : error.message };
    }
  }
  return { change, view, conditional, privateUpload };
}
