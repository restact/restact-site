import { createCore, memoryStore } from '@restact/core';
import { bearerProvider } from '@restact/core/bearer';
import { createPool } from '@restact/runner/node';
import { SignJWT } from 'jose';

// Local exercise only. Restarting clears the data and invalidates the token.
const key = crypto.getRandomValues(new Uint8Array(32));
const token = await new SignJWT()
  .setProtectedHeader({ alg: 'HS256' })
  .setIssuer('local').setAudience('acorn')
  .setSubject('maintainer').setExpirationTime('1h').sign(key);

export const runner = createPool({ size: 2 });
export const core = createCore({
  basePath: '/restact',
  runner,
  ...memoryStore(),
  etagKey: crypto.getRandomValues(new Uint8Array(32)),
  principal: bearerProvider({
    issuer: 'local', audience: 'acorn', algorithms: ['HS256'], key,
  }),
});

export async function publishIssues(rows) {
  const items = rows.map(({ id, votes, daysOpen }) => ({ id, votes, daysOpen }));
  const path = '/restact/act/issues';
  const request = new Request('http://127.0.0.1' + path, {
    method: 'PUT',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'If-None-Match': '*',
    },
    body: JSON.stringify({ items }),
  });
  const response = await core.fetch(request, {}, path);
  if (!response.ok) throw Error(await response.text());
}

export function ready() {
  console.log('export TOKEN=' + token);
}
