import express from 'express';
import { restact } from '@restact/express';
import { core, publishIssues, ready } from './restact.mjs';

const app = express();
const issues = [
  { id: 124, title: 'Add a dark theme', votes: 84, daysOpen: 6 },
  { id: 123, title: 'Export fails on large projects', votes: 42, daysOpen: 90 },
];

await publishIssues(issues);
app.use('/restact', restact(core));

app.use(express.json());
app.get('/issues', (_req, res) => res.json(issues));
app.listen(8787, '127.0.0.1', ready);
