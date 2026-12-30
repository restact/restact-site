// Separate from the developer launcher. Never fall back to unauthenticated local settings.
import { access, constants, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { settings, listenerPort } from '../../scripts/tracker/admission.mjs';
import { serve } from '../../scripts/tracker/server.mjs';
import { listen } from './operator.mjs';
import { startUsage } from './usage.mjs';

export async function configuration(env) {
  const port = listenerPort(env.ACORN_PORT);
  if (!port || !env.ACORN_PUBLIC_ORIGIN || !['0', '1'].includes(env.ACORN_GUIDED_ONLY)) {
    throw Error('The service needs a fixed port, HTTPS origin and explicit guided switch.');
  }
  await access('dist/issues/index.html');
  if (env.ACORN_GUIDED_ONLY === '1') return { port, access: settings(env) };
  if (!env.CREDENTIALS_DIRECTORY || !/^[0-9a-f]{64}$/.test(env.RESTACT_JS_RUNNER_SHA ?? '')) {
    throw Error('Live mode needs a service credential and a pinned JavaScript component.');
  }
  await access(env.RESTACTD_BIN, constants.X_OK);
  createRequire(join(env.RESTACT_JS, 'packages/core/package.json')).resolve('jose');
  const hash = createHash('sha256').update(await readFile(env.RESTACT_JS_RUNNER_WASM)).digest('hex');
  if (hash !== env.RESTACT_JS_RUNNER_SHA) throw Error('Rust runner mismatch');
  const secret = (await readFile(join(env.CREDENTIALS_DIRECTORY, 'turnstile'), 'utf8')).trim();
  return { port, access: settings({ ...env, ACORN_TURNSTILE_SECRET: secret }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = await configuration(process.env);
  if (!options.access.guidedOnly && process.env.STATE_DIRECTORY === '/var/lib/restact-acorn-usage') {
    options.usage = await startUsage(process.env.STATE_DIRECTORY);
  }
  const tracker = await serve('restactd', undefined, undefined, undefined, options);
  const operator = await listen(tracker);
  console.log('Acorn ready', tracker.status().mode, tracker.origin, options.access.origin);
  process.once('SIGTERM', async () => {
    operator.close();
    try { await tracker.close(); }
    finally { await options.usage?.close(); }
  });
}
