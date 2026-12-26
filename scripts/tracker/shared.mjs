// One local restactd host. Only the website chooses object names and principals.
import { randomBytes } from 'node:crypto';
import { project, fail } from './project.mjs';
import { initial, original } from '../../src/lib/issues.ts';

async function privateProject(host, retire) {
  const id = randomBytes(16).toString('hex');
  const object = 'issues' + id;
  const request = (path, init, role = 'editor') => host.request(path, init, role + id);
  async function remove() {
    // Strict object binding removes all of this project's verbs with the object.
    const response = await request('/act/' + object, { method: 'DELETE' });
    if (!response.ok && response.status !== 404) throw Error('Project cleanup failed: ' + response.status);
  }
  let retiring;
  const close = () => retiring ??= retire(remove);
  try {
    return { app: await project(request, { object, reader: 'reader' + id }), close };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function sharedHost(host) {
  // Never expose a mutation method on the original. Every GET still runs on restactd.
  const base = await project(host.request, { sample: true });
  const views = await base.describe();
  let copies = 0;
  let stopped = false;
  let deletion = Promise.resolve();
  const retries = new Set();

  // Serialize deletes, including failed first saves. A retry holds its slot but
  // leaves the queue free for other projects while it waits.
  function retire(remove, delay = 1000) {
    deletion = deletion.then(async () => {
      if (stopped) return false;
      try {
        await remove();
        copies--;
        return true;
      } catch {
        if (stopped) return false;
        if (delay === 1000) console.warn('Acorn project cleanup failed. Retrying.');
        const timer = setTimeout(() => {
          retries.delete(timer);
          retire(remove, Math.min(30000, delay * 2));
        }, delay);
        retries.add(timer);
        return false;
      }
    });
    return deletion;
  }

  async function close() {
    stopped = true;
    for (const timer of retries) clearTimeout(timer);
    retries.clear();
    await deletion;
    await host.close();
  }

  function sample() {
    // Public reads still have per-caller quotas. The owner only seeds the example.
    const id = randomBytes(16).toString('hex');
    return {
      has: base.has,
      describe: async () => views,
      run: (name, reader) => base.run(name, reader, (reader ? 'reader' : 'editor') + id),
    };
  }
  async function fork(data) {
    if (data.action === 'save' && (data.name !== initial || data.tag !== views[0].tag)) {
      fail(412, 'The saved rule has changed.');
    }
    copies++;
    const copy = await privateProject(host, retire);
    try {
      if (data.action === 'save') {
        // A conditional tag can be scoped to its object. Verify both versions.
        const [seed] = await copy.app.describe();
        if (seed.name !== initial || seed.source !== original) fail(409, 'Unexpected initial rule.');
        data = { ...data, tag: seed.tag };
      }
      await copy.app.change(data);
      return copy;
    } catch (error) {
      await copy.close();
      throw error;
    }
  }
  return { sample, fork, close, get copies() { return copies; } };
}
