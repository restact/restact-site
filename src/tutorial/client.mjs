const embedded = process.argv.includes('--app');
const base = embedded ? 'http://127.0.0.1:8787/restact' : 'http://127.0.0.1:8080';
const headers = {};
if (embedded) {
  if (!process.env.TOKEN) throw Error('Paste the export TOKEN line first.');
  headers.Authorization = 'Bearer ' + process.env.TOKEN;
}

async function request(path, method = 'GET', body, extra = {}) {
  const response = await fetch(base + path, {
    method, body, redirect: 'error', headers: { ...headers, ...extra },
  });
  if (!response.ok) throw Error(method + ' ' + path + ' ' +
    response.status + ' ' + await response.text());
  return response;
}

const { service, verbs } = await (await request('/.well-known/restact')).json();
const conditional = service.features.includes('verb-conditional-requests');
const route = 'issues:priority';
const path = '/act/' + route;
const js = 'text/javascript';
const source = `function invoke() {
  const score = issue => issue.votes;
  return obj.get("items")
    .sort((a, b) => score(b) - score(a))
    .map(issue => issue.id);
}`;

if (!verbs.some(v => v.route === route)) {
  if (!service.acceptedSourceLanguages?.includes(js)) throw Error('Enable JavaScript.');
  const options = 'kind=function&lang=text/javascript&produces=application/json';
  await request('/act/modules?verb=' + route + '&' + options, 'POST', source, {
    'Content-Type': js,
    ...(conditional && { 'If-None-Match': '*' }),
  });
}

const meta = await (await request(path + '/meta')).json();
if (meta.route !== route || meta.verb.kind !== 'function') throw Error('Wrong definition.');
const show = async () => console.log(path, await (await request(path)).text());
await show();

if (process.argv.includes('--edit')) {
  const code = await request(path + '/code', 'GET', undefined, { Accept: js });
  const tag = code.headers.get('etag');
  if (conditional && !tag) throw Error('Missing source version.');
  if (await code.text() !== source) throw Error('Source changed. Review it first.');
  const updated = source.replace('issue.votes;', 'issue.votes + issue.daysOpen;');
  await request(path + '/code', 'PUT', updated, {
    'Content-Type': js,
    ...(conditional && { 'If-Match': tag }),
  });
  await show();
}
