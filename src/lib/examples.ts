// The page, copyable requests and runtime checks use the same fixtures.
export const examples = [
  {
    id: 'support', label: 'Support inbox', title: 'When should we escalate a ticket?',
    icon: 'M3 13V11a9 9 0 0 1 18 0v6a4 4 0 0 1-4 4h-5M3 12h4v6H5a2 2 0 0 1-2-2zM21 12h-4v6h4',
    request: '“Flag urgent tickets after two hours. Give everything else a day.”',
    site: 'The inbox supplies ticket IDs, urgency and hours since the customer asked for help. It keeps messages and names private.',
    author: 'A support lead sets the two deadlines. A change to the rule reaches the inbox and the shift handover report together.',
    outcome: 'Ticket 41 is urgent and has waited three hours. Ticket 57 has waited a full day. Ticket 52 is eight hours old and has normal priority.',
    experiment: 'Change the urgent deadline from 2 to 4. Only ticket 57 should remain.',
    object: 'inbox', verb: 'escalate', method: 'GET',
    data: { tickets: [{ id: 41, urgent: true, hours: 3 }, { id: 52, urgent: false, hours: 8 }, { id: 57, urgent: false, hours: 24 }] },
    source: `function invoke() {
  return obj.get("tickets")
    .filter(t => t.hours >= (t.urgent ? 2 : 24))
    .map(t => t.id);
}`,
    result: [41, 57],
  },
  {
    id: 'marketplace', label: 'Marketplace', title: 'Will it fit through my door?',
    icon: 'M3 10l2-7h14l2 7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 13v8h14v-8M10 21v-5h4v5',
    request: '“Let me search for furniture I can carry through an 80 cm doorway, with room for my hands.”',
    site: 'The market supplies the packed width of each visible listing in centimetres. It checks returned IDs before showing prices and photos.',
    author: 'A buyer adds a search that leaves ten centimetres of clearance. Neighbours use the same search with their own door widths.',
    outcome: 'The desk needs 68 cm and the bench needs 70 cm. Both fit with clearance. The cabinet needs 76 cm.',
    experiment: 'Change the input to 86. The cabinet fits too. The saved JavaScript stays the same.',
    object: 'listings', verb: 'fits', method: 'GET', input: '80',
    data: { items: [{ id: 'desk', width: 68 }, { id: 'bench', width: 70 }, { id: 'cabinet', width: 76 }] },
    source: `function invoke(input) {
  const available = Number(input) - 10;
  return obj.get("items")
    .filter(item => item.width <= available)
    .map(item => item.id);
}`,
    result: ['desk', 'bench'],
  },
  {
    id: 'project', label: 'Project board', title: 'When can a task move to review?',
    icon: 'M3 3h18v18H3zM9 3v18M15 3v18M6 7v5M12 7v2M18 7v8',
    request: '“Move a draft to review only when the tests pass and someone has agreed to review it.”',
    site: 'The board owns the task record. It decides who can edit the rule, who can invoke the action and who can write to this task.',
    author: 'A maintainer adds an action that checks both fields before changing the stage. The board and a command-line client can request the same transition.',
    outcome: 'The task moves from draft to review. Read the task again and the new stage is still there.',
    experiment: 'Set testsPassed to false in the sample record and run the example again. The task stays in draft.',
    object: 'task', verb: 'requestReview', method: 'POST',
    data: { stage: 'draft', testsPassed: true, reviewer: 'Mira' },
    source: `function invoke() {
  if (obj.get("stage") === "draft" &&
      obj.get("testsPassed") && obj.get("reviewer")) {
    obj.set("stage", "review");
  }
  return { stage: obj.get("stage") };
}`,
    result: { stage: 'review' },
  },
  {
    id: 'assistant', label: 'AI assistant', title: 'Which changes need release notes?',
    icon: 'M10 4Q10 13 2 14Q10 15 10 23Q11 15 19 14Q11 13 10 4ZM18 1v8M14 5h8',
    request: '“Write a rule that lists user-facing changes without a release note, oldest first.”',
    site: 'The project supplies changes in merge order. A maintainer reviews the suggested JavaScript and decides whether to install it.',
    author: 'An assistant drafts the check once. The release page and a build job can run the saved function on new changes without another prompt or model call.',
    outcome: 'Change 31 needs a note. Change 32 is internal and change 33 already has one.',
    experiment: 'Add a note to change 31 in the sample data. The next call should return an empty list.',
    object: 'changes', verb: 'missingNotes', method: 'GET',
    data: { merged: [{ id: 31, public: true, note: '' }, { id: 32, public: false, note: '' }, { id: 33, public: true, note: 'Added search' }] },
    source: `function invoke() {
  return obj.get("merged")
    .filter(change => change.public && !change.note.trim())
    .map(change => change.id);
}`,
    result: [31],
  },
  {
    id: 'community', label: 'Community calendar', title: 'Where do we need volunteers?',
    icon: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M9 15l2 2 4-4',
    request: '“Can we share the shifts that need help, without sending around the volunteer roster?”',
    site: 'The calendar publishes counts for each shift and keeps volunteer names separate. It lets members choose which shared views to display.',
    author: 'A coordinator adds a coverage view and shares its URL. Members can check where to help as people sign up. The original calendar stays available.',
    outcome: 'Saturday needs two more people. Sunday has enough volunteers and drops out of the result.',
    experiment: 'Increase Sunday’s required count to five. Both days should appear in the shared view.',
    object: 'rota', verb: 'gaps', method: 'GET',
    data: { shifts: [{ day: 'Sat', needed: 5, signedUp: 3 }, { day: 'Sun', needed: 4, signedUp: 4 }] },
    source: `function invoke() {
  return obj.get("shifts")
    .filter(s => s.signedUp < s.needed)
    .map(s => ({
      day: s.day,
      missing: s.needed - s.signedUp
    }));
}`,
    result: [{ day: 'Sat', missing: 2 }],
  },
] as const;

export type Example = typeof examples[number];
export const callPath = (item: Example) => '/act/' + item.object + ':' + item.verb +
  ('input' in item ? '?input=' + item.input : '');
export const uploadPath = (item: Example) =>
  '/act/modules?verb=' + item.object + ':' + item.verb +
  '&kind=' + (item.method === 'POST' ? 'action' : 'function') +
  '&lang=text/javascript&produces=application/json&compose=deny';

// Intended for a fresh, disposable restactd on loopback, as in /start/.
export function commands(item: Example) {
  return [
    '(',
    'set -e',
    'base=http://127.0.0.1:8080',
    '',
    'curl -fsS -X PUT "$base/act/' + item.object + '" -H "Content-Type: application/json" --data-binary @- <<\'DATA\'',
    JSON.stringify(item.data, null, 2),
    'DATA',
    '',
    'curl -fsS "$base' + uploadPath(item) + '" -H "Content-Type: text/javascript" --data-binary @- <<\'JS\'',
    item.source,
    'JS',
    '',
    'echo',
    'curl -fsS -X ' + item.method + ' "$base' + callPath(item) + '"',
    'echo',
    ')',
  ].join('\n');
}
