// The tracker and the bot both get the order from the same server function.
export function headline(issues, ids) {
  const titles = new Map(issues.map(issue => [issue.id, issue.title]));
  if (!Array.isArray(ids) || ids.length > titles.size ||
      new Set(ids).size !== ids.length || ids.some(id => !titles.has(id))) {
    throw Error('Unexpected issue list');
  }
  if (!ids.length) return 'No issues matched today.';
  return '#' + ids[0] + ' · ' + titles.get(ids[0]);
}

// Run directly with "node bot.mjs" beside the local Express or Hono example.
if (import.meta.main) {
  const base = 'http://127.0.0.1:8787';
  if (!process.env.TOKEN) throw Error('Paste the export TOKEN line first.');
  async function read(path, headers = {}) {
    const response = await fetch(base + path, { headers, redirect: 'error' });
    if (!response.ok) throw Error('GET ' + path + ' returned ' + response.status);
    return response.json();
  }
  const issues = await read('/issues');
  const ids = await read('/restact/act/issues:priority', {
    Authorization: 'Bearer ' + process.env.TOKEN,
  });
  console.log(headline(issues, ids));
}
