import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { restact } from '@restact/hono';
import { core, publishIssues, ready } from './restact.mjs';

const app = new Hono();
const issues = [
  { id: 124, title: 'Add a dark theme', votes: 84, daysOpen: 6 },
  { id: 123, title: 'Export fails on large projects', votes: 42, daysOpen: 90 },
];

await publishIssues(issues);
app.all('/restact/*', restact(core));

app.get('/issues', c => c.json(issues));
serve({ fetch: app.fetch, port: 8787, hostname: '127.0.0.1' }, ready);
