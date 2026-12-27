// Only this catalog can supply text to the tracker. All results are ordered subsets of its IDs.
export const issues = [
  { id: 124, title: 'Add a dark theme', votes: 84, daysOpen: 6, label: 'design', replies: 9,
    body: 'The white editor is bright at night. Can we follow the system theme?' },
  { id: 123, title: 'Export fails on large projects', votes: 42, daysOpen: 90, label: 'bug', replies: 4,
    body: 'When I export more than a thousand notes, the download stops halfway through.' },
  { id: 122, title: 'Give older issues a chance', votes: 31, daysOpen: 15, label: 'feature', replies: 3,
    body: 'Could each day an issue stays open count as one extra vote?' },
  { id: 119, title: 'Help new contributors get started', votes: 24, daysOpen: 21, label: 'feature', replies: 1,
    body: 'Could we have a view that only shows issues labeled “good first issue”?' },
  { id: 116, title: 'Fix the keyboard shortcut list', votes: 18, daysOpen: 38, label: 'good first issue', replies: 0,
    body: 'The help page lists the old shortcut for opening a file. Update it to match the menu.' },
  { id: 114, title: 'Find issues still waiting for a reply', votes: 12, daysOpen: 60, label: 'feature', replies: 0,
    body: 'Some reports have no replies. Can we see those first, starting with the oldest?' },
  { id: 110, title: 'Add a sample configuration', votes: 8, daysOpen: 12, label: 'good first issue', replies: 0,
    body: 'Include a minimal example alongside the configuration reference.' },
];

export const original = `function priority(issue) {
  return issue.votes;
}

function invoke() {
  return obj.get("items")
    .sort((a, b) => priority(b) - priority(a))
    .map(issue => issue.id);
}`;

export const proposals = [
  { id: 122, name: 'balanced', label: 'Votes + age',
    description: 'Acorn normally ranks issues by votes. Try adding one point for every day an issue has been open.',
    source: original.replace('issue.votes;', 'issue.votes + issue.daysOpen;'),
    experiment: 'Set daysOpen to 60 for #124. Its 144 points should put it ahead of #123.',
    reason: 'Will the 90-day-old export bug move ahead of the dark theme?' },
  { id: 119, name: 'firstIssues', label: 'Good first issues',
    description: 'Give new contributors a shorter list. This rule keeps only issues labeled “good first issue”.',
    source: `function invoke() {
  return obj.get("items")
    .filter(issue => issue.label === "good first issue")
    .map(issue => issue.id);
}`,
    experiment: 'Change the label on #123 to “good first issue”. It should join #116 and #110.',
    reason: 'Look for the keyboard shortcut fix and the sample configuration.' },
  { id: 114, name: 'unanswered', label: 'Needs a reply',
    description: 'Show only issues with no replies, starting with the one that’s waited longest.',
    source: `function invoke() {
  return obj.get("items")
    .filter(issue => issue.replies === 0)
    .sort((a, b) => b.daysOpen - a.daysOpen)
    .map(issue => issue.id);
}`,
    experiment: 'Set replies to 1 for #114. Only #116 and #110 should remain.',
    reason: 'This request has waited 60 days for a reply. Where will it land?' },
];

// Keep view names within a single path or query component in every client.
export function viewComponent(name: string) {
  if (!validName(name)) throw Error('Start the name with a lowercase letter. Use up to 24 letters or digits.');
  return encodeURIComponent(name);
}

export function viewPath(name: string) {
  return '/act/issues:' + viewComponent(name);
}

// The demo accepts one kind of upload. Both sides use the same REST:ACT URL.
export function modulePath(name: string) {
  return '/act/modules?verb=issues:' + viewComponent(name) + '&kind=function&lang=text/javascript&produces=application/json&exec=owner&compose=deny';
}

export const initial = 'priority';
export const maxViews = 6;
export function validName(name: unknown): name is string {
  return typeof name === 'string' && /^[a-z][a-zA-Z0-9]{0,23}$/.test(name);
}
export function validResult(ids: unknown): ids is number[] {
  return Array.isArray(ids) && ids.length <= issues.length && new Set(ids).size === ids.length
    && ids.every(id => issues.some(issue => issue.id === id));
}


// The static build can demonstrate these exact examples without evaluating user input.
export function guidedResult(source: string) {
  const proposal = proposals.find(p => p.source === source);
  const items = [...issues];
  if (proposal?.id === 122) items.sort((a, b) => b.votes + b.daysOpen - a.votes - a.daysOpen);
  else if (proposal?.id === 119) return items.filter(i => i.label === 'good first issue').map(i => i.id);
  else if (proposal?.id === 114) return items.filter(i => !i.replies).sort((a, b) => b.daysOpen - a.daysOpen).map(i => i.id);
  else if (source !== original) throw Error('Choose a guided example.');
  return items.map(i => i.id);
}
