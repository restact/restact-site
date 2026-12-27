import { fail } from './project.mjs';

export function unavailable(message, seconds = 3, status = 503) {
  throw Object.assign(Error(message), { status, retry: Math.max(1, Math.ceil(seconds)) });
}

// Each bucket lives on the launcher or an existing session. No map of addresses or untrusted keys.
export function bucket(burst, perSecond, now = () => performance.now()) {
  let credit = burst;
  let last = now();
  return () => {
    const time = now();
    credit = Math.min(burst, credit + (time - last) * perSecond / 1000);
    last = time;
    if (credit < 1) unavailable('Too many requests. Please pause before trying again.', (1 - credit) / perSecond, 429);
    credit--;
  };
}

export function workQueue(concurrent, capacity = 24, waitMs = 4000) {
  let running = 0;
  const waiting = new Set();
  const message = 'The live server is busy. Try again shortly.';
  return async (work, signal) => {
    signal.throwIfAborted();
    if (running < concurrent) running++;
    else {
      if (waiting.size >= capacity) unavailable(message);
      await new Promise((resolve, reject) => {
        const finish = error => {
          if (!waiting.delete(finish)) return;
          clearTimeout(timeout);
          signal.removeEventListener('abort', abort);
          if (error) reject(error);
          else resolve();
        };
        const abort = () => finish(signal.reason);
        const timeout = setTimeout(() => finish(Object.assign(Error(message), { status: 503, retry: 3 })), waitMs);
        waiting.add(finish);
        signal.addEventListener('abort', abort, { once: true });
      });
    }
    try {
      signal.throwIfAborted();
      return await work();
    } finally {
      if (waiting.size) waiting.values().next().value();
      else running--;
    }
  };
}

export function listenerPort(value) {
  if (value === undefined) return 0;
  if (!/^[1-9][0-9]{0,4}$/.test(value) || Number(value) > 65535) {
    throw Error('Use a port from 1 to 65535 for ACORN_PORT.');
  }
  return Number(value);
}

export function settings(env, send = fetch) {
  const { ACORN_PUBLIC_ORIGIN: origin, ACORN_TURNSTILE_SITE_KEY: siteKey,
    ACORN_TURNSTILE_SECRET: secret, ACORN_GUIDED_ONLY: guided } = env;
  if (guided !== undefined && !['0', '1'].includes(guided)) throw Error('Use 0 or 1 for ACORN_GUIDED_ONLY.');
  const guidedOnly = guided === '1';
  if ([origin, siteKey, secret].every(value => value === undefined)) return { guidedOnly };
  if (!origin || !URL.canParse(origin) || new URL(origin).origin !== origin || !origin.startsWith('https://')) {
    throw Error('Set ACORN_PUBLIC_ORIGIN to an exact HTTPS origin without a path or trailing slash.');
  }
  if (guidedOnly) return { origin, guidedOnly };
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(siteKey || '') || !secret?.trim()) {
    throw Error('Hosted Acorn requires both Turnstile keys.');
  }
  const hostname = new URL(origin).hostname;
  return {
    origin, siteKey,
    async verify(token) {
      if (!token || typeof token !== 'string' || token.length > 2048) fail(403, 'Complete the visitor check to start a project.');
      let result;
      try {
        const response = await send('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST', body: new URLSearchParams({ secret, response: token }),
          signal: AbortSignal.timeout(5000), redirect: 'error',
        });
        if (!response.ok) throw Error();
        result = await response.json();
      } catch { unavailable('The visitor check is unavailable. Try again or use the guided demo.', 10); }
      if (result?.success !== true || result.hostname !== hostname || result.action !== 'acorn_open') {
        fail(403, 'Visitor check failed or expired. Try again to get a fresh check.');
      }
    },
  };
}
