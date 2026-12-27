# REST:ACT CORS Header Fields registry

A server that lets a cross-origin script call it (draft §Cross-origin scripts) allows the request
header fields and exposes the response header fields listed here. A browser refuses a request that
carries a field the preflight did not allow. It gives a script a response field the server did not
expose as absent, with no error. A server that allows no cross-origin call is not affected.

- Registration policy: **Specification Required** (see [`README.md`](README.md)).
- One row per field and direction. A field that is both sent and read, as `Restact-Write-Scope`
  is, has a row in each table.
- **Binds** names the servers a row binds: **every** server that lets a cross-origin script call
  it, or such a server while it advertises the named feature token
  ([`feature-tokens.md`](feature-tokens.md)).
- A document that defines a header field a script sends or reads adds its row here. The core draft
  is not edited for it.
- The lists are a minimum. A server may allow and expose further fields.
- Fields the browser lets every script send or read need no row: on a request `Accept`,
  `Accept-Language`, `Content-Language` and a `Content-Type` of a form type or `text/plain`,
  and on a response `Cache-Control`, `Content-Language`, `Content-Length`, `Content-Type`,
  `Expires`, `Last-Modified` and `Pragma`.
- Status follows the sibling registries: **`provisional`** = the reference host allows or exposes
  the field; **`reserved`** = registered, and the reference host does not yet. The requirement of
  the draft binds a server whatever the status of a row.

## Request fields (`Access-Control-Allow-Headers`)

| Field | Binds | Sent to | Status | Reference |
|---|---|---|---|---|
| `Authorization` | every | present the caller's bearer credential | provisional | draft §Authentication |
| `Content-Type` | every | send a body as `application/json`, `application/restact+json` or another type the browser does not let a script send unasked | provisional | draft §Object data |
| `If-Match` | every | make a write conditional on an entity tag | provisional | draft §Consistency |
| `If-None-Match` | every | revalidate a read, or make a write create-only | provisional | draft §Consistency |
| `Idempotency-Key` | every | make an action safe to retry | provisional | draft §Verb invocation |
| `Prefer` | every | ask for asynchronous handling (`respond-async`) | provisional | draft §Asynchronous Operations |
| `Restact-Write-Scope` | `invocation-write-scope` | bound what the request may write | provisional | draft §Invocation write scope |
| `Last-Event-ID` | `event-subscriptions` | resume an event stream after the last event received | provisional | [draft-byrd-restact-events-00](../draft-byrd-restact-events-00.md) §Delivering events to clients |
| `MCP-Protocol-Version` | `mcp-facet` | name the negotiated MCP revision on a request to `/mcp` | provisional | [draft-byrd-restact-mcp-00](../draft-byrd-restact-mcp-00.md) §Model Context Protocol Facet |
| `Mcp-Method` | `mcp-facet` | name the JSON-RPC method of a request to `/mcp`, which MCP revision 2026-07-28 requires on every request | provisional | [draft-byrd-restact-mcp-00](../draft-byrd-restact-mcp-00.md) §Model Context Protocol Facet |
| `Mcp-Name` | `mcp-facet` | name the tool, resource or prompt a request to `/mcp` addresses, which MCP revision 2026-07-28 requires on `tools/call`, `resources/read` and `prompts/get` | provisional | [draft-byrd-restact-mcp-00](../draft-byrd-restact-mcp-00.md) §Model Context Protocol Facet |

## Response fields (`Access-Control-Expose-Headers`)

| Field | Binds | Read to | Status | Reference |
|---|---|---|---|---|
| `ETag` | every | learn the entity tag a conditional request sends back | provisional | draft §Consistency |
| `Location` | every | find the operation of an asynchronous request, or a resource a request created | provisional | draft §Asynchronous Operations |
| `Retry-After` | every | time a retry after a refusal | provisional | draft §Errors |
| `Link` | every | follow the links a server conveys in the header | provisional | draft §Native representation |
| `Allow` | every | learn the methods a path supports | provisional | draft §Discovery |
| `WWW-Authenticate` | every | learn the challenge of a `401` | provisional | draft §Authentication |
| `Restact-Write-Scope` | `invocation-write-scope` | confirm the scope the server applied | provisional | draft §Invocation write scope |
| `Restact-Read-Set` | `targeted-invalidation` | learn the objects an invocation read | provisional | [draft-byrd-restact-events-00](../draft-byrd-restact-events-00.md) §The read set of an invocation |
| `Restact-Read-Set-Coarse` | `targeted-invalidation` | learn the common ancestor of the objects an invocation read | provisional | [draft-byrd-restact-events-00](../draft-byrd-restact-events-00.md) §The read set of an invocation |
| `Content-Disposition` | `verb-http-handler` | learn the file name an HTTP verb offers | provisional | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Response header fields |
| `Restact-Webhook-Replay` | `webhook-verification` | tell a replayed delivery from one the verb ran for | provisional | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Replay |

## Notes

- **No row for the reserved fields.** `Restact-Hop-Limit`, `Restact-Budget` and
  `Restact-Deadline` (draft §Extension specifications) have no row until an extension defines
  them, and that extension adds the rows.
- **No row for a verb's declared request fields.** An HTTP verb reads the request header fields its
  deployment declared, within the server's ceiling ([draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Request access). Those names are the
  operator's, not a draft's, so the registry cannot list them. A server that wants a cross-origin
  script to send one allows it beside the fields here.
