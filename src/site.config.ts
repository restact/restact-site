/**
 * Site-wide configuration: the one place pages, layouts and the check script read from.
 *
 * INDEXABLE is the single switch for search-engine visibility. While it is false the site emits
 * `<meta name="robots" content="noindex, nofollow">` on every page and `/robots.txt` disallows
 * everything. Flip it to true at launch (see README, "Going public").
 */
export const INDEXABLE = false;

// Opt in only on the static site's launch build. The VPS uses the default relative links.
export const LIVE_DEMO = import.meta.env.PUBLIC_ACORN_LIVE === '1';
export const TRACKER_URL = (LIVE_DEMO ? 'https://demo.restact.org' : '') + '/issues/';
export const DEMO_URL = TRACKER_URL + '?implement=122';

export const SITE = {
  name: 'REST:ACT',
  /** The default meta description: under 160 characters, so search results show it whole. */
  description:
    'REST:ACT is an open HTTP protocol. With a site’s permission, add a function that runs on its server and call it by URL. Try it in an issue tracker.',
  /** Public assets only. Never build a preview from a visitor's project. */
  acornImage: {
    path: '/og-acorn.png', width: 1200, height: 630,
    alt: 'Change the rule. Keep the URL. GET /act/issues:priority returns issue 123 first instead of 124 after a point is added for each day open.',
  },
  image: { path: '/og.png', width: 1200, height: 630, alt: 'REST:ACT — A web you can shape. An open-source HTTP protocol.' },
};

/** The core Internet-Draft and its publication status. */
export const DRAFT = {
  docname: 'draft-byrd-restact-protocol-00',
  title: 'The REST:ACT Protocol: Invoking Sandboxed Functionality over REST',
  status: 'Written as an Internet-Draft, not yet submitted',
};

export const GITHUB = {
  specs: 'https://github.com/restact/restact',
  /** Where readers comment on the draft (the Feedback component links it). */
  specsNewIssue: 'https://github.com/restact/restact/issues/new',
  js: 'https://github.com/restact/restact-js',
  restactd: 'https://github.com/restact/restactd',
  /** `restact mcp`, the MCP bridge in the restact command line (formerly verbsmith). */
  mcp: 'https://github.com/restact/restactd/blob/main/cli/docs/mcp/README.md',
  sdk: 'https://github.com/restact/restactd/tree/main/sdk/rust',
  plugins: 'https://github.com/restact/restactd/blob/main/plugins/README.md',
};

/**
 * The restactd documentation: built in the restactd repository and vendored into public/docs/ by
 * `pnpm sync:docs`, so it is served from this site at /docs (restact/restactd#901).
 */
export const DOCS_SITE_URL = '/docs';
const DOCS = DOCS_SITE_URL;
export const RESTACTD_DOCS = {
  home: `${DOCS}/`,
  introduction: `${DOCS}/start/introduction/`,
  install: `${DOCS}/start/install/`,
  quickstart: `${DOCS}/start/quickstart/`,
  tutorial: `${DOCS}/start/tutorial/`,
  concepts: `${DOCS}/concepts/overview/`,
  verbsAndObjects: `${DOCS}/concepts/verbs-and-objects/`,
  capabilities: `${DOCS}/concepts/capabilities-and-budgets/`,
  identity: `${DOCS}/concepts/identity-and-authority/`,
  discovery: `${DOCS}/concepts/discovery/`,
  authoringVerbs: `${DOCS}/guides/authoring-verbs/`,
  javascript: `${DOCS}/guides/javascript/`,
  python: `${DOCS}/guides/python/`,
  rust: `${DOCS}/guides/rust/`,
  composition: `${DOCS}/guides/composition/`,
  authentication: `${DOCS}/guides/authentication/`,
  aiAgents: `${DOCS}/guides/ai-agents/`,
  buildingApplications: `${DOCS}/guides/embedding/`,
  docker: `${DOCS}/operate/docker/`,
  storage: `${DOCS}/operate/storage/`,
  production: `${DOCS}/operate/production/`,
  httpApi: `${DOCS}/reference/http-api/`,
  cli: `${DOCS}/reference/cli/`,
  configuration: `${DOCS}/reference/configuration/`,
  features: `${DOCS}/reference/features/`,
  errors: `${DOCS}/reference/errors/`,
  wit: `${DOCS}/reference/wit/`,
  conformance: `${DOCS}/reference/conformance/`,
  architecture: `${DOCS}/architecture/overview/`,
  securityModel: `${DOCS}/architecture/security-model/`,
  requestLifecycle: `${DOCS}/architecture/request-lifecycle/`,
  status: `${DOCS}/project/status/`,
  limits: `${DOCS}/project/limits/`,
};

export interface NavLink {
  label: string;
  href: string;
}

/** The header navigation, in order. A link is current when the page path starts with its href. */
export const NAV: NavLink[] = [
  { label: 'Try the demo', href: DEMO_URL },
  { label: 'Examples', href: '/examples/' },
  { label: 'How it works', href: '/how-it-works/' },
  { label: 'Get started', href: '/start/' },
  { label: 'Specification', href: '/spec/' },
  { label: 'Docs', href: '/docs/' },
  { label: 'FAQ', href: '/faq/' },
];

/**
 * The documentation section nav (left column of the Docs layout). The order of the items here,
 * flattened, is also the previous/next order. Add a page by adding one entry in the right group.
 */
export interface NavGroup {
  title: string;
  items: NavLink[];
}
export const DOCS_NAV: NavGroup[] = [
  {
    title: 'Protocol',
    items: [
      { label: 'The mutable web', href: '/introduction/' },
      { label: 'How it works', href: '/how-it-works/' },
      { label: 'Security', href: '/security/' },
      { label: 'Compared with other approaches', href: '/compare/' },
      { label: 'Presentation verbs', href: '/presentation-verbs/' },
      { label: 'Frequently asked questions', href: '/faq/' },
    ],
  },
  {
    title: 'Build',
    items: [
      { label: 'What could you build?', href: '/examples/' },
      { label: 'Build the issue tracker', href: '/issues/build/' },
      { label: 'Build the game filter', href: '/club/build/' },
      { label: 'Get started', href: '/start/' },
      { label: 'Add to an existing app', href: '/start/app/' },
      { label: 'Write a client', href: '/start/client/' },
      { label: 'restactd, the reference server', href: '/restactd/' },
    ],
  },
  {
    title: 'Reference',
    items: [
      { label: 'Specification', href: '/spec/' },
      { label: 'The Internet-Draft', href: '/spec/draft/' },
      { label: 'Objects and data', href: '/spec/objects/' },
      { label: 'Events', href: '/spec/events/' },
      { label: 'Identity and delegation', href: '/spec/delegation/' },
      { label: 'Connectors', href: '/spec/connectors/' },
      { label: 'MCP facet', href: '/spec/mcp/' },
      { label: 'HTTP verbs', href: '/spec/http-verbs/' },
      { label: 'Presentation verbs, normative', href: '/spec/presentation-verbs/' },
      { label: 'Registries', href: '/spec/registries/' },
    ],
  },
];

/** localStorage key holding the chosen theme: "light" or "dark". Absent means light; dark is opt-in. */
export const THEME_KEY = 'restact-theme';
