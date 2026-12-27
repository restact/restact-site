import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { docsOutput } from './vendored.mjs';

const theme = readFileSync(new URL('../src/scripts/theme.js', import.meta.url), 'utf8');
const build = scripts => docsOutput('index.html', Buffer.from('<head>' + scripts + '</head>'), true).toString();
const current = '<script data-restact-theme>standalone()</script>';
const legacy = '<script>root.dataset.theme = localStorage.getItem("restact-theme")</script>' +
  '<script>bind("data-theme-toggle", "restact-theme")</script>';

test('inject one site theme into current and older docs builds, keeping unrelated scripts', () => {
  const other = '<script src="/docs/search.js"></script>';
  for (const scripts of [current, legacy]) {
    assert.equal(build(scripts + other), '<head><script>' + theme + '</script>' + other + '</head>');
  }
});

test('reject missing, duplicate and mixed docs theme scripts', () => {
  for (const scripts of ['', current + current, current + legacy]) {
    assert.throws(() => build(scripts), /theme integration/);
  }
});
