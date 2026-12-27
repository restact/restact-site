import { LIVE_DEMO } from '../site.config';
import { visitorCheck } from './visitor-check';
import { issues, initial, original, proposals, modulePath, viewComponent, viewPath, validName, guidedResult, maxViews } from './issues';

type View = {
  name: string; ids: number[]; views: string[]; source: string; restore: boolean;
  error?: string; pending?: boolean; link?: string; runs?: number; expires?: number; tag?: string;
};
type Panel = 'editor' | 'inspect' | 'result' | 'preview';
type Proposal = typeof proposals[number];
type Change = { name: string; source?: string; action: string };
type Project = {
  views: { name: string; source: string; tag: string; previous?: string; link?: string }[];
  revision: string; generation: string; limit: number; expires: number; runs: number;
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
  const run = ({ action, name, source }: Change): View => {
    if (!validName(name)) throw Error('Invalid view name.');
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
  return { run, find: (p: Proposal) => [...saved].find(([, rule]) => rule.source === p.source)?.[0] };
}

const liveSite = 'https://demo.restact.org';

async function acceptsVisitors() {
  try {
    const response = await fetch(liveSite + '/_issuetracker/ready', {
      credentials: 'omit', redirect: 'error', cache: 'no-store',
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(2500),
    });
    return response.status === 204;
  } catch {
    return false;
  }
}

export async function init() {
  const el = (id: string) => document.getElementById(id)!;
  const input = (id: string) => el(id) as HTMLInputElement;
  const link = (id: string) => el(id) as HTMLAnchorElement;
  const show = (id: string, visible: boolean) => { el(id).hidden = !visible; };
  const write = (id: string, text: string) => { el(id).textContent = text; };
  const focus = (id: string) => {
    el(id).focus({ preventScroll: true });
    if (matchMedia('(max-width:930px)').matches || el(id).getBoundingClientRect().top < 70) {
      el(id).scrollIntoView({ block: 'start' });
    }
  };
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const reader = hash.has('preview');
  const marker = document.querySelector<HTMLMetaElement>('meta[name=tracker-runtime]');
  const entry = LIVE_DEMO && location.origin === 'https://restact.org' && !marker
    && !reader && !params.has('view') && !params.has('guided');
  const requested = proposals.find(p => p.id === Number(params.get('implement')));
  const exercise = reader ? undefined : requested ?? (entry ? proposals[0] : undefined);
  if (entry && exercise) {
    // Only an original exercise can cross hosts. Keep the guided workspace
    // closed until the decision so a late response can't replace a draft.
    write('mode', 'Connecting to the live demo…');
    show('try-live', false);
    const path = '/issues/?implement=' + exercise.id;
    if (await acceptsVisitors()) {
      location.replace(liveSite + path + '&live=1');
      return;
    }
    link('try-live').href = path;
    write('try-live', 'Try live again ↗');
    show('try-live', true);
  }
  const mode = !params.has('guided') && marker?.content;
  const simulate = mode ? undefined : guided();
  write('demo-mode', mode ? 'Live REST:ACT demo' : 'Guided REST:ACT demo');
  el('demo-mode').classList.toggle('live', !!mode);
  const help = el('about-demo');
  for (const answer of help.querySelectorAll<HTMLElement>('[data-mode]')) {
    answer.hidden = answer.dataset.mode !== (mode ? 'live' : 'guided');
  }
  const helpButton = el('about-toggle');
  helpButton.hidden = reader;
  function showHelp(open: boolean) {
    help.hidden = !open;
    helpButton.setAttribute('aria-expanded', String(open));
  }
  helpButton.onclick = () => showHelp(help.hasAttribute('hidden'));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !help.hidden && !document.querySelector('dialog[open]')) {
      showHelp(false);
      helpButton.focus();
    }
  });
  const views = el('views') as HTMLSelectElement;
  const source = el('source') as HTMLTextAreaElement;
  const program = el('program') as HTMLDetailsElement;
  const controls = '.tracker button, .tracker select, .tracker input, .tracker textarea';
  const requests = document.querySelectorAll<HTMLButtonElement>('[data-request]');
  let view: View;
  let selected = 122;
  let proposal: Proposal | undefined;
  let busy = false;

  let project: Project | undefined;
  let skew = 0;
  let timer: number;
  let lastActivity = 0;
  const sample = () => !!mode && !reader && !project;
  function example(): View {
    return { name: initial, views: [initial], source: original, restore: false, ids: issues.map(i => i.id) };
  }

  function editorHeaders(type: string) {
    const headers = new Headers({ 'Content-Type': type });
    if (project) headers.set('X-Acorn-Project', project.generation);
    return headers;
  }

  async function checked(response: Response) {
    const report = response.headers.get('X-Acorn-Report');
    if (report && /^[0-9a-f]{20}$/.test(report)) {
      write('report-id', report);
      show('report', true);
    }
    const now = Number(response.headers.get('X-Acorn-Now'));
    if (now) skew = now - Date.now();
    if (response.ok) return response.json();
    const result = await response.json().catch(() => ({}));
    const seconds = Number(response.headers.get('Retry-After'));
    const retry = seconds > 0 ? ' Retry in ' + seconds + (seconds === 1 ? ' second.' : ' seconds.') : '';
    throw Object.assign(Error((result.error || 'Request failed.') + retry), { status: response.status });
  }

  // Project administration is separate from executing the view.
  async function manage(action: 'open' | 'resume' | 'status' | 'keep' | 'share' | 'revoke' | 'end', name: string) {
    const siteKey = marker?.dataset.siteKey;
    const proof = action === 'open' && siteKey ? await visitorCheck(siteKey) : undefined;
    return checked(await fetch('/_issuetracker', {
      method: 'POST', headers: editorHeaders('application/json'),
      body: JSON.stringify({ action, name, proof }),
    }));
  }

  async function save(data: Change): Promise<Project> {
    const add = data.action === 'create';
    const headers = editorHeaders('text/javascript');
    headers.set(add ? 'If-None-Match' : 'If-Match', add ? '*' : view.tag!);
    const path = add ? modulePath(data.name) : viewPath(data.name) + '/code';
    const previous = project!.views.find(item => item.name === data.name)?.previous;
    return checked(await fetch(path, {
      method: add ? 'POST' : 'PUT', headers,
      body: data.action === 'restore' ? previous : data.source,
    }));
  }

  async function request(data: Change, exercise?: Proposal): Promise<View> {
    if (simulate) {
      if (reader) throw Error('This link needs the live server.');
      return simulate.run(data);
    }
    let name = data.name;
    let saved = false;
    const headers = new Headers({ Accept: 'application/json' });
    if (reader) {
      const token = hash.get('preview') || '';
      if (!/^[a-f0-9]{48}$/.test(token)) throw Error('Invalid reader link.');
      headers.set('Authorization', 'Bearer ' + token);
    } else if (data.action === 'open' || data.action === 'resume') {
      project = await manage(data.action, name) as Project;
      // Only the resumed project can tell us whether the visitor renamed a view.
      if (exercise) name = target(exercise);
      if (!project.views.some(item => item.name === name)) name = initial;
    } else if (data.action !== 'read') {
      if (data.action !== 'restore') write('save-progress', data.action === 'create' ? 'Adding your view…' : 'Saving JavaScript…');
      project = await save(data);
      if (data.action !== 'restore') write('save-progress', 'Saved. Running on the server…');
      saved = true;
    }

    if (!reader && project) headers.set('X-Acorn-Project', project.generation);
    let response: Response;
    try {
      // Access checks its own cookie before the hosted reader GET reaches Acorn.
      // The launcher authorizes the reader token alone, even with an editor cookie.
      const credentials = reader && !marker?.dataset.siteKey ? 'omit' : 'same-origin';
      response = await fetch(viewPath(name), { headers, credentials, redirect: 'error' });
      if (!response.ok && response.status !== 422) await checked(response);
    } catch (error) {
      // A successful write followed by a failed read must never prompt another upload.
      if (!saved || !project || (error as { status?: number }).status === 410) throw error;
      const item = project.views.find(v => v.name === name)!;
      return { ...item, views: project.views.map(v => v.name), restore: !!item.previous,
        pending: true, ids: [], runs: project.runs, error: 'Saved on the server. The result is unavailable. ' + (error as Error).message };
    }
    const runs = Number(response.headers.get('X-Acorn-Runs'));
    if (reader) {
      return { name, ids: await checked(response), runs, expires: Number(response.headers.get('X-Acorn-Expires')),
        views: [name], source: '', restore: false };
    }
    // An edit in another tab may have changed the source or view menu.
    if (!project) throw Error('Open the project first.');
    if (response.headers.get('X-Acorn-Revision') !== project.revision) project = await manage('resume', name) as Project;
    else project.expires = Number(response.headers.get('X-Acorn-Expires'));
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
    show('fallback', false);
    el('problem').after(el('fallback'));
    const lock = (value: boolean) => document.querySelectorAll<HTMLInputElement>(controls).forEach(e => e.disabled = value);
    lock(true);
    try { await work(); }
    catch (error) {
      const e = error as Error & { status?: number };
      if (e.status === 410 && !reader) return expired();
      const temporary = e.status === 429 || e.status === 503 || e.status === 502 || e.status === 504 || e instanceof TypeError;
      if (reader && ((!view && !temporary) || e.status === 410 || e.status === 422)) {
        show('workspace', false);
        show('closed-link', true);
        write('mode', 'Read only');
        el('closed-title').after(el('problem'));
        write('problem', e.status === 422 ? 'The saved rule did not return a valid issue list.' : e.message);
        write('closed-reason', e.status === 410
          ? 'You can still try the same exercise in your own copy of Acorn.'
          : 'Ask the person who shared this link to check their rule.');
        el('closed-link').focus({ preventScroll: true });
        el('closed-link').scrollIntoView({ block: 'start', behavior: 'instant' });
        return;
      }
      write(draft ? 'failure' : 'problem', e instanceof TypeError ? 'Connection lost. Check the saved view before resubmitting a change.' : e.message);
      if (!view || temporary || (e.status === 403 && sample())) {
        show('reopen', !view);
        if (reader) {
          write('reopen', 'Retry this reader link');
          link('reopen').onclick = event => { event.preventDefault(); location.reload(); };
        }
        show('fallback', true);
        const suggestion = proposals.find(p => p.id === selected);
        const fallback = location.origin === liveSite ? 'https://restact.org' : '';
        link('try-guided').href = fallback + '/issues/?guided=1' + (suggestion ? '&implement=' + selected : '');
        if (!view) write('mode', reader ? 'Reader view unavailable' : 'Project unavailable');
      }
      if (draft && e.status === 412) {
        const snapshot: Project | null = await manage('resume', view.name).catch(() => null);
        const latest = snapshot?.views.find(item => item.name === view.name);
        if (latest) { write('latest', latest.source); show('conflict', true); }
      }
      if (view) views.value = view.name;
      if (draft) {
        const fallback = el('fallback');
        if (!fallback.hidden) el('failure').after(fallback);
        (fallback.hidden ? el('failure') : fallback).scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    } finally {
      busy = false;
      lock(false);
      if (view && !el('editor').hidden) updateSave();
    }
  }

  function sharing() {
    write('share-label', view.link ? 'Manage read-only link' : 'Share a read-only link');
    show('enable', !view.link);
    show('shared', !!view.link);
    write('copy', 'Copy link');
    if (view.link) link('reader').href = '/issues/?view=' + viewComponent(view.name) + '#preview=' + encodeURIComponent(view.link);
    else link('reader').removeAttribute('href');
  }

  function render(previous?: number[]) {
    show('workspace', true);
    updateClock();
    const live = !!mode && !sample();
    show('end', !reader && !sample());
    if (!mode) write('end', 'Start over');
    show('export', !!project);
    show('wire', !!mode);
    show('reading-view', reader);
    if (reader) write('reading-view', 'Shared view · ' + view.name);
    const names = view.views;
    views.replaceChildren(...names.map(name => new Option(name, name)));
    views.value = view.name;
    write('list-title', view.source === original ? 'Most votes first' : 'Current view · ' + view.name);
    write('count', view.ids.length + (view.ids.length === 1 ? ' issue' : ' issues'));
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
    localView();
    const path = viewPath(view.name);
    write('read-label', live ? 'GET' : 'Example');
    write('path', path);
    link('json').href = path;
    for (const id of ['output', 'mobile-output']) {
      link(id).href = path;
      show(id, live && !view.error);
    }
    write('ids', view.pending ? 'Awaiting server response' : view.error ? 'Invalid result' : '[' + view.ids.join(', ') + ']');
    write('calls', sample() ? 'Sample list. The server hasn’t run the rule yet.' : mode ? 'Runs on ' + mode + ' · ' + view.runs : '');
    if (!reader) {
      sharing();
      const url = new URL(location.href);
      // The handoff flag bypasses the public bookmark redirect only once.
      url.searchParams.delete('live');
      if (sample()) url.searchParams.delete('view');
      else {
        url.searchParams.delete('implement');
        url.searchParams.set('view', view.name);
      }
      history.replaceState(null, '', url);
    }
  }

  function updateDetails(state: Panel, add = false) {
    const editing = state === 'editor';
    const saved = state === 'result';
    show('read', !saved);
    show('receipt', saved);
    show('operation', false);
    show('run', sample() && !add);
    write('run', editing ? 'Run original first' : 'Run on server →');
    show('json', !!project && !add && !view.error && !saved);
    show('share', !!mode && !reader && !add);
    write('network', editing
      ? 'When you save, ' + (add ? 'POST creates the view.' : 'PUT updates the rule.') + ' The next GET returns the issue numbers in order.'
      : saved ? 'The first request sends your code. The GET returns the issue numbers in order.'
      : sample() ? 'Run the original rule to see the GET request.'
      : 'Reload the page and open the GET response to see the issue numbers in order.');
  }

  function localView() {
    const details = el('local-view') as HTMLDetailsElement;
    details.open = false;
    details.hidden = reader || !!view.error || sample() || !validName(view.name);
    if (details.hidden) return;
    // Only the validated route name enters the shell. Source travels as a file.
    const name = view.name;
    write('local-source', name + '.js ↓');
    write('local-ids', JSON.stringify(view.ids));
    const commands = (install: boolean) => [
      '(',
      'set -e',
      'base=http://127.0.0.1:8080',
      'curl -fsS -o /dev/null -X PUT "$base/act/issues" \\',
      '  -H "' + (install ? 'If-None-Match' : 'If-Match') + ': *" \\',
      '  -H "Content-Type: application/json" \\',
      '  --data-binary @issues.json',
      ...(install ? [
        'curl -fsS -o /dev/null \\',
        '  "$base' + modulePath(name) + '" \\',
        '  -H "If-None-Match: *" \\',
        '  -H "Content-Type: text/javascript" \\',
        '  --data-binary @' + name + '.js',
      ] : []),
      'curl -fsS "$base/act/issues:' + name + '"',
      'echo',
      ')',
    ].join('\n');
    write('local-commands', commands(true));
    write('local-update', commands(false));
    const preset = proposals.find(p => p.source === view.source);
    write('local-experiment', preset?.experiment ?? (view.source === original
      ? 'Give #123 100 votes. It should take the lead.'
      : 'Replace one issue with a sample record from your app. Keep the fields your rule reads and predict the returned IDs.'));
  }

  function panel(state: Panel, kind: string, title: string, story: string) {
    const editing = state === 'editor';
    for (const id of ['inspect', 'editor', 'result', 'preview']) show(id, state === id);
    show('outcome', state === 'result');
    if (!editing) updateDetails(state);
    if (state === 'result') el('board').setAttribute('aria-describedby', 'mobile-summary');
    else el('board').removeAttribute('aria-describedby');
    show('to-preview', reader);
    show('example-link', false);
    show('views-label', !editing && !reader);
    show('views', !editing && !reader);
    show('list-title', editing);
    show('cancel', editing);
    show('edit', !!mode && !editing && !reader);
    show('add', !!mode && !editing && !reader && view.views.length < maxViews);
    show('next', !editing && !reader && !view.error);
    show('copy-demo', state === 'result' && !view.error && !!proposal);
    write('copy-demo', proposal ? 'Copy exercise link for #' + proposal.id : '');
    write('copied-demo', '');
    show('demo-address', false);
    show('examples', true);
    show('restore', !editing && !!view.restore && !reader);
    show('implement', !reader && proposals.some(p => p.id === selected));
    el('workspace').classList.toggle('panel-first', editing || state === 'inspect' || reader);
    el('list').inert = editing;
    views.inert = editing || reader;
    views.setAttribute('aria-disabled', String(editing || reader));
    for (const issue of issues) {
      el('row-' + issue.id).querySelector('button')!.setAttribute('aria-pressed', String(state !== 'result' && state !== 'preview' && selected === issue.id));
    }
    requests.forEach(button => button.hidden = Number(button.dataset.request) === selected && (state === 'inspect' || !!proposal));
    write('kind', kind);
    write('title', title);
    write(state === 'result' ? 'result-summary' : 'story', story);
    show('story', state !== 'result');
    write('failure', '');
    show('fallback', false);
    show('conflict', false);
  }
  // Compare only the returned IDs and the public catalog. The reader never receives source.
  const votes = issues.map(i => i.id);
  const idsText = (ids: number[]) => '[' + ids.join(', ') + ']';
  function preview(previous?: number[]) {
    const ids = view.ids;
    const first = issues.find(issue => issue.id === ids[0]);
    const same = idsText(ids) === idsText(votes);
    const title = !first ? 'No issues matched' : same ? 'The order matches the vote count'
      : ids.length < votes.length ? ids.length + ' of ' + votes.length + ' issues returned'
      : first.id !== votes[0] ? '#' + first.id + ' comes first' : 'The issue order changed';
    const story = first && first.id !== votes[0]
      ? 'The dark theme has the most votes. This rule puts “' + first.title + '” first.'
      : 'You’re seeing the list that the editor’s rule returned.';
    panel('preview', 'Read only', title, story);
    write('reader-path', 'GET /act/issues:' + view.name);
    write('original-ids', idsText(votes));
    write('shared-ids', idsText(ids));
    const changed = previous && previous[0] && first && first.id !== previous[0]
      ? 'The top issue changed from #' + previous[0] + ' to #' + first.id + '.'
      : 'The server returned a different list.';
    write('compared', !previous ? '' : idsText(previous) === idsText(ids)
      ? 'The server returned the same IDs.' : changed);
  }

  function inspect(id: number) {
    proposal = undefined;
    selected = id;
    const issue = issues.find(i => i.id === id)!;
    const p = proposals.find(p => p.id === id);
    panel('inspect', (p ? 'Feature request #' : 'Issue #') + issue.id + ' · ' + issue.replies
      + (issue.replies === 1 ? ' reply' : ' replies'), issue.title, issue.body);
    const applied = p && view.name === target(p) && view.source === p.source;
    write('implement', applied ? 'See the result →' : 'Review the suggested rule →');
    write('hint', reader ? ''
      : applied ? 'This view already uses the suggested rule.'
      : id === 122 ? (mode ? 'Acorn normally puts the issue with the most votes first. Try changing that rule in your own copy.'
        : 'Acorn normally puts the issue with the most votes first. Try the suggested rule in this tab to see how the order changes.')
      : p ? (mode ? 'Try this filter in your own copy of Acorn.' : 'Try this filter in this tab to see which issues match.')
      : 'Choose a feature request under “What’s next?” to try a different rule.');
  }
  function options(open: boolean) {
    show('destination', open);
    el('options').setAttribute('aria-expanded', String(open));
    write('options', open ? 'Hide options' : 'Save options');
  }

  function updateSave() {
    const add = input('create').checked;
    const unchanged = !add && source.value === view.source;
    (el('save') as HTMLButtonElement).disabled = busy || unchanged;
    write('save', unchanged ? 'No changes to save'
      : mode ? (add ? 'Add view on server' : 'Save change to server') : 'Apply in this tab');
  }

  function destination() {
    const add = input('create').checked;
    updateDetails('editor', add);
    show('naming', add);
    input('name').required = add;
    // Hidden text fields still participate in pattern validation unless read-only.
    input('name').readOnly = !mode || !add;
    write('audience', add ? (mode ? 'The new view gets its own URL. ' : 'This adds a view in this tab. ') + 'Your “' + view.name + '” view stays the same.'
      : view.link ? 'Readers of ' + view.name + ' will see the change on refresh.'
      : !el('destination').hidden ? 'Replace the rule for ' + view.name + ' in ' + (mode ? 'your project.' : 'this tab.') : '');
    updateSave();
  }
  function explain() {
    updateSave();
    const suggested = proposal && source.value === proposal.source;
    show('diff', !!suggested && proposal?.id === 122 && view.source === original);
    show('current', !suggested || view.source !== original || proposal?.id !== 122);
    show('suggest', !!proposal && !suggested);
    show('code-tools', !suggested);
    show('prediction', !!suggested);
    write('prediction', suggested ? proposal!.reason : '');
  }
  function edit(p?: Proposal, add = false) {
    proposal = p;
    if (p) selected = p.id;
    const issue = issues.find(i => i.id === selected)!;
    panel('editor', p ? 'Feature request #' + issue.id : 'Edit rule · ' + view.name,
      p ? issue.title : 'Write your own rule', p ? p.description : 'Try returning the three issues with the most votes. You can use any of the fields in the sample issue.');
    source.value = p?.source ?? view.source;
    source.readOnly = !mode;
    program.open = !p || (p.id === 122 && view.source !== original);
    (el('current') as HTMLDetailsElement).open = false;
    write('source-label', mode ? 'Edit full JavaScript' : 'See full JavaScript');
    write('before', view.source);
    const example = issues.find(i => i.id === (p?.id === 119 ? 116 : p?.id === 114 ? 114 : 123))!;
    const { id, votes, daysOpen, label, replies } = example;
    const fields = p?.id === 119 ? { id, label } : p?.id === 114 ? { id, replies, daysOpen } : { id, votes, daysOpen };
    write('excerpt', JSON.stringify(fields).replaceAll(',', ', '));
    write('full-issue', JSON.stringify(example, null, 2));
    write('where', p ? '' : 'Server-side JavaScript');
    options(false);
    input('create').checked = add;
    input('update').checked = !add;
    // A visitor may already have a different rule under the suggested name.
    const base = p?.name || 'custom' + view.views.length;
    let name = base;
    for (let n = 2; view.views.includes(name); n++) name = base + n;
    input('name').value = name;
    explain();
    destination();
  }

  function target(p: Proposal) {
    return project?.views.find(item => item.source === p.source)?.name
      ?? simulate?.find(p) ?? (p.id === 122 ? initial : p.name);
  }

  function offer(p: Proposal) {
    if (view.name === target(p) && view.source === p.source) {
      proposal = p;
      selected = p.id;
      result(undefined, 'reopen');
    } else edit(p, p.id !== 122);
  }

  function result(old?: View, action?: string) {
    const added = action === 'create';
    const restored = action === 'restore';
    const reopened = action === 'reopen';
    const route = viewPath(view.name);
    const first = view.ids[0];
    const previous = !added && old && !old.error && !view.error ? old.ids : undefined;
    // The server returns IDs only. Explain the scores only for the exact sample rule and result.
    const scored = view.source === proposals[0].source && idsText(view.ids) === idsText(guidedResult(view.source));
    const title = reopened ? 'The rule for #' + selected + (mode ? ' is already saved' : ' is already applied')
      : restored ? 'Previous rule restored'
      : scored ? 'The export bug is now first'
      : !first ? 'No issues matched'
      : added ? 'Your new view is ready' : 'Your rule returned ' + view.ids.length + (view.ids.length === 1 ? ' issue' : ' issues');
    const summary = scored ? 'Each day counts as one extra vote. That puts the 90-day-old bug ahead of the dark theme.'
      : !first ? 'Try changing the filter to include more issues.'
      : view.ids.length === 1 ? 'Only “' + issues.find(issue => issue.id === first)!.title + '” matched.'
      : '“' + issues.find(issue => issue.id === first)!.title + '” leads the list of ' + view.ids.length + ' issues.';
    const status = view.error || reopened ? 'View · ' + view.name
      : mode ? 'Saved on the server' : 'Applied in this tab';
    panel('result', status,
      view.pending ? 'Rule saved' : view.error ? 'The saved rule needs a fix' : title,
      view.error || summary + (added ? ' Choose ' + old?.name + ' from the View menu to compare.' : ''));
    show('scores', scored);
    show('retry-result', !!view.pending);
    write('details', previous ? 'Compare ↓' : 'Details ↓');
    write('mobile-summary', view.pending ? 'Rule saved. Request the result again.' : view.error ? 'Check the saved rule.'
      : status + '. ' + title + '.');
    show('example-link', !view.error && !restored);
    show('examples', !!view.error || restored);
    const example = link('example-link');
    if (view.source === proposals[1].source) {
      example.href = '/examples/#marketplace';
      example.textContent = 'Filter furniture by doorway width →';
    } else if (view.source === proposals[2].source) {
      example.href = '/examples/#community';
      example.textContent = 'Find shifts that still need volunteers →';
    } else if (view.source === proposals[0].source) {
      example.href = '/examples/#support';
      example.textContent = 'Rank support tickets by urgency →';
    } else {
      example.href = '/examples/#project';
      example.textContent = 'Move a task to review when tests pass →';
    }
    show('operation', !!mode && !!action && !reopened);
    if (reopened) write('network', 'The GET reads the saved view. No code was uploaded.');
    else if (!action) write('network', 'Select the GET and inspect the response to see why the view failed.');
    write('operation', added ? 'POST /act/modules?verb=issues:' + view.name + '…' : 'PUT ' + route + '/code');
    write('change', mode ? 'GET ' + route : 'Example only · No request sent');
    show('prior', !!previous);
    write('prior-ids', previous ? idsText(previous) : '');
    write('result-label', previous ? 'After' : 'Result');
    write('result-ids', view.pending ? 'Unavailable' : view.error ? 'Invalid result' : idsText(view.ids));
    const savedView = !!mode && !!project && !view.error;
    show('proof', savedView);
    for (const id of ['bot', 'mobile-bot']) {
      show(id, savedView);
      if (savedView) link(id).href = '/start/app/?view=' + viewComponent(view.name) + '#triage';
      else link(id).removeAttribute('href');
    }
    el('outcome').classList.toggle('problem', !!view.error);
    write('proof', !view.ids.length
      ? 'Run the triage bot to see what it reports when the list is empty.'
      : 'The triage bot asks the server for the same list. Run it to see which issue it reports first.');
  }

  function updateClock() {
    clearTimeout(timer);
    show('session-note', false);
    show('recover', false);
    if (!mode) return write('mode', entry ? 'Live demo unavailable. Try the presets in this tab.' : 'Presets only');
    if (sample()) return write('mode', '');
    const expires = project?.expires ?? view.expires!;
    const time = new Date(expires - skew).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    write('mode', (reader ? 'Read only · ' : '') + 'Expires at ' + time);
    if (!project) return;
    const left = expires - skew - Date.now();
    if (left > 60_000) {
      timer = window.setTimeout(updateClock, left - 60_000);
      return;
    }
    const canExtend = expires < project.limit;
    write('notice', canExtend ? 'Your project and its links expire in less than a minute. Choose Keep working to extend the session.'
      : 'Your project ends in less than a minute. Download your views to keep the code.');
    show('keep', canExtend);
    show('dismiss', false);
    show('session-note', true);
    // Other tabs may have extended this project. Checking never renews it.
    timer = window.setTimeout(() => checkSession('status'), Math.max(100, left));
  }

  async function checkSession(action: 'keep' | 'status') {
    const current = project;
    if (!current) return;
    clearTimeout(timer);
    if (busy) {
      timer = window.setTimeout(() => checkSession('status'), 1000);
      return;
    }
    try {
      const { expires } = await manage(action, view.name);
      if (current !== project) return;
      current.expires = Math.max(current.expires, expires);
      updateClock();
    } catch (error) {
      if (current !== project) return;
      if (busy) {
        timer = window.setTimeout(() => checkSession('status'), 1000);
        return;
      }
      if ((error as { status?: number }).status === 410) return expired();
      write('notice', 'Could not check the project. Download your work while we retry.');
      show('session-note', true);
      timer = window.setTimeout(() => checkSession('status'), 5000);
    }
  }

  function typing() {
    if (project && Date.now() - lastActivity >= 30_000) {
      lastActivity = Date.now();
      void checkSession('keep');
    }
  }

  function refreshDraft() {
    write('before', view.source);
    show('conflict', false);
    explain();
    destination();
  }

  function expired() {
    const editing = !!view && !el('editor').hidden;
    if (editing && !input('create').checked && view.name !== initial) {
      input('name').value = view.name;
      input('create').checked = true;
    }
    const snapshot = project?.views.map(({ name, source }) => ({ name, source }));
    project = undefined;
    view = example();
    render();
    if (editing) {
      refreshDraft();
      if (!proposal) write('kind', 'Server function · ' + (input('create').checked ? input('name').value : initial));
    }
    else inspect(selected);
    write('notice', editing ? 'Project expired. Your draft is still in this tab. Save to start a new project.'
      : 'Project expired. Its links have closed. Run, save or share to start again.');
    show('keep', false);
    show('dismiss', true);
    show('recover', !!snapshot);
    el('recover').onclick = () => download('acorn-views.json', JSON.stringify(snapshot, null, 2), 'application/json');
    show('session-note', true);
  }

  async function activate(saving = false) {
    if (!sample()) return;
    if (saving) write('save-progress', 'Opening your project…');
    else write('mode', 'Opening your project…');
    try {
      view = await request({ action: 'open', name: initial });
    } catch (error) {
      project = undefined;
      write('mode', '');
      throw error;
    }
    // A first save renders the project with its result, so the controls don't shift mid-request.
    if (saving && view.source === original) return;
    render();
    if (el('editor').hidden) inspect(selected);
    else refreshDraft();
    if (view.source !== original) {
      throw Error('Another tab changed the rule. Review the saved function before continuing.');
    }
  }

  async function change(action: string) {
    const opening = sample();
    await activate(true);
    const old = view;
    try {
      view = await request({ action, name: action === 'create' ? input('name').value : view.name,
        source: action === 'restore' ? undefined : source.value });
    } catch (error) {
      if (opening) {
        render();
        refreshDraft();
      }
      throw error;
    }
    render(old.ids);
    result(old, action);
    focus('board');
  }

  el('implement').onclick = () => task(async () => {
    const p = proposals.find(p => p.id === selected)!;
    const name = target(p);
    if (view.views.includes(name) && (view.name !== name || view.source === p.source)) await open(name, false, p);
    else offer(p);
    focus(el('editor').hidden ? 'board' : 'panel');
  });
  el('cancel').onclick = () => { inspect(selected); focus('panel'); };
  el('edit').onclick = () => { edit(); focus('panel'); };
  el('add').onclick = () => { edit(undefined, true); focus('panel'); };
  el('to-preview').onclick = () => { preview(); focus('panel'); };
  el('refresh').onclick = async () => {
    await task(async () => {
      const previous = view.ids;
      view = await request({ action: 'read', name: view.name });
      render();
      preview(previous);
    });
    if (!el('workspace').hidden) el('refresh').focus({ preventScroll: true });
  };
  el('details').onclick = () => focus('panel');
  el('back').onclick = () => focus('board');
  el('suggest').onclick = () => { source.value = proposal!.source; explain(); };
  source.oninput = () => { explain(); typing(); };
  input('name').oninput = typing;
  input('create').onchange = input('update').onchange = destination;
  el('keep').onclick = () => checkSession('keep');
  el('dismiss').onclick = () => show('session-note', false);
  el('options').onclick = () => {
    options(!!el('destination').hidden);
    destination();
    if (!el('destination').hidden) input(input('create').checked ? 'create' : 'update').focus();
  };
  el('run').onclick = () => task(async () => { await activate(); focus('json'); }, !el('editor').hidden);
  el('editor').onsubmit = e => {
    e.preventDefault();
    task(async () => {
      try { await change(input('create').checked ? 'create' : 'save'); }
      finally { write('save-progress', ''); }
    }, true);
  };
  el('retry-result').onclick = () => task(() => open(view.name));
  el('restore').onclick = () => task(() => change('restore'));
  el('reload').onclick = () => location.reload();
  el('local-source').onclick = () => download(view.name + '.js', view.source, 'text/javascript');
  el('download').onclick = () => download('issues.js', source.value, 'text/javascript');
  el('export').onclick = () => {
    const rules = project!.views.map(({ name, source }) => ({ name, source }));
    download('acorn-views.json', JSON.stringify(rules, null, 2), 'application/json');
  };
  function download(name: string, body: string, type: string) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(new Blob([body], { type }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  el('end').onclick = () => {
    if (!confirm(simulate ? 'Reset the demo and clear the changes in this tab?' : 'Delete this project and all its read-only links?')) return;
    task(async () => {
      if (simulate) simulate.run({ action: 'end', name: view.name });
      else await manage('end', view.name);
      location.replace(mode ? '/issues/' : '/issues/?guided=1');
    });
  };
  for (const action of ['share', 'revoke'] as const) {
    el(action === 'share' ? 'enable' : action).onclick = () => task(async () => {
      await activate();
      project = await manage(action, view.name) as Project;
      updateClock();
      view.link = project.views.find(item => item.name === view.name)?.link;
      sharing();
      if (!el('editor').hidden) destination();
    });
  }
  el('copy-demo').onclick = async () => {
    if (!proposal) return;
    // Use the configured public exercise, never the current URL or the private reader link.
    const url = new URL(el('copy-demo').dataset.demo!, location.origin);
    url.searchParams.set('implement', String(proposal.id));
    try {
      await navigator.clipboard.writeText(url.href);
      write('copied-demo', 'Link copied. It opens the original exercise without your changes.');
    } catch {
      show('demo-address', true);
      input('exercise').value = url.href;
      input('exercise').select();
    }
  };
  el('copy').onclick = () => task(async () => {
    await navigator.clipboard.writeText(link('reader').href);
    write('copy', 'Copied');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-request],[data-issue]').forEach(button => {
    button.onclick = () => { inspect(Number(button.dataset.request || button.dataset.issue)); focus('panel'); };
  });

  async function open(name: string, start = false, exercise?: Proposal) {
    if (start && sample() && !marker?.hasAttribute('data-resume')) view = example();
    else view = await request({ action: start && !reader ? 'resume' : 'read', name }, exercise);
    render();
    if (reader) preview();
    else if (view.error) result();
    else if (exercise) offer(exercise);
    else inspect(view.ids.includes(122) ? 122 : (view.ids[0] || 122));
  }
  views.onchange = () => task(() => open(views.value));
  const name = params.get('view');
  if (mode) write('mode', reader ? 'Opening the shared view…' : 'Opening Acorn…');
  task(() => open(exercise ? target(exercise) : validName(name) ? name : initial, true, exercise));
}
