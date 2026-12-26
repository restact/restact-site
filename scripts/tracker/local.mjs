// Offline developer preview. Never included in the hosted launcher bundle.
import { pathToFileURL } from 'node:url';
import { listenerPort, settings } from './admission.mjs';
import { serve } from './server.mjs';

function installWidget() {
  window.turnstile = {
    render(target, options) {
      const note = document.createElement('p');
      note.textContent = 'Local simulation · Choose a Turnstile result.';
      target.append(note);
      for (const label of ['Approve', 'Reject']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = () => options.callback(label);
        target.append(button);
      }
      return 'local';
    },
    remove() {},
  };
}

export function localPreview(port = 0) {
  const { siteKey, verify } = settings({
    ACORN_PUBLIC_ORIGIN: 'https://local.invalid',
    ACORN_TURNSTILE_SITE_KEY: 'local',
    ACORN_TURNSTILE_SECRET: 'fixture',
  }, async (_, { body }) => Response.json({
    success: body.get('response') === 'Approve', hostname: 'local.invalid', action: 'acorn_open',
  }));
  return serve('restact-js', undefined, undefined, undefined, {
    port, access: { siteKey, verify }, localWidget: '(' + installWidget.toString() + ')();',
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.ACORN_PUBLIC_ORIGIN || process.env.ACORN_TURNSTILE_SECRET ||
      process.env.ACORN_TURNSTILE_SITE_KEY || process.env.ACORN_GUIDED_ONLY) {
    throw Error('Local simulation requires an environment without hosted Acorn settings.');
  }
  const server = await localPreview(listenerPort(process.env.ACORN_PORT ?? '4324'));
  console.log('Offline Turnstile simulation · Keep on loopback · ' + server.origin);
  const stop = () => server.close().then(() => process.exit());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
