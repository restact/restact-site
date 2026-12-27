// Local only. systemd creates the private runtime directory and removes it on stop.
import { createServer, createConnection } from 'node:net';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';

const command = /^(status|revoke [0-9a-f]{20})$/;
export const path = '/run/restact-acorn/operator.sock';

export async function listen(tracker, socket = path) {
  const server = createServer({ allowHalfOpen: true }, client => {
    client.setTimeout(5000, () => client.destroy());
    client.on('error', () => client.destroy());
    let data = '';
    client.setEncoding('utf8');
    client.on('data', chunk => {
      data += chunk;
      if (data.length > 64) client.destroy();
    });
    client.on('end', async () => {
      if (client.destroyed || !command.test(data)) return client.end('invalid');
      try {
        const result = data === 'status' ? JSON.stringify(tracker.status()) : await tracker.revoke(data.slice(7));
        client.end(result);
      } catch { client.end('cleanup failed'); }
    });
  });
  server.maxConnections = 4;
  server.listen(socket);
  await once(server, 'listening');
  return server;
}

export async function run(input, socket = path) {
  if (!command.test(input)) throw Error('Use status or revoke <20-character report reference>.');
  const client = createConnection(socket);
  client.setTimeout(10000, () => client.destroy(Error('Operator request timed out.')));
  client.end(input);
  let result = '';
  for await (const chunk of client) result += chunk;
  if (!result || result === 'invalid' || result === 'cleanup failed') throw Error(result || 'No operator response.');
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(await run(process.argv.slice(2).join(' ')));
}
