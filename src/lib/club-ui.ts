import { rules, starter, skip, extra, sample, valid, type Rule } from './club';

interface View {
  last: string;
  ids: string[];
  source?: string;
  tag?: string;
  link?: string;
  restore?: boolean;
  added?: boolean;
  conditional?: boolean;
  privateUpload?: boolean;
  error?: string;
}
interface Demo {
  last: string;
  saved: Partial<Record<Rule, string>>;
  previous: Partial<Record<Rule, string>>;
}
const storage = 'restact-club-v1';
function readDemo(): Demo {
  try {
    const raw = sessionStorage.getItem(storage);
    if (raw) return JSON.parse(raw);
  } catch { /* The demo also works in memory. */ }
  return { last: 'Kites', saved: { fits: starter }, previous: {} };
}

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const link = (id: string) => el<HTMLAnchorElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
const show = (id: string, visible: boolean) => { el(id).hidden = !visible; };
const write = (id: string, value: string) => { el(id).textContent = value; };

export function init() {
  const url = new URL(location.href);
  const preview = new URLSearchParams(url.hash.slice(1)).get('preview');
  const reader = preview !== null;
  const host = document.querySelector<HTMLMetaElement>('meta[name=club-runtime]');
  const runtime = reader || host?.hasAttribute('data-editor') ? host?.content : undefined;
  const demo = readDemo();
  const source = el<HTMLTextAreaElement>('source');
  const rule: Rule = url.searchParams.get('rule') === rules[1] ? rules[1] : rules[0];
  const n = Number(url.searchParams.get('players'));
  let players = Number.isInteger(n) && n >= 2 && n <= 8 ? n : 4;
  let state: View;
  let base: View;
  let adding = false;
  let pending = false;
  let edited = false;
  let lastRequest = '';
  const page = (name: Rule) => '/club/?players=' + players + (name === 'fits' ? '' : '&rule=' + name);
  const path = (name: Rule) => (runtime === 'restact-js' ? '/restact' : '') + '/act/shelf:' + name;
  const target = () => adding ? rules[1] : rule;

  async function api(action: string, fields: object = {}) {
    const response = await fetch('/_club', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, rule, players, ...(reader ? { preview } : {}), ...fields }),
    });
    const data = await response.json();
    if (!response.ok) throw Object.assign(Error(data.error), { status: response.status });
    return data;
  }

  function render(result: View) {
    const ids = result.error || !valid(result.ids) ? [] : result.ids;
    const list = el('games');
    for (const item of list.querySelectorAll<HTMLElement>('[data-game]')) item.hidden = true;
    const names: string[] = [];
    for (const id of ids) {
      const item = list.querySelector<HTMLElement>(`[data-game="${id}"]`)!;
      list.append(item);
      item.hidden = false;
      names.push(item.querySelector('strong')!.textContent!);
    }
    write('count', String(players));
    write('last', result.last);
    write('question', rule === 'fits' ? 'What can we play?' : 'Room for one more?');
    write('empty', result.error || 'No games match. Try another player count.');
    show('empty', !ids.length);
    write('matches', players + ' players. ' + (names.join(', ') || el('empty').textContent));
    write('club-mode', reader ? 'Read only' : runtime || 'Guided demo');
    if (reader) return;
    show('record', true);
    const repeat = names.includes(result.last);
    write('why', repeat ? 'Why is ' + result.last + ' still here?' : 'What about a rematch?');
    write('story', repeat
      ? result.last + ' fits your group, but you played it last week. The club records the last game. Its filter only checks the player count.'
      : 'Try four players and set last week’s game to Kites. The filter only checks the player count, so Kites comes up again.');
    write('next', runtime ? (result.link
      ? 'Refresh the read-only link to check the result as a club member.'
      : 'Create a read-only link to check the result as a club member.')
      : 'This example runs in your tab. On a server, anyone using this rule gets the new result on their next request.');
    el<HTMLSelectElement>('game').value = result.last;
    if (runtime) {
      show('share', true);
      show('enable', !result.link);
      show('sharing', !result.link);
      show('shared', !!result.link);
      if (result.link) link('reader').href = page(rule) + '#preview=' + result.link;
      write('copy', 'Copy link');
    }
    for (const name of rules) link(name).href = page(name);
    link(rule).setAttribute('aria-current', 'page');
    show('rules', !!result.added && !!el('edit').hidden);
    show('restore', !!result.restore);
    show('restore-note', !!result.restore);
    show('another', !result.added && !!el('edit').hidden);
    write('requests', lastRequest + 'GET ' + path(rule) + '?input=' + players + '\n'
      + (result.error ? 'No valid result' : JSON.stringify(ids)));
  }

  async function refresh() {
    if (runtime) state = await api('view');
    else {
      const saved = demo.saved[rule];
      if (!saved) throw Error('This rule hasn’t been added in this tab. Open the player filter to add it.');
      state = { source: saved, last: demo.last, ids: sample(players, saved, demo.last),
        restore: !!demo.previous[rule], added: !!demo.saved.roomForOneMore };
    }
    render(state);
  }

  async function run(task: () => Promise<void>) {
    if (pending) return;
    pending = true;
    const controls = document.querySelectorAll<HTMLButtonElement>('.desk button, [data-shelf] button');
    controls.forEach(b => b.disabled = true);
    write('problem', ''); write('failure', '');
    try { await task(); }
    catch (error) {
      if (reader) {
        document.querySelector<HTMLElement>('[data-shelf]')!.hidden = true;
        write('problem', 'This preview is unavailable. Ask the editor for a new link.');
      } else {
        if (!state) {
          show('recover', true);
          show('guide', false);
          document.querySelector<HTMLElement>('[data-shelf]')!.hidden = true;
        }
        write(el('edit').hidden ? 'problem' : 'failure', (error as Error).message || 'Could not reach the club.');
      }
    } finally {
      pending = false;
      controls.forEach(b => b.disabled = false);
      button('minus').disabled = players === 2;
      button('plus').disabled = players === 8;
    }
  }

  function bind(id: string, fn: () => void | Promise<void>) {
    el(id).onclick = event => {
      event.preventDefault();
      void run(async () => { await fn(); });
    };
  }

  for (const [id, step] of [['minus', -1], ['plus', 1]] as const) {
    bind(id, async () => {
      players += step;
      history.replaceState(null, '', page(rule) + (reader ? location.hash : ''));
      await refresh();
    });
  }
  if (reader) {
    for (const id of ['edit-rule', 'guide', 'more']) show(id, false);
    write('mode', 'Read-only preview · Refresh to see the latest suggestions.');
    void run(async () => {
      if (!runtime) throw Error();
      await refresh();
    });
    return;
  }
  if (runtime) {
    write('mode', 'Local editor · This club and its links last until the server stops.');
    write('first-tip', 'Create a read-only link before saving, then refresh it in a second browser to see the change.');
    write('http-title', 'See the HTTP requests');
    source.readOnly = false;
    show('download', true);
  }
  function panel(name: 'lesson' | 'edit' | 'after') {
    for (const id of ['lesson', 'edit', 'after']) show(id, id === name);
    show('another', name !== 'edit' && !state.added);
    show('rules', name !== 'edit' && !!state.added);
    show('edit-rule', name !== 'edit');
  }
  function preset(text: string) {
    source.value = text;
    source.dispatchEvent(new Event('input'));
  }
  source.oninput = () => {
    button('suggest').setAttribute('aria-pressed', String(source.value === (adding ? extra : skip)));
    button('original').setAttribute('aria-pressed', String(source.value === starter));
  };
  function edit(create = false) {
    if (!state) return;
    base = state;
    adding = create;
    panel('edit');
    show('compare', false);
    write('target', 'shelf:' + target() + ' · JavaScript');
    write('edit-title', adding ? 'Room for one more?' : rule === 'fits' ? 'Edit the player filter' : 'Edit the second rule');
    write('hint', (adding ? 'Change the upper bound to include one extra player.' : 'Return game IDs. Try leaving out last week’s game.')
      + (runtime ? ' You can also type your own JavaScript.' : ' Choose a preset below.'));
    write('suggest', adding ? 'Allow one more player' : 'Skip the last game');
    write('save', adding ? (runtime ? 'Upload new rule' : 'Add rule') : 'Save rule');
    const effect = adding ? 'Creates shelf:roomForOneMore with its own link. The player filter stays as it is.'
      : 'Replaces shelf:' + rule + ' for everyone using this rule. The link and permissions stay the same.';
    write('scope', runtime ? effect + (adding ? ' Only you and readers you invite can use it here.' : ' Readers may see different results.')
      + (adding && !state.privateUpload ? ' This runtime can expose source on upload. Use sample code only.' : '')
      + (!state.conditional ? ' Use one editor at a time.' : '') : 'In this tab only. ' + (adding ? 'The two filters will have separate links.' : 'The shelf and link stay the same.'));
    preset(adding ? extra : state.source!);
    requestAnimationFrame(() => button('suggest').focus({ preventScroll: true }));
    el('edit').scrollIntoView({ block: 'nearest' });
  }

  function outcome(title: string) {
    edited = true;
    panel('after');
    write('outcome', state.error ? 'Check the saved rule' : title);
    write('effect', state.error ? 'The saved rule couldn’t return a valid list. Edit it again or restore the previous version.'
      : rule === 'roomForOneMore' ? 'This rule has its own link. Use Player count to check the first rule.'
      : state.source === skip ? 'The filter now reads last week’s game. Change the record and watch which game comes back.'
      : 'Try a different player count to see how the saved rule responds.');

  }
  function store() {
    try { sessionStorage.setItem(storage, JSON.stringify(demo)); }
    catch { write('problem', 'Storage unavailable. Changes last only until you leave this page.'); }
  }

  async function save(action: 'save' | 'create' | 'restore') {
    const name = action === 'create' ? rules[1] : rule;
    if (runtime) {
      try {
        await api(action, { rule: name, source: source.value, tag: base.tag, original: base.source });
      } catch (error) {
        if ((error as { status?: number }).status !== 412) throw error;
        if (action === 'create') throw Error('A second rule already exists. Download your draft and reopen the club.');
        await refresh();
        if (action === 'restore') throw Error('The rule changed. Review the new version before restoring.');
        write('current', state.source!);
        show('compare', true);
        throw Error('Another edit was saved. Compare it with your draft before saving again.');
      }
    } else {
      const before = demo.saved[name];
      demo.saved[name] = action === 'restore' ? demo.previous[name] : source.value;
      demo.previous[name] = before;
      store();
    }
    if (action === 'create') {
      location.assign(page(name) + '#added');
      return;
    }
    lastRequest = 'PUT ' + path(name) + '/code\n\n';
    await refresh();
    outcome(action === 'restore' ? 'Previous rule restored' : 'Same link, updated rule');
    el('outcome').focus({ preventScroll: true });
    document.querySelector('.desk')!.scrollIntoView({ block: 'start' });
  }

  bind('edit-rule', () => edit());
  bind('again', () => edit());
  bind('add', () => edit(true));
  bind('suggest', () => preset(adding ? extra : skip));
  bind('original', () => preset(starter));
  bind('save', () => save(adding ? 'create' : 'save'));
  bind('review', () => { base = state; show('compare', false); source.focus(); });
  bind('restore', () => { base = state; return save('restore'); });
  bind('cancel', () => { panel(edited ? 'after' : 'lesson'); link('edit-rule').focus(); });
  bind('record-game', async () => {
    const last = el<HTMLSelectElement>('game').value;
    if (runtime) await api('record', { last });
    else { demo.last = last; store(); }
    lastRequest = 'PUT ' + path(rule).split(':')[0] + '\n\n';
    await refresh();
    el<HTMLDetailsElement>('record').open = false;
  });
  for (const [id, action] of [['enable', 'share'], ['revoke', 'revoke']] as const) {
    bind(id, async () => { await api(action); await refresh(); link(action === 'share' ? 'reader' : 'enable').focus(); });
  }
  bind('copy', async () => {
    await navigator.clipboard.writeText(link('reader').href);
    write('copy', 'Copied');
  });
  bind('download', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([source.value], { type: 'text/javascript' }));
    a.download = target() + '.js';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  void run(async () => {
    if (location.hash === '#added') lastRequest = 'POST ' + path(rule).split('shelf:')[0] + 'modules?verb=shelf:' + rule + '&kind=function&lang=text/javascript&produces=application/json&exec=owner&compose=deny\n\n';
    await refresh();
    history.replaceState(null, '', page(rule));
    if (url.hash === '#edit') { edited = !!state.restore || rule !== 'fits'; edit(); }
    else if (state.restore || rule !== 'fits' || state.last !== 'Kites' || state.error) outcome('Your saved rule');
  });
}
