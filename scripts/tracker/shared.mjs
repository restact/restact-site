// One local restactd host. Only the website chooses object names and principals.
import { randomBytes } from 'node:crypto';
import { project, fail } from './project.mjs';
import { initial, original } from '../../src/lib/issues.ts';

export async function privateProject(host) {
  const id = randomBytes(16).toString('hex');
  const object = 'issues' + id;
  const request = (path, init, role = 'editor') => host.request(path, init, role + id);
  async function close() {
    // Strict object binding removes all of this project's verbs with the object.
    const response = await request('/act/' + object, { method: 'DELETE' });
    if (!response.ok && response.status !== 404) throw Error('Project cleanup failed: ' + response.status);
  }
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
    const copy = await privateProject(host);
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
  return { sample, fork, close: host.close };
}
