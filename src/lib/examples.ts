// The page, copyable requests and runtime checks use the same fixtures.
const escalation = (hours: number) => `function invoke() {
  return obj.get("tickets")
    .filter(t => t.hours >= (t.urgent ? ${hours} : 24))
    .map(t => t.id);
}`;
const task = (testsPassed: boolean) => ({ stage: 'draft', testsPassed, reviewer: 'Mira' });
const changes = (note: string) => ({
  merged: [{ id: 31, public: true, note }, { id: 32, public: false, note: '' }, { id: 33, public: true, note: 'Added search' }],
});
const rota = (needed: number) => ({
  shifts: [{ day: 'Sat', needed: 5, signedUp: 3 }, { day: 'Sun', needed, signedUp: 4 }],
});

const tickets = { tickets: [{ id: 41, urgent: true, hours: 3 }, { id: 52, urgent: false, hours: 8 }, { id: 57, urgent: false, hours: 24 }] };

const listings = { items: [{ id: 'desk', width: 68 }, { id: 'bench', width: 70 }, { id: 'cabinet', width: 76 }] };

const fits = `function invoke(input) {
  const available = Number(input) - 10;
  return obj.get("items")
    .filter(item => item.width <= available)
    .map(item => item.id);
}`;

const requestReview = `function invoke() {
  if (obj.get("stage") === "draft" &&
      obj.get("testsPassed") && obj.get("reviewer")) {
    obj.set("stage", "review");
  }
  return { stage: obj.get("stage") };
}`;

const missingNotes = `function invoke() {
  return obj.get("merged")
    .filter(change => change.public && !change.note.trim())
    .map(change => change.id);
}`;

const gaps = `function invoke() {
  return obj.get("shifts")
    .filter(s => s.signedUp < s.needed)
    .map(s => ({
      day: s.day,
      missing: s.needed - s.signedUp
    }));
}`;

export const examples = [
  {
    id: 'support', label: 'Support inbox', title: 'When should we escalate a ticket?',
    icon: 'M3 13V11a9 9 0 0 1 18 0v6a4 4 0 0 1-4 4h-5M3 12h4v6H5a2 2 0 0 1-2-2zM21 12h-4v6h4',
    request: '“Let our team set a shorter deadline for urgent tickets. Give everything else a day.”',
    site: 'The inbox supplies ticket IDs, urgency and hours since the customer asked for help. It keeps messages and names private.',
    author: 'Ticket 41 is urgent. It’s been waiting three hours. The support lead can set one deadline on the server for both the inbox and the handover report.',
    adapt: {
      question: 'Where does your team make the same decision twice?',
      idea: 'A warehouse might flag late shipments on a dashboard and in a daily email. Let the dispatch lead set the deadline. Both clients can use the same list of shipment IDs.',
      href: '/start/app/', link: 'Connect a tracker and a bot to one rule',
    },
    compare: 'Choose a deadline for urgent tickets',
    cases: [
      { label: 'After 2 hours', data: tickets, source: escalation(2), result: [41, 57],
        headline: 'Two tickets need attention',
        outcome: 'Urgent ticket 41 has waited three hours. Ticket 57 has reached the usual 24-hour deadline.' },
      { label: 'After 4 hours', data: tickets, source: escalation(4), result: [57],
        headline: 'Only ticket 57 needs attention',
        outcome: 'Ticket 41 has an hour left under the new rule. It drops off both lists. Ticket 57 still hits the 24-hour deadline.' },
    ],
    object: 'inbox', verb: 'escalate', method: 'GET',
  },
  {
    id: 'marketplace', label: 'Marketplace', title: 'Will it fit through my door?',
    icon: 'M3 10l2-7h14l2 7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 13v8h14v-8M10 21v-5h4v5',
    request: '“Which pieces of furniture will fit through my door with room for my hands?”',
    site: 'The market supplies the packed width of each visible listing in centimetres. It checks returned IDs before showing prices and photos.',
    author: 'A buyer adds a filter that allows 10 cm for carrying furniture through a door. Each neighbour can enter their own door width.',
    adapt: {
      question: 'What would your users filter by?',
      idea: 'A reader could find articles short enough for a train ride. Pass the minutes available with each request and let everyone share the same reading-time rule.',
      href: '/club/build/#add-a-read-only-function', link: 'See how a game filter takes a player count',
    },
    compare: 'How wide is the doorway?',
    cases: [
      { label: '80 cm', data: listings, source: fits, input: '80', result: ['desk', 'bench'],
        headline: 'The desk and bench fit',
        outcome: 'Allowing 10 cm for your hands leaves 70 cm. The packed cabinet is 76 cm wide.' },
      { label: '86 cm', data: listings, source: fits, input: '86', result: ['desk', 'bench', 'cabinet'],
        headline: 'The cabinet fits too',
        outcome: 'With 10 cm to spare, the opening is exactly wide enough for the 76 cm cabinet. The same filter works for both doors.' },
    ],
    object: 'listings', verb: 'fits', method: 'GET',
  },
  {
    id: 'project', label: 'Project board', title: 'When can a task move to review?',
    icon: 'M3 3h18v18H3zM9 3v18M15 3v18M6 7v5M12 7v2M18 7v8',
    request: '“Move a draft to review only when the tests pass and someone has agreed to review it.”',
    site: 'The board owns the task record. It decides who can edit the rule, who can invoke the action and who can write to this task.',
    author: 'Mira has agreed to review the draft. A maintainer adds a rule that checks for a reviewer and passing tests whenever someone requests a review, from the board or the command line.',
    adapt: {
      question: 'Which button in your app needs a rule?',
      idea: 'A club might let members publish an event once a venue is confirmed. Try a draft with and without a venue. Read the record after each attempt to check what changed.',
      href: '/start/#action', link: 'See how a visit counter saves a change',
    },
    compare: 'Did the tests pass?',
    cases: [
      { label: 'Tests pass', source: requestReview, data: task(true), result: { stage: 'review' },
        headline: 'Mira can start her review',
        outcome: 'The action moves the task to review. The next person to open the board sees the new stage.' },
      { label: 'Tests fail', source: requestReview, data: task(false), result: { stage: 'draft' },
        headline: 'The task stays in draft',
        outcome: 'Mira is ready, but the action leaves the stage alone until the tests pass.' },
    ],
    object: 'task', verb: 'requestReview', method: 'POST',
  },
  {
    id: 'assistant', label: 'AI assistant', title: 'Which changes need release notes?',
    icon: 'M10 4Q10 13 2 14Q10 15 10 23Q11 15 19 14Q11 13 10 4ZM18 1v8M14 5h8',
    request: '“Write a rule that lists user-facing changes without a release note, oldest first.”',
    site: 'The project supplies changes in merge order. A maintainer reviews the suggested JavaScript and decides whether to install it.',
    author: 'An assistant writes the check. Once a maintainer reviews and saves it, the release page and the build job can check each new batch of changes without asking the assistant again.',
    adapt: {
      question: 'Which check do you ask an assistant to repeat?',
      idea: 'A shop owner might check for missing image descriptions before publishing a catalog. Ask the assistant to draft the check once. Test it on a few products, then call it from the publishing tool.',
      href: '/start/client/', link: 'Call a saved rule from a Node client',
    },
    compare: 'Does change #31 have a release note?',
    cases: [
      { label: 'No note', source: missingNotes, data: changes(''), result: [31],
        headline: 'One change needs a note',
        outcome: 'Change 31 is public. Change 32 is internal and change 33 already has a note.' },
      { label: 'Note added', source: missingNotes, data: changes('Added export'), result: [],
        headline: 'Every public change has a note',
        outcome: 'The build job gets an empty list. The same check still ignores internal change 32.' },
    ],
    object: 'changes', verb: 'missingNotes', method: 'GET',
  },
  {
    id: 'community', label: 'Community calendar', title: 'Where do we need volunteers?',
    icon: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M9 15l2 2 4-4',
    request: '“Can we share the shifts that need help, without sending around the volunteer roster?”',
    site: 'The calendar publishes counts for each shift and keeps volunteer names separate. It lets members choose which shared views to display.',
    author: 'Four people signed up for Sunday. A coordinator shares a link that shows how many more people each shift needs. The calendar keeps their names private.',
    adapt: {
      question: 'What could you share without sharing the whole record?',
      idea: 'A tool library could publish how many drills are available. Give the rule counts for each tool and keep borrower names in a separate record. Check the result as a visitor.',
      href: '/security/#whose-authority-a-verb-carries', link: 'Check what a caller can access',
    },
    compare: 'How many people does Sunday need?',
    cases: [
      { label: '4 people', source: gaps, data: rota(4), result: [{ day: 'Sat', missing: 2 }],
        headline: 'Only Saturday needs help',
        outcome: 'Three of five Saturday slots are filled. All four Sunday slots are covered.' },
      { label: '5 people', source: gaps, data: rota(5), result: [{ day: 'Sat', missing: 2 }, { day: 'Sun', missing: 1 }],
        headline: 'Sunday needs one more volunteer',
        outcome: 'The shared view now lists both days. Readers can see the gaps without seeing anyone’s name.' },
    ],
    object: 'rota', verb: 'gaps', method: 'GET',
  },
] as const;

export type Example = typeof examples[number];
// Each comparison varies one part of a runnable example. Everything else is shared.
export function casesFor(example: Example) {
  return example.cases.map(choice => ({
    object: example.object, verb: example.verb, method: example.method,
    ...choice,
  }));
}
export type Scenario = ReturnType<typeof casesFor>[number];
export const callPath = (item: Scenario) => '/act/' + item.object + ':' + item.verb +
  ('input' in item ? '?input=' + item.input : '');
export const uploadPath = (item: Scenario) =>
  '/act/modules?verb=' + item.object + ':' + item.verb +
  '&kind=' + (item.method === 'POST' ? 'action' : 'function') +
  '&lang=text/javascript&produces=application/json&compose=deny';

// Intended for a fresh, disposable restactd on loopback, as in /start/.
export function commands(item: Scenario) {
  return [
    '(',
    'set -e',
    'base=http://127.0.0.1:8080',
    '',
    'curl -fsS -o /dev/null -X PUT "$base/act/' + item.object + '" -H "Content-Type: application/json" --data-binary @- <<\'DATA\'',
    JSON.stringify(item.data, null, 2),
    'DATA',
    '',
    'curl -fsS -o /dev/null "$base' + uploadPath(item) + '" -H "Content-Type: text/javascript" --data-binary @- <<\'JS\'',
    item.source,
    'JS',
    '',
    'curl -fsS -X ' + item.method + ' "$base' + callPath(item) + '"',
    'echo',
    ')',
  ].join('\n');
}
