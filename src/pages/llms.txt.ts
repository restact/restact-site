import type { APIRoute } from 'astro';
import { DRAFT_FILE, SPECS_REPO } from '../lib/specmd';
import { DEMO_URL, DRAFT, GITHUB, RESTACTD_DOCS } from '../site.config';

// /llms.txt (llmstxt.org): a reading list for language models and the tools that feed them. The
// summary is a short form of the home page's opening; the notes are short forms of each page's description.
// The draft's Markdown source is linked raw, since a model reads it more reliably than HTML.
const raw = `${SPECS_REPO.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/main/${DRAFT_FILE}`;

export const GET: APIRoute = ({ site }) => {
  const u = (p: string) => new URL(p, site).href;
  const body = `# REST:ACT

> REST:ACT is an open HTTP protocol for adding features to a site with its permission. An authorized user can install a small program called a verb on a resource. People and applications can then call it by URL using GET for a read-only function or POST for an action.

The server runs each verb as a WebAssembly component in a sandbox. By default, it uses the caller’s permissions. A verb can use only the interfaces it imports and the server allows. The server stops a call when it runs out of time or memory.

The experimental proposal ${DRAFT.docname} follows the Internet-Draft format. It hasn’t been submitted to the IETF or adopted as a standard. restactd is the reference server.

## Specification

- [The draft](${u('/spec/draft/')}): the normative text, "${DRAFT.title}"
- [The draft's Markdown source](${raw}): the same text, as written
- [Specification overview](${u('/spec/')}): the draft section by section, feature tokens, the guest contract, and tests
- [Objects and data](${u('/spec/objects/')}): the extension draft for object listing and queries, property access, policy inheritance, accessor verbs and deployment history
- [Events](${u('/spec/events/')}): the extension draft for lifecycle hooks, subscriptions, schedules and delivery over Server-Sent Events
- [Identity and delegation](${u('/spec/delegation/')}): the extension draft for ownership reassignment, path-scoped sub-tokens and grants
- [Connectors](${u('/spec/connectors/')}): the extension draft for using and managing secrets, mediated outbound calls, model completion and webhook delivery
- [Model Context Protocol facet](${u('/spec/mcp/')}): six MCP tools for discovering and invoking verbs, listing and reading objects, and checking asynchronous operations
- [HTTP verbs](${u('/spec/http-verbs/')}): the extension draft for request headers, response status and headers, and webhook signature verification
- [Presentation verbs and their media type](${u('/spec/presentation-verbs/')}): application/vnd.restact.ui+json, the extension draft, normative
- [Registries](${u('/spec/registries/')}): the registries the draft requests

## Explanations

- [What could you build?](${u('/examples/')}): five runnable examples with sample objects, JavaScript, HTTP requests and expected results
- [Try the game club](${u('/club/')}): try a preset that skips last week’s game, restore the original filter or add a second rule
- [Build the game filter](${u('/club/build/')}): JavaScript and HTTP walkthrough for an existing application
- [What is REST:ACT?](${u('/introduction/')}): what REST:ACT is, why it exists, its design goals and the draft's status
- [How REST:ACT works](${u('/how-it-works/')}): objects, data and verbs, addressing, and what a verb can reach
- [Security model](${u('/security/')}): the four rules, whose authority a verb carries, and resource limits
- [Compared with other approaches](${u('/compare/')}): REST and OpenAPI, RPC, GraphQL, serverless and Wasm platforms, MCP
- [Presentation verbs](${u('/presentation-verbs/')}): a verb that returns a screen as data
- [Frequently asked questions](${u('/faq/')}): community features, moderation, permissions, independent implementations, licenses and contributing

## Servers

- [restact-js](${GITHUB.js}): the embeddable TypeScript server for Hono, Express and Fetch
- [restactd](${u('/restactd/')}): the reference server, in Rust on Wasmtime
- [Get started](${u('/start/')}): run restactd and deploy a first verb
- [Write a client](${u('/start/client/')}): discover, create, call and edit a function from Node
- [restactd documentation](${u(RESTACTD_DOCS.home)}): served under /docs, with its own llms.txt

## Sample app

- [Try the sample issue tracker](${u(DEMO_URL)}): give older issues a point per day and see which issue comes first. The live demo runs the rule on the server. The guided version shows preset results
- [Build the issue tracker](${u('/issues/build/')}): follow the HTTP requests behind the demo
- [Add REST:ACT to Express or Hono](${u('/start/app/')}): let the tracker and a morning triage bot use the same ranking

## Optional

- [The specification repository on GitHub](${GITHUB.specs}): the draft, its companion documents and the registries
- [restactd on GitHub](${GITHUB.restactd}): the server, the SDK, the command line and the conformance suite
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
