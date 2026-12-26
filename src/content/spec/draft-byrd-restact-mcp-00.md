---
title: "REST:ACT Model Context Protocol Facet"
abbrev: "REST:ACT MCP Facet"
docname: draft-byrd-restact-mcp-00
category: exp
submissiontype: independent
ipr: trust200902
area: "Applications"
keyword:
  - REST
  - WebAssembly
  - capability security
  - Model Context Protocol
  - agents
stand_alone: yes
pi: [toc, sortrefs, symrefs, comments]
author:
  -
    ins: N. Byrd
normative:
  RESTACT:
    title: "The REST:ACT Protocol: Invoking Sandboxed Functionality over REST"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-protocol-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-protocol-00.md
  MCP:
    title: "Model Context Protocol Specification, Revision 2025-06-18"
    date: 2025-06-18
    target: https://modelcontextprotocol.io/specification/2025-06-18
  RESTACT-DELEGATION:
    title: "REST:ACT Identity and Delegation"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-delegation-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-delegation-00.md
informative:
  MCP-2026-07-28:
    title: "Model Context Protocol Specification, Revision 2026-07-28"
    date: 2026-07-28
    target: https://modelcontextprotocol.io/specification/2026-07-28
  RESTACT-OBJECTS:
    title: "REST:ACT Objects and Data"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-objects-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-objects-00.md
  RESTACT-CONNECTORS:
    title: "REST:ACT Connectors"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-connectors-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-connectors-00.md

--- abstract

This document specifies an optional extension to REST:ACT, the protocol for invoking sandboxed
verbs over HTTP. It defines the MCP facet: a fixed set of six Model Context Protocol tools through
which an MCP client invokes a function or an action, reads an asynchronous operation it started,
lists the verbs available to it, and lists and reads objects.
Each tool has the outcome of the equivalent HTTP request made by the same principal. A server
advertises the facet with the `mcp-facet` feature token.

--- middle

# Introduction {#mcp-introduction}

"Which events are free this weekend?" A calendar can answer that
question through a link and an assistant using the same {{RESTACT}}
function. When an editor adds venue names to the results, both
pick up the change.

A Model Context Protocol {{MCP}} client uses `list_verbs` to find
`calendar:freeWeekend` and its kind, `function`. It sends this tool
name and arguments in a `tools/call` request.

~~~json
{"name":"call_function","arguments":{"route":"calendar:freeWeekend"}}
~~~

The call works like `GET /act/calendar:freeWeekend`. Reserving a
seat changes data and uses `call_action`. If a route now resolves
to an action, `call_function` refuses it even if the route was a
function when the client looked it up.

On servers advertising `mcp-facet`, `tools/list` returns the same
six tools. The routes returned by `list_verbs` depend on the caller.
The server checks permission on each call.

The decision records for this document are
[ADR-0093](https://github.com/restact/restactd/blob/main/spec/decisions/0093-remote-mcp-facet.md)
and [ADR-0188](https://github.com/restact/restactd/blob/main/spec/decisions/0188-mcp-facet-admits-delegated-tokens.md)
in the reference implementation.

## Relationship to REST:ACT {#mcp-relationship}

The "Extension specifications" section of {{RESTACT}} governs which
requirements apply. Check `service.features` in discovery.

* `mcp-facet` offers the tools at `/mcp` ({{mcp-facet}}).
* `mcp-delegated-tokens` also lets a client use a delegated token there
  ({{mcp-delegated}}). Support for delegation over HTTP alone does not
  establish that the endpoint accepts it.

The server requirements apply only to servers advertising one of these
tokens. A client does not assume a feature when its token is absent.
If a requirement also concerns another document's feature or mechanism,
such as the refusal of a path-scoped sub-token, it applies when the
server also offers that feature or mechanism.

At extension point E11, {{mcp-facet}} defines which refusals at `/mcp`
use an MCP message in place of the HTTP status and Problem Details
response that {{RESTACT}} specifies. The message is a tool error
carrying the Problem Details object or a JSON-RPC error. This relaxes
no other requirement. For a cross-origin `POST` to `/mcp`, {{mcp-facet}}
makes mandatory a refusal that {{RESTACT}} recommends.

{{RESTACT}} reserves the path `/mcp` for this endpoint, on every server.

{::boilerplate bcp14-tagged}

# Model Context Protocol Facet (OPTIONAL, feature `mcp-facet`) {#mcp-facet}

A server MAY expose its verbs and objects to Model Context Protocol {{MCP}} clients through a fixed
set of tools. A server that does so advertises the `mcp-facet` feature token and serves the MCP
Streamable HTTP transport at `/mcp`, under the same base URL as the rest of its interface
(the "Base URL" section of {{RESTACT}}). It MUST NOT
negotiate a revision earlier than the one {{MCP}} specifies, the first with structured tool results;
which later revisions it offers is its choice. The token adds no member to the discovery document.
The facet is another way to reach the interface {{RESTACT}} defines, as the OpenAPI document of
the "Discovery" section of {{RESTACT}} is another way to describe it, and grants no authority of its own. {{RESTACT}}
requires a server that serves the endpoint to advertise the token and forbids any other use of
`/mcp`, so a server on which the facet is off answers requests to `/mcp` as for a path it does not
serve.

**Requests.** The facet sends no server-initiated messages, so a server answers `GET /mcp` with
`405`. A server MUST authenticate each `tools/call` request on its own, as it does an HTTP request
(the "Authorization and Identity" section of {{RESTACT}}), and run the call as the resulting principal; the anonymous principal is treated as on
the HTTP interface. A server MUST NOT carry an authentication or authorization decision from one
request to another, and SHOULD keep no session state between requests. Because the tool list does
not depend on the caller, a server MAY answer `initialize` and `tools/list` without authenticating
them. A server MUST refuse a call whose credential fails verification with an HTTP `401` response
(the "Parity" paragraph), never with a tool error: an MCP client renews its credential on an HTTP
`401`, and a tool error reaches the model instead. A `401` that the equivalent HTTP request would
receive from policy, such as that of an anonymous caller on a verb that needs a principal, is a
tool error like any other refusal of that request. A server MUST refuse, for every tool, a credential that
carries less than its principal's full authority, such as the path-scoped and delegated tokens of
{{RESTACT-DELEGATION}}, with a tool error carrying a `403` problem, unless it advertises a feature
token whose defining text admits that kind of credential at `/mcp` and states how each tool is
confined. This document defines one such token, for delegated tokens ({{mcp-delegated}}).

**Write scope.** The tools' input schemas are fixed, so a write scope is not a tool argument. A
server that advertises `invocation-write-scope` (the "Invocation write scope (OPTIONAL, feature
`invocation-write-scope`)" section of {{RESTACT}}) MUST read the `Restact-Write-Scope` field of
the `POST` to `/mcp` that carries a `tools/call` of `call_function` or `call_action`, and apply it
as on the equivalent HTTP request, with the response field on the HTTP response. Such a server MUST
refuse a malformed value on a call of either, and the field on a call of any other tool, with a tool
error carrying a `400` (`invalid-input`) problem, not with an HTTP `400`. The program that runs the
model sets the field, and the model does not.

**Tools.** `tools/list` MUST return these six tools, the same for every caller and connection. Each
tool's input schema admits only the members listed for it.

* `call_function` and `call_action` each take `route`, the route of one verb with every path
  segment concrete (`<object path>:<verb>`, the object path empty for an unbound verb, never a
  `{id}` pattern), and an optional object `input`. The server resolves the route as for an HTTP
  invocation (the "Verb Resolution and Inheritance" section of {{RESTACT}}). `call_function`
  invokes a function as `GET` would and `call_action` invokes an action as `POST` would, with
  `input` as the verb's input. A server MUST refuse a call of `call_function` whose route resolves
  to an action, and a call of `call_action` whose route resolves to a function, before the verb
  runs, with a tool error that names the other tool.
* `get_operation` takes `name`, the string `operations/` followed by the id of one asynchronous
  operation (the "Asynchronous Operations" section of {{RESTACT}}), and returns its state and, once
  it has finished, its final result, as a `GET` of the operation resource would. It
  reads only an operation the caller started.
* `list_verbs` takes no arguments and returns `{"verbs": [...]}`: the `verbs` array of the caller's
  discovery document (the "Discovery" section of {{RESTACT}}).
* `list_objects` takes an optional `prefix`, `pageSize` and `pageToken`. On a server that
  advertises the `object-listing` feature it returns the object listing `GET /act` would return the
  caller, limited to objects whose path begins with `prefix`; a page MAY hold fewer entries than
  `pageSize`, or none, while a `nextPageToken` remains. On a server that does not, it answers with
  a tool error carrying a `501` (`unsupported-feature`) problem. (Informative: the listing is the
  "Object collection listing" section of {{RESTACT-OBJECTS}}.)
* `get_object` takes `path` and returns the object's stored representation (the "Representations" section of {{RESTACT}}),
  as a `GET` of its path served from storage would. It runs no verb. (Informative: an accessor verb
  of {{RESTACT-OBJECTS}} is reached through `call_function` or `call_action`.)

The `route`, `path` and `prefix` arguments are names and not URLs. Each is written as the
"API root" section of {{RESTACT}} writes a route: no base URL prefix, no `/act` and no leading `/`.
A server reads one that begins with `/` as that section directs, so `/animals/dogs/fido` is the
path `animals/dogs/fido`.

A server MUST NOT list a tool per verb or per route. Further tools, such as tools that write object
data, deploy verbs or cancel an operation, and other MCP features such as resources and prompts,
come only with a feature token of their own.

The facet neither lists nor calls the `seal` verb that a server provides at a mediated secrets
mount (informative: the "The mediated secrets mount (OPTIONAL, feature `secrets-management`)"
section of {{RESTACT-CONNECTORS}}). `list_verbs` omits its entries, and a server MUST refuse a
call of `call_function` or `call_action` whose route resolves to it, before the verb runs, with a
tool error carrying a `403` (`forbidden`) problem. It gives this refusal in place of the one that
names the other tool and of the one a read-only grant gets ({{mcp-delegated}}).

**Annotations.** `call_function`, `get_operation`, `list_verbs`, `list_objects` and `get_object`
MUST each carry the tool annotation `readOnlyHint` with the value `true`. `call_action` MUST NOT
carry `readOnlyHint` with the value `true` and MUST NOT carry `destructiveHint`, so that a client
reads that annotation at the default {{MCP}} gives it.

**Parity.** Each tool's outcome MUST be that of the equivalent HTTP request made by the same
principal: the same policies decide it and the same quotas are charged. The one difference is the
wait of the "Asynchronous operations" paragraph. A successful result whose
content is JSON is returned as the tool's structured content where the negotiated revision admits
that value there, and other content whose bytes are valid UTF-8 as text. Content is JSON when the
media type of the HTTP response is `application/json`, `text/json` or a media type with the
structured syntax suffix `+json`, and never because of its bytes alone. A verb declares a media type
when its deployment or its own response gives one, or when its descriptor shows a default. The result
of a verb that declares none is not JSON, even when its bytes parse as JSON: a server MUST NOT return
it as structured content, whatever type the HTTP response carries. Content whose bytes are not
valid UTF-8 is never turned into text: it is returned base64-encoded, as an image content item for an
`image/*` media type, an audio content item for an `audio/*` media type, and otherwise an embedded
resource whose `uri` is the URI of the equivalent HTTP request. Its `mimeType` is the response's media
type, or `application/octet-stream` when the response has none. A server MAY return content of a media
type that is not textual the same way when its bytes are valid UTF-8. A refusal is a tool error (`isError` true) whose
structured content is the Problem Details object (the "Errors" section of {{RESTACT}}) that the HTTP request would have
received. For a failed call of a verb, that object carries the `restact_failure` member, with the
runtime's message and the source position, under the test that section sets, made on the principal
of the call: only when that principal may replace the code of the verb that failed, a composed
callee included. For any other caller no part of the tool error carries either.
A result that carries structured content MUST also carry one text content item, so that a
client that reads only the result's content items sees it. On a successful result the item holds
the bytes of the response's content. On a refusal it holds a JSON serialization of the Problem
Details object, equal as a JSON value to the structured content; its bytes are the server's choice.
A refusal of the `/mcp` request itself, made before the server has read its JSON-RPC
message, such as one for the request's size (`413`, `payload-too-large`), for a credential that fails
verification (`401`), or because the server cannot take the request now (`429` `quota`, `503`
`unavailable`), is an HTTP response with the status and Problem Details object that {{RESTACT}} sets for
that refusal, not a tool error, as the `403` of the "Origin" paragraph is. A credential that verifies
but carries less than its principal's full authority is still refused as the "Requests" paragraph
says.
A verb's own response that an advertised extension admits at E12 of the "Extension
specifications" section of {{RESTACT}} is returned as that extension sets. A server MAY refuse
arguments that do not match a tool's input schema, with a tool error
carrying a `400` (`invalid-input`) problem or with the JSON-RPC invalid-parameters error. A server
MUST NOT rewrite a verb's output.

**Asynchronous operations.** Where the equivalent HTTP request of a `call_function` or
`call_action` starts an asynchronous operation (the "Asynchronous Operations" section of
{{RESTACT}}), the result of the call is not the `202` response. The server MUST wait for the
operation within the time bound of the request, and when the operation finishes within it the
result of the call is the operation's final result: its `result` returned as a successful
response is, or its `error` as a refusal is. If the bound passes first, the tool result MUST name
the operation and say that it is still running. The operation runs on, and the caller reads it
with `get_operation`. The facet has no tool that cancels an operation.

**Origin.** A server MUST refuse with `403` (`forbidden`) a cross-origin `POST` to `/mcp`
(the "Security Considerations" section of {{RESTACT}}) unless its origin is one the server names as allowed, or the server allows every
origin and the request is one a browser sends only after a successful preflight. It SHOULD refuse
any other cross-origin request to `/mcp` the same way, and SHOULD refuse a request whose `Host` it
does not recognize. A server that lets a cross-origin script call it names three fields that an MCP
client sends among the request fields it allows, as the "Cross-origin scripts" section of {{RESTACT}}
requires of a registered field: `MCP-Protocol-Version`, which a client sends on each request after
`initialize` ({{MCP}}), and `Mcp-Method` and `Mcp-Name`, which a client of a later MCP revision
sends to name the method and the tool it calls ({{MCP-2026-07-28}}).

## Delegated tokens (OPTIONAL, feature `mcp-delegated-tokens`) {#mcp-delegated}

A server that advertises `mcp-facet` and `delegated-tokens` ({{RESTACT-DELEGATION}}) MAY admit a
delegated token at `/mcp`, and then advertises `mcp-delegated-tokens`. A server that advertises
`mcp-delegated-tokens` MUST also advertise `mcp-facet` and `delegated-tokens`. It authenticates
the token on each call as it does on an HTTP request.
Each tool's outcome is that of the equivalent HTTP request the "Tools" paragraph defines, made with
the same token, the delegation's bounds included: for `call_function` the `GET` and for
`call_action` the `POST` of the route, for `get_operation` a `GET` of the operation resource, for
`list_verbs` the caller's discovery document, for `list_objects` the `GET /act` listing, and for
`get_object` a `GET` of the path served from storage, which runs no verb. A route that resolves to
no verb is refused as it is for any caller. Under a read-only grant a server MUST refuse
`call_action` of an action with a tool error carrying the `403` (`delegation-bound`) problem the
`POST` would receive, decided once the route resolves and before any policy is consulted, and
`call_function` invokes a function as `GET` would. The work a call causes carries the delegation as the work of the
equivalent HTTP request does (the "Delegated tokens (OPTIONAL, feature `delegated-tokens`)" section
of {{RESTACT-DELEGATION}}). A path-scoped sub-token is refused as the "Requests" paragraph says,
whether or not the server advertises this token.

# Security Considerations {#mcp-security}

The facet authenticates every call on its own and carries no
decision from one request to the next, so a credential that stops verifying stops working at the
next call. Without its origin rule, any web page a user opens could call tools on a server that
admits callers without a credential, such as one on the user's own machine. Verb output, object
values and the descriptors `list_verbs` returns are written by other principals, possibly by an
attacker who uploaded a verb, and can carry text aimed at a model. A fixed tool list keeps that
text out of tool names and descriptions, which a client shows its model as instructions; a tool
per verb or route would put it there. A client SHOULD treat every tool result as untrusted data.

A facet client holds the whole authority of its credential; only the credential itself or a field
of the request narrows it. A full credential gives it its principal's full authority, and
`call_action` runs actions that other principals deployed, whose descriptions reach the model
through `list_verbs`. A client can hold a narrower credential, where the server admits one, and the
program that runs the model can set a write scope (the "Write scope" paragraph of {{mcp-facet}}) on
the calls it sends, on a server that advertises `invocation-write-scope`. A delegated token
admitted under `mcp-delegated-tokens` reaches nothing at `/mcp` that it does not reach
over HTTP: each tool has the outcome of an equivalent HTTP request, and the work a call causes carries
the delegation. A read-only grant bounds changes only. An agent holding one can still read whatever
its subject can read, including verb output and object values that other principals wrote, and
`list_verbs` lists actions the grant refuses.

The security considerations of {{RESTACT}} apply.

# IANA Considerations {#mcp-iana}

This document requests the following registrations in registries that {{RESTACT}} creates. It
creates no registry.

* In the "REST:ACT Feature Tokens" registry: `mcp-facet` ({{mcp-facet}}) and
  `mcp-delegated-tokens` ({{mcp-delegated}}).
* In the "REST:ACT CORS Header Fields" registry: the request fields `MCP-Protocol-Version`,
  `Mcp-Method` and `Mcp-Name` ({{mcp-facet}}), for a server that advertises `mcp-facet`.
