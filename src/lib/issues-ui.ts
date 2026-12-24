import { issues, initial, original, proposals, modulePath, validName, guidedResult, maxViews } from './issues';

type View = {
  name: string; ids: number[]; views: string[]; source: string; restore: boolean;
  error?: string; link?: string; runs?: number; expires?: number; tag?: string;
};
type Proposal = typeof proposals[number];
type Change = { name: string; source?: string; action: string };
type Project = {
  views: { name: string; source: string; tag: string; previous?: string; link?: string }[];
  revision: string; expires: number; runs: number;
};
const key = 'acorn-guided-1';

function guided() {
  type Entry = { source: string; previous?: string };
  const saved = new Map<string, Entry>([[initial, { source: original }]]);
  try {
    for (const [name, rule] of JSON.parse(sessionStorage.getItem(key) || '[]')) {
      if (validName(name) && guidedResult(rule.source)) saved.set(name, rule);
    }
  } catch { /* Continue in memory when storage is unavailable. */ }
  return ({ action, name, source }: Change): View => {
    if (action === 'end') {
      saved.clear();
      saved.set(initial, { source: original });
    }
    if (action === 'create' && saved.has(name)) throw Error('This view already exists. Open it from the view menu.');
    if (action === 'create' && saved.size >= maxViews) throw Error('All six views are in use.');
    if (action === 'restore') source = saved.get(name)?.previous;
    if (source) {
      guidedResult(source);
      saved.set(name, { source, previous: saved.get(name)?.source });
    }
    try { sessionStorage.setItem(key, JSON.stringify([...saved])); } catch { /* In memory only. */ }
    if (!saved.has(name)) name = initial;
    const rule = saved.get(name)!;
    return { name, views: [...saved.keys()], source: rule.source, restore: !!rule.previous, ids: guidedResult(rule.source) };
  };
}

export function init() {
  const el = (id: string) => document.getElementById(id)!;
  const input = (id: string) => el(id) as HTMLInputElement;
  const link = (id: string) => el(id) as HTMLAnchorElement;
  const show = (id: string, visible: boolean) => { el(id).hidden = !visible; };
  const write = (id: string, text: string) => { el(id).textContent = text; };
  const focus = (id: string) => {
    el(id).focus({ preventScroll: true });
    if (matchMedia('(max-width:930px)').matches) el(id).scrollIntoView({ block: 'start' });
  };
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const reader = hash.has('preview');
  const mode = !params.has('guided') && document.querySelector<HTMLMetaElement>('meta[name=tracker-runtime]')?.content;
  const simulate = mode ? undefined : guided();
  const views = el('views') as HTMLSelectElement;
  const source = el('source') as HTMLTextAreaElement;
  const program = el('program') as HTMLDetailsElement;
  const controls = '.tracker button, .tracker select, .tracker input, .tracker textarea';
  const requests = document.querySelectorAll<HTMLButtonElement>('[data-request]');
  let view: View;
  let selected = 122;
  let proposal: Proposal | undefined;
  let busy = false;

  let project: Project;

  async function checked(response: Response) {
    const result = await response.json();
    if (!response.ok) throw Object.assign(Error(result.error), { status: response.status });
    return result;
  }

  // Project administration is separate from executing the view.
  async function manage(action: 'open' | 'share' | 'revoke' | 'end', name: string) {
    return checked(await fetch('/_issuetracker', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, name }),
    }));
  }

  async function save(data: Change): Promise<Project> {
    const add = data.action === 'create';
    const headers = new Headers({ 'Content-Type': 'text/javascript' });
    headers.set(add ? 'If-None-Match' : 'If-Match', add ? '*' : view.tag!);
    const path = add ? modulePath(data.name) : '/act/issues:' + data.name + '/code';
    const previous = project.views.find(item => item.name === data.name)?.previous;
    return checked(await fetch(path, {
      method: add ? 'POST' : 'PUT', headers,
      body: data.action === 'restore' ? previous : data.source,
    }));
  }

  async function request(data: Change): Promise<View> {
    if (simulate) {
      if (reader) throw Error('This link needs the live server.');
      return simulate(data);
    }
    let name = data.name;
    const headers = new Headers({ Accept: 'application/json' });
    if (reader) {
      const token = hash.get('preview') || '';
      if (!/^[a-f0-9]{48}$/.test(token)) throw Error('Invalid reader link.');
      headers.set('Authorization', 'Bearer ' + token);
    } else if (data.action === 'open') {
      project = await manage('open', name);
      if (!project.views.some(item => item.name === name)) name = initial;
    } else if (data.action !== 'read') {
      project = await save(data);
    }

    const response = await fetch('/act/issues:' + name, { headers, credentials: reader ? 'omit' : 'same-origin' });
    const runs = Number(response.headers.get('X-Acorn-Runs'));
    if (reader) {
      return { name, ids: await checked(response), runs, expires: Number(response.headers.get('X-Acorn-Expires')),
        views: [name], source: '', restore: false };
    }
    // An edit in another tab may have changed the source or view menu.
    if (response.status !== 422 && !response.ok) await checked(response);
    if (response.headers.get('X-Acorn-Revision') !== project.revision) project = await manage('open', name);
    const item = project.views.find(v => v.name === name);
    if (!item) throw Error('This view is unavailable. Reload the tracker.');
    const info = { ...item, views: project.views.map(v => v.name), expires: project.expires, restore: !!item.previous };
    if (response.status === 422) return { ...info, ids: [], runs: project.runs, error: (await response.json()).error };
    project.runs = runs;
    return { ...info, ids: await checked(response), runs };
  }

  async function task(work: () => Promise<void>, draft = false) {
    if (busy) return;
    busy = true;
    write('failure', '');
    write('problem', '');
    const lock = (value: boolean) => document.querySelectorAll<HTMLInputElement>(controls).forEach(e => e.disabled = value);
    lock(true);
    try { await work(); }
    catch (error) {
      const e = error as Error & { status?: number };
      write(draft ? 'failure' : 'problem', e.message);
      if (!view || e.status === 410) {
        show('fallback', true);
        write('mode', reader ? 'Reader view unavailable' : 'Project unavailable');
      }
      if (draft && e.status === 412) {
        const snapshot: Project | null = await manage('open', view.name).catch(() => null);
        const latest = snapshot?.views.find(item => item.name === view.name);
        if (latest) { write('latest', latest.source); show('conflict', true); }
      }
      if (view) views.value = view.name;
    } finally { busy = false; lock(false); }
  }

  function sharing() {
    show('enable', !view.link);
    show('shared', !!view.link);
    write('copy', 'Copy link');
    if (view.link) link('reader').href = '/issues/?view=' + view.name + '#preview=' + view.link;
    else link('reader').removeAttribute('href');
  }

  function render(previous?: number[]) {
    show('workspace', true);
    const expiry = new Date(view.expires || 0).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    write('mode', mode ? (reader ? 'Read only' : 'Your project') + ' · ' + mode + ' · Expires ' + expiry
      : 'Guided demo · Presets only in this tab · No server');
    el('mode').classList.toggle('live', !!mode);
    show('end', !reader);
    show('network', !!mode);
    const names = reader ? [view.name] : view.views;
    views.replaceChildren(...names.map(name => new Option(name, name)));
    views.value = view.name;
    write('count', view.ids.length + ' issues');
    for (const issue of issues) show('row-' + issue.id, false);
    view.ids.forEach((id, index) => {
      const row = el('row-' + id);
      row.hidden = false;
      el('list').append(row);
      const old = previous?.indexOf(id) ?? -1;
      row.querySelector('.move')!.textContent = old >= 0 && old !== index ? 'Rank ' + (old+1) + ' → ' + (index+1) : '';
    });
    show('empty', !view.ids.length);
    write('empty', view.error || 'This view returned no issues.');
    const path = '/act/issues:' + view.name;
    write('path', path);
    link('json').href = path;
    link('compare-json').href = path;
    link('output').href = path;
    show('output', !!mode && !view.error);
    show('proof', !!mode && !reader);
    show('json', !!mode && !reader);
    write('ids', view.error ? 'Invalid result' : '[' + view.ids.join(', ') + ']');
    write('calls', mode ? ('Server runs in this project · ' + view.runs) : 'Example response · The live server runs the JavaScript.');
    show('share', !!mode && !reader);
    if (!reader) {
      sharing();
      const url = new URL(location.href);
      url.searchParams.delete('implement');
      url.searchParams.set('view', view.name);
      history.replaceState(null, '', url);
    }
  }

  function panel(state: 'inspect' | 'editor' | 'result', kind: string, title: string, story: string) {
    const editing = state === 'editor';
    for (const id of ['inspect', 'editor', 'result']) show(id, state === id);
    show('outcome', state === 'result');
    show('transfer', false);
    show('cancel', editing);
    show('edit', !!mode && !editing && !reader);
    show('add', !!mode && !editing && !reader && view.views.length < maxViews);
    show('more', !editing && !reader);
    show('restore', !editing && !!view.restore && !reader);
    show('implement', !reader && proposals.some(p => p.id === selected));
    el('workspace').classList.toggle('editing', editing);
    el('list').inert = editing;
    views.inert = editing || reader;
    views.setAttribute('aria-disabled', String(editing || reader));
    for (const issue of issues) {
      el('row-' + issue.id).querySelector('button')!.setAttribute('aria-pressed', String(state !== 'result' && selected === issue.id));
    }
    requests.forEach(button => button.hidden = state === 'inspect' && Number(button.dataset.request) === selected);
    write('kind', kind);
    write('title', title);
    write('story', story);
    write('failure', '');
    show('conflict', false);
  }
  function inspect(id: number) {
    selected = id;
    const issue = issues.find(i => i.id === id)!;
    panel('inspect', 'Open · #' + issue.id + ' · ' + issue.replies + ' replies', issue.title, issue.body);
    write('hint', reader ? 'This is a read-only view. Reload to run the saved rule again.'
      : proposals.some(p => p.id === id) ? (mode ? 'You have permission to change the server rule for this temporary project.' : 'Try the suggested change in this tab.') : 'Choose a feature request below to change the tracker.');
  }
  function destination() {
    const add = input('create').checked;
    show('proof', !!mode && !add);
    show('watch', !!mode);
    write('write-method', add ? 'POST' : 'PUT');
    show('naming', add);
    input('name').required = add;
    input('name').readOnly = !mode;
    const name = add ? input('name').value : view.name;
    write('audience', (add ? 'Keep ' + view.name + ' and add /act/issues:' + name : 'Replace the rule at /act/issues:' + name)
      + (mode ? (add ? '. Share it separately.' : '. Everyone with this view link will see the change on refresh.') : ' in this tab.'));
    write('save', mode ? (add ? 'Add view on server' : 'Save to server') : 'Apply in this tab');
  }
  function explain() {
    const suggested = proposal && source.value === proposal.source;
    show('diff', !!suggested && proposal?.id === 122 && view.source === original);
    show('current', !suggested || view.source !== original || proposal?.id !== 122);
    show('suggest', !!proposal && !suggested);
    write('reason', suggested ? proposal!.reason : '');
  }
  function edit(p?: Proposal, add = false) {
    proposal = p;
    if (p) selected = p.id;
    const issue = issues.find(i => i.id === selected)!;
    panel('editor', p ? 'Feature request · #' + issue.id : 'Server function · ' + view.name,
      p ? issue.title : 'Write your own rule', p ? issue.body : 'Try returning the three most popular bugs. Use the issue fields below to filter, sort or limit the list.');
    source.value = p?.source ?? view.source;
    source.readOnly = !mode;
    program.open = p?.id !== 122 || view.source !== original;
    (el('current') as HTMLDetailsElement).open = false;
    write('source-label', mode ? 'Edit full JavaScript' : 'See full JavaScript');
    write('before', view.source);
    const example = issues.find(i => i.id === (p?.id === 119 ? 116 : p?.id === 114 ? 114 : 123))!;
    const { id, votes, daysOpen, label, replies } = example;
    const fields = p?.id === 119 ? { id, label } : p?.id === 114 ? { id, replies, daysOpen } : { id, votes, daysOpen };
    write('excerpt', JSON.stringify(fields).replaceAll(':', ': ').replaceAll(',', ', '));
    write('full-issue', JSON.stringify(example, null, 2));
    write('where', mode ? 'Server-side JavaScript · ' + mode : 'Suggested server code');
    input('create').checked = add;
    input('update').checked = !add;
    input('name').value = p?.name || 'custom' + view.views.length;
    explain();
    destination();
  }

  function result(old?: View, action?: string) {
    const added = action === 'create';
    const restored = action === 'restore';
    const verb = added ? 'added' : restored ? 'restored' : 'updated';
    const route = '/act/issues:' + view.name;
    const first = view.ids[0];
    const summary = old?.ids[0] !== first && first ? '#' + first + ' now comes first.' : 'The view returns ' + view.ids.length + ' issues.';
    panel('result', mode ? 'Server · ' + mode : 'Guided demo · This tab only',
      view.error ? 'The saved rule needs a fix' : view.name + ' ' + verb,
      view.error || summary + (added ? ' Choose ' + old?.name + ' in the view menu to compare.' : ' The URL stayed the same.'));
    write('mobile-summary', view.error ? 'Check the saved rule.' : (mode ? 'Saved on the server. ' : 'Applied in this tab. ') + summary);
    show('transfer', !view.error && !restored);
    const example = link('example-link');
    if (view.source === proposals[1].source) {
      write('related', 'A buyer could add a search for furniture that fits through a doorway. Each neighbour supplies a different width.');
      example.href = '/examples/#marketplace';
      example.textContent = 'See the marketplace search →';
    } else if (view.source === proposals[2].source) {
      write('related', 'A coordinator could use the same idea to show only shifts that still need volunteers.');
      example.href = '/examples/#community';
      example.textContent = 'See the shared calendar view →';
    } else if (view.source === proposals[0].source) {
      write('related', 'A support team could weigh urgency against time waiting. One rule could drive both the inbox and a handover report.');
      example.href = '/examples/#support';
      example.textContent = 'See the support inbox rule →';
    } else {
      write('related', 'A project board could go a step further and move a task into review when it passes the team’s checks.');
      example.href = '/examples/#project';
      example.textContent = 'See a rule that updates a record →';
    }
    write('operation', added ? 'POST /act/modules?verb=issues:' + view.name + '…' : 'PUT ' + route + '/code');
    write('change', 'GET ' + route + ' → ' + (view.error ? 'Invalid result' : '[' + view.ids.join(', ') + ']'));
    write('verify', view.error ? 'Edit the rule or return to a working view.'
      : mode ? (view.link ? 'Refresh your reader link. It runs the saved JavaScript with reader permissions.' : 'The server ran your JavaScript. Try the same request without the tracker, or create a read-only link for another browser.')
        : 'In a live project, clients can request this list directly from the server.');
  }

  async function change(action: string) {
    const old = view;
    view = await request({ action, name: action === 'create' ? input('name').value : view.name,
      source: action === 'restore' ? undefined : source.value });
    render(old.ids);
    result(old, action);
    focus('board');
    if (el('board').getBoundingClientRect().top < 0) el('board').scrollIntoView({ block: 'start' });
  }

  el('implement').onclick = () => { edit(proposals.find(p => p.id === selected), selected !== 122); focus('panel'); };
  el('cancel').onclick = () => { inspect(selected); focus('panel'); };
  el('edit').onclick = () => { edit(); focus('panel'); };
  el('add').onclick = () => { edit(undefined, true); focus('panel'); };
  el('details').onclick = () => focus('panel');
  el('back').onclick = () => focus('board');
  el('suggest').onclick = () => { source.value = proposal!.source; explain(); };
  source.oninput = explain;
  input('name').oninput = input('create').onchange = input('update').onchange = destination;
  el('editor').onsubmit = e => {
    e.preventDefault();
    task(() => change(input('create').checked ? 'create' : 'save'), true);
  };
  el('restore').onclick = () => task(() => change('restore'));
  el('reload').onclick = () => location.reload();
  el('download').onclick = () => {
    const a = document.createElement('a');
    a.download = 'issues.js';
    a.href = URL.createObjectURL(new Blob([source.value], { type: 'text/javascript' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  el('end').onclick = () => {
    if (!confirm('Delete this project and all its reader links?')) return;
    task(async () => {
      if (simulate) simulate({ action: 'end', name: view.name });
      else await manage('end', view.name);
      location.replace(mode ? '/issues/' : '/issues/?guided=1');
    });
  };
  for (const action of ['share', 'revoke'] as const) {
    el(action === 'share' ? 'enable' : action).onclick = () => task(async () => {
      project = await manage(action, view.name);
      view.link = project.views.find(item => item.name === view.name)?.link;
      sharing();
    });
  }
  el('copy').onclick = () => task(async () => {
    await navigator.clipboard.writeText(link('reader').href);
    write('copy', 'Copied');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-request],[data-issue]').forEach(button => {
    button.onclick = () => { inspect(Number(button.dataset.request || button.dataset.issue)); focus('panel'); };
  });

  async function open(name: string, start = false) {
    view = await request({ action: start && !reader ? 'open' : 'read', name });
    render();
    const p = start && !reader && proposals.find(p => p.id === Number(params.get('implement')));
    if (view.error) result();
    else if (p) edit(p, p.id !== 122);
    else inspect(view.ids.includes(122) && !reader ? 122 : (view.ids[0] || 122));
  }
  views.onchange = () => task(() => open(views.value));
  const name = params.get('view');
  if (mode) write('mode', reader ? 'Opening reader view…' : 'Opening your project on ' + mode + '…');
  task(() => open(validName(name) ? name : initial, true));
}
