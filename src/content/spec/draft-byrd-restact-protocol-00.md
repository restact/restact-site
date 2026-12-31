---
title: "The REST:ACT Protocol: Invoking Sandboxed Functionality over REST"
abbrev: "REST:ACT"
docname: draft-byrd-restact-protocol-00
category: exp
submissiontype: independent
ipr: trust200902
area: "Applications"
keyword:
  - REST
  - WebAssembly
  - custom methods
  - capability security
stand_alone: yes
pi: [toc, sortrefs, symrefs, comments]
author:
  -
    ins: N. Byrd
normative:
  RFC9110:
  RFC9111:
  RFC9457:
  RFC8288:
  RFC6749:
  RFC6750:
  RFC7240:
  RFC8259:
  RFC5234:
  RFC3986:
  RFC8615:
  RFC8785:
  RFC6901:
  RFC7493:
  RFC6839:
  RFC9651:
  JSON-SCHEMA:
    title: "JSON Schema: A Media Type for Describing JSON Documents (draft 2020-12)"
    target: https://json-schema.org/draft/2020-12/json-schema-core
  JSON-SCHEMA-VALIDATION:
    title: "JSON Schema Validation: A Vocabulary for Structural Validation of JSON (draft 2020-12)"
    target: https://json-schema.org/draft/2020-12/json-schema-validation
informative:
  RFC8126:
  RFC2104:
  RFC4648:
  RFC7519:
  RFC8693:
  OIDC:
    title: "OpenID Connect Core 1.0"
    target: https://openid.net/specs/openid-connect-core-1_0.html
  AIP136:
    title: "AIP-136: Custom Methods (Google API Improvement Proposals)"
    target: https://google.aip.dev/136
  AIP122:
    title: "AIP-122: Resource Names"
    target: https://google.aip.dev/122
  AIP158:
    title: "AIP-158: Pagination"
    target: https://google.aip.dev/158
  AIP160:
    title: "AIP-160: Filtering"
    target: https://google.aip.dev/160
  AIP161:
    title: "AIP-161: Field Masks"
    target: https://google.aip.dev/161
  AIP151:
    title: "AIP-151: Long-Running Operations"
    target: https://google.aip.dev/151
  JSONAPI:
    title: "JSON:API v1.1"
    target: https://jsonapi.org/format/
  ODATA:
    title: "OData Version 4.01 Part 1: Protocol"
    target: https://docs.oasis-open.org/odata/odata/v4.01/odata-v4.01-part1-protocol.html
  FIELDING:
    title: "Architectural Styles and the Design of Network-based Software Architectures (doctoral dissertation, University of California, Irvine)"
    author:
      -
        ins: R. Fielding
        name: Roy T. Fielding
    date: 2000
    target: https://ics.uci.edu/~fielding/pubs/dissertation/top.htm
  WASI:
    title: "WASI 0.2 and the WebAssembly Component Model"
    target: https://component-model.bytecodealliance.org/
  DAP:
    title: "Debug Adapter Protocol Specification"
    target: https://microsoft.github.io/debug-adapter-protocol/specification
  IDEMPOTENCY:
    title: "The Idempotency-Key HTTP Header Field (draft-ietf-httpapi-idempotency-key-header)"
    target: https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-idempotency-key-header
  FETCH:
    title: "Fetch (WHATWG Living Standard)"
    target: https://fetch.spec.whatwg.org/
  FETCH-METADATA:
    title: "Fetch Metadata Request Headers (W3C Working Draft)"
    target: https://www.w3.org/TR/fetch-metadata/
  RFC6454:
  RESTACT-PRESENTATION:
    title: "REST:ACT Presentation Verbs"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-presentation-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-presentation-00.md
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
  RESTACT-EVENTS:
    title: "REST:ACT Events"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-events-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-events-00.md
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
  RESTACT-MCP:
    title: "REST:ACT Model Context Protocol Facet"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-mcp-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-mcp-00.md
  RESTACT-HTTP-VERBS:
    title: "REST:ACT HTTP Verbs"
    author:
      -
        ins: N. Byrd
        name: Nathan Byrd
    date: 2026-11
    seriesinfo:
      Internet-Draft: draft-byrd-restact-http-verbs-00
    target: https://github.com/restact/restact/blob/main/draft-byrd-restact-http-verbs-00.md

--- abstract

REST:ACT extends Representational State Transfer (REST) to let clients add behavior to a
resource and edit that behavior over HTTP. A client can invoke a server-side program (a
"verb") at one URL and, where permitted, read and replace its code at another. The server
confines uploaded programs (canonically WebAssembly components) to granted capabilities
and enforces resource limits.

This document specifies how clients address data, invoke verbs and manage their properties.
It defines how servers resolve inherited verbs, authorize requests, compose calls, report
errors and execute untrusted code. The protocol extends the custom-method conventions of
the Google API Design Guide.

--- middle

# Introduction

A food pantry publishes its inventory. With the site's permission,
a volunteer uploads a small program that lists items below their
targets. Donors can now open a link to see what to bring today.
REST:ACT calls this server-side program a **verb**.

Both the program and the inventory have HTTP addresses. A volunteer
can read, edit and save either one. The site controls who may run
the program, edit its code or change the stock ({{authz}}).

# Protocol Overview

Donors want to know how many cans to bring. The volunteer starts
with the link they already use.

~~~
GET /act/pantry:needed        Tomatoes, Beans
GET /act/pantry:needed/code   Read the program behind the list
PUT /act/pantry:needed/code   Save a version that shows quantities
GET /act/pantry:needed        Tomatoes (4), Beans (2)
~~~

This edit changes the rule and leaves the stock alone. When two cans
of beans arrive, a volunteer changes the stock and leaves the rule
alone. The same link now returns "Tomatoes (4)".

To add a different feature, upload a program under a new name.
For example, `/act/pantry:spare` could list items above target.
Each function has its own link and policy ({{verb-create}},
{{simple-profile}}). The reference upload uses `POST /act/modules`
({{reference-upload}}).

## The three addressing forms

A path names an object. A colon selects a verb. A slash after the verb
selects one of its properties. With permission, a volunteer can edit the
inventory or the program the same way. Read it with `GET` and save it with
`PUT`.

| Address | What it names |
|---------|---------------|
| `/act/pantry` | Inventory object ({{object-noun}}) |
| `/act/pantry:needed` | Donation list verb ({{taxonomy}}) |
| `/act/pantry:needed/code` | Code property ({{verb-properties}}) |

The verb's kind determines how to invoke it. Opening the donation list
with `GET` calls a **function**, which cannot change the stock. Recording
a delivery with `POST /act/pantry:recount` calls an **action**, which can.

Append each request path to the configured base URL, keeping any prefix
({{base-url}}). A route such as `pantry:needed` omits the API root. In this
document a form such as `/obj:verb` starts at that root, so the request
path is `/act/obj:verb` ({{api-root}}, {{grammar}}).

## What can this caller do here?

Clients invoke a verb the same way whether a volunteer uploaded it or
the server supplied it. Every server supports invocation. Code editing
and uploads are optional.

1. Send `GET /.well-known/restact` as the caller. Check `service.features`
   for site support and `verbs` for the caller's listing ({{discovery}}).
   An unlisted verb may still exist.
2. Ask `OPTIONS /act/pantry:needed/code` which methods the site supports
   on that property. Look for `GET` and `PUT` in `Allow` for this edit.
3. The server checks the caller's permission on each request ({{authz}}).
   Permission to run the list alone grants no right to change it.

When several objects share code, first choose the definition
to edit ({{resolution}}). A code edit preserves grants ({{verb-edit}}).
The owner can change who can run the program by editing `execute`
at `/act/pantry:needed/policy` ({{simple-profile}}). By default the
program uses the caller's permissions ({{exec-identity}}).

For server requirements, see {{conformance}}. The URL rules and formal
grammar are in {{addressing}}. See {{security}} before accepting uploads.

## Design goals

1. **Editable behavior.** Give people a way to improve a feature while others keep using
   the same link. Where a site exposes both code and policy, each has its own address.
   An authorized client can edit either independently ({{verb-properties}}).
2. **A small core.** Servers share a grammar for invoking verbs. They advertise OPTIONAL
   features such as code management and additional source languages ({{conformance}}).
3. **Untrusted by default.** Treat uploaded code as hostile. Confine it to granted
   capabilities, enforce resource limits and run it with the caller's authority by
   default ({{exec-identity}}).
4. **Compatibility.** REST:ACT reuses HTTP semantics {{RFC9110}} and extends the custom-method
   conventions of the Google API Design Guide {{AIP136}}. Any AIP-136-compliant custom
   method is a valid REST:ACT verb invocation.

## Relationship to REST

REST:ACT gives resources distinct URIs and uses HTTP methods and status
codes (Level 2 of the Richardson Maturity Model). It extends the uniform
interface with actions and inheritance. OData Actions and Functions
{{ODATA}} and AIP-136 custom methods {{AIP136}} are precedents.

In REST's optional Code on Demand style, a server sends code to a client
to execute ({{FIELDING}}, Sections 3.5.3 and 5.1.7). Uploading a verb
moves code in the other direction. The client sends the program once
and the server runs it in a sandbox. Fielding calls this style Remote
Evaluation (Sections 3.5.1 and 3.5.2) and identifies two costs.

* **Visibility.** The server receives arbitrary code. REST:ACT gives the
  program a URI and a descriptor that authorized clients can inspect in
  discovery or, where supported, at `:verb/meta`. Each invocation is an
  ordinary `GET` or `POST`.
* **Trust.** The server executes someone else's program. It limits the
  resources the program can consume and the operations it can perform.
  By default the program runs with the caller's authority.

# Conventions and Terminology {#terminology}

{::boilerplate bcp14-tagged}

The following terms are used throughout:

Object:
: A resource addressed by a path, such as `pantry`. An object has a
  **data** representation and a set of **verbs**.

Verb:
: A server-side program named after the colon in a route such as
  `pantry:needed`. A verb is itself an object with properties.

Function / Action:
: A *function* runs on `GET` and has no observable side effects. An
  *action* runs on `POST` and may have side effects ({{taxonomy}}).

Bound / Unbound verb:
: A *bound* verb is attached to a specific object or collection. An
  *unbound* verb is attached to the service root.

Property (of a verb):
: A sub-resource of a verb, addressed as `…:verb/<property>`. `code`, `policy`, and `meta` are
  RECOMMENDED conventional property names (see {{verb-properties}}).

Principal:
: The identity the server uses to check policy. An authenticated principal has a subject and
  claims ({{authentication}}). Unauthenticated requests share the anonymous principal
  ({{anonymous-requests}}).

Caller:
: The principal that invoked a verb. By default the verb runs with the caller's authority
  ({{exec-identity}}).

Capability:
: A host interface a verb is permitted to import. Verbs have no ambient
  authority. They cannot use a capability they did not declare.

Host / Implementation:
: A server implementing this protocol.

Base URL:
: The scheme, authority and path **prefix** at which the server exposes
  its interface. The prefix is empty for a server that owns its origin.
  For a server inside another application, it is the mount point ({{base-url}}).

# HTTP Method Semantics

## Object data (the noun) {#object-noun}

At `/act/pantry`, a client reads or writes the inventory itself. The
standard HTTP methods on an object path have their usual {{RFC9110}}
meanings and follow the standard-method conventions of {{AIP122}}.
The object's `$policy` ({{representations}}) controls access.

| Method | Operation | Policy action |
|--------|-----------|---------------|
| `GET` | Read data or list members | `read` |
| `PUT` | Create or update data | `write` |
| `PATCH` | Update part of the object | `write` |
| `POST` | Create a subordinate resource | `write` |
| `DELETE` | Remove stored data | `delete` |

See {{collections}} for collection listings and `PATCH` field masks.
The `write` action covers every member except `$policy`, which only
the owner can write ({{representations}}). An advertised extension can
add a condition for a single member only to narrow this write access.
A refused write or delete returns `403` (`forbidden`) to a caller who
may read the object. Other callers get the answer an absent object
would get ({{non-reader}}).

Member-level `PATCH` and `POST` on a bare object are OPTIONAL. A server
that does not support the method directly on the data plane returns
`405`. The client can use `PUT` or a verb that serves the method.

A server MAY serve any method in the table through a verb where an
advertised extension defines how ({{extensions}}, E7). The policy
that extension names then governs the method.

**What does a `PUT` replace?** A server MAY replace the object's data
in full or merge the supplied members into it. A merge writes the
supplied members and retains all others. The server MUST document
which behavior it implements. For example, if an inventory contains
`stock` and `hours` and a client sends only `stock`, replacement removes
`hours` and a merge keeps it. The reference host merges.

A `PUT` is one write however many members it carries. The server
authorizes and applies it as a whole. If any member is refused, the
server MUST refuse the whole `PUT` and MUST NOT write any of it.
Observers see a successful write as one mutation. This includes
events and lifecycle hooks
(the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}})
and provenance (the "The provenance facet (OPTIONAL, feature `object-provenance`)"
section of {{RESTACT-DELEGATION}}).

**Body type.** A `PUT` of object data carries JSON when its `Content-Type`
is `application/json`, `text/json` or a media type with the structured
syntax suffix `+json` {{RFC6839}}. For a nonempty body, two rules apply.

* If `Content-Type` is absent or does not specify exactly one media type,
  the server MUST refuse the request with `415` (`invalid-input`).
* For a media type outside the JSON types above, a server that does
  not advertise `binary-values` MUST refuse the request with `415`
  (`invalid-input`). A server that advertises it stores the body as the
  object's binary value (informative, the "Binary values (OPTIONAL,
  feature `binary-values`)" section of {{RESTACT-OBJECTS}}).

**Deleting an object.** `DELETE` removes only the object's stored data
and leaves the verbs bound to its path in place, unless the server
couples the verb and data planes ({{conformance}}).

**Query parameters.** An *accessor* answers a request on an object
path. It can be the server's built-in handler for the method or, where
an advertised extension allows it, a deployed verb.

The server decodes the query and compares names as it does for a
verb's route ({{taxonomy}}). A name can be accepted in two ways.

1. **The server answers it before choosing an accessor.** Each of
   these names requires the corresponding optional feature. A server
   without that feature refuses the name as it would an unknown name.

   * `meta` requests a metadata facet in place of the object's
     representation ({{representations}}). An extension can define a
     facet, as in the "The provenance facet (OPTIONAL, feature
     `object-provenance`)" section of {{RESTACT-DELEGATION}}.
   * `raw` is available only with `meta=policy` ({{representations}}).
   * `scope` and `after` apply to a `GET` opening an event stream (the
     "Delivering events to clients (SSE)" section of {{RESTACT-EVENTS}}).
   * `_cascade` applies to a `DELETE` (the "Object Binding" section of
     {{RESTACT-OBJECTS}}).

2. **The chosen accessor admits it.** The built-in `get` reads the
   object from storage and declares no names. The built-in `list`
   declares `prefix`, `pageSize`, `pageToken`, `filter`, `readMask` and
   its alias `read_mask` (the "Object collection listing" section of
   {{RESTACT-OBJECTS}}). A deployed accessor admits the names allowed
   on that verb's route by {{taxonomy}}, including `input` (the "Active
   Properties (Accessor Verbs)" section of {{RESTACT-OBJECTS}}).

If neither case applies, the server MUST refuse the request with
`400` (`invalid-input`) and a detail naming the parameter. The refusal
SHOULD carry an `errors` entry whose `source` has a `parameter` member
naming it ({{errors}}).

If refusal depends on what is at the path, such as the selected
accessor or its declared names, the server checks authorization first
({{taxonomy}}). A caller who may not make the request gets the answer
it would get without the parameter ({{non-reader}}).

The fixed paths under the API root ({{api-root}}) do not request
object data. Each path's own section defines its query parameters.

## Verb invocation (the bare verb) {#taxonomy}

Invoke a verb at its bare address. The method MUST match the declared kind.

* A **function** runs on `GET` and cannot make observable changes.
  For example, `GET /act/pantry:needed` lists items below target.
* An **action** runs on `POST` and can make changes. Its input is the
  request body. For example, `POST /act/pantry:recount` records a new
  count. Actions are not cacheable.

**Other methods.** A server MUST NOT run a verb for `PUT`, `PATCH` or `DELETE` on a bare verb
address, or give these methods another meaning there, unless a feature token it advertises defines
one. It answers `405` (`method-not-allowed`) with `Allow` when the address selects a verb, and
`404` (`not-found`) when it does not. The detail of a refused `PUT` SHOULD say how the server
creates a verb ({{verb-create}}) and that `PUT` on `/code` edits one ({{verb-edit}}).

**Function input.** A server MUST accept input in the `?input=` query
parameter and MUST advertise `query-input` ({{discovery}}). This lets browsers
supply input because Fetch forbids a body on `GET`. The server MAY also
accept input in the request content.

If a request carries both an `input` query parameter (even empty) and nonempty
content, the server MUST refuse it with `400` (`invalid-input`) without running
the function. A cache uses the URL, including `?input=`, as a key. Choosing
the body could cache a result under the wrong input. Choosing the query
would silently discard the body. (Informative: this rule also covers a
data method served by a `get` or `list` accessor, as in the "Active Properties
(Accessor Verbs)" section of {{RESTACT-OBJECTS}}.)

**Side effects.** A server MUST NOT permit a `GET` invocation to mutate
observable state. It enforces this at runtime throughout the call tree.
A function can call only functions ({{composition}} rule 5). If any function
attempts an observable side effect, the server MUST refuse it with `403`
and `restact_code` `forbidden-side-effect`, and the mutation MUST NOT occur.
Examples include writing object data with `set` or `set-at`, publishing an
event and invoking an action.

**Caching and revalidation.** A function's response MAY be cacheable per {{RFC9111}}.
A function's output MAY depend on the caller's identity ({{caller-identity}})
or on ACL-filtered object data. A server MUST NOT let a function
response be cached by a SHARED cache and replayed to a different caller: it marks such a response
`Cache-Control: private` (or `no-store`) and `Vary: Authorization`. A response a server can prove is
caller-independent MAY be marked publicly cacheable. A weak `ETag` over the output SHOULD be emitted
so a client revalidates with `If-None-Match`. A server MUST evaluate a precondition on a function
against the entity tag of its output, as {{RFC9110}}, Section 13 requires of an origin server: a
matching `If-None-Match` yields `304`, and a failed `If-Match` yields `412`. This holds whether or
not the server advertises the `conditional-requests` feature token ({{discovery}}). On a server
that sends no entity tag with a function's output, an `If-None-Match` that lists entity tags never
matches, and an `If-Match` that lists them fails with `412`.

**Query parameters.** A request to a verb's route carries a query parameter only under a name that
this section admits. A server MUST refuse a request that carries any other, with `400`
(`invalid-input`) and a detail that names the parameter, and the verb does not run; the refusal
SHOULD carry an `errors` entry whose `source` has a `parameter` member naming it ({{errors}}). A
server MUST NOT drop a parameter and run the verb without it, except as the last item below
provides. A server splits and decodes the query as {{deployment}} describes for the reference
profile, and compares names after decoding them, case-sensitively. The names are:

* `input`, on a function: the verb's input, as above. On an action a server MUST refuse it in the
  same way, whatever its value, because an action's input is its request content.
* A name that starts with `_`. These names are the protocol's: this document defines none, and a
  later version of it or an extension may. A server MUST refuse a `_` name that it does not
  define, as it refuses any other name it does not recognize. (Informative: `$` remains the mark
  of a protocol member in a JSON body. In a query a shell expands it inside double quotes, and
  most encoders write it `%24`.)
* A name that the verb declared, where an extension whose feature token the server advertises
  lets a verb declare the query parameters it reads ({{extensions}}; informative: the "Declared
  query parameters (OPTIONAL, feature `verb-http-query`)" section of {{RESTACT-HTTP-VERBS}}).
  Every name that is not `input` or `access_token` and does not start with `_` is the verb's to
  declare. A verb that declared none takes no name but those above, and so does every verb on a
  server that advertises no such extension.
* Any other name, where such an extension lets a verb declare that it accepts the parameters it
  did not declare, and the verb did: the server accepts the request and drops them.

A server MUST refuse, in the same way, a request that carries `access_token`, whatever the verb
declared: it is a name under which a client may send a bearer credential, and a request target
reaches logs ({{security}}).

The refusal of `access_token`, and of a `_` name that the server does not define, depends on the
request alone, and a server MAY give it before it resolves the verb. A refusal that depends on the
verb, as that of a name the verb did not declare does, comes only after the server has authorized
the request ({{authz}}), checked the verb's kind against the method and applied the caller's
quota ({{limits}}). A caller that the verb's `execute` policy does not admit therefore gets the
answer it would get without the parameter, and learns nothing of what the verb declared. A
server-provided verb ({{limits}}) whose query parameters an extension fixes ({{extensions}}) is the
exception: the names it takes are public, so the extension can have the server refuse any other
name from the request alone, before it authorizes the request.

**Retries.** For retry-safe actions, clients SHOULD send an `Idempotency-Key` header {{IDEMPOTENCY}}; a server
that honors it MUST return the original result for a repeated key within its retention window. The
key is **scoped to the (principal, route)**: the same key on a different route, or from a different
principal, is a distinct request and re-executes — so one caller's key can never replay another's
result, nor a result from an unrelated verb. The cached result is retained for a bounded,
server-defined window and MAY be evicted; a key whose entry has been evicted re-executes. While a
first request bearing a key is still in flight, a concurrent retry with the same key MUST NOT execute
a second time (single-flight) — it waits for, or is rejected in favor of, the first. A server that
rejects it answers `409` (`request-in-flight`) with a `Retry-After` header field ({{errors}}). A
server MAY treat a repeat whose request payload differs from the original under the same key as a client error
(`422 invalid-input`) rather than replaying a result that does not correspond to the new payload. A
key is meaningful only for a caller with a stable identity: a server MAY decline to honor an
`Idempotency-Key` from an unauthenticated (anonymous) caller, since every such caller shares one
identity and replaying across them would leak or skip side effects.

## Verb properties (the program itself) {#verb-properties}

A verb is an object. Each property has its own address. To edit an existing
definition, choose the property to change ({{verb-edit}}). A write targets the
requested path even when a read finds an inherited definition ({{resolution}}).
For a new verb, see {{verb-create}}.

~~~
GET    /act/pantry:needed/code     Read code (Accept)
PUT    /act/pantry:needed/code     Replace code (Content-Type)
DELETE /act/pantry:needed/code     Remove this definition
GET    /act/pantry:needed/policy   Read who may do what
PUT    /act/pantry:needed/policy   Change only the actions supplied
GET    /act/pantry:needed/meta     Inspect the route and declaration
~~~

`code`, `policy`, and `meta` are RECOMMENDED, registered conventional property names; they are NOT
mandatory. An implementation MAY expose none, some, all, or additional verb properties, and MAY
restrict the methods available on a property (for example, accepting `PUT …/code` while never
serving `GET …/code`). Reserved property names are managed by the registry in {{iana}};
implementation-defined verb properties are permitted but MUST NOT use a registered name for a
different purpose. A client MUST discover which verb properties the server supports, and the methods
each accepts, with `OPTIONS` on the property's own path ({{discovery}}) rather than assuming them.
Access to each property is governed by the verb's policy ({{authz}}) using property-specific actions
(e.g. `read-code`, `write-code`).

**The `meta` body.** A server that serves `GET` on a verb's `meta` MUST answer it with a JSON
object. The object MUST hold these two members:

* `route`, the verb's route; and
* `verb`, the verb's descriptor.

Each MUST equal the member of the same name in the verb's entry in the `verbs` array of the
discovery document ({{discovery}}), as the server gives that entry to a caller who may read the
verb's declarations. `meta` is therefore a superset of the discovery entry: a client that can read
an entry can read `meta` the same way, and what this document or an extension requires of a verb's
descriptor it requires of both. The one exception is a member that its own section keeps out of
`meta`, as {{ownership-marker}} does.

The object MAY hold further members. This document names four; a server that sends one of these
names MUST give it the meaning below:

* `owner`: a string, the subject of the verb's owner ({{ownership}}).
* `sourceMediaType`: a string, the media type of the source the verb's code was deployed as
  ({{languages}}). It is absent for a verb deployed as an executable, which has no source.
* `limits`: an object, the per-invocation limits the server enforces on the verb ({{limits}}). Its
  members are the limit members of a `capabilities` object ({{discovery}}), with the same names,
  units and meanings, and a limit given in both places MUST have the same value in each.
* `grants`: an array of strings, the gated capabilities ({{capabilities}}) the verb is granted,
  each named as the deployment profile names its grant flag ({{deployment}}), such as `object` or
  `compose`. A verb granted none has an empty array. A server that gates any capability MUST send
  this member; a server that gates none MAY omit it.

An extension MAY define further members, and a server MAY add its own. A client MUST ignore a
member it does not know.

**Who sees it.** A server MUST return the whole body to every caller it lets read `meta`, which is
every caller who may read the verb's declarations ({{authz}}). No member of `meta` is shown to one
such caller and withheld from, or changed for, another. A member whose value would depend on the
caller therefore does not belong in `meta`.

**`HEAD`.** A server that serves `GET` on a verb property, `meta` or any other, registered or its
own, MUST serve `HEAD` there too, under the same authorization, and the `Allow` header field of
its answer to `OPTIONS` on that path ({{discovery}}) MUST name `HEAD` beside `GET`. A property on
which the server does not serve `GET` is not bound by this.

**Query parameters.** This document defines no query parameter for a verb property. An extension
whose feature token the server advertises, or the server's own documentation, may define one for a
property, but not `access_token`, and only this document or an extension may define a name that
starts with `_` ({{taxonomy}}). A server MUST refuse a request on a verb property that carries any
other parameter, with `400` (`invalid-input`) and a detail that names the parameter, and change
nothing; the refusal SHOULD carry an `errors` entry whose `source` has a `parameter` member naming
it ({{errors}}). It decodes and compares names as it does for a verb's route ({{taxonomy}}). The
refusal depends on the request alone, so a server MAY give it before it authorizes the request or
looks up the verb. A server MAY ignore the query of an `OPTIONS` request.

**Deployment history and rollback.** `history` and `rollback` are further registered property
names. A server that does not support the profile that defines them MUST NOT define either name for
any other purpose. (Informative: the profile is the "Deployment history and rollback (OPTIONAL,
feature `verb-history`)" section of {{RESTACT-OBJECTS}}.)

**One-request management.** `definition` is a further registered property name, reserved for a
profile not yet defined that reads and writes a verb's code, policy and declarations in one
request. A server MUST NOT define the name for any purpose until it supports that profile.

**Signatures.** `signature` and `attestation` are further registered property names, reserved for a
profile not yet defined. A server MUST NOT define either name for any purpose until it supports
that profile.

**Conditional management.** A server that does not advertise `verb-conditional-requests` MAY
ignore `If-Match` and `If-None-Match` on the verb-property plane, and a client therefore cannot
rely on them there. {{verb-create}} forbids ignoring them on a deployment profile.
(Informative: per-property entity tags, `If-Match` on every write and create-only deployment are specified in the "Conditional verb management (OPTIONAL,
feature `verb-conditional-requests`)" section of {{RESTACT-OBJECTS}}.)

## Cross-origin scripts {#cors}

A server **lets a cross-origin script call it** when it sends `Access-Control-Allow-Origin`
({{FETCH}}) for any origin other than its own, whether it names the origins it allows or allows
every origin. This section binds such a server and no other. A server that sends the field for no
origin is not affected, and nothing here requires a server to allow an origin. The section does not
change which requests a server accepts ({{authz}}, {{security}}). It keeps a browser from
withholding, from a page the server chose to allow, what this protocol sends: a browser refuses a
request that carries a field the preflight did not allow, and it gives a script a response field
the server did not expose as absent, with no error, so a conditional write or a timed retry fails
without a sign.

The REST:ACT CORS Header Fields registry ({{iana}}) holds two lists, the request header fields a
script sends and the response header fields a script reads, with one row for each field. A row
names the servers it binds: every server, or a server that advertises a named feature token. An
extension adds a row for each field it defines ({{extensions}}), so the lists grow without a change
to this document. For every origin it allows, a server:

* MUST answer a preflight request, which is an `OPTIONS` that carries `Origin` and
  `Access-Control-Request-Method` ({{FETCH}}), on every path under its base URL ({{base-url}})
  with a `2xx` status and `Access-Control-Allow-Origin`. A browser sends a preflight without
  credentials, so the server answers it without authenticating it, and the answer is not the
  `OPTIONS` of {{discovery}}: it comes whether or not a resource exists at the path, and on a path
  where that `OPTIONS` answers `404`;
* MUST name, in the `Access-Control-Allow-Methods` of that answer, the requested method when the
  server supports that method on any path;
* MUST name, in the `Access-Control-Allow-Headers` of that answer, every request field of the
  registry whose row binds it. It names each field: the wildcard `*` does not stand for
  `Authorization` ({{FETCH}});
* MUST name, in `Access-Control-Expose-Headers`, every response field of the registry whose row
  binds it, on every response to a request from that origin, a refusal included, and MUST send
  `Access-Control-Allow-Origin` on each. The list is the same whether or not the response carries
  a given field and whatever the path, so it tells a page nothing about the resource.

A server still refuses a preflight whose `Host` it does not recognize ({{security}}), and MAY
refuse one to bound the rate of requests from a source, as it may any request.

A server MAY allow and expose further fields. A field that the browser lets every script send or
read ({{FETCH}}), such as `Accept` on a request and `Content-Type` or `Cache-Control` on a
response, needs no row.

Where an application that embeds the server answers the preflight or sets these response fields
itself, the requirements above fall on that application. A server implementation that is built to
be mounted in such an application MUST give the application both lists, as they bind the features
the mounted server advertises, so that the application has them to send.

# Verb Resolution and Inheritance {#resolution}

Two offices share a function that displays holidays. Each office
keeps its own dates. The request selects the office whose data to
use. The server finds the closest definition of the function.

~~~
GET /act/offices/paris:holidays       Show Paris holidays
GET /act/offices/paris:holidays/code  Read the shared function
PUT /act/offices:holidays/code        Edit it for both offices
PUT /act/offices/paris:holidays/code  Target a local definition
~~~

**Reading and writing code.** A `GET …:verb/code` returns the *effective* definition,
the one an invocation would select. When that definition is inherited, the response
SHOULD include a header identifying the defining object. Where available, the
`route` in `meta` ({{verb-properties}}) names the definition.

Writing a verb property targets the **exact path or pattern** in the request
({{grammar}}). Writing the Paris office's code leaves the shared rule alone.
To change a rule defined on `offices/{id}`, name that pattern in the write.

A `PUT …:verb/code` does one of three things:

* **Edit.** A definition exists at the exact path or pattern. The write replaces its code
  ({{verb-edit}}).
* **Override.** No definition exists there, but the verb is inherited. The write creates a local
  definition ({{code-override}}).
* **Neither.** No definition of that name exists there or is inherited. A server MUST refuse the
  write with `404` (`not-found`) and create nothing. A code write states no kind, so a new name is
  created through the deployment profile ({{verb-create}}).

**Selecting a definition.** When a verb is invoked on an object, the server MUST
search the target object, then each ancestor in turn up to the root, stopping at the
first level with a matching definition. For `offices/paris:holidays` the search order
is `offices/paris`, `offices`, then the root. An **unbound** verb (`/:verb`, {{grammar}})
is resolved only at the service root.

Each segment of a definition's **path pattern** is a literal object name or
a **wildcard** `{id}` matching one concrete segment ({{terminology}}). A level
MAY have several matches. The server MUST select the most specific match at
that level and MUST NOT depend on creation or storage order.

* Depth comes first. For Paris, `offices/{id}:holidays` wins over `offices:holidays`.
* At equal depth, compare from the left. At the first difference a literal wins
  over a wildcard. Thus `offices/paris:holidays` wins over `offices/{id}:holidays`,
  and `ws/1/{id}/{id}` wins over `ws/{id}/pages/{id}` for `ws/1/pages/2`.
  This orders all matching patterns made up of literals and single-segment
  wildcards. A new kind of wildcard would require revisiting the rule.

Resolution depends only on deployed definitions. Neither the object's stored data
nor the caller's permission to read it affects the search. If no definition matches,
the server MUST return `404`. A server advertising `verb-not-deployed` MUST include
`restact_code` `verb-not-deployed` for that invocation ({{errors}}). A server MUST NOT
treat a deployed verb as absent on a direct or composed invocation because the
caller cannot see it in discovery ({{discovery}}).

**Execution.** The verb runs with `this` set to the **target object** named before
the colon, wherever the definition was found. For an unbound verb, `this` is the
root. Only a verb importing the object-access capability ({{capabilities}}) can
observe `this`.

By convention, an object's *data properties* MAY also be inherited from ancestors; the precise
semantics of data-property inheritance and overriding are implementation-defined in this version.
(Informative: the "Declared Data Properties" section of {{RESTACT-OBJECTS}} specifies a declaration for properties whose value is
shared across instances, write-once, or access-controlled.)

# Verb declaration (deployment profile) {#deployment}

An upload with `verb=team:report` and `kind=function` gives clients
a link they can open with `GET /act/team:report` ({{reference-upload}}).
To change the program later, edit `/code` ({{verb-edit}}). To change
its audience, edit `/policy` ({{simple-profile}}).

A deployment declares the verb's kind ({{taxonomy}}), call graph including each call's kind
({{composition}}), per-invocation limits ({{limits}}), capability grants ({{capabilities}}) and
the media type of its response. A grant can withhold a declared import but cannot add one.
A server MUST provide an interface to set these at deployment and MUST reflect them faithfully
in discovery ({{discovery}}). A deployer and a second implementation MUST be able to declare
them identically. They form part of the verb's authoritative `meta` ({{verb-properties}}).

## Creating a verb {#verb-create}

**Create or replace?** Registration creates a verb if that exact path pattern
has no definition with the same name, even if the object inherits one
({{resolution}}). The deployer becomes its owner ({{authz}}). An existing
definition can be missing from the caller's listing ({{discovery}}).

A client can ask that an upload create a verb and never replace one, by
sending `If-None-Match: *` on it. A server MUST NOT ignore an `If-None-Match`
or `If-Match` header field on an upload: it honours the precondition, or it
refuses the upload with `400` (`invalid-input`) and changes nothing. A server
advertising `verb-conditional-requests` honours `If-None-Match: *`. An
otherwise authorized replacement then gets `412` and changes nothing. Any
server that honours it follows the same rules
(the "Conditional verb management (OPTIONAL, feature `verb-conditional-requests`)"
section of {{RESTACT-OBJECTS}}).

**Who can use it immediately?** The initial policy (the *born policy*)
governs invocation, access to properties and visibility in discovery.
A server MUST create a new verb with `execute`, `read` and `write` each
limited to `owner` ({{simple-profile}}), except where the deployer states
otherwise or {{code-override}} applies. A server that offers a deployment
profile MUST advertise `verb-private-default`, so that a client can check for
this rule in `service.features` before it uploads.

The reference profile's `exec` parameter sets only `execute`. It MUST accept
exactly `public` or `owner`. A server MUST refuse any other value, including
an empty one, with `400` (`invalid-input`), and sets `execute` to that
single matcher.

For example, on a site with sign-in, `exec=public` lets everyone run the
list while only the owner can read or edit the code. Without authentication
all visitors share the same anonymous principal ({{anonymous-requests}}).

`exec=owner` limits **who can call** the verb. The separate
`runs_as=owner` option ({{exec-identity}}) changes **whose authority
the verb uses**. The server still checks the caller against the
verb's `execute` policy.

## Overriding an inherited verb by saving code {#code-override}

Ana owns `offices` and wrote `offices:holidays`, a function that anyone may read and run. Ben owns
`offices/paris`. He saves his version at the address where he read the shared one:

~~~
PUT /act/offices/paris:holidays/code HTTP/1.1
Content-Type: text/javascript

function invoke() { return obj.get("dates").join(" / ") }

HTTP/1.1 201 Created
~~~

`GET /act/offices/paris:holidays` still works for the same people and now runs Ben's code. Ben owns
the new definition. `offices:holidays` and every other office are unchanged. Had no `holidays` been
inherited, the answer would have been `404`.

In this section the **inherited definition** is the one whose code a `GET` of the same address
returns.

**Who may override.** A server MUST decide the write as it decides the creation of a verb at that
path ({{verb-create}}), and MUST also refuse a caller who may not read the inherited definition's
code, with the answer a `GET` of the code gives that caller, because the new definition discloses
the inherited one's declarations. It MUST NOT require `write` on the inherited definition: the write
does not change that definition.

**What the new definition is.** The caller becomes its owner ({{ownership}}). It keeps from the
inherited definition:

* the kind, the limits, the declared calls, the required features, the description, the schemas, the
  produced media type and any other declaration that is not a grant of authority;
* the `read` and `execute` rules of the policy, in which `owner` now names the new owner; and
* each withheld capability, which stays withheld ({{deployment-grants}}).

Its `write` rule admits only its owner. It runs with its caller's authority ({{exec-identity}}). The
kind of each call is recorded again ({{deployment-calls}}). A successful override answers `201`.

**What cannot be overridden this way.** A code write cannot state authority, and dropping it without
a word could break the verb or remove a check. A server MUST therefore refuse the write with `409`
(`conflict`), create nothing, and name the deployment profile in the detail, when the inherited
definition:

* runs with its owner's authority ({{exec-identity}}), as a lifecycle hook also does;
* holds a capability, or any other authority, that a new verb gets only when its deployment asks for
  it, such as `llm` ({{deployment-grants}}); or
* verifies its requests as a webhook receiver does.

The caller can still create a definition through the deployment profile, and states there what it
needs. (Informative: lifecycle hooks are in the "Events, Triggers, and Scheduling" section of
{{RESTACT-EVENTS}}, and verification is in {{RESTACT-HTTP-VERBS}}.)

**Preconditions.** Where the server honours `If-Match` on this write, it is compared with the code a
`GET` of the same address returns, here the inherited code. A client that wants to create a
definition and never replace one uses a create-only deployment ({{verb-create}}).

## Editing an existing verb {#verb-edit}

First identify the definition to edit ({{resolution}}). A branch can read inherited
code even when it has no local definition to replace.

**Code alone.** Replacing code with `PUT …:verb/code` or a rollback changes no grant.
It preserves the required features ({{deployment-calls}}), description, input schema
and output schema ({{deployment-documentation}}).
For rollback, see the "Deployment history and rollback (OPTIONAL, feature `verb-history`)"
section of {{RESTACT-OBJECTS}}.

**Code and declarations.** A deployment through a profile that declares the verb's
properties re-declares the required features, description and schemas.
An omitted capability flag keeps the recorded decision, granted or withheld. Only an
explicit flag changes it. If there is no record for that capability, the initial defaults
apply to an omitted flag ({{deployment-grants}}).
This includes a replacement whose code declares a capability for the first time.

On a server advertising `runs-as-owner`, the deployment also re-declares `runs_as`
({{reference-upload}}). A replacement that omits it declares `caller`, so a verb that ran
as its owner then runs as its caller.

Both kinds of replacement record the kind of each call again ({{deployment-calls}}).
For declarations derived from code on a server advertising `verb-owned-by-caller`,
see {{ownership-marker}}.

**Authorization.** Registering a verb at the same name and path pattern through any
deployment interface replaces the existing verb. A server MUST authorize the replacement
against the existing verb's `write` action exactly as for `PUT …:verb/code` ({{verb-properties}}).
A replacement MUST NOT change the verb's owner ({{ownership}}). It MUST NOT change the
policy unless the deployer is separately authorized for `manage`. An interface that cannot
distinguish those permissions MUST leave the existing policy intact when the deployer
lacks `manage`.

A replacement through the reference profile
preserves the existing policy even for a deployer with `manage`, except that an explicit
`exec` replaces only `execute`. The other declarations are re-declared as usual.
If the deployer lacks `manage`, the server MUST refuse `exec` on replacement with `400`
(`invalid-input`). The verb never runs under a temporary default policy during replacement.

Two operations count as opting in to execution with the owner's authority ({{exec-identity}}).
Both MUST be performed by the owner.

* Replacing the code of a verb that already runs as its owner.
* Setting `runs_as=owner` on a replacement.

## The reference upload {#reference-upload}

Send the code in the body of `POST /act/modules` and the declarations in
the query. For example, `lang=text/javascript` describes the program
and `produces=text/plain` describes its result.

| Parameter | Meaning |
|-----------|---------|
| `verb` | Route identifying the verb |
| `kind` | `function` or `action`; required |
| `lang` | Source language; when absent, the `Content-Type` declares it |
| `produces` | Media type of the invocation response |
| `calls` | Routes the verb may call ({{deployment-calls}}) |
| `requires` | Required feature tokens ({{deployment-calls}}) |
| `fuel` | Compute limit in the server's unit |
| `mem_mb`, `wall_ms` | Memory and elapsed time limits |
| `compose`, `object`, `event`, `llm`, `webhook` | Capability grants ({{deployment-grants}}) |
| `exec` | Who may invoke the verb ({{verb-create}}, {{verb-edit}}) |
| `runs_as` | `owner`, or `caller`, the default; under `runs-as-owner` only ({{exec-identity}}). Re-declared by a deployment through this profile ({{verb-edit}}) |

A server MAY offer an equivalent manifest form, but MUST document a profile through
which every declaration above is expressible. For the optional `description`,
`input_schema` and `output_schema` parameters, see {{deployment-documentation}}.

**Kind.** `kind` has no default. A server MUST refuse an upload that omits it, whether it would
create a verb or replace one, with `400` (`invalid-input`) and a detail that names the parameter and
its two values, and deploys nothing.

**Source language.** `lang` is authoritative. A server MAY refuse a `Content-Type` that
disagrees with it. When `lang` is absent, the `Content-Type` declares the source language
({{languages}}). When both are absent, the server MUST refuse the upload with `415`
(`unsupported-language`).

**Discovery (OPTIONAL).** A server MAY serve the reference profile. Servers can also
accept code through verb properties ({{verb-properties}}) or install it out of band.
A server that advertises the `verb-reference-deployment` feature token ({{discovery}}) MUST accept
verb creation and replacement through the reference profile (`POST /act/modules` with the
parameters above in the query and the code as the body). A server that serves `POST /act/modules` MUST advertise
both `verb-reference-deployment` and `code-management`. These tokens grant no authority. Every deployment
remains subject to authentication, authorization ({{authz}}) and any object-binding gate
(the "Object Binding" section of {{RESTACT-OBJECTS}}).

A client that does not see `verb-reference-deployment` MAY still attempt the reference
profile. If the server refuses it as unsupported (for example `404`, `405` or `501`), the
client MUST tell the user plainly that the server does not accept deployment through
this profile and MUST NOT treat the refusal as a transient failure to retry.

**Query decoding.** The server splits the query at each `&` and each pair at its first `=`,
reads each `+` in a name or value as a space, and then percent-decodes the
name or value as UTF-8, where a `%` not followed by two hexadecimal digits stands for itself. It
refuses the deployment (`400`, `invalid-input`) when a value's decoded bytes are not UTF-8, and it
compares parameter names after decoding them, so `input%5Fschema` names the `input_schema`
parameter. A client therefore sends a literal `+` in a value, such as one in a schema's `pattern`,
as `%2B`.

**Unrecognized parameters.** A server MUST refuse a deployment through the reference profile that
carries a query parameter it does not recognize, with `400` (`invalid-input`) and a detail that
names the parameter, and deploys nothing; the refusal SHOULD carry an `errors` entry whose `source`
has a `parameter` member naming it ({{errors}}). A server recognizes a parameter only when it
implements the declaration that the parameter carries, as this document, an extension whose feature
token the server advertises ({{extensions}}), or the server's own documentation defines it. A server
never ignores a parameter, so a declaration it does not implement is refused rather than dropped.
The grant flags are the exception: a server accepts `deny` for a capability it does not implement
({{deployment-grants}}).
One declaration is refused differently: a server that enforces no compute limit it can set per verb
({{limits}}) MUST refuse a deployment that sets one (`fuel` in the reference profile, or its
manifest equivalent) with `501` (`unsupported-feature`) rather than `400`, naming the parameter,
because the compute limit is an optional part of this document rather than an unknown declaration.
It deploys nothing, so no deployer is left believing that a limit applies when it does not.

## Capability grants {#deployment-grants}

Each grant flag takes `allow` or `deny`. A server SHOULD refuse any other value rather
than read it as a grant. {{RESTACT-OBJECTS}}, {{RESTACT-EVENTS}} and {{RESTACT-CONNECTORS}}
define the `object`, `event`, `llm` and `webhook` capabilities.

A verb holds a gated capability when it declares the capability and its
deployment grants it. A component declares a capability by importing its interface; a verb in a
source-only language declares every gated capability that its runtime component imports
({{languages}}). The following rules apply in every language when the server first records
a capability. For an existing grant or refusal, see {{verb-edit}}.

* `compose` and `object` are granted when the flag is omitted or is `allow`, and withheld when it
  is `deny`.
* `event`, `llm` and `webhook` are granted only when the flag is `allow`. An omitted flag
  withholds them, as `deny` does. So does the omitted flag of any capability for which a later
  version of this document, or an extension, defines a grant flag.

The first two stay inside the server, bounded by policy and by the declared call graph. The others
spend money, send data to a third party, or reach subscribers and start other verbs, so a verb
holds one only when its deployer, who is often not its author, names it. A flag never adds an
import: `allow` for a capability the verb does not declare is accepted and grants nothing. A
server stores a verb whose declared capability is withheld, and refuses each call through that
capability as the section that defines it says (`forbidden`).

A server MUST accept `deny` for each of the five flags, whether or not it implements the
capability; there is then nothing to withhold. It MUST refuse `allow` for a capability it does not
implement with `400` (`invalid-input`), naming the parameter, and deploy nothing, so that the
deployer learns that the verb cannot work on that server. One request that sends `deny` for every
capability a verb does not need therefore works on every server.

The response to a deployment MUST list the gated capabilities the verb was granted, and MUST name
each declared capability that was withheld because its flag was omitted. A server whose response is
a JSON object SHOULD carry the first as an array of capability names in its member `imports`, and
each of the second in a string of its member `warnings`, an array. The verb's discovery entry and
`meta` list what was granted ({{discovery}}).

## Calls and required features {#deployment-calls}

**The `calls` parameter.** `calls` is a comma-separated list of the concrete routes the verb may
compose, each written as the `route` of a discovery entry writes it ({{discovery}}), in canonical
form ({{grammar}}); on a server that advertises `compose-patterns`, an entry MAY instead be a
pattern `*:<verbName>` ({{composition}}). A `,` inside a route is written `%2C`, and a server splits
the list before it decodes an entry. An empty value declares none. A server records each edge's
kind whenever it writes the verb's record with code or declarations, through any interface, a
code replacement (`PUT …:verb/code`) and a rollback included: every edge of a function is a
function call, and an edge of an action is an action call unless its route resolves
({{resolution}}) to a function at that time. A pattern edge of an action is an action call. The
recorded kinds are part of the verb's call graph and change only at such a write.

**Required features.** The reference profile's `requires` parameter declares the feature tokens a
verb requires ({{conformance}}), as a comma-separated list; an empty value declares none. A server
that serves the reference profile MUST accept it. It MUST refuse the deployment, deploying nothing,
with `400` (`invalid-input`) when the value is not a comma-separated list of feature-token names,
and with `501` (`unsupported-feature`), naming the token, when it does not advertise a listed token.
It MUST reflect the list in the verb's discovery entry and `meta` ({{discovery}},
{{verb-properties}}) as the member `requiresFeatures`, and omits the member when none was declared.
A token listed more than once is required once and appears once in `requiresFeatures`, whose order
carries no meaning. While the server does not advertise a token that a deployed verb requires,
it refuses to invoke the verb ({{conformance}}).

## Descriptions and schemas {#deployment-documentation}

For the effect of editing the program on its description and schemas, see {{verb-edit}}.

**Description (OPTIONAL).** A deployment MAY also declare a **description**: prose, for people and
for models, stating what the verb does and what input it expects. It is documentation, not a
declaration of behavior: it has no effect on invocation, authorization, or any other property, and a
server does not interpret it. A server that accepts one MUST reflect it verbatim in the verb's
discovery entry and `meta` ({{discovery}}, {{verb-properties}}), MAY bound its length, and MUST
refuse a description over that bound rather than truncate it. The reference profile carries it as the
`description` query parameter of `POST /act/modules`. A description is disclosed wherever discovery
is, to every caller who may see the verb ({{discovery}}), and it is authored by whoever deployed the verb: a client
that presents it to a model SHOULD attribute it to the verb's deployer and treat it as untrusted
input, like any other deployer-authored data.

**Input and output schemas (OPTIONAL, feature `verb-schemas`).** A deployment MAY also declare an
**input schema** and an **output schema**: JSON Schema documents ({{JSON-SCHEMA}},
{{JSON-SCHEMA-VALIDATION}}, draft 2020-12) describing, respectively, the verb's input when that
input is a JSON document (the request body, or a function's `?input=` value, {{taxonomy}}) and
its invocation response when that response is a JSON document. Like a description, a schema is
documentation, not a declaration of behavior: a server does not validate invocations or responses
against it, it has no effect on invocation, authorization, or any other property, and a verb MUST
still treat its input as untrusted. A server that advertises the `verb-schemas` feature token
MUST accept both through the reference profile, as the `input_schema` and `output_schema` query
parameters of `POST /act/modules`, each carrying the schema's JSON text {{RFC8259}}; an empty value
declares none.

A **schema position** is the root of the document and, within a JSON object in a schema position,
the value of `items`, `contains`, `additionalProperties`, `propertyNames`, `if`, `then`,
`else`, `not`, `unevaluatedItems`, `unevaluatedProperties` or `contentSchema`; each member value
of `$defs`, `properties`, `patternProperties` or `dependentSchemas`; and each element of
`prefixItems`, `allOf`, `anyOf` or `oneOf`. The keywords this sentence names are the **schema
keywords**; `const`, `default`, `enum` and `examples`, whose values are instances, are the **data
keywords**.
The keyword rules below apply to the members of an object in a schema position. They never look
inside the value of a data keyword, and they look inside the value of any other keyword (another
draft 2020-12 keyword, or one that draft 2020-12 does not define, such as `x-foo`) only for the
identifiers that the identifier rule below names and for the shape of `dependentRequired` that the
refusals below require. A member name inside `properties` or another
schema map is a name, not a keyword, so a property may be named `$id`. The member names of
`dependentRequired` are property names too, so the identifier rule below does not count them; it
still applies to the values.

A server MUST refuse the deployment (`400`, `invalid-input`), deploying nothing,
when either parameter appears more than once, names compared after decoding ({{reference-upload}});
when a parameter's value is not JSON, or repeats a member name within an object, holds an unpaired
surrogate, or holds a number outside the range of an IEEE 754 binary64, which I-JSON {{RFC7493}}
forbids or advises against;
when a value in a schema position, the root included, is neither an object nor a boolean, the
value of `$defs`, `properties`, `patternProperties` or `dependentSchemas` is not an object, the
value of `prefixItems`, `allOf`, `anyOf` or `oneOf` is not a non-empty array, or the value of
`dependentRequired` is not an object whose member values are arrays of strings;
or when an object in a schema position
carries `$schema` anywhere but at the root, or with a value other than
`https://json-schema.org/draft/2020-12/schema`; carries `$id`, `$anchor`, `$dynamicAnchor`,
`$dynamicRef` or `$vocabulary`;
carries `definitions`, `dependencies`, `additionalItems`, `id`, `$recursiveAnchor` or
`$recursiveRef`, which earlier drafts define (a schema writes `$defs` for `definitions`,
`dependentSchemas` or `dependentRequired` for `dependencies`, and `items` after `prefixItems` for
`additionalItems`; the successors of the other three are refused above);
has a member, neither a schema keyword nor a data keyword, whose value is, or holds at any depth
within objects and arrays, an object with a member named `$id`, `$anchor` or `$dynamicAnchor` (the
**identifier rule**);
or carries a `$ref` that this paragraph does not allow.
A `$ref` is a string that is `#`, or `#/` followed by characters that the `fragment` rule of
{{RFC3986}} (Section 3.5) allows, with no `%2F` (in either case) among them, so a `/` inside a name
is written `~1`.
A server reads it as a JSON Pointer {{RFC6901}}: it first percent-decodes the text after `#` as
UTF-8, refusing a `%` not followed by two hexadecimal digits and decoded bytes that are not
UTF-8, and then evaluates the result as RFC 6901 does, so `%7E1` stands for a `/` in a name. The
pointer MUST resolve, within the same document, to a value in a schema position.
These rules keep a schema self-contained, so a consumer can embed it in another document (an
OpenAPI operation, a tool definition) by rewriting each `$ref` in a schema position mechanically,
and so no consumer that reads it as draft 2020-12 is led to fetch a URL the deployer chose, or to
record an identifier the deployer chose, as a validator that collects identifiers from every
object it walks would otherwise do.
Because no `$ref` encodes a `/`, a consumer that splits a pointer before percent-decoding it
reaches the same schema as one that decodes first.

A server SHOULD also refuse a schema that is invalid against the draft 2020-12 meta-schema.
It MAY refuse a value holding a noncharacter or U+0000, MAY bound a schema's size and nesting
depth, refusing one over a bound rather than altering it, and MAY refuse a schema containing a
cycle of `$ref` references that never applies another keyword to a different instance location
({{JSON-SCHEMA}}, Section 9.4.1), which a consumer cannot evaluate. It MUST NOT refuse, under its
size or nesting bound, under a limit on the length of the request target, or for holding such a
value, a deployment whose request target is at most 8000 bytes long, when each schema parameter's
value is at most 4096 bytes as sent (percent-encoded) and its schema nests at most 32 levels (an
object or array at the root is level 1) and holds none of those values.
A server reflects each declared schema in the verb's discovery entry and `meta` ({{discovery}},
{{verb-properties}}) as the member `inputSchema` or `outputSchema`, with the same JSON value it
accepted as I-JSON {{RFC7493}} reads it (member order and number spelling aside, so a server
that holds numbers as binary64 can write `9007199254740993` back as `9007199254740992`), and omits
a member that was not declared. A server that does not implement these parameters refuses
them as unrecognized parameters ({{reference-upload}}), so a client MUST NOT send them to
a server that does not advertise the token expecting them to be honored. Schemas are
disclosed wherever discovery is, to every caller who may see the verb ({{discovery}}), and are
authored by the verb's deployer: a client that presents one to a model SHOULD attribute it to that
deployer and treat it, including every `title` and `description` inside it, as untrusted input.

# Authorization and Identity {#authz}

A team member can run a report without being allowed to edit it.
The server checks access to the program and to the data separately.

| Request or operation | Permission checked |
|----------------------|--------------------|
| `GET /act/team:report` | `execute` on the verb |
| Read the team's data | `read` on the object, by default as the caller |
| `GET /act/team:report/code` | `read` on the code (`read-code`) |
| `PUT /act/team:report/code` | `write` on the code (`write-code`, {{verb-edit}}) |
| `PUT /act/team:report/policy` | `manage` on the verb |

Reading data also requires the matching capability ({{capabilities}}).
Permission to run the report alone gives the caller no new access to
the data. See {{exec-identity}} for execution under a different identity.

Each object or verb has a **policy** that determines who can perform each action.
Access is denied by default. A policy grants an action only if at least one `allow`
rule matches the principal and no `deny` rule matches.

## The simple (MOO-style) profile {#simple-profile}

In this example the owner shares a report with Priya and Bob.
Only the owner can read or replace the code.

~~~ yaml
owner: luis
read: owner
execute: [owner, "sub:priya", "sub:bob"]
write: owner
~~~

Each action field (`read`, `write`, `execute` or `delete`) maps to one canonical `allow`
rule for that action. Its value is a single matcher or an array of matchers. The rule
matches if any one matcher admits the caller. This profile emits no `deny` rules.
Only a deny-free canonical policy with this one-allow-rule-per-action shape can be
rendered back into the simple profile.

**Editing a verb's policy.** For a partial update of an existing verb
(`PUT …:verb/policy`, {{verb-properties}}), an action the body omits MUST keep its current
value. This request removes Bob while keeping Priya.

~~~
PUT /act/team:report/policy
Content-Type: application/json

{"execute":["owner","sub:priya"]}
~~~

The update replaces the entire `execute` list and leaves `read` and
`write` alone. Sending `{"execute":"owner"}` would remove Priya too.

The `owner` field names the resource's fixed owner ({{ownership}}). In a verb policy
update, omitting the field or restating the current owner leaves ownership unchanged.
A different owner string MUST be refused with `403` (`forbidden`), and a non-string
`owner` with `400` (`invalid-input`). Either refusal leaves the entire update unapplied.

**Complete policies.** In a complete policy, such as one supplied at creation or
rendered from canonical rules, an omitted action takes its default. A verb takes
the defaults in {{verb-create}}. An object's `$policy` member ({{representations}})
always names `read`; an omitted `write` or `delete` is `["owner"]`. Only the object's
owner may omit them: a `$policy` that anyone else writes names all three lists. A
complete policy uses a list for each action, even for a single matcher.

~~~ json
{"$policy":{"read":["owner","sub:priya"],"write":["owner"],"delete":["owner"]}}
~~~

**An object without a policy.** An object that stores no `$policy` is private: only its owner may
read, write or delete it. Everyone may read one that has no recorded owner, or one that the
anonymous identity owns, since anybody can be anonymous by sending no credential. An advertised
extension can supply another policy, or another `read` list, for such an object ({{extensions}}, E6).

**What a server refuses.** A server MUST refuse a policy with `400` (`invalid-input`), and MUST NOT
store any part of the request that carries it, when:

* a list is empty, or holds an empty entry or a matcher without the name it needs, such as `sub:`;
* an object's `$policy` does not name `read`;
* the caller is not the object's owner and its `$policy` does not name all of `read`, `write` and
  `delete`; or
* the policy holds a matcher or a member that the server does not support, or an `inherit` member in a
  form that the server does not apply ({{representations}}), except a member that this
  document or an extension says the server keeps as an unknown member.

The same holds for the lists of a rule that an advertised extension sets for a single property. The
refusal SHOULD name the list or the member at fault. A server MAY limit how many matchers a list
holds, to no fewer than 64, and refuses a longer list in the same way. An owner who wants to admit
nobody else writes `["owner"]`.

**A policy on somebody else's object.** Whether the caller is the object's owner is judged as the
object stands after the write: a write that creates the object makes its caller the owner, and an
object with no recorded owner is owned by the anonymous identity ({{ownership}}). A server MUST NOT
refuse a policy for a missing `write` or `delete` unless the caller may set the object's `$policy`
({{representations}}); any other caller gets the refusal it would get if the policy were complete. The
matcher `owner` in such a policy admits the object's owner and not the caller who wrote it, so an
omitted list would give the object's owner an access that nobody stated.

**Deny rules (OPTIONAL, feature `policy-deny-rules`).** A server that accepts and enforces `deny`
rules advertises `policy-deny-rules` ({{discovery}}). A client MUST NOT send a canonical policy that
carries a `deny` rule to a server that does not advertise it. Such a server MUST reject the policy
with `400` `invalid-input`, and MUST NOT store it in any form, with or without the `deny` rule, so a
deny-bearing policy is never silently weakened to its `allow` rules. A server that implements only
the deny-free simple subset does not advertise the token. An implementation MAY accept and present
only the simple profile and store canonical rules internally.

## Execution identity {#exec-identity}

**By default, a verb runs as its caller.** Its authority is the intersection of the
caller's permissions, the verb's declared and granted capabilities ({{capabilities}}),
and the policies of the targets it touches. The verb can do only what the caller
could do directly and only through capabilities it declared. The caller bears the
compute cost unless an advertised extension attributes it otherwise ({{extensions}}, E13).

**Server-initiated calls.** When the server starts an invocation without a request
caller, it runs with the attenuated authority ({{attenuation}}) of the principal who
registered it, its **registrant**. This includes triggers and schedules
(the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}). A hook triggered by a new reply
runs at the expense of whoever registered it. It sees only what policy exposes
about the person who replied through the event payload.

**Runs-as-owner (OPTIONAL, feature `runs-as-owner`).** A server MAY let a verb's owner
opt in at deployment to lending the verb the owner's attenuated authority
(`runs_as=owner`). The switch belongs to the verb being called ({{composition}}).

* The owner MUST make the opt-in at deployment. Ownership is fixed ({{ownership}}).
  An operator act defined at E1 can withdraw the opt-in ({{extensions}}, E4).
* The server MUST still evaluate the verb's `execute` policy against the real caller.
* The owner principal MUST be attenuated to the owning subject alone ({{attenuation}}).
* Compute cost MUST remain attributed to the real caller, except as an advertised
  extension provides at E13 under the bound it requires ({{extensions}}). Otherwise a
  caller could drain the owner's quota.
* The descriptor MUST advertise the switch with `runsAs: "owner"`.
* The verb MUST treat caller-controlled input as untrusted. The server MUST NOT
  convey the real caller's identity to the verb through a forgeable channel such as
  the input payload.

### Authority limited to a subject {#attenuation}

An **attenuated principal** retains only the subject. The server drops roles, groups,
scopes and claims before running code or evaluating access. This applies to verbs that
run as their owner and to server-initiated calls under a registrant, including hooks,
schedules and subscriptions ({{RESTACT-EVENTS}}). Extensions identify any other cases.
For example, {{RESTACT-DELEGATION}} attenuates a path-scoped sub-token. Its delegated
tokens instead add denials and are not attenuated in this sense.

**Attenuation never escapes a `deny` rule.** Dropping a role could prevent a denial
based on that role from matching. A server that accepts `deny` rules MUST treat every
`deny` rule whose matcher depends on a role, group, scope or claim as matching every
attenuated principal wherever it evaluates that principal, including on reads. Servers
that do not accept `deny` rules ({{simple-profile}}) are unaffected.

## Authorization policy

Each rule names a set of actions, a set of subject matchers and an effect (`allow` or
`deny`). Support for `deny` rules is OPTIONAL ({{simple-profile}}). A matching denial
overrides every allowance ({{authz}}). Actions include `read` (with `read-data` and
`read-code` refinements), `write`, `execute` and `manage` (changing policy). Ownership
is fixed ({{ownership}}).

Subject matchers bind to the subject, roles, groups, scopes and claims that the authentication
mechanism establishes for the principal ({{authentication}}). The table names them as a bearer
token carries them, and any other mechanism gives them the same names and forms:

| Matcher | Matches | Bound to |
|---------|---------|----------|
| `owner` | the resource owner | the principal's `sub` equals the resource's `$owner` (an anonymous principal matches `owner` only when `$owner` is the anonymous identity) |
| `public` | any principal, including anonymous | — |
| `sub:<id>` | a specific subject | the `sub` claim |
| `role:<r>` | a role claim | a member of the `roles` claim (a JSON array of strings) |
| `group:<g>` | a group claim | a member of the `groups` claim (a JSON array of strings) |
| `scope:<s>` | a token bearing OAuth scope `<s>` | a member of the space-delimited `scope` claim ({{RFC6749}}) |
| `claim:<k>=<v>` | a token whose claim `<k>` equals `<v>` | the scalar claim named `<k>` |
| `prop:<name>` | each subject named by THIS object instance's `<name>` property, which holds one name or a list of names (OPTIONAL, feature `prop-matchers`) | the principal's `sub` equals the concrete object's stored value for `<name>`, or an element of that value when it is an array (for a value an advertised extension makes inherited, the stored value on the object that holds it) |
| `inherited` | any principal that the policy above the object would let `read` it (OPTIONAL, feature `inherited-matcher`; only in the `read` list of an object's `$policy`) | the governing policy that the "Prefix-inherited object policy" section of {{RESTACT-OBJECTS}} finds above the object |
| `readers:<path>` | any principal that may `read` the object at `<path>` (OPTIONAL, feature `readers-matchers`; verb policy only) | the object-level `read` decision for the concrete object at `<path>`, evaluated per request |
| `code:owner`, `code:sub:<id>` | a verb whose current code the owner or the named subject wrote (OPTIONAL, feature `event-publish-policy`; the `publish` list of an object's `$policy` only) | the verb definition that makes the call, whatever principal it runs as, as the "Publishing events" section of {{RESTACT-EVENTS}} sets |

The bound claim names are fixed so two implementations evaluate a policy identically; a server MAY
map a differently-named identity-provider claim onto these at the authentication boundary, but the
matcher vocabulary above is normative.

**Per-instance matchers.** `prop:<name>` is OPTIONAL (advertised as the `prop-matchers` feature)
and resolves against the concrete object the access targets (for a value an advertised
extension makes inherited, the stored value on the object that holds it), so one declaration on a collection
gates each instance by that instance's own value (e.g. a letter's `body` readable only by the
subject its `for` property names). It is meaningful only where an instance exists: a server
supporting it MUST evaluate it in object-level policy and in any rule an advertised extension sets for a single
property, MUST treat a missing
property, an anonymous principal, or an absent instance context as a non-match (fail closed), and
MUST reject it in verb policy with `400`. The comparison is an exact subject match. A string value
names one subject. An array value names the subject of each of its elements that is a string; any
other element names nobody, an array inside the array included, and so does a value that is neither
a string nor an array. A name in the value is never read as a matcher: `group:team` there is a
subject spelled that way and not a group. Whoever may write the property decides whom the matcher
admits.

**Object-reader matchers.** `readers:<path>` is OPTIONAL (advertised as the `readers-matchers`
feature) and lets a verb's audience follow an object's: it admits exactly the principals that may
`read` the object at `<path>`, so sharing that object shares the verb, and unsharing it unshares the
verb. `<path>` is a concrete object path in the data-plane grammar ({{addressing}}), with no leading
`/`, no wildcard segment, no `.` or `..` segment, and no verb. A server removes one leading `/`
as {{api-root}} directs. It MUST reject any other path, and a path that is then empty, with `400`
(`invalid-input`), and MUST NOT normalize a path in any other way. A server supporting it:

* MUST evaluate it per request, against current state, as the object-level `read` decision a
  data-plane `GET` of `<path>` by the same principal and the same credential would reach
  ({{non-reader}}). A matcher admits the principal only if
  that `GET` would return the object.
* MUST treat an absent object, or one the principal may not read, as a non-match. If the server
  cannot complete the evaluation (for example, its store is unavailable), it MUST fail the request
  with a server error (`5xx`) rather than treat the matcher as either a match or a non-match.
* MUST accept it only in verb policy, and MUST reject it with `400` (`invalid-input`) in object
  policy (`$policy`) and in a rule an advertised extension sets for a single property. This mirrors `prop:` being refused in verb policy.
* MUST treat a `readers:` matcher found in object policy or in such a rule, however it came
  to be stored, as a non-match, and MUST NOT evaluate it. An object's `read` decision under the baseline
  object policy (`$policy`, a policy an advertised extension makes govern it, default) therefore never consults a `readers:`
  matcher, which rules out recursion there. An accessor verb's `execute` policy is not consulted
  by this matcher.

As with every matcher other than `public`, admission depends on the caller, so a function gated by
it is never caller-independent in the sense of the caching rule in {{taxonomy}}; unlike the others,
a `readers:` admission can change with no change to the verb.

**The matcher for the policy above.** `inherited` is OPTIONAL (advertised as the `inherited-matcher`
feature). An object with a `$policy` of its own takes nothing from a policy above it, so sharing one
document of a folder with a guest would otherwise mean repeating the folder's list. With
`"read": ["inherited", "sub:guest"]` the object admits the folder's readers and the guest. The
"Prefix-inherited object policy" section of {{RESTACT-OBJECTS}} says how a server resolves it. A
server supporting it MUST accept it only in the `read` list of an object's `$policy`, and MUST reject
it with `400` (`invalid-input`) in every other list, in verb policy and in a rule an advertised
extension sets for a single property. One found there, however it came to be stored, is a non-match.

## Authentication {#authentication}

A server establishes a **principal** for each authenticated request: a subject (`sub`) and the
roles, groups, scopes and other claims that the subject matchers of {{authz}} read. It does so
through one or more authentication mechanisms its operator configures, and this document defines
none of its own. Two are common:

* An OAuth 2.0 {{RFC6749}} bearer token {{RFC6750}}, typically an OIDC {{OIDC}} ID token or access
  token carrying a subject and OPTIONAL scopes and claims (a JWT {{RFC7519}}).
* The authentication of an application the server is mounted in ({{base-url}}): the application's
  own sessions, cookies or API keys, which the application resolves into a subject and claims, so
  a user signed in to the application is not asked to sign in again.

Policy is evaluated on the subject and claims, never on the mechanism that established them, so a
policy reads the same under every mechanism. A principal comes only from the mechanisms the
operator configures, and never from content of a request that no mechanism authenticates, such as
a header field naming a user that a client can set. A header field that a proxy the operator trusts
sets, on a server that is reachable only through that proxy, is a mechanism. An application that
starts an invocation itself, outside any client request (a scheduled job, say), names the principal
it runs as and answers for that choice. A mechanism that turns a request away answers `401`, not a
redirect to a sign-in page. A mechanism that accepts a credential a browser attaches on its own,
such as an application's session cookie, brings the server under the refusal of cross-origin
requests ({{security}}).

**Actor claims.** An `act` claim {{RFC8693}} names a party that acts for the credential's subject.
On a credential that the server did not itself issue under an extension it advertises that gives
the claim a meaning (informative: the "Delegated tokens (OPTIONAL, feature `delegated-tokens`)"
section of {{RESTACT-DELEGATION}}), the claim confers no identity and no authority: the server
authenticates the credential as its subject, exactly as it would without the claim, and MUST NOT
expose the claim to a verb or match a policy on it.

**Subjects are unique.** The `owner`, `sub:<id>` and `prop:<name>` matchers compare the subject
alone, so two identities given one subject own and reach each other's resources. A deployment MUST
give each identity one subject, the same on every request and through every mechanism that reaches
it, and MUST NOT give two identities the same subject: two identities, whether from two issuers or
from two kinds of account in one application (an administrator and a customer, say), never share
a `sub`. Where the identities' own identifiers can coincide, the deployment keeps the mechanisms'
subjects apart: it qualifies them, for instance by issuer or by kind of account (`admin:123`,
`customer:123`), or it reserves a subject prefix for one mechanism and refuses a subject with that
prefix from every other. A server that supports more than one mechanism SHOULD provide a means to
do so. A deployment does not give a local identity a subject that begins with `https://` or `did:`,
unless the mechanism that established the principal verified that the identity controls that
identifier.

**Subject text.** A subject holds no U+0000 and is well-formed Unicode text.

**Refused subjects.** A server MAY let its operator refuse a subject. While a subject is refused,
the server answers a credential for that subject as it answers one that fails verification, ends
the event streams opened with such a credential, and starts no code under that subject's authority.

Requests without acceptable credentials for a protected operation MUST receive `401`;
authenticated requests lacking permission MUST receive `403`, except where this document answers a
refusal as it would answer for an absent resource, so that it does not reveal whether the resource
exists (among them a denied read of an object, {{representations}}, and a refused write, delete or
verb definition by a caller who may not read the object, {{non-reader}}).

### Anonymous requests {#anonymous-requests}

A request that no mechanism authenticates carries the **anonymous principal**. This
includes requests a host application leaves unauthenticated. The principal has no `sub`.
All anonymous callers share that identity.

A server has authentication configured if any mechanism, including its host application,
establishes principals for client requests. An application that names a principal only
for invocations it starts itself has not thereby configured client authentication.

A deployment MUST account for the shared identity.

* With no authentication configured, the anonymous principal owns the resources it
  creates. Every anonymous caller matches `owner` on those resources.
* With any authentication configured, a server MUST NOT allow the anonymous principal
  to perform an owner-gated mutation (deployment, verb-property write or data-plane
  write). Otherwise one anonymous caller could take over another's resources. Reads
  and invocation of public verbs subject to their `execute` policy remain available.
* An `Idempotency-Key` and an asynchronous-operation handle depend on stable identity.
  A server MAY decline to honor an anonymous caller's `Idempotency-Key` ({{taxonomy}}).
  With any authentication configured, it gives that caller no asynchronous operations
  ({{operations}}).

## Ownership is fixed {#ownership}

A resource's owner, an object's `$owner` or a verb's policy `owner`, is assigned once, when the
resource is created (first-writer-owns for an object; the deployer for a verb, {{deployment}}),
and is **fixed** thereafter. A server MUST NOT let any request change it, whoever makes it: not the
current owner, not a principal the resource's policy admits for `write` or `manage`, not a
delegated request (such as those of {{RESTACT-DELEGATION}}), and not a verb. Specifically:

* A data-plane write carrying `$owner` is admitted only when the caller is the object's current
  owner (for this rule, and for a `$policy` write, an object with no recorded owner is treated as owned by the anonymous identity) AND the value equals
  that owner; the member then changes nothing. Any other `$owner` member MUST be refused `403`
  (`forbidden`; to a caller who may not read the object, the answer for an absent object,
  {{non-reader}}), and the write
  MUST change nothing. A caller that is not the owner receives that
  refusal whatever value it sends. The exception is a `null` `$owner`. It MUST be refused `400`
  (`invalid-input`) whoever sends it ({{representations}}). That refusal depends on nothing stored, so it takes the place of the `403` ({{non-reader}}).
* A `PUT …:verb/policy` follows {{simple-profile}}: an `owner` equal to the current owner is a
  no-op, and any other `owner` is refused.
* No deployment, replacement, rollback, or verb-property write changes a verb's owner
  ({{deployment}}).

The reason is the authority an owner lends. A lifecycle hook runs under its owner's authority
(the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}), and a runs-as-owner verb under its owner's ({{exec-identity}}); both resolve the
owner when they run. If ownership could be reassigned, whoever wrote such code could name another
principal as its owner and then trigger it, and that principal's authority would back code it never
chose. The owner-made opt-in rule forbids exactly that. Sharing is unaffected: an owner lends access
through policies ({{authz}}) without moving the owner identity. Deleting a resource lets anyone
who may create resources there create a new one at its path, subject to any creation rule an
advertised extension adds, and the new resource inherits nothing of the old one's ownership or code.

A server MAY let its operator limit which principals can create an object. It then refuses a creation
by any other principal with `403` (`forbidden`), which is also what {{non-reader}} makes the answer
for a write to an object that this principal may neither read nor write. Where an advertised extension
lets a policy decide who may create at the path, that policy decides alone. The limit applies to
creation only: it takes nothing from a principal over an object that exists. No feature token announces
it, since it decides who is admitted and not how a request is made.

Because nothing can change hands, a resource whose owner can no longer authenticate cannot be
managed by anyone else. A server MAY offer an operator act that an advertised extension defines at
E1 ({{extensions}}), such as the ownership recovery of {{RESTACT-DELEGATION}}; such an act is the
only way an owner changes.

## Invocation write scope (OPTIONAL, feature `invocation-write-scope`) {#write-scope}

A user with editing rights on two projects wants to update just
one. The invocation path selects an object ({{resolution}}), but
the program could also write to another object by naming it.

A server MAY let the caller narrow the action's write authority for
one request ({{exec-identity}}). A server that does so advertises
`invocation-write-scope` and meets every requirement of this section.
A server without the token ignores the field, so a client MUST NOT
rely on a scope unless the token is advertised.

~~~
POST /act/projects/site:archive
Restact-Write-Scope: "projects/site"
~~~

This scope covers `projects/site` and its descendants. A scope of
`"projects"` would include every project.

**The field.** `Restact-Write-Scope` is a request and response header field. Its value is a List
of Structured Fields {{RFC9651}}, in one of two forms:

* one to 16 members, each a String with no parameters that holds an object path as {{grammar}}
  writes one after `/act/`: no leading `/`, every segment concrete, and no `:`, `*`, `{` or `}`,
  whether written literally or percent-encoded (`%3A`, `%2A`, `%7B`, `%7D`, with either hex case).
  A server percent-decodes a member once, as it decodes a request path ({{grammar}}), so `%252A`
  names `%2A`. Each member is a **prefix**. A path is **inside** a prefix when the two are equal or
  when the path begins with the prefix followed by `/`, so `ws/1` holds `ws/1` and `ws/1/a` and does
  not hold `ws/10`. A path is inside the scope when it is inside any member;
* the single Token `none`, with no parameters: no path is inside the scope.

A server reads a member that begins with `/` as the member without that `/` ({{api-root}}), and a
member it writes has none.

A server MUST refuse with `400` (`invalid-input`) a request whose field value is anything else,
including an empty value, a member that is empty or is `/` alone, a member that is not a path a
client can address ({{addressing}}), a
member that holds `:`, `*`, `{` or `}` as above, and a list of more than 16 members. Nothing runs
and nothing is written: a server never applies part of a scope. (An empty List cannot be told from
an absent field {{RFC9651}}, which is why the form that admits no write is a token.)

**Where it applies.** A server reads the field on a request that can run a verb as the caller: a
verb invocation ({{taxonomy}}) and a request on an object's data ({{object-noun}}). On any other
request that carries the field, such as one on a verb property ({{verb-properties}}) or, where the server
offers it, one on `/secrets` ({{RESTACT-CONNECTORS}}), the server
MUST answer `400` (`invalid-input`), so that a client is never left believing that a request with
no rule here was bounded. An advertised extension MAY name a further request of its own on which
the field is read, as {{RESTACT-MCP}} does for a tool call that invokes a verb, and the rule below
then applies to it unchanged.

**The rule.** The **scoping caller** is the principal the request was authenticated as, and the
scope lasts for the whole call tree of the request ({{composition}}), including an asynchronous
operation the request starts ({{operations}}). While it lasts, a server MUST refuse every write
made with the scoping caller's authority whose target is not inside the scope, whichever verb in
the tree makes it. The writes are:

* the request's own write, where the request is a `PUT`, `PATCH` or `DELETE` on an object's data,
  whose target is the object's path;
* a write, a removal or the creation of an object by a verb, through a capability interface
  ({{capabilities}}), whose target is the path of the object written;
* the publication of an event by a verb, whose target is the topic;
* any other change to stored state that an extension lets a verb make as its caller, whose target
  that extension names.

**Whose authority applies?** A frame is bound when its principal
has the scoping caller's subject. Within the scope, a server MUST
refuse to enter a frame that would run with any other principal's
authority. This applies to the first verb and every nested call,
including calls to functions.

For a verb that runs as its owner (`runsAs: "owner"` in the
descriptor, {{exec-identity}}), compare that owner with the scoping
caller. If they are the same, the scope still applies. Otherwise
the server refuses entry, even for an intended write inside the scope.

**Refusals.** Each refusal of this rule is `403` (`forbidden`), given to a verb as the
`forbidden` error of the call it made and to the client as the response when the refused act is
the request's own. A server MUST decide it before it reads anything stored at the target, so the
answer is the same whether or not an object exists there, and a caller who may not read the target
learns nothing from it ({{non-reader}}). The scope only refuses. It admits nothing that this
document or an extension would refuse without it, and every other check still applies; under a
credential that is itself bounded, such as a delegated token of {{RESTACT-DELEGATION}}, both
bounds hold.

**Reads and separate invocations.** The scope leaves read permissions
unchanged. A function already cannot write ({{taxonomy}}). The check
on whose authority it would use still applies. A server-initiated
invocation caused by a write, such as a lifecycle hook, runs separately
with its registrant's authority ({{exec-identity}}). Within the scope
the verb may write, replace and remove as the caller could.

**The response.** A server that applied a scope MUST send `Restact-Write-Scope` on the response,
with the scope as applied, on every response to the request other than the `400` above. A server
MUST NOT send the field otherwise, so a request refused before the server reads the field, such as
one refused for its `Host` or as a cross-origin request ({{security}}), gets a response without it.
A client SHOULD treat a response without the field as the response to an unbounded request: an
intermediary may have removed the request field, and a server without the token ignores it. A
response that carries the field and may be stored by a cache lists `Restact-Write-Scope` in `Vary`.
A result replayed for an `Idempotency-Key` ({{taxonomy}}) carries the scope the original request ran
under.

## Operator Subjects {#operator-subjects}

Some acts belong to whoever runs a server rather than to its users. A server MAY name the subjects
it trusts with such acts, its **operator subjects**, in configuration that no request can change. A
request is made by an operator subject only when all of the following hold:

* a mechanism configured on the server ({{authentication}}) authenticated the request, so the
  anonymous principal is never an operator subject, whatever the configuration names;
* the principal's subject is one the configuration names, compared as the `sub:<id>` matcher
  compares it ({{authz}}). A principal never becomes an operator subject through its roles, groups,
  scopes or other claims, or through an `owner`, `public`, `prop:` or `readers:` matcher;
* the request carries its principal's full authority. A request under an attenuated principal
  ({{authz}}), or under a credential that carries less than its principal's full authority, such as
  the path-scoped and delegated tokens of {{RESTACT-DELEGATION}}, is not made by an operator
  subject, even when its subject is named.

A server MAY name different operator subjects for different acts. Where it names none for an act,
no request is made by an operator subject for that act. The configuration that admits the act of
{{admin-reset}} is a list of subject matchers, not of operator subjects, and this section does not
change it. An advertised extension that defines an act for operator subjects, such as the ownership
recovery of {{RESTACT-DELEGATION}}, uses this definition.

## Verbs at Root Scope {#root-scope}

A verb is at **root scope** when the path pattern it is defined on ({{resolution}}) has no literal
first segment: it is an unbound verb on the service root (`/:verb`, {{grammar}}), or the first
segment of its pattern is the wildcard `{id}` (`{id}:verb`, `{id}/x:verb`). A server decides this on
the canonical form of the route ({{grammar}}), reading a segment as the wildcard wherever
{{grammar}} does, so no other spelling of such a route escapes the rule below. Such a pattern fixes
no first segment, so the ancestor walk ({{resolution}}) can reach its definition from objects under
every top-level name, wherever no more specific definition of the same name is found first.

On a server with authentication configured ({{authentication}}), a request that defines a verb at
root scope, replaces one, or rolls one back MUST be refused with `403` (`forbidden`) unless it is
made by an operator subject ({{operator-subjects}}). This holds in every object-binding mode,
`implicit` included ({{conformance}}), and through every interface that defines or replaces a verb:
a deployment profile ({{deployment}}), a write of a verb property that creates or replaces the verb
({{verb-properties}}, {{resolution}}), and a rollback (informative: the "Deployment history and
rollback (OPTIONAL, feature `verb-history`)" section of {{RESTACT-OBJECTS}}). A server that accepts
data-property declarations for a verb (informative: the `props` verb property of the "Declared
Data Properties" section of {{RESTACT-OBJECTS}}) MUST refuse in the same way a request that sets
the declarations of a verb at root scope. With no operator subject named for these acts, every such
request is refused. A refused request defines, replaces and declares nothing.

The rule only adds a condition. A request it admits still needs every authority that this document
and any advertised extension require of it, such as the `write` action of the existing verb for a
replacement ({{deployment}}). It does not govern invoking or reading a verb at root scope or writing
the `policy` of one that exists, and it never refuses a request that removes one: apart from the
permission below, removal needs the authority the verb's policy requires ({{verb-properties}}) at
root scope as at any other route.

The refusal depends on the route and on the request's principal and credential, never on anything
stored, so {{non-reader}} does not change it, and a server gives it whether or not a verb is already
defined at the route. An anonymous caller is refused with `401` first, as for every owner-gated
mutation on a server with authentication configured ({{authz}}). Where an advertised extension
also refuses such a request, that extension says which of the two refusals the server gives
(informative: the "Object Binding" section of {{RESTACT-OBJECTS}} does so for a pattern that begins
with the wildcard).

A server MAY let an operator subject remove a verb at root scope without that verb's `write`
authority. Removal introduces no code, and the permission lets an operator subject clear a verb at
root scope that was defined before authentication was configured, or by a subject that is no longer
an operator subject.

A server with no authentication configured is not bound by this section: every caller there is the
same anonymous principal ({{authz}}), so no principal has data to keep from another. The section
governs requests only: it does not refuse a verb that a server installs itself outside any request,
at startup for example.

# Discovery {#discovery}

A server MUST support `OPTIONS` on object, verb, and verb-property paths, reporting the methods it
supports at that path in the `Allow` header field ({{RFC9110}}, Section 10.2.1). A verb property the
server does not support is a resource that does not exist, so `OPTIONS` on its path answers `404`
like any other request to it; a client learns a verb's properties by asking about each one. A
conformant server MUST publish a discovery document at `/.well-known/restact`, relative to its base
URL ({{base-url}}), describing the **feature tokens it supports**, its **consistency
level** ({{conformance}}, {{consistency-txn}}), and its **object-binding mode** (`implicit` unless the server couples the planes;
{{conformance}}),
and the verbs available to the caller — their kind (function/action), binding, declared capabilities and call
graph, and accepted source languages; it SHOULD also advertise the limits that apply to each verb
(carried in the verb's `capabilities`, below). The document is a JSON object and, at a minimum,
MUST carry:

* a `service` object with a `version` string (the version of the companion extension the document
  targets), a `features` array (the advertised feature tokens, from the registry in {{iana}}), a
  `consistency` string, an `objectBinding` string naming its object-binding mode whenever that mode
  is not `implicit` (a document without it describes `implicit`; {{conformance}}),
  and a `defaultCapabilities` object: the capability and resource envelope
  applied to verbs that do not override it (its memory and compute members do not describe a
  server-provided verb, {{limits}}); and
* a `verbs` array, each entry naming a verb's `route` and a `verb` object giving its `name` and
  `kind` (`function`/`action`) and, where declared, its `binding`, `callGraph`, and a
  `capabilities` object.

**Under a prefix.** For a server whose prefix is empty, the document's URL is the well-known URI
registered in {{iana}}. For a server with a prefix it is `<prefix>/.well-known/restact`, which
{{RFC8615}} does not make a well-known URI: the name is this document's convention, kept so that
one rule gives the document's URL from any base URL. Such a server need not answer at the
`/.well-known/restact` of its origin, and a client MUST NOT look there for it ({{base-url}}).

**Per-caller listing.** The `verbs` array lists a verb only when its policy admits the caller for
`read` or `execute`, or the caller is its owner ({{authz}}), decided against current state. A server
authenticates a discovery request as it does any other request: with no credential the caller is
anonymous, and a credential that fails verification is refused with `401`. The `service` object
does not depend on the caller. A server MUST NOT let a shared cache replay the
document to a different caller: it marks a response computed for an authenticated caller
`Cache-Control: private`, and every response `Vary` with the request header fields it reads identity
from (at least `Authorization`). A verb missing from the document may still be deployed: a client
MUST NOT infer from its absence that none is ({{resolution}}).

A `capabilities` object (a verb's, or the service's `defaultCapabilities`) carries the capability
envelope — `world` (the WIT world the component targets), `interfaces` (the ids of the capability interfaces the verb imports, less any its record withholds), `networkAccess`
(`none`/`outbound`/`full`) and `sideEffects` — and the resource limits ({{limits}}) as optional
members: `maxDurationSeconds` (wall clock, seconds), `maxComputeUnits` (compute budget,
in the server's unit, {{limits}}; absent when the server enforces no compute limit, or only the
per-invocation cap that {{composition}} rule 3 permits a sequential server),
`maxMemoryBytes`, `maxInputBytes` and `maxOutputBytes`. A server SHOULD advertise the limits it
enforces. All members are optional. A client that finds `maxComputeUnits` absent plans against
`maxDurationSeconds` alone, and can still receive `429` (`cpu-budget`) from such a cap.
For a verb in a source-only language ({{languages}}), the runtime component's imports do not
describe the verb, so `interfaces` lists the interfaces the server grants it. These are the
interfaces the server implements that the verb's record does not withhold, less any whose feature
token the server does not advertise. The `object` interface has two such tokens: it is listed when
the server advertises either `object-data-read` or `object-data-access` (the "Object Data Access"
section of {{RESTACT-OBJECTS}}).

A server MAY add further fields; clients MUST ignore unknown ones. An extension document MAY define
a member of the `service` object for a feature it defines; its schema is part of the companion
OpenAPI extension, and a client relies on the member only while the server advertises that
feature's token. The full schema (including each optional feature's fields) is defined by the
companion OpenAPI extension ({{iana}}), which extends but does not contradict this minimum.

A server MAY additionally advertise a `service.openapi` member: a URI reference, resolved relative to
the discovery document's own URL, naming an OpenAPI document that describes the server's live surface
(conventionally `/openapi.json` relative to the base URL, so a server under a prefix writes the
reference with its prefix, {{base-url}}). A server that advertises it MUST also advertise the
`openapi-document` feature token, and the referenced document SHOULD carry the companion extension's
`x-restact` (service-wide) and `x-restact-verb` (per-operation) members so a generic OpenAPI client
can recover the REST:ACT semantics. An OpenAPI document gives its paths relative to the URL of a
`servers` entry, so a server with a prefix MUST give the document a `servers` entry whose `url`
names its base URL and MUST write the document's paths without the prefix; a generic OpenAPI client
then forms the URLs {{base-url}} defines. The document is computed for the caller under the same
authentication and caching rules, and MUST NOT reveal more about deployed verbs than that
caller's discovery document does. This lets a client discover the OpenAPI description from the server itself
rather than being handed it out of band; it is a convenience, not a substitute for the discovery
document or `OPTIONS`.

These channels have defined roles: **`OPTIONS`** is authoritative for the capabilities of a
specific path (mandatory, evaluated live); the **`/.well-known/restact`** document is the
service-level manifest and the caller's verb listing (and MAY be cached, as above); the **`$verbs`** representation field
({{representations}}) is a convenience link map into each verb's **`meta`** ({{verb-properties}}),
which is the per-verb authoritative record. The two agree: a verb's `meta` holds the `route` and
`verb` of its entry in this document, unchanged, and may hold more ({{verb-properties}}).

## Ownership marker (OPTIONAL, feature `verb-owned-by-caller`) {#ownership-marker}

A server MAY tell a caller which of the verbs listed for it are its own. A server that does so
advertises the `verb-owned-by-caller` feature token and meets every requirement of this section. A
server that does not advertise the token MUST NOT send the `ownedByCaller` member, so an entry that
carries it shows the token even where an extension returns the `verbs` array without the `service`
object (informative: the `list_verbs` tool of {{RESTACT-MCP}}).

**The member.** A server MUST give every entry of the `verbs` array an `ownedByCaller` member, a
boolean beside `route` and `verb`. The member MUST be `true` when both of the following hold, and
`false` otherwise:

* the caller, other than the anonymous principal, is the owner ({{ownership}}) of the definition
  deployed at the entry's `route`, decided as the `owner` matcher decides it for that verb
  ({{authz}}) against current state; and
* the owner put that definition's code and declarations in place: the latest write that set its
  code, and the latest write that set each of its declarations, were made by the principal that
  owns the definition now, decided as the `owner` matcher decides it ({{authz}}).

The caller is the principal the request was authenticated as, and a write is made by the principal
its own request was authenticated as. A credential can authenticate as a principal other than the
party that presents it, as a delegated token of {{RESTACT-DELEGATION}} authenticates as its
subject; the caller, or the maker of a write, is then that principal, never the presenter. The
member MUST be `false` for the anonymous principal, even where that principal owns the verb: it is
shared by every unauthenticated caller ({{authz}}), so its verbs are no one caller's own code. The
member belongs to the entry, not to the `verb` object, which describes the verb the same way to
every caller shown it, and a server MUST NOT carry it in `meta` ({{verb-properties}}), in the
`$verbs` field ({{representations}}) or in the OpenAPI document that `service.openapi` names.

**Who put a definition in place.** A definition's declarations are those a deployment makes
({{deployment}}), its description and schemas included, and, on a server that implements declared
data properties, the data-property declarations it carries, however the server takes them
(informative: the "Declared Data Properties" section of {{RESTACT-OBJECTS}}, through its `props`
verb property for example). Its policy is not among them: who may invoke, read or replace a verb
does not change what the verb does. A deployment through any interface sets the code and every
declaration it makes; a replacement of the code alone (`PUT …:verb/code`, or a rollback) sets the
code, the kinds of its call graph's edges, and no other declaration except one the server changes
when it stores the new code; and a write of the data-property declarations (`PUT …:verb/props`, for
example) sets those and nothing else. Each write sets what it sets whether or not it changes it, and
every write that records the kinds of the call graph's edges ({{deployment}}) sets those kinds. A
server SHOULD keep every other declaration across a replacement of the code alone, and refuse code
that those declarations cannot govern. A server that instead derives a declaration from the code,
such as a limit that depends on the code's language or the interfaces a component imports, and
changes it when it stores new code, counts the replacement as a write of each declaration it changes
that way. A server that keeps one record of who wrote all of a definition's declarations meets this
rule when a code-only replacement that changes such a derived declaration leaves that record as it
is if it names the writer, and otherwise sets it to name no principal, which counts as another
principal; a later write that sets every declaration, such as a deployment that carries them all,
names its writer again. The write that creates a definition sets its code and all of its
declarations, those it leaves at their defaults included. A rollback is a write by the principal
that requests it, whoever deployed the code it restores (informative: the "Deployment history and
rollback (OPTIONAL, feature `verb-history`)" section of {{RESTACT-OBJECTS}}). A write for which the
server did not record the principal that made it, such as its own installation of the definition at
startup or a write made before it kept that record, counts as made by another principal.

**The listing.** The member describes the definition at the entry's `route`, not a request. A
request on a concrete path runs the definition that {{resolution}} selects when the server serves
it, and that need not be the definition a client has in mind: it can be a more specific one, such
as one that another principal deployed on an object it owns, or one inherited from an ancestor of
the path. A server MUST therefore list every definition whose policy admits the caller for
`execute` ({{authz}}), apart from one it refuses to the caller whatever the request, such as one
that requires a feature the server does not advertise ({{deployment}}). It MUST list at most one
entry for a route, compared in canonical form ({{grammar}}): the entry for the definition that
{{resolution}} selects for a path matching that route. Where an extension shows a credential no verbs, as
{{RESTACT-DELEGATION}} does a path-scoped sub-token, the server lists none to it. A server that
cannot meet these rules does not advertise the token.

**What a client learns.** A client can therefore apply {{resolution}} to the routes the document
lists and read the member of the entry it selects. That entry's definition is the one the request
runs, with two exceptions. A more specific definition that the caller is not shown can be
selected; the server then refuses the request. Definitions, their code, declarations and policies
can change after the document is computed; code or declarations that another principal put in
place can then take effect. A client that acts on the member MUST treat the code a request would
run as another principal's unless all of the following hold:

* the server advertises the token;
* the request names a verb. A request on an object's data names none, and a server can dispatch
  it to an accessor verb, falling through from one accessor name to another (informative: the
  "Active Properties (Accessor Verbs)" section of {{RESTACT-OBJECTS}});
* the request's path selects a route that exactly one listed entry carries, when the client
  resolves the path as the server does: in canonical form ({{grammar}}) and decoded as the server
  decodes it. A server may split a path into segments before or after percent-decoding it
  ({{grammar}}), so a client that does not know which treats a path holding a percent-encoded
  octet as selecting no entry; and
* that entry's member is the JSON value `true`.

A client MUST NOT take the member as describing a verb that the selected definition composes
({{composition}}). A composed verb is resolved when the call is made, so it can be another
principal's, such as a more specific definition on an object that principal owns or any object's
verb that a `*:<verbName>` edge reaches, and it can act with the caller's authority
({{exec-identity}}). A client that bounds another principal's code SHOULD bound a request whose
selected entry declares a `callGraph`, whatever its member says.

**What it does not do.** The member grants nothing, and a server consults it for no decision. It
states what held when the document was computed, so a client that must limit what another
principal's code can do with its authority uses a bound the server enforces when it serves the
request, such as a write scope ({{write-scope}}). The member depends on the caller as the listing
does ({{discovery}}) and adds no request header field to `Vary`. A server SHOULD send the document
with the `no-cache` directive ({{RFC9111}}, Section 5.2.2.4), and an entity tag it sends with the
document ({{RFC9110}}, Section 8.8.3) MUST change when a member does. A client SHOULD act on the
member only from a document it fetched or revalidated for that decision.

# Conformance and Feature Discovery {#conformance}

REST:ACT is designed to be implementable across a wide range of deployments — from a stateless
function-as-a-service gateway to a monolithic, transactional, real-time server. To make this
possible the **mandatory core is small**, and nearly everything else is an **optional feature** that
a server implements independently and **advertises** in its discovery document ({{discovery}}).

A conformant server MUST satisfy every requirement of this document that binds it. Each requirement
binds the servers its own wording names. A requirement stated for a server that implements a
feature, offers a mechanism, or does something this document permits but does not require binds
such a server, whether or not it advertises a feature token. A requirement stated for a server that
advertises a feature token binds only a server that advertises it. A requirement on a server stated
with no such condition binds every conformant server, in whichever section it is stated. A
requirement stated for a client binds every client that uses the mechanism or feature it concerns,
and a page or program that calls a server on a user's behalf is such a client. A server's
conformance does not depend on its clients'.

In summary, and not exhaustively, the mandatory core of a server is:

* the addressing grammar ({{addressing}}) and verb **invocation** with the function/action method
  semantics ({{taxonomy}}), including a function's input in the `?input=` query parameter;
* **capability confinement** (deny-by-default; {{capabilities}}) and enforced per-invocation
  resource **limits**, at least a wall-clock limit and a memory limit ({{limits}}), for code
  deployed to it, and the wall-clock limit for its server-provided verbs ({{limits}});
* the **runs-as-caller** authority rule ({{exec-identity}});
* **Problem Details** error responses ({{errors}});
* `OPTIONS` on object, verb and verb-property paths ({{discovery}});
* a **discovery** document ({{discovery}}) carrying the feature tokens it supports (the core tokens
  among them), its consistency level ({{consistency-txn}}), its object-binding mode when that is not
  `implicit`, and the verbs available to the caller;
* the `strict` default under authentication, below, on a server that supports a `strict`
  object-binding mode;
* on a server with authentication configured, refusing to let any caller but an operator subject
  define, replace or roll back a verb at root scope ({{root-scope}});
* the refusal of a cross-origin request ({{security}}) on a server that accepts a credential a
  browser attaches on its own or lets an anonymous caller change state;
* the preflight answer and the allowed and exposed header fields of {{cors}}, on a server that lets
  a cross-origin script call it; and
* TLS on its transport, except over a loopback interface ({{security}}).

Optional features, each implemented and advertised independently, include: the object **data** plane
(stored representations and their CRUD, {{object-noun}}; token `data-plane`); verb **code management** and which non-`application/wasm`
source languages are accepted; **composition**; **asynchronous operations**; **conditional
requests** on the data plane and a **consistency level** above `eventual` ({{consistency-txn}}); the read-only **caller identity**
({{caller-identity}}), pairwise unless the operator discloses the real one; and collection **pagination/filtering/field masks**. The features that the
extension documents define are optional in the same way ({{extensions}}).

A client MUST NOT assume an unadvertised feature is present. A verb MAY declare, in its verb
metadata ({{verb-properties}}), the features and the minimum consistency level it requires; a server
that cannot satisfy a requirement declared there MUST refuse to deploy or invoke the verb and SHOULD
respond `501` (`unsupported-feature`). The capabilities a verb uses are declared differently, by the
interfaces its component imports, and a server refuses at upload a component that imports an
interface or method it does not permit or does not implement, with `403` (`disallowed-import`)
({{capabilities}}). The same verb can
thus run unchanged on any server meeting its declared requirements, while a minimal server stays
minimal.

A verb's declarations — its kind (function/action), required capabilities, declared call graph, and
minimum consistency level — are carried by the component's imported interfaces (for capabilities)
and by its verb metadata ({{verb-properties}}); the concrete schema is fixed by the companion
OpenAPI extension. A minimal or function-as-a-service server MAY omit the object data plane and code
management entirely and accept only verbs deployed out of band: verb existence (a mapping from path
to defined verbs) is independent of whether the server stores object data. This decoupling is the
`implicit` **object-binding** mode, the one this document defines. A server MAY instead couple the
two planes, treating the object as the entity that owns its verbs, and a server that couples them
advertises the coupling. A server that supports a `strict`
object-binding mode (one that refuses to deploy a verb on an object that does not exist, and ties
the verb to the object's owner) and has any authentication configured ({{authz}}) MUST default to `strict`
unless its operator explicitly chooses another mode, whatever features it advertises, and SHOULD
warn its operator when that choice is `implicit`; a server with no authentication configured SHOULD
default to `implicit`.

## Extension specifications {#extensions}

A REST:ACT **extension** is a separate specification that adds optional behavior on top of this
document. An extension:

* registers each feature token it defines in the REST:ACT Feature Tokens registry
  ({{iana}}), and any other registry entries it needs, under the registries' Specification
  Required policy;
* MUST NOT redefine a feature token, field, member name, path, error code or media type that this
  document defines or reserves;
* is OPTIONAL, and a server that implements it advertises its feature token(s) in discovery like
  any other feature; a client MUST NOT assume an extension that is not advertised.

While a server advertises an extension's feature token, the extension MAY add requirements for
that server, including refusals of requests that this document defines. An extension's server
requirements on a mechanism that one of its feature tokens covers bind only a server that advertises
that token. Two sets of rules are the exception. Each also binds a server that implements the feature it names but does not advertise
that feature's token:

* the rules the "Delegated tokens (OPTIONAL, feature `delegated-tokens`)" section of {{RESTACT-DELEGATION}} sets for a server that implements delegated tokens but does not
  advertise `delegated-tokens`;
* the rule that a server that implements targeted invalidation or webhook verification but does
  not advertise that feature's token (`targeted-invalidation` or `webhook-verification`) emits none
  of the response header fields that feature defines, which this section reserves (below).

A server that offers anything an extension defines, whether an endpoint, a verb, a capability
function, a request parameter or member, a response member, a header field, an error code or a
behavior, MUST advertise the extension's feature token that covers it in discovery ({{discovery}}).
So a server that offers an extension's feature is bound by that extension's requirements, and a
client that sees the feature in use can check discovery for its token.

A requirement that an extension places on a mechanism that none of its feature tokens covers binds
every server that offers that mechanism, whatever it advertises.

An extension MUST NOT relax a requirement of this document except at an extension point that this
section names, and then only while its token is advertised. The extension points are:

E1:
: An operator act that reassigns the owner of a resource ({{ownership}}).

E2:
: Invocations that the server starts without a request caller, each running under the authority
  of the principal that registered it as an attenuated principal, which keeps only that
  principal's subject ({{exec-identity}}, {{authz}}).

E4:
: The withdrawal of a runs-as-owner opt-in by an act defined at E1 ({{exec-identity}}).

E5:
: A meaning for a `null` member of a `PUT`, which this document otherwise refuses with
  `invalid-input` ({{representations}}).

E6:
: The policy that governs an object with no `$policy` of its own, or its `read` list alone, which
  this document otherwise sets to the defaults of {{representations}} ({{non-reader}}); and, where the extension lets one object's policy govern other objects, the
  owner who may set the `$policy` of each of them, whether or not it stores one, which this
  document otherwise makes the object's own owner.

E7:
: Serving a data-plane method on an object other than by reading or writing its stored data:
  through a defined accessor verb (the "Active Properties (Accessor Verbs)" section of {{RESTACT-OBJECTS}}), whose `execute` policy then governs that
  method ({{object-noun}}).

E9:
: Exposing through the `identity` interface an identity value other than the runs-as-caller
  principal ({{caller-identity}}).

E10:
: A path deeper than a verb property: a `/name` segment after `/obj:verb/<property>`, or a second
  `:verb` segment ({{grammar}}).

E11:
: How an endpoint that an extension defines to carry another protocol's messages answers a
  refusal: in a message of that protocol, as the extension states, rather than as the HTTP status
  and Problem Details response this document requires ({{authz}}, {{errors}}).

E12:
: A verb's own response: the status and content of the response to an invocation, set by a verb
  that an advertised extension lets set them rather than by the server. The point covers a status
  that the extension admits and, for a status of `400` or more, content other than Problem Details
  ({{errors}}), including the tool result that the facet of {{RESTACT-MCP}} returns for it. It never
  extends to content of the media type `application/problem+json` or `application/problem+xml`,
  which stay the server's, so a client can tell the server's own refusals from a verb's response.

E13:
: The principal that the compute cost of an invocation, and of the call tree beneath it
  ({{composition}}), is attributed to, in place of the caller ({{exec-identity}}), for an invocation
  that reaches a verb through a mechanism an advertised extension defines. That principal accepted
  the cost by an act of its own that the extension defines, such as its own deployment of the verb
  with an option of that extension (a replacement that keeps or sets that option MUST be performed
  by that principal), and is never one that the request names or its sender chooses. The extension
  states how a server bounds the cost that such invocations attribute to that principal, so that
  they cannot exhaust the quota its own requests draw on. Only the attribution of cost changes: the
  authority the invocation runs with, and the principal its `execute` policy is evaluated against,
  stay as {{exec-identity}} sets them.

E14:
: Who may learn that an object exists, apart from who may read it: a member of `$policy` that names
  those callers, the entry of such an object in a listing, and `403` (`forbidden`) in place of
  not-found as the answer to a `GET` or `HEAD` of the object from a caller it names who may not read
  the object ({{representations}}). Every refusal {{non-reader}} covers stays as that section sets it.

The labels E3 and E8 are not assigned.

This document reserves the following names, each for the meaning that this document, or the
extension that defines it, gives it:

* the object path `tokens/sub` under `/act/` (the "Path-scoped sub-tokens (OPTIONAL, feature `path-scoped-tokens`)" section of {{RESTACT-DELEGATION}});
* the object paths `tokens/grants` and `tokens/exchange`, and every path beneath either, each
  under `/act/` (the "Delegated tokens (OPTIONAL, feature `delegated-tokens`)" section of {{RESTACT-DELEGATION}});
* the path `/mcp`, relative to the base URL ({{base-url}}), for the endpoint of {{RESTACT-MCP}};
* the path `/secrets` and every path beneath it, relative to the base URL, for managing secrets (the
  "Managing secrets (OPTIONAL, feature `secrets-management`)" section of {{RESTACT-CONNECTORS}});
* object member names that begin with `$` or `@`, and the `inherit`, `list` and `publish` members of
  `$policy` ({{representations}});
* the verb names `get`, `list`, `create`, `update`, `set` and `delete`, and the verb names that
  {{grammar}} reserves for lifecycle hooks;
* the verb property names `history` and `rollback` ({{verb-properties}});
* the verb property name `definition` ({{verb-properties}});
* the verb property names `signature` and `attestation` ({{verb-properties}});
* the event names `onCreate`, `onChange`, `onDelete` and `gap` ({{grammar}});
* route and object-path values that begin with a URI scheme followed by `://` ({{grammar}}), for an
  extension that defines calls to other servers.

A server that does not advertise `secrets-management` MUST answer every request on `/secrets` or a path
beneath it, whatever its method, with `404` (`not-found`). It MUST NOT store or log the request's content
or give it to any code. A client may have sent a secret there without checking for the token. A refusal
that does not depend on the path, such as `401` for a credential that fails verification or the refusal
of a cross-origin request ({{security}}), MAY come first, and a preflight is answered as {{cors}} requires.

This document reserves the response header fields `Restact-Read-Set` and `Restact-Read-Set-Coarse`
(the "The read set of an invocation" section of {{RESTACT-EVENTS}}). A server MUST NOT emit either unless it advertises `targeted-invalidation`.
It also reserves the response header field `Restact-Webhook-Replay` (the "Replay" section of
{{RESTACT-HTTP-VERBS}}). A server MUST NOT emit it unless it advertises `webhook-verification`.
This document reserves the header fields `Restact-Hop-Limit`, `Restact-Budget` and
`Restact-Deadline` for an extension that defines calls between servers. A server MUST NOT send any
of them, or give one a meaning on a request it receives, unless it advertises that extension.

A server MUST NOT give a reserved name any other meaning, whether or not it advertises the
extension that defines the name. This rule binds what the server itself does with the name.
Whether a client may use a reserved name is set where the name is defined, as {{grammar}} does for
verb names.

This document reserves the value `restact-delegated` of the `aud` claim of a bearer credential
(the "Delegated tokens (OPTIONAL, feature `delegated-tokens`)" section of {{RESTACT-DELEGATION}}). A server that does not advertise `delegated-tokens` MUST refuse with `401`
every bearer credential whose `aud` contains that value, whichever of its authentication mechanisms
({{authentication}}) accepts the credential, an application's own included.

Known extensions (informative): REST:ACT Presentation Verbs {{RESTACT-PRESENTATION}}, which defines
presentation verbs, the `application/vnd.restact.ui+json` media type, and the UI catalog node
registry, advertised by the `presentation-verbs` feature token. REST:ACT Connectors
{{RESTACT-CONNECTORS}} defines model completion, webhook delivery, the mediated outbound call and
the management of secrets, advertised by the `llm-connector`, `webhook-connector`,
`mediated-egress` and `secrets-management` feature tokens. REST:ACT Objects and Data {{RESTACT-OBJECTS}} defines object listing and query,
declared data properties, prefix-inherited object policy, the object-binding modes, active
properties, the `object` capability, deployment history and conditional verb management; its
feature tokens include `object-data-access`, `object-listing`, `data-properties`,
`object-policy-inheritance`, `object-binding`, `active-properties`, `put-null-removes` and
`verb-history`. REST:ACT Events {{RESTACT-EVENTS}} defines lifecycle hooks, event publication and
subscriptions, schedules and targeted invalidation; its feature tokens include `lifecycle-hooks`,
`event-subscriptions`, `verb-subscriptions`, `schedules` and `targeted-invalidation`. REST:ACT
Identity and Delegation {{RESTACT-DELEGATION}} defines operator ownership recovery, path-scoped
sub-tokens, delegated tokens, client actors and object provenance; its feature tokens include
`admin-reown`, `path-scoped-tokens`, `delegated-tokens`, `delegated-client-actors`,
`identity-actor` and `object-provenance`. REST:ACT Model Context Protocol Facet {{RESTACT-MCP}}
defines a fixed set of Model Context Protocol tools over a server's verbs and objects, advertised
by the `mcp-facet` feature token. REST:ACT HTTP Verbs {{RESTACT-HTTP-VERBS}} defines verbs that
read declared request header fields and query parameters and set their own response status, header
fields and content type, and webhook verification, advertised by the `verb-http-handler`,
`verb-http-query` and `webhook-verification` feature tokens.

# Addressing {#addressing}

## Base URL {#base-url}

A server has one **base URL**: a scheme, an authority and a path prefix. The prefix is either empty
or one or more segments, each preceded by `/`, so it never ends with `/`. Each segment is a
`segment-nz` of {{RFC3986}}, Section 3.3, and is neither `.` nor `..`. A server that owns its origin
has the empty prefix. A server mounted inside another application, for example as middleware beside
that application's own routes, has its mount point as its prefix (`/restact`, say).

Every path that this document and its extensions write for a request is relative to the base URL.
Such a path is either under the API root `/act` ({{api-root}}), as the object, verb and
verb-property paths of {{grammar}} and `/act/modules` are, or one of the fixed paths outside it:
`/.well-known/restact`, `/operations/{id}`, `/secrets`, `/mcp` and `/admin/reset`. The URL of a
request is the base URL followed by that path, joined as text. A base URL given to a client with a
`/` at its end, as a URL with the empty prefix is usually written, names the same server without
it, and the client removes that `/` before it joins. A client MUST NOT form the URL by
resolving the path as a reference against the base URL ({{RFC3986}}, Section 5): a path that begins
with `/` replaces the prefix when it is resolved that way. With the base URL
`https://shop.example/restact`:

~~~
/.well-known/restact
  https://shop.example/restact/.well-known/restact
/act/team:report
  https://shop.example/restact/act/team:report
~~~

**Finding the base URL.** A client is given a server's base URL as configuration. Nothing in a URL
marks where the prefix ends, so a client MUST NOT derive the base URL from another URL of the
server, whether by removing path segments or by asking the root of the origin.

**Paths in messages.** A path a server or a client writes into a message is one of two kinds:

* An **object path** or a **route** names an object or a verb, not a URL, and never carries the
  prefix or the API root ({{api-root}}): the `route` of a discovery entry ({{discovery}}), the `$name` of an object
  ({{representations}}), the path of a `readers:<path>` matcher ({{authz}}), a path a verb passes
  to a capability interface or composes ({{composition}}), an argument of an MCP tool
  ({{RESTACT-MCP}}), and an event topic. A stored policy or object therefore reads the same wherever
  the server is mounted, and a client that wants the URL forms it as {{api-root}} directs.
* A **URI reference** names a URL, and its reader resolves it as {{RFC3986}} and {{RFC9110}} direct:
  a `Location` header field ({{operations}}), a `Link` header field and the values of `$links` and
  `$verbs` ({{representations}}), and the `service.openapi` member ({{discovery}}). A server MUST
  write one that resolves to a URL under its base URL, so a reference that begins with `/` carries
  the prefix: under the base URL above an operation is at `Location: /restact/operations/{id}`.
  A value of `$links` or `$verbs` MUST be an absolute URI or begin with `/`: a representation also
  reaches its reader where it has no URL of its own to resolve against, as in a tool result of
  {{RESTACT-MCP}}.

A server cannot always learn its prefix from the request, for instance behind a proxy that removes
it, and then has to be configured with it. A server MUST NOT take its prefix from a request header
field unless a proxy it is configured to trust supplies that field: a prefix a client can choose
reaches other clients through every reference the server writes into a cached response.

Two servers MAY share an origin under different prefixes, neither of which is the other followed
by further segments. Each is a server of its own, with its own
discovery document, objects and verbs, and nothing in this document relates one to the other.
{{security}} describes what a server shares with whatever else is served from its origin.

## API root {#api-root}

The **API root** is the fixed path `/act`, relative to the base URL. A server serves every object,
verb and verb-property path of {{grammar}} under it: the path of the request is `/act` followed by
the `act-path`. The object `/offices/paris` of {{grammar}} is requested at
`/act/offices/paris`, and the unbound verb `/:bulkImport` at `/act/:bulkImport`.

The API root separates the paths of {{grammar}} from the server's other paths, so that no object
or verb is named by a path that means something else. Its name is the one the `act-path`
production and this protocol carry. It is the same on every server, and it is not a version: a
server states what it supports with the feature tokens of {{conformance}}, and an application that
versions its own interface does so in its object paths or in its base URL.

**How paths are written.** This document and its extensions write a path of {{grammar}} in one of
two ways. Written with the API root, as in `GET /act/<obj>?meta=policy`, it is the path a request
carries, relative to the base URL. Written without it, as in `/team:report` or
`/obj:verb/<prop>`, it is an `act-path`, which starts at the API root, and a request for it
carries `/act` first. The paths outside the API root, below, are always written in full.

**Paths outside the API root.** The following paths are relative to the base URL itself, with no
`/act`:

* `/.well-known/restact`, the discovery document ({{discovery}});
* `/operations` and `/operations/{id}`, the operation resources ({{operations}});
* `/admin/reset`, the operator reset ({{admin-reset}});
* `/mcp`, the endpoint of {{RESTACT-MCP}};
* `/secrets` and the paths beneath it, where a client manages secrets ({{RESTACT-CONNECTORS}});
* the OpenAPI document that `service.openapi` names, conventionally `/openapi.json`
  ({{discovery}}).

None of them is a path of {{grammar}}: an object named `operations` is requested at
`/act/operations`. A few fixed paths lie under the API root and are written with it: `/act/modules`
of the deployment profile ({{deployment}}), the paths that {{extensions}} reserves, and the
collections an extension defines there, such as `/act/schedules` of {{RESTACT-EVENTS}}. A `GET` of
`/act` itself is the object listing of {{RESTACT-OBJECTS}}, on a server that advertises
`object-listing`.

**The form of a route.** A route or an object path written into a message ({{base-url}}) is the
`act-path` without its leading `/`. It carries no prefix, no `/act` and no leading `/`: the verb
`/team:report` has the route `team:report`, and the unbound verb
`/:bulkImport` has the route `:bulkImport`. A client forms the URL by joining, as text, the base
URL, then `/act/`, then the route, percent-encoding any character of the route that a URI path
does not permit ({{RFC3986}}, Section 3.3). With the base URL
`https://shop.example/restact`:

~~~
team:report     https://shop.example/restact/act/team:report
:bulkImport     https://shop.example/restact/act/:bulkImport
~~~

**A leading `/` in a name.** A route or an object path is a name and not a URL, and a sender
SHOULD write it with no leading `/`. A server that is given one that begins with `/` MUST read it
as the same name without that `/`. No `act-path` gives a name that begins with `/`, so the value
can name nothing else, and no two names become one. The server removes the `/` before it makes an
authorization decision about the name, compares it or stores it. It removes one only: a value that
still begins with `/`, as `//team` does, is not a route or an object path. A server MUST
NOT write the `/`: every route and object path it stores or sends has none, so a policy sent with
`readers:/reports/q3` reads back as `readers:reports/q3`.

This applies wherever a server is given such a name: a path a verb passes to a capability interface
or composes ({{composition}}), an argument of an MCP tool ({{RESTACT-MCP}}), an event topic
({{RESTACT-EVENTS}}), the path of a `readers:<path>` matcher ({{authz}}), a member of
`Restact-Write-Scope` ({{write-scope}}) and the `prefix` of the object listing
({{RESTACT-OBJECTS}}). It does not turn the path of a request into a name: `/act/offices/paris`
given as an object path names an object `act/offices/paris`, not `offices/paris`.

## Grammar {#grammar}

REST:ACT paths follow the generic URI path syntax of {{RFC3986}} with one added element: a path
segment MAY carry a verb, introduced by a colon. Using the ABNF of {{RFC5234}}:

~~~ abnf
act-path   = "/" segment *( "/" segment )
segment    = name [ ":" verb ] / ":" verb   ; never empty
name       = pchar-nc *pchar-nc           ; object/property id
verb       = lalpha *( ALPHA / DIGIT )    ; camelCase method name
pchar-nc   = unreserved / pct-encoded / sub-delims / "@"
lalpha     = %x61-7A                      ; a-z
~~~

A `segment` is a name, a `:verb`, or `name:verb`, but never empty. The colon binds the verb to the
object identified by the path up to and including that segment's `name`, or, when the name is
empty, to the object the preceding segments identify. A `:verb` segment that follows a segment
holding a name and no verb therefore names the same route as that segment with the verb appended:
`/a/:x` and `/a:x` are one route, whose canonical form is `/a:x`. A server MUST rewrite the first
form to the canonical one before resolution ({{resolution}}) and before any check that reads the
path, such as authorization ({{authz}}), a credential's path scope, or a `readers:<path>` matcher,
and MUST treat the two alike wherever a route is named, in a request, a deployment or a declared
call graph. A `:verb` segment after a segment that already holds a verb, or after a verb property,
is a second `:verb` segment and is refused as below. A path whose first segment is a `:verb`, such
as `/:x`, names an unbound verb on the service root ({{resolution}}); the first segment is counted
after the base URL's prefix and the API root are removed ({{base-url}}, {{api-root}}). `pchar-nc` is the `pchar`
production of {{RFC3986}} §3.3 with the colon (`:`) excluded. The leading **`@`** character is
**reserved**: a server uses `@`-prefixed names for internal storage (for example a verb's `shared`
property state) that is NOT a client-addressable object, and MUST reject a client request whose object
path contains a segment beginning with `@` (the reference returns `400 invalid-input`; a server MAY
instead treat it as `404`), so a client can never name internal storage directly and bypass the
declaring property's ACL. (`$`-prefixed names are likewise reserved for system fields,
{{representations}}.) A `name` is never `.` or `..`. A client removes such dot segments before it
sends a request ({{RFC3986}} §5.2.4), so an object named that way could not be addressed. A server
MUST reject an object path with a `.` or `..` segment, whether written literally or percent-encoded
(`%2E`, `%2E%2E`, in either case), with `400 invalid-input`. The rule applies to the decoded segment
and has one exemption, below. It keeps a request from naming one object to an authorization check
and another to storage, as it could if one part of the server removed a dot segment and another kept
it. A server that never receives the request-target as the client sent it, because its platform
hands it a request's path only after removing dot segments, as a runtime that gives the application
an already-parsed URL does, and that takes the path in no other form, such as a header field
carrying the path the client sent, never sees those segments and has one view of the path: it serves
the path as handed to it and is exempt from the rule for the segments its platform removed. A server
that also takes another form of the path applies the rule to that form. An exempt server MUST still
reject a `.` or `..` segment that remains in its path after decoding, such as the name in
`/a/..:noise`, which URL parsing keeps, with `400 invalid-input`, and MUST state in its
documentation that it serves the path as its platform normalized it: a component in front of it that
decides on the path the client sent, such as a proxy that admits requests by path prefix, reads a
different path from the one the server serves ({{security}}).
An object path a verb names is never percent-decoded, so there a literal `.` or `..` segment is
refused and `%2E%2E` is an ordinary name.

**Concrete paths vs. definition patterns.** The grammar above is for a **concrete** request path; a
concrete `name` never contains an unescaped `{` or `}`. A verb **definition pattern** (used when
deploying a bound entity verb, {{resolution}}) extends a `name` with one form of wildcard segment,
the literal text `{id}`, matching any one concrete segment:

~~~ abnf
pattern-name = name / "{id}"
~~~

The braces are **structural in a definition pattern only**. **Decoding and the verb separator.** The
verb-separator colon and the segment delimiter `/` are also percent-encodable name characters (`%3A`,
`%2F`). A server MAY split on the RAW path before decoding (so an encoded `%3A`/`%2F` is preserved as a
literal in a name) OR — as the reference implementation does — percent-decode the path first and THEN
split it into segments and split each segment's `name` from its `:verb`. Both are conformant because
authorization is always applied to the fully-resolved target ({{authz}}), so neither order lets a
request reach a resource the client could not also name directly; the only observable difference is
that under decode-then-split an object whose name literally contains `:` or `/` is not addressable
(a client SHOULD avoid such names). Independent of order, on the verb-property plane
({{verb-properties}}) a segment whose decoded text is `{id}` names the wildcard of a definition
pattern, whether it was sent as `%7Bid%7D` or not. Braces are not URI characters ({{RFC3986}},
Section 2), so `%7Bid%7D` is the spelling a client sends and the one a server writes in a URI
reference to a property of a wildcard definition, such as a value of `$verbs`
({{representations}}). Everywhere else a concrete request path is matched literally against deployed
patterns ({{resolution}}) and never re-interpreted as a pattern: a request on an object named `{id}`
resolves through the wildcard as a request on any other name does, and that object never holds a
definition of its own ({{security}}). Name comparison is case-sensitive.

Because a verb is an object, a `:verb` segment MAY be followed by one `/name` segment that
addresses a property of the verb ({{verb-properties}}). A path that goes further, with another
`/name` segment after a verb property or a second `:verb` segment, is an extension point (E10,
{{extensions}}). Unless an advertised extension defines such a path, a server MUST answer a path
with a second `:verb` segment with `501` (`unsupported-feature`); and it MUST answer a path with a
further `/name` segment after a verb property, once the request has passed authentication and
authorization ({{authz}}), with `404` (`not-found`), never `405`. Examples:

~~~
/offices/paris                the Paris office
/offices/paris:holidays       invoke its holiday function
/offices/paris/:holidays      the same route as the line above
/offices/paris:holidays/code  the verb's code
/:bulkImport                  an unbound verb on the service root
~~~

A value that names a route or an object path, wherever it appears (a `calls` entry, a composition
target, an `object` function's path, a `readers:` matcher, a route given to the MCP facet of {{RESTACT-MCP}}), and that
begins with a URI scheme followed by `://`, the scheme compared without regard to case, is not a
route or object path of this document. A server MUST refuse such a value as it refuses any other
value outside this grammar at that place, and MUST NOT give it any other meaning.

A server MUST refuse with `400` (`invalid-input`) an object path or definition pattern whose decoded
form holds U+0000 or a code unit sequence that is not well-formed Unicode text; an object path a
verb names that holds either is not client-addressable.

**Order of refusals.** A request whose path carries a `:verb` segment can draw more than one of the
refusals that this section, {{authz}} and {{RESTACT-DELEGATION}} define. When more than one of the
following refusals applies to such a request, a server MUST answer with the earliest in this order;
the order does not rank them against other refusals:

1. an object path with a `.`, `..` or `@`-prefixed segment, refused as above;
2. a second `:verb` segment, refused with `501` as above, whatever the method;
3. `401`: a credential that fails verification, or an owner-gated mutation by the anonymous
   principal on a server with authentication configured ({{authz}});
4. `403` because the request falls outside the bounds of the credential itself, such as the prefix
   of a path-scoped sub-token or the methods that a read-only delegated token admits
   ({{RESTACT-DELEGATION}});
5. a further `/name` segment after a verb property, answered with `404` as above.

A server that answers `OPTIONS` without authenticating the request ({{security}}) applies only
steps 1, 2 and 5 to it.

Verb names follow {{AIP136}}: an **application** verb name SHOULD be a verb optionally followed by a
noun, MUST match the `verb` production above (`lalpha *( ALPHA / DIGIT )`, i.e. `camelCase`), and
SHOULD NOT contain prepositions. The names `get`, `list`, `create`, `update`, `set`, and `delete` are
**reserved for representation accessors** (the "Active Properties (Accessor Verbs)" section of {{RESTACT-OBJECTS}}), and any name that begins with `on`
followed by an uppercase letter (e.g. `onCreate`, `onChange`, `onDelete`, `onEnter`, but not
`onboardUser`) is **reserved for lifecycle hooks** (the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}); an application verb MUST NOT use a
reserved name, and a server accepts the deployment of a verb under a reserved name only as the
accessor or hook that name denotes, with the kind that role requires: `get` and `list` as
functions, the others as actions. A server MUST validate a verb name at
deployment and reject one outside this grammar with `400`, so an out-of-grammar name can never reach
the discovery document.

An **event** is a named message published on a **topic**, which is usually an object path; {{RESTACT-EVENTS}}
defines how events are published and delivered.

**Names the server keeps.** The names `onCreate`, `onChange`, `onDelete`, and `gap` are reserved for
events the server publishes itself. A server MUST refuse a verb's attempt to publish an event with
one of these names with `403` `forbidden`, whether or not it auto-publishes lifecycle events, so
that on every topic an event carrying one of them came from the server. A verb that wants clients
to refresh what they show publishes an ordinary name; the presentation verbs extension
{{RESTACT-PRESENTATION}} uses `invalidate` for that.

# Representations {#representations}

## Native representation

The native representation of object data is a JSON object {{RFC8259}} whose members are the
object's user-defined data; its media type is `application/restact+json` (a server MAY serve it as
`application/json`). A user-data member VALUE is any JSON value except a top-level `null`: a string, a number,
a boolean, an array or an object (nested `null`s are ordinary data). A server that supports this
advertises `typed-values`; one that does not MAY refuse a non-string member, and returns only
strings. A stored string MUST read back as the same string. A number MUST be finite, and an integer
MUST lie within ±(2^53−1) ({{RFC7493}}), else the write is refused with `400` (`invalid-input`); a
server MUST normalize an integral double to an integer and `-0` to `0`. A `PUT` member replaces the
whole value of its property, and the property remains the unit of authorization: the object's
policy, and any rule an advertised extension sets for a single property, apply to the whole value,
and no such rule applies to a path inside a value. A location
inside a value, for a future sub-path write, is a JSON Pointer {{RFC6901}}. JSON `null` is never a
value: a server MUST NOT store a `null` member, or a string made from it such as `"null"`, as a
property value. A server MUST refuse a `null` member of a `PUT` with `invalid-input` unless an
advertised extension gives it a meaning ({{extensions}}, E5). (Informative: the `put-null-removes`
feature of {{RESTACT-OBJECTS}} reads it as a removal.) User data MUST NOT use
`$`-prefixed or `@`-prefixed member names: `$` names are reserved for the server-managed system
fields below, and `@` names for the server's internal storage. A server **MAY** surface these system fields in the
representation (each `$`-prefixed); they are OPTIONAL, so a minimal server MAY return only the
user-data members. The defined system fields are:

| Field | Meaning |
|-------|---------|
| `$name` | the object's full resource name (path) |
| `$uid` | a stable, server-assigned identifier (survives renames) |
| `$create_time`, `$update_time` | RFC 3339 timestamps (output-only) |
| `$links` | a HATEOAS link object (at minimum a `self` link) |
| `$verbs` | a map of the object's *effective* (post-resolution) verb names — those for which the caller has `execute` permission — to the URL of each verb's `meta` (the defining object's, when inherited) |
| `$owner` | the subject recorded as the object's owner (first-writer-owns), backing the `owner` matcher in object and property authorization. Ownership is **fixed** ({{ownership}}): no write changes it. A `PUT` MAY carry `$owner` only to restate the current owner, which only that owner may do and which changes nothing; any other `$owner` member is refused `403` (`forbidden`). Only an operator act that an advertised extension defines at E1 reassigns it ({{extensions}}), such as the ownership recovery of {{RESTACT-DELEGATION}} |
| `$policy` | OPTIONAL object-level authorization policy (feature `object-policy`): `{ read, write, delete }`, each a list of authorization subjects ({{authz}}); `read` is always present, and a `write` or `delete` that the object's owner omits is `[owner]`; anyone else who sets the policy names all three. It gates the object as a whole — `read` gates retrieval (a denied read behaves as not-found, unless an advertised extension lets the caller learn that the object exists ({{extensions}}, E14)), `write` gates writes to every member but `$policy` itself (a condition an advertised extension adds for a single member can only narrow it, never widen it), `delete` gates removal (a write or delete refused to a caller who may not read the object is answered as for an absent object, {{non-reader}}). An omitted policy defaults to `read: [owner]`, `write: [owner]`, `delete: [owner]`, with `read: [public]` for an object that has no recorded owner or that the anonymous identity owns, unless an advertised extension supplies the policy, or the `read` list, of an object with no `$policy` of its own ({{extensions}}, E6). Only the object's owner sets it, as described below (the reference host accepts it as a writable `$`-member on `PUT`); it is not returned in the representation |

Writing an object's `$policy` (setting, replacing or removing it) is the `manage` action
({{authz}}), and only the object's owner holds it. The `write` policy does not grant it, and no
`$policy` can. A server MUST refuse a write that carries a `$policy` member from any other caller
with `403` (`forbidden`), or, to a caller who may not read the object, with the answer for an absent
object ({{non-reader}}), and MUST NOT write any of it. This is the one member the `write` policy
does not gate: the owner needs no `write` grant to write `$policy`, so an owner that its own `write`
list leaves out can still change the policy, while every other member of the same write needs
`write` as usual. Because `$policy` is not part of the representation, a server that implements
`PUT` as a full replace ({{object-noun}}) MUST NOT treat a `PUT` without a `$policy` member as
removing the policy, and MUST apply a `PUT` whose only member is `$policy` to the policy alone,
leaving the object's other members as they are. A write that creates the object makes its caller the owner ({{ownership}}) and so
MAY carry `$policy`. Where an advertised extension lets one object's policy govern other objects,
that extension names the owner who holds this authority over each of them ({{extensions}}, E6).

A server that implements object-level policy advertises the `object-policy` feature. Because `$policy`
is not part of the representation, a server MAY additionally offer a read-back through a metadata channel
(feature `object-policy-read`): `GET /act/<obj>?meta=policy` returns the object's effective policy as
`{ owner, read, write, delete }` (subject tokens, {{authz}}), with `publish` added by a server that
advertises `event-publish-policy`, so a manager can inspect it before replacing it;
`?meta=policy&raw=1` returns instead only the members the object's own `$policy` sets,
and `{}` for an object without one, so a manager can tell a default from a value somebody chose. An
unset list is left out, never shown as an empty one. The read is gated on **manage
authority**, held by whoever may set the object's `$policy` (above) and by no one else: any other
caller, like a non-existent object, MUST receive a not-found
response (no existence or authorization oracle), consistent with the object read gate. Note that
`$policy` and `$owner`, even on a server that surfaces other system fields, are NOT returned in the
representation (they are authorization metadata, read back only through the gated channel above).
They are nonetheless covered by the object's entity tag ({{consistency-txn}}), so a conditional
write detects a concurrent change to either. The read-back carries no entity tag: a manager that
replaces `$policy` conditionally reads the object, and its `ETag`, before the read-back, and sends
that tag in `If-Match`. A tag read after the read-back could already describe a later policy than
the one being edited.

**The caller's own access (OPTIONAL, feature `object-access-read`).** A server MAY additionally let a
caller read what it may do to an object: `GET /act/<obj>?meta=access` returns `200` with the media type
`application/json` and an object of four boolean members, `{ "read", "write", "delete", "manage" }`. Like the
other metadata facets it is a `GET` only. Each member is the decision that the server's object-level
gate makes now, on the policy that governs the object ({{extensions}}, E6), for this request's own principal
and credential. `read` is the object read decision, and is always `true` in a `200`. `write` is the
object-level write decision, `delete` is the delete decision, and `manage` is whether the caller may set
the object's `$policy` (above), and so read `?meta=policy`. A server MUST derive each member from the same
decision that its enforcement applies, so that the answer agrees with what trying the act would show.

`write`, `delete` and `manage` are `false` where a bound on the request refuses the act whatever the
policy says: for the anonymous principal on a server with any authentication configured ({{authz}}); under
a read-only delegated grant ({{RESTACT-DELEGATION}}); and, on a server that advertises
`invocation-write-scope`, under a `Restact-Write-Scope` ({{write-scope}}) that does not hold the object's
path, because a write of `$policy` is a write of the object. A response to a request that carries
`Restact-Write-Scope` carries it too, as {{write-scope}} requires. The answer covers the object-level
policy only. A later request can still be refused by the access rule of a declared member, by a
precondition, a quota or a budget, or by another rule of an advertised extension, and the answer can be out
of date as soon as it is sent.

A caller who may not read the object, an object that does not exist, and a caller who may write the object
but not read it all get the answer that a `GET` of that object gives, with the same status and problem type,
so the read discloses no more than a `GET` does ({{non-reader}}). A server that does not advertise
`object-access-read` does not offer the facet, and a client checks discovery for `object-access-read`
before relying on the facet. The response carries no entity tag and carries `Cache-Control: no-store`, because it depends on
the credential and on policies other than the object's own. It names no owner and no other subject, and not
the path of any policy that governs the object. A client MUST ignore a member it does not know. The name
`create` is reserved for a later revision.

Servers MAY additionally convey links via the HTTP `Link` header field {{RFC8288}}. Concurrency metadata (e.g.
`ETag`) is carried in HTTP headers rather than the body (see {{consistency-txn}}).

An `inherit` member of `$policy` says what the policy does for the objects below. Each form belongs to
a feature: `inherit: true` to `object-policy-inheritance` and `inherit: ["read"]` to
`object-read-inheritance` (both {{RESTACT-OBJECTS}}). A server MUST refuse a write whose `$policy`
carries the member in a form it does not apply, with `400` (`invalid-input`), and store nothing: a
policy that was stored without effect would leave its author believing that it protects or shares what
is below. `inherit: false` states the default, and every server accepts it.

The `publish` member of `$policy` decides who may publish events to the object's topic (feature
`event-publish-policy`, the "Publishing events" section of {{RESTACT-EVENTS}}). A server on which a
verb can publish and that does not advertise `event-publish-policy` MUST refuse a `$policy` that
carries `publish` with `400` (`invalid-input`) and MUST NOT store any of the write, so that no owner
is told a topic is limited when it is not. A server on which no verb can publish either refuses the
member in the same way or stores it as an unknown member.

### Refusing a caller who may not read {#non-reader}

A caller **may read** an object when the object-level `read` decision admits it: the object's own
`$policy`, else the policy an advertised extension makes govern it ({{extensions}}, E6), else the
default, evaluated for the caller's principal and credential exactly as for a data-plane `GET`, which then returns the
object rather than not-found.

When a server refuses a request on an object that exists because the caller lacks the authority it
needs, and the caller may not read that object, the server MUST answer it as it would answer the
same request if no object were stored at that path. The rule covers every write to the object, every
delete of it, and every act on a verb that the server ties to the object, made through any
interface this document or an advertised extension defines. It holds whichever authority is
missing: the object's `write` or `delete` policy, the owner's sole right to set `$policy`
({{representations}}) or to restate `$owner` ({{ownership}}), or a condition an advertised extension adds to that authority. A caller who may read the object receives `forbidden`
(`403`). The rule governs only how a refusal is answered: a request the caller is authorized to make
proceeds whether or not the caller may read the object.

A precondition on such a request ({{consistency-txn}}) is evaluated without the object's entity
tag. A caller who may not read the object has no representation of it, and so no entity tag of it:
the server MUST NOT send that caller the object's `ETag`, and MUST NOT compare an entity tag the
caller sends with the object's tag or with anything else stored with the object. An `If-Match`
from that caller therefore fails with `412` (`precondition-failed`) whatever it carries, `*`
included, and an `If-None-Match` that lists entity tags never matches, so it does not stop the
request. `If-None-Match: *` is evaluated against whether the object exists, as for any caller; that
is all it discloses, and a caller who may write the object is not kept from learning it. Were the
tags compared, a failed precondition, which changes nothing, would let the caller test guesses at
the content of an object it may not read.

For a path that holds no object, the answers are:

* a `DELETE`: not-found, which is `404` with `restact_code` `not-found` at HTTP, except where an
  advertised extension or the server's object-binding mode lets it remove verbs still bound at the
  path;
* any other write this document defines: the answer the server gives a write that would create the
  object there, under first-writer-owns and any limit the operator sets on who may create
  ({{ownership}}), and any creation rule an advertised extension adds;
* a request an advertised extension defines: the answer that extension gives it at such a path.

Where the request would succeed at a free path, the server cannot give that answer: it would have to
create an object that already exists. The server MUST then refuse the request as not-found, and
MUST NOT create the object or perform the request. The caller learns that the path is taken, as in
any namespace where the first to claim a name holds it, and learns nothing else about the object.

The answer MUST NOT depend on anything stored with the object. Its status, its problem body or error
message, and its header fields MUST be those the server gives the same request at a path that holds
no object, or, in the case of the previous paragraph, those of its not-found answer for such a path.
The server MUST decide the authority it needs over the object (the `write` or `delete` policy, the
owner's right to set `$policy`, or a condition an advertised extension adds to it) before it evaluates a precondition
({{consistency-txn}}) or any check an advertised extension makes on stored state, such as a
compare-and-swap's expected value or a write-once member, checks the object's size limit, or calls a
backend. A caller who lacks that authority and may not read the object then gets no other answer
first, and the response falls in one timing class whatever is stored, apart from the cost of the
authorization decision itself.

A refusal that does not depend on what is stored at the path is not changed by this rule: a
malformed body or a member no client may write there, an unsupported method or media type, a
function's side effect ({{taxonomy}}), an anonymous caller's `401` ({{authz}}), or a bound an
advertised extension sets on the credential itself ({{extensions}}), such as the bounds of the
sub-tokens and delegated tokens of {{RESTACT-DELEGATION}}. A server MUST give such a refusal the same
way whether or not the object exists, so it takes precedence over the answer this rule sets.

One exception applies on a server that couples the verb and data planes ({{conformance}}). Its
binding refusals are the `409` (`object-binding`), the `403` for an object owned by another
principal, and the answer to a caller who may not read the object (informative, the "Object Binding"
section of {{RESTACT-OBJECTS}}). The server MAY give a binding refusal before a refusal of the
request's content that depends on nothing stored, such as a component that does not compile, source
that does not parse or a body over a size cap. Every other refusal keeps the precedence above.

The rule holds at every consistency level ({{consistency-txn}}). Where a write is buffered to commit
with the invocation (any write under `atomic-invocation`, or a write an advertised extension
buffers), the answer is the one the call returns, decided by the same authorization check as an unbuffered write.

The rule governs an object that exists. A request to a path that holds no object gets the answers
listed above, from the `DELETE` semantics and from any creation rule an advertised extension adds.

## Verb code: source and executable {#languages}

A verb has a **source representation** (in some programming language) and an **executable
representation** (a WebAssembly component {{WASI}}). On `PUT …:verb/code`, the `Content-Type`
declares the source language:

* `application/wasm` — a WebAssembly component, executed directly.
* `text/javascript` and other source media types — the server, if it supports the language, either
  compiles or transpiles the source to a WebAssembly component at upload time and stores both
  representations, **or** stores only the source and executes it through a server-provided runtime
  component (an interpreter) at invocation time. Either way the executable that runs is a
  WebAssembly component subject to the same capability confinement and limits, and the source
  representation is retained for `GET …:verb/code`.

If the server does not support the supplied language it MUST return `415` (`unsupported-language`).
On `GET …:verb/code`, the server selects the representation by `Accept` (for a source-only language,
the source representation is the one available).

For a **source-only (interpreted) language**, the component that actually runs is the server's shared
runtime, whose imports are the union of capabilities any script might use — so a script's capability
grant is NOT statically inspectable from that component as it is for a hand-written `application/wasm`
verb. The per-verb capability manifest is instead the **server's record** of what THIS script is
granted, and the server MUST enforce that grant at the host boundary (denying a capability the verb's
record withholds, exactly as if the runner had not imported it). A deployer therefore relies on the
server, not on component introspection, for the confinement of an interpreted verb. A script
declares every gated capability the runtime imports, and its record holds each one only as the
grant flags of its deployment give it, by the rule that applies to a component ({{deployment}}): a
script deployed with no flag holds `compose` and `object` and no other gated capability. A server MUST be able to produce and execute the WebAssembly
representation; support for any non-`application/wasm` source language is OPTIONAL and advertised via
discovery ({{discovery}}).

The Source Languages registry ({{iana}}) gives each source-only language a **guest contract**: the
entry points the server calls, the input it passes, how a returned value becomes the output, the
names through which a script reaches each capability interface and the grant each needs
({{deployment}}), and how a script returns an error. A server that advertises such a language MUST
follow its contract. No contract revision is advertised: feature tokens gate the bindings, and a
contract only grows. A registry entry MAY name a subset of a language, and the registry then says
what a server that advertises it owes a script.

# Capability Model {#capabilities}

A verb executes as a WebAssembly component {{WASI}} whose interface declares exactly the host
interfaces it imports. A verb has **no ambient authority**: any host interface it does not import
is unreachable. Host capabilities are organized as **layered interfaces** that an implementation
grants per policy:

* a minimal interface (e.g. structured logging, the path of the API root — {{host-api-root}} — and
  a read-only view of the caller's identity — {{caller-identity}}) suitable for most verbs;
* a "world" interface providing object-graph access (reading and writing the bound object's data,
  traversing ancestors, listing children, and invoking other verbs) for environment-grade use;
* domain-specific interfaces (e.g. scoped key-value storage, or a typed call the server makes
  through a governed connector object, such as a model completion, the "Model Completion (OPTIONAL, feature `llm-connector`)" section of {{RESTACT-CONNECTORS}}). A verb never gets raw
  network access: an outside service is reached only through an interface that names the
  operation.

On upload, a server MUST reject, with `403` (`disallowed-import`), a component that imports an
interface or a separately tokened method that the server does not permit (for example, raw network
or filesystem access) or does not implement ({{wit-contract}}). A server that implements such an
import but does not advertise its feature token in its current configuration MAY accept the
component; a call through the import then behaves as that feature's own section says. The set of
permitted interfaces
and the policy for granting them are implementation-defined; this document defines only the
declaration-and-granting mechanism and reserves a registry for standard capability interfaces
({{iana}}).

## The guest contract (WIT) {#wit-contract}

The standard host interfaces are defined as a WebAssembly Interface Types (WIT) package,
`rest-act:plugin`, given in {{appendix-wit}} and, for an interface that an extension defines, in
that extension. A verb's imported interfaces ARE its
capability manifest, statically inspectable from the component without running it. The package
**evolves additively**: a new capability is a NEW interface (and a NEW WIT *world* composing it) added
to the package WITHOUT removing or changing any existing interface, so a component built against an
earlier interface set keeps linking. An existing interface MAY equally gain a NEW method under the
same rule and for the same reason — nothing existing is removed or altered, so every already-compiled
component still links — provided the new method is bound to its own feature token: a component that
imports it cannot link on a server that lacks it, so an author must be able to gate *deployment*, not
merely use, on the method's presence. Whether an ability arrives as a new interface or as a new
method on an existing one is a question of where it belongs, not of what the additivity rule permits.
Each interface, and each separately tokened method, is bound to a **feature token** ({{iana}}); a
server advertises the interfaces it grants in discovery ({{discovery}}), so a client can determine
**before upload** whether a component's imported interfaces are all supported (an import the server
does not permit or does not implement is rejected with `403` (`disallowed-import`) at upload, never
a silent link failure). A server MUST
NOT make a breaking change under the same package version; a breaking change requires a new package
version and a new feature token.

## Caller Identity {#caller-identity}

A server MAY expose a read-only view of the **runs-as-caller** principal ({{exec-identity}}) to a
verb, through an `identity` capability interface the verb imports (OPTIONAL feature, token
`caller-identity`):

* `subject() -> option<string>` — an identifier for the authenticated caller, or none when the
  caller is anonymous. It is the caller's **pairwise subject** unless the server discloses the real
  one (both below).
* `subject-kind() -> real | pairwise` — which of the two the server gives verbs (a WIT `enum` of
  those two cases). It depends on the server's setting, never on the caller, so it answers the
  same for an anonymous caller. `real` means the subject that policy matchers (`owner`, `sub:<id>`, `prop:<name>`) compare, whatever its form, a global identifier included; a verb that needs to tell forms apart gets a new method, never a new case.
  Available where the server advertises the feature token `identity-subject-kind`, which a server
  that advertises `caller-identity` MUST also advertise.
* `is-anonymous() -> bool` — true when there is no authenticated subject.
* `roles() -> list<string>` and `scopes() -> list<string>` — the caller's roles and scopes (from
  the sets the authorization subject matchers consult, {{authz}}); empty when none.
* `groups() -> list<string>` — the caller's group memberships (from the set the `group:`
  authorization subject matcher consults, {{authz}}); empty when none. OPTIONAL: available only
  where the server advertises the feature token `caller-groups`, so a client can probe before
  depending on it.
* `claim(name) -> option<string>` — a single scalar token claim by name, or none if absent or
  withheld (below).

Unlike composition and object-data access, this capability is **ambient**: it conveys no authority
beyond what the caller already holds (the verb executes *as* this caller), so a server SHOULD link it
without a separate grant or attenuation. The principal flows unchanged to composed sub-invocations;
what each frame reads of it is set below.

**The real identity is not disclosed by default.** Conveying no authority is not conveying nothing:
a subject, and a claim such as an email address or a name, is commonly personal data, and a verb's
author is not a party the caller chose to give it to. A server MUST NOT give a verb, through this
interface, the real subject, or a claim other than those the operator lists (below), unless its operator has configured
it to **disclose the real identity** to verbs, as a deployment in which every verb author is trusted with every caller's identity may. That
setting is the server's as a whole. A server so configured MUST advertise the feature token
`identity-real`, and a server that is not MUST NOT, so a client can learn it from discovery ({{discovery}})
before it invokes anything, and a verb that cannot work without the real identity can require the
feature ({{conformance}}) and be refused at deployment instead of misbehaving. A server that
advertises `caller-identity` without `identity-subject-kind` follows an earlier form of this section
and gives verbs the real identity, so a client that reads discovery to learn what verbs are given
checks for `identity-subject-kind` as well.

A server that does not disclose the real identity:

* returns from `subject()` the caller's pairwise subject, and `pairwise` from `subject-kind()`;
* returns none from `claim()`, except for a claim whose name the operator has listed as one that
  does not identify the caller (a tenant identifier, say). The list never holds `sub`; and
* gives the frame originator (below) in the same pairwise form, and gives a value an extension
  exposes at E9 ({{extensions}}) either in that form or in one that identifies no one, as the
  extension sets.

A server that discloses it returns the real subject, `real`, and the caller's claims, apart from
any that another rule withholds ({{authentication}}).

**The pairwise subject** is an opaque identifier that stands for one subject towards one verb
owner. A server computes it from three inputs: the real subject of the frame's runs-as-caller
principal, the owner of the verb that runs in the frame ({{ownership}}; the anonymous identity,
where it is the owner, is one more value, distinct from every subject), and a secret key that only
the server holds. The computation MUST be a keyed pseudorandom function, such as HMAC-SHA-256
{{RFC2104}}, over an encoding of the first two inputs that cannot be read as any other pair, and its
result MUST keep at least 128 bits of the function's output. An unkeyed hash is not enough: a
subject is often guessable, so anyone could confirm a guess or recover an email address from a
list, and a value that did not depend on the owner would let two owners recognize the same caller.
A server SHOULD compute HMAC-SHA-256 under the key over these octets in order: one octet, `0x00`
if the owner is the anonymous identity and `0x01` otherwise; the length in octets of the owner's
subject, as four octets, most significant first; the owner's subject in UTF-8 (for the anonymous identity the length is zero and no octets follow
it); and the caller's
subject in UTF-8. It SHOULD give the 32-octet result in base64url without padding ({{RFC4648}},
Section 5), which is 43 characters. A deployment that moves between two servers that both do so,
and takes the key with it, keeps its identifiers; {{appendix-pairwise}} gives values to test this
computation against. The identifier:

* is the same on every request, on every node of the deployment and across restarts, so a verb can
  key per-caller data on it. The server MUST NOT reveal the key to a verb or a client, and MUST
  NOT replace it except by an operator's act, as after a compromise: replacing it changes every
  identifier;
* differs between two verb owners, and is the same for every verb of one owner, so an owner's verbs
  can share per-caller data;
* consists only of the characters `A`-`Z`, `a`-`z`, `0`-`9`, `-` and `_`, at most 64 of them, so a
  verb can use it as the name of an object ({{grammar}}); and
* is not a subject in the sense of {{authz}}. `$owner` never holds it, and a matcher compares
  what a policy or a `prop:` property names with real subjects only, so naming a pairwise subject
  there never admits the caller it stands for.

Each frame is given the identifier for its own verb's owner, so two verbs of different owners in
one composition tree ({{composition}}) read different identifiers for the same caller. In a frame
that runs as the verb's owner or as a registrant ({{exec-identity}}) the computation is the same,
over that principal's subject. A verb's owner changes only by an operator act defined at E1
({{ownership}}); the identifiers its frames read change with it, and data the verb keyed by the old
ones no longer matches.

A verb therefore treats `subject()` as a key and nothing more, unless `subject-kind()` is `real`.
A verb that compares it with a name it holds from elsewhere (an owner check, a block list of
account names) gets no match from a pairwise subject, and has to read `subject-kind()` to tell that
from a caller who is someone else. A check of who may reach a resource is better left to the
resource's policy, which the server evaluates on the real subject whatever the verb is given. A
verb that has to name its caller for such a policy, in a property that a `prop:` matcher reads
({{authz}}), does not write `subject()` there. It has the server write the real subject, with the
`set-subject` function of the object capability (informative: the "Object Data Access" section of
{{RESTACT-OBJECTS}}). A server that advertises `prop-matchers` and gives verbs both pairwise
subjects and that capability's writes (feature `object-data-access`) MUST offer the function, and
so advertises `object-set-subject`: without it such a verb has no way to name its caller, and no
error tells it so.

**Roles, scopes and groups** are not withheld with the subject: a verb reads them to decide what it
does for the caller, and they name what the caller may do, not who the caller is. A server MAY
nonetheless withhold any of them from verbs, by name, so a verb MUST NOT take the absence of a name
from these lists as proof that the caller lacks it. {{security}} gives the reasons an operator
would.

**The frame originator.** A server MAY additionally expose, through this interface, the **frame
originator**: the principal that the outermost invocation of the composition tree ({{composition}})
was made as, which a switch of authority ({{exec-identity}}) in the tree does not change. This is an
OPTIONAL feature (token `identity-invoker`). The exposure is NOT ambient: a server that offers it
MUST require a grant at deploy time on the reading verb, and MUST advertise that grant in the verb's
descriptor so callers can inspect it before invoking. The grant decides whether the verb can learn of
the originator at all, not in which form: the value is the originator's pairwise subject for the
reading verb's owner unless the server discloses the real identity. `invoker()` returns none when
the originator is the anonymous identity, and for no other reason.

The `execute` policy of a composed verb admits the principal that the calling verb runs as. Where the
calling verb runs as another owner, that is this owner, whose code chose the call, and not the
originator. The server therefore gives the originator to a verb only when, at every call on the way
from the outermost verb to it, the calling verb runs as one of:

* the originator;
* the owner of the verb it calls, unless that owner is the anonymous identity; or
* a principal that the policy of the verb it calls lists in `invokerVia`.

In any other verb of the tree, and in a verb without the grant, a call of `invoker()` MUST end the
verb, and its invocation fails with `403` (`forbidden`). The server MUST NOT return an error that the
verb could handle and turn into an answer. The `detail` MUST NOT name the originator or any other
principal. A verb that called it receives an `invocation-error` with the code `forbidden`. A verb that
does not call `invoker()` is not affected.

`invokerVia` is an OPTIONAL member of a verb's policy ({{simple-profile}}), defined by this feature. It
lists principals whose verbs may call this verb on somebody else's behalf. Its value is one `sub:`
matcher or an array of them. A server MUST refuse any other value with `400` (`invalid-input`), and
MAY bound the length of the list. An update that omits it keeps its value, and an empty array empties
it. It admits no one to the verb: that is for `execute` to decide.

Apart from the explicitly granted frame originator and an identity value that an advertised
extension exposes at E9 ({{extensions}}), such as the delegation actor of {{RESTACT-DELEGATION}}, a
server that implements this interface MUST NOT expose through it any identity other than the request's runs-as-caller principal. A verb still imports
the interface to use it, so it remains visible in the verb's capability manifest.

## The API root's path (OPTIONAL, feature `host-api-root`) {#host-api-root}

A server MAY offer the `api-root` function of the `host` interface ({{appendix-wit}}), for the links
a verb writes into its output:

* `api-root() -> string` — the path of the API root as a client reaches it: the path prefix of the
  server's base URL followed by `/act` ({{base-url}}, {{api-root}}). It is `/restact/act` on a
  server whose base URL is `https://h.example/restact`, and `/act` on a server with the empty
  prefix.

The value begins with `/`, does not end with `/`, and carries no scheme and no authority. The
prefix in it is the one the server writes into its own URI references, which {{base-url}} says how a
server learns. The value followed by an `act-path` ({{grammar}}), joined as text, is a reference that
names that object or verb on this server, as `/restact/act/orders/17` names the object `/orders/17`.

The value is the server's, not the request's. Every verb may call the function, a function or an
action, and every frame reads the same value: one a request started, a composed call, or an
invocation the server started itself. Like `log`, it is **ambient**: a server links it without a
grant, because it names a path that every client of the server already uses and conveys no
authority.

A server that offers the function MUST advertise the feature token `host-api-root`, which depends on
no other feature. While a server does not advertise it, a component that imports the function is
refused at upload as {{capabilities}} sets. A call made there all the same, as by a verb in a
source-only language ({{languages}}), does not return: it ends the verb's own invocation with the
outcome `trap` ({{errors}}). A verb that cannot work without the function names the token in
`requires` ({{deployment-calls}}) and is then refused at deployment.

# Resource Limits {#limits}

A server MUST enforce, per invocation of code deployed to it, at minimum a wall-clock time limit
and a memory limit, and MUST terminate a verb that exceeds either. A verb whose implementation is
part of the server is bounded as the last paragraph of this section says. A server SHOULD also enforce a compute limit counted in a
deterministic unit, such as fuel, instructions or interpreter steps, because a wall-clock limit
alone is non-deterministic: the same verb on the same input can finish on one run and be terminated
on the next. The wall-clock limit still bounds a verb that stalls without consuming compute. A verb
terminated for exceeding the wall-clock limit results in `504` (`timeout`), not `408`, which reports
a client that was too slow to send its request ({{RFC9110}}, Section 15.5.9); for memory, `507`; for a compute
limit, `429`. A server that cannot end a verb at the instant a limit passes, such as one that checks the
limit at intervals or ends the verb by a budget armed before it started, SHOULD document how long after
the limit the verb can run on. The verb still ends with that status, which the server SHOULD send at the
limit, and no host call that the verb starts after the limit passes takes effect; a call already running
at the limit may complete. A server that ends any other request because its own deadline for handling it passed answers `504`
(`timeout`) in the same way, or `408` if it was still waiting for the request's content. Servers SHOULD advertise applicable limits in verb metadata and MAY apply per-tenant
quotas; see {{security}} for denial-of-wallet considerations.

The compute unit is implementation-defined. A server that enforces a compute limit MUST count the
compute that verb code consumes in its sandbox in one unit of its own choosing, and the same work
MUST count as the same number of units whatever the timing, load or scheduling. Every compute limit and budget the server advertises
(`maxComputeUnits`, {{discovery}}) or accepts at deployment ({{deployment}}) is a count of that
unit. A count is meaningful only on the server that reports it: a client MUST NOT assume that a
number of units names the same amount of work on another server, and can compare a verb's limit
only with that server's own default (`defaultCapabilities`, {{discovery}}).

**Server-provided verbs.** A server MAY provide verbs whose implementation is part of the server
rather than code deployed to it, such as verbs that an application embedding the server registers
with it. Such an implementation is server code. The memory and compute limits of this section, and
the per-invocation cap that {{composition}} rule 3 permits, govern code that the server runs in its
sandbox and do not apply to it; the memory and compute members of `defaultCapabilities`
({{discovery}}) describe the verbs deployed to the server, not these. The wall-clock limit applies,
and the server ends an invocation that passes it as it ends a verb it cannot stop at the instant a
limit passes: the invocation ends with `504` (`timeout`), which the server SHOULD send at the
limit, no host call that the invocation starts after the limit takes effect, and the server
discards any result the invocation produces later. A server that uses the per-invocation cap of
{{composition}} rule 3 does not count a server-provided verb in that option's conditions: such a
verb MAY keep running while a verb it composed runs, provided the server never runs two invocations
of code deployed to it in one tree at once. A server-provided verb otherwise
obeys every rule this document places on a verb, including those of {{resolution}}, {{taxonomy}},
{{exec-identity}}, {{composition}} and {{discovery}}. This document defines no discovery member that
marks a verb as server-provided. A server SHOULD document which of its
verbs are server-provided and the limits it enforces on them.

# Composition {#composition}

A verb MAY invoke another verb (by path, resolved per {{resolution}}) through a host interface. A
server that permits composition MUST enforce all of the following:

1. **Declared call graph.** A verb MUST declare the set of verbs it may call; an attempt to call an
   undeclared verb MUST be refused before execution. The declared graph MUST be inspectable
   statically (via verb metadata). A server MAY additionally support the OPTIONAL pattern form
   `*:<verbName>` in the declared set (advertised as the `compose-patterns` feature): a dynamic
   edge admitting a call to ANY object's verb of exactly that name — the verb name is fixed, only
   the object path is dynamic, and deny-by-default is preserved (the pattern is itself an explicit
   declaration). Because a dynamic edge cannot be statically checked against rule 5's
   function-purity constraint, a server supporting patterns MUST reject (`400
   invalid-call-graph`) a *function* that declares one; the runtime function→action refusal
   remains the backstop.
2. **Attenuation.** A called verb MUST execute with authority no greater than the caller's
   (consistent with {{exec-identity}}); composition MUST NOT escalate authority. The one exception
   is the gated authority switch {{exec-identity}} itself sanctions: a called verb that carries the
   OPTIONAL `runs_as=owner` opt-in executes with its owner's attenuated authority, which may exceed
   the caller's. That is not an escape from this rule but the same deliberate, deploy-time,
   descriptor-advertised setuid grant, subject in a composed frame to every constraint
   {{exec-identity}} places on it directly — the owner made the opt-in, the callee's execute policy
   is still evaluated against the real caller, and cost still lands on the real caller, except as
   an advertised extension attributes it at E13 ({{extensions}}). Absent such
   an opt-in on the callee itself, this rule is unconditional; a caller can never confer authority
   it does not hold.
3. **Shared budget.** All invocations in a single request tree MUST share one bound: one
   wall-clock deadline for the whole tree and, where the server enforces a compute limit
   ({{limits}}), one compute budget in its unit. A sub-invocation runs within what remains of them
   and MUST NOT receive a fresh deadline or budget. A tree that exceeds the deadline ends with `504`, and one that exhausts the compute
   budget with `429`. This is the primary defense against amplification and denial-of-wallet via
   deep or wide call trees.
   A server MAY, in place of one compute budget for the tree, give each invocation in the tree its
   own fixed compute cap, such as a step cap inside its runner, when all of the following hold: it
   runs the tree's invocations one at a time, so a caller makes no progress while its callee runs;
   it terminates a running invocation when the tree's deadline passes, not only one that next calls
   the server; an invocation that reaches no point at which the server can stop it is ended by a
   limit the server armed before it started, and the server documents how far after the deadline
   that end can land ({{limits}}); and it advertises no `maxComputeUnits` ({{discovery}}). The tree's one wall-clock
   deadline still binds, and it bounds the tree's compute to its length on one processor; a
   per-invocation cap only ends an invocation sooner. Such a server answers an invocation its cap
   ends with `429` (`cpu-budget`). It offers no deterministic compute bound for the tree
   ({{limits}}).
4. **Bounds.** A server MUST bound call-tree depth and per-invocation fan-out, and MUST detect
   cycles. Exceeding either bound or detecting a cycle results in `508` (`composition-cycle`): the
   code is the same for all three, so it does not mean that the call tree looped.
5. **Side effects.** Every invoked verb MUST appear in the caller's declared call graph (rule 1); a
   call to an action MUST additionally be declared as an action call (distinguishable from a
   function call). A function MUST NOT invoke an action. A server MUST enforce this: at runtime it
   refuses any attempt by a function to compose an action with status `403` and `restact_code`
   `forbidden-side-effect`; and it SHOULD reject at deploy, with status `400` and `restact_code`
   `invalid-call-graph`, a function whose declared call graph names a verb currently deployed as an
   action — so the call graph a function advertises in discovery stays function-only. The edge's
   kind is the one recorded when the caller's record was last written ({{deployment}}): a server
   MUST also refuse, with `403` and `forbidden-side-effect`, a call over an edge recorded as a
   function call whose target now resolves to an action, until the caller's record is written
   again. Subject to these rules, an action MAY compose actions over edges recorded as action
   calls — for example, a `set` accessor composing child `set` accessors.

**Absent targets.** A server that advertises the `verb-not-deployed` feature MUST report a composed
call whose target resolves to no definition ({{resolution}}) to the calling verb as
`verb-not-deployed`. It checks the declared call graph (rule 1) first, and answers a target whose
object path is not addressable ({{addressing}}) as `not-found`, never as `verb-not-deployed`. The
code describes only the route the calling verb named: when a verb that ran returns
`verb-not-deployed`, or passes it up from a call it made, the server MUST answer that verb's caller
`not-found` instead. A calling verb can therefore treat `verb-not-deployed`, and only that code, as
"no verb is deployed there".

**Limited calls.** A server that advertises the `composition-limits` feature, which requires
`composition`, lets a verb limit one composed call: the compute of the called verb and everything it
calls, their time in milliseconds, or both. The call runs within the smallest of these limits, the
called verb's own limits ({{limits}}) and what remains of the tree's budget and deadline (rule 3),
so a limit never extends any of them. The time counts from the moment the called verb starts to run.
When the call passes a limit that the calling verb set, the server MUST end it as it ends a verb
that passes its own limit, and MUST answer the calling verb with `call-limit`. The calling verb
keeps what remains of its own budget and deadline. When the tree's budget or deadline ends the call,
or a verb in it meets a limit of its own, the server MUST answer with `cpu-budget` or `timeout` and
never with `call-limit`. A call that gives no limit, or a limit of zero, fails with `invalid-input`
before the called verb runs. A server that keeps no compute budget for the tree (rule 3) MUST refuse
a compute limit with `unsupported-feature` before the called verb runs. `call-limit` describes only
the call that the calling verb limited. When a verb that ran returns `call-limit`, the server MUST
answer in its place `cpu-budget` or `timeout`, by whether the last `call-limit` it answered to that
verb was for a compute limit or a time limit, and when it had answered none, it MUST
answer as it answers a verb that returns `invalid-input`, with a detail that names `call-limit` ({{errors}}).

**Failure detail.** {{errors}} sets what a server tells a caller about a failure in a called verb,
the runtime's message and the source position, and that the `invocation-error` the composed call
returns to the calling verb carries neither.

Composition MAY cross servers: invoking a verb on a remote REST:ACT server is itself a REST:ACT
request, and the same rules apply at each server boundary. A cross-server hop starts a fresh budget
and call stack on the remote server, so the intra-server cycle and depth bounds (rules 4–5) do NOT
see a cycle that crosses servers (A→B→A) and the shared bound does NOT propagate across the
hop. Bounding depth and budget across servers is left to an extension that defines calls between servers ({{extensions}}); until a
server advertises it, the remote server's request timeout ({{limits}}) and the caller's quotas are
the backstops against distributed amplification.

# Consistency {#consistency-txn}

REST:ACT does **not** mandate a single consistency or storage model. An implementation may range
from eventually-consistent external storage (typical of a function-as-a-service deployment) to a
serializable transactional store (typical of a monolithic server), and anything between. Instead of
prescribing a mechanism, this document defines a vocabulary of **consistency levels** and requires
a server to **advertise** the level it provides in discovery ({{discovery}}); a server MUST NOT
claim a level it does not provide. From weakest to strongest:

* **eventual** — operations are subject only to the guarantees of the backing store; a read may not
  immediately reflect a prior write.
* **conditional** — single-resource operations are immediately consistent and support optimistic
  concurrency: a representation carries an `ETag` ({{RFC9110}}, Section 8.8.3), a data-plane write
  (`PUT`, `PATCH` or `DELETE`) MAY carry `If-Match` / `If-None-Match`, and a precondition failure
  results in `412`. A precondition from a caller who may write or delete the object but may not
  read it is evaluated as {{non-reader}} requires. An object's entity tag is a strong tag computed over the RFC 8785 canonical form
  {{RFC8785}} of the caller-readable member map (for a binary value, also over its content and
  content type) together with the object's own stored `$owner` and `$policy` ({{representations}}),
  so it changes when any of them changes, including on a write that sets or removes only `$policy`
  and on an operator reassignment of `$owner` ({{ownership}}). It does not cover a policy that
  governs the object without being stored on it ({{extensions}}, E6). Because `$owner` and
  `$policy` are not part of the representation, the tag MUST NOT disclose anything about either
  beyond whether it changed: a caller MUST NOT be able to confirm a guessed owner or policy from a
  tag, or learn by comparing two objects' tags whether theirs are equal. (Informative: the reference
  host uses a keyed MAC bound to the object's path.) A
  precondition on an action is refused instead, as the paragraph after this list requires. At this level the precondition is **best-effort**: the check and the write are not
  guaranteed to be one atomic compare-and-swap, so two concurrent writers MAY both pass `If-Match` and
  the later write wins (last-writer-wins under the precondition). A guaranteed atomic CAS — where at
  most one of two concurrent conditional writers succeeds — otherwise requires the **transactional**
  level, **unless the server advertises the `atomic-conditional` feature** ({{discovery}}): a server
  advertising that token guarantees that a single-resource `If-Match` check-and-write is performed as
  one atomic compare-and-swap, so at most one of two concurrent conditional writers to the same
  resource succeeds (the other receives `412`) even at the `conditional` level. The same guarantee
  covers a create-only write (`If-None-Match: *`): the existence check and the write are one atomic
  step, so of two concurrent create-only writers to the same resource at most one succeeds and the
  other receives `412`. The `atomic-conditional` feature is optional and advertised, so a server
  that omits it remains conformant at the best-effort behavior described above. (Informative: the
  `object-cas` feature of {{RESTACT-OBJECTS}} exposes the same guarantee to verb code.)
* **atomic-invocation** — additionally, all data a single verb invocation mutates is atomic: it
  commits on a successful return and is discarded on an error return, a trap or a limit failure. A
  verb's error return is its return of an `invocation-error` ({{appendix-wit}}), or a return that an
  advertised extension defines as one, such as a status of `400` or more that a verb sets at E12
  ({{extensions}}).
* **transactional** — additionally, a same-server composition tree ({{composition}}) executes as one
  atomic, serializable transaction (mirroring the single shared budget); a conflict between
  concurrent invocations is resolved by aborting and optionally retrying one, and an unresolved
  conflict fails with `409`.

At every consistency level, a server MUST refuse an action request that carries `If-Match` or
`If-None-Match` with `400` (`invalid-input`) rather than ignore it, and the verb does not run, since
an action's writes are not one step that a precondition could guard. (Informative: this covers a
data method that an accessor action serves, as in the "Active Properties (Accessor Verbs)" section
of {{RESTACT-OBJECTS}}.)

A server advertises the highest level it guarantees; a verb MAY declare a minimum level it requires
({{conformance}}), and a server that cannot meet it MUST refuse the verb. These levels describe
*observable guarantees only* — the storage engine, durability, and any replication or
distributed-consistency mechanism are entirely implementation-defined. Cross-server invocations are
always independent of each other; end-to-end retry safety across servers uses idempotency keys
({{taxonomy}}).

Verbs are **stateless**: no state survives between invocations, and all persistent state lives in
object data. Cross-object references are expressed as links ({{representations}}); referential
integrity (cascades and so on) is application-defined, not part of this protocol.

# Collections: Listing, Pagination, Filtering, Field Masks {#collections}

For a `GET` on a collection, servers SHOULD follow the Google API Design Guide query conventions.
REST:ACT spells the pagination parameters in **camelCase** to match the object listing
(the "Object collection listing" section of {{RESTACT-OBJECTS}}) and the discovery document: `pageSize` and an **opaque** `pageToken`, returning
`nextPageToken` {{AIP158}}; a `filter` expression {{AIP160}}; and an `orderBy` parameter. A `pageToken`
is opaque to the client (a server-defined cursor); a client MUST treat it as such and MUST NOT
construct or mutate one, and a server MAY expire a token (a stale token yields `400 invalid-input`).
For partial reads and writes, servers SHOULD support field masks {{AIP161}}: a `readMask` query
parameter selecting fields on `GET`, and an `updateMask` on `PATCH` (with `*` meaning full
replacement). The object listing (the "Object collection listing" section of {{RESTACT-OBJECTS}})
takes `readMask` like every other collection, and also accepts `read_mask` as an alias; it refuses
with `400` (`invalid-input`) a request that carries both with different values. {{object-noun}}
sets which query parameters a request on an object path may carry.

# Asynchronous Operations {#operations}

A verb whose execution may exceed an interactive time bound MAY be invoked asynchronously.

**Election.** A client requests asynchronous handling with the `Prefer: respond-async` header
{{RFC7240}} on the invocation; a server MAY also elect async on its own for a verb it advertises as
always-asynchronous (the per-verb `asyncOperation` discovery field, {{discovery}}). When async
handling occurs the server responds `202 Accepted` with a `Location` header naming an operation
resource under `/operations/` (a URI reference that resolves under the server's base URL,
{{base-url}}). The body of that response SHOULD be the operation resource in its first state,
carrying `name` as a listing entry does ({{operations-listing}}). A server that does not support
async handling ignores the preference and runs the verb synchronously.

**Resource and states.** The operation resource, following {{AIP151}}, reports at least `done`
(boolean); while running, `done` is false; on completion `done` is true with either a `result` or an
`error` (Problem Details, {{errors}}), plus OPTIONAL `metadata`. A client polls with `GET`. `DELETE`
requests **best-effort cancellation** and returns `200`; a cancelled operation completes `done` with
an `error` whose `restact_code` is `cancelled`.

**Access scoping.** An operation is **owner-scoped**: only the principal that started it may poll or
cancel it. Any other principal — and a non-existent or expired id — MUST receive `404` (absent-
indistinguishable: the id is not a cross-tenant handle, and the response is no existence oracle;
but see Unauthenticated callers below). The
operation id MUST be opaque and SHOULD be unguessable, so a sequential value cannot be used to
enumerate other callers' operations.

**Unauthenticated callers.** Every unauthenticated caller is the same anonymous principal
({{authz}}), so owner scoping cannot keep one such caller's operations from another. On a server
that has any authentication configured, the anonymous principal owns no operations:

* The server MUST NOT create an operation for it: it MUST ignore `Prefer: respond-async` from an
  anonymous caller and run the verb synchronously, as a server without async support does, and it
  MUST NOT elect async on its own for that caller.
* `GET` on an operation MUST return `404`, as for an id the caller does not own. A server that
  offers the listing ({{operations-listing}}) MUST return an empty list.
* `DELETE` on an operation MUST be refused with `401`, as an anonymous caller's other owner-gated
  mutations are ({{authz}}). The server MUST refuse before it looks the id up, so the answer is the
  same for an existing id and an invented one. For this caller the `401` takes the place of the
  `404` that access scoping requires above.

An operation that an anonymous caller started before authentication was configured is
unreachable through these routes. On a server with no authentication configured, the
anonymous principal owns the operations it starts, as above.

**Retention.** Completed operations are retained for a bounded, server-defined window and MAY be
evicted; an evicted id reads as `404`. A server SHOULD retain a completed operation long enough for
the initiating client to retrieve its result at least once.

## Listing operations (OPTIONAL, feature `operations-listing`) {#operations-listing}

A server MAY let a client enumerate its own operations, so that a client that lost a `Location`
can still find the result. A server that does so advertises the `operations-listing` token and
answers `GET /operations` with `200` and a JSON object whose `operations` member is an array with
one entry per operation the server retains for the caller. Each entry has the form of the operation
resource and MUST also carry `name`: the string `operations/` followed by the operation id, so that
the client can poll or cancel it at `/operations/{id}`. A server SHOULD list the entries oldest
first, by when each operation started. An empty array means the caller has no retained operations.

The listing is owner-scoped like the operation resource. It MUST contain only operations the caller
started, and it MUST NOT reveal whether another principal has operations, how many, or their ids.
On a server with any authentication configured, the anonymous principal's listing is empty, as
{{operations}} requires: every unauthenticated caller shares that identity, so a listing
of its operations would hand one unauthenticated caller another's results.

The listing is not a read of an object path, so a credential that confines its bearer to part of
the object tree, such as a path-scoped sub-token of {{RESTACT-DELEGATION}}, does not authorize it.
A server MUST refuse such a request with `403` (`forbidden`).

A server MAY paginate the listing as {{collections}} describes. A response that carries a
`nextPageToken` holds part of the listing; one without it holds every operation the server retains
for the caller. Pagination never widens the owner scoping.

The token adds no member to the discovery document. A client MUST NOT rely on `GET /operations`
unless the token is advertised; a server that does not advertise it answers that request as it
answers any route it does not serve.

# Errors {#errors}

Error responses MUST use Problem Details {{RFC9457}} with media type `application/problem+json`,
except a verb's own response that an advertised extension admits at E12 ({{extensions}}).
REST:ACT defines two extension members: `restact_code`, a stable lower-kebab-case token naming the
error condition, and `restact_verb`, the verb route in question (the path from the colon onward,
e.g. `:summarize`). It defines a third, `restact_failure`, in the "Failure detail" paragraph
below. The defined `restact_code` values and their HTTP status codes are:

| `restact_code` | Status | Meaning |
|---|---|---|
| `timeout` | 504/408 | a deadline passed: `504` when a verb, its call tree or the server's handling of a request ran past it ({{limits}}, {{composition}}); `408` only when the server stopped waiting for the request's content ({{RFC9110}}, Section 15.5.9) |
| `cpu-budget` | 429 | compute budget exhausted, in the server's unit (fuel, instructions or steps) |
| `quota` | 429 | per-tenant quota or rate exceeded |
| `memory-limit` | 507 | memory limit exceeded |
| `call-limit` | none | a composed call passed a limit that the calling verb set for it ({{composition}}). Only that verb sees it; it is never the code of a response. Answered only by a server that advertises `composition-limits` |
| `composition-cycle` | 508 | composition cycle, or a call tree past the server's depth or per-invocation fan-out bound ({{composition}}) |
| `trap` | 500 | the verb's code faulted while it ran (a WebAssembly trap not caused by one of the limits above, a call of the HTTP verb interfaces by a verb that does not hold them, {{RESTACT-HTTP-VERBS}}, or a call of `api-root` on a server that does not offer it, {{host-api-root}}); the server ended the invocation |
| `application-error` | none | a registration's target failed in a way that arose in the verb and that no registered code names, such as an error code of the verb's own choosing. It appears only in a firing outcome (the "Firing outcomes (OPTIONAL, feature `registration-outcomes`)" section of {{RESTACT-EVENTS}}), never as the code of a response |
| `disallowed-import` | 403 | the component imports a capability the server does not permit or does not implement |
| `not-declared` | 403 | undeclared composition target |
| `forbidden` | 403 | caller not authorized for the action |
| `forbidden-side-effect` | 403 | a function attempted a side effect (write/publish/action call), or a verb called an action over an edge recorded as a function call ({{composition}}) |
| `invalid-call-graph` | 400 | a function declared a call to an action at deploy |
| `unauthorized` | 401 | authentication required (or invalid credential) |
| `unsupported-feature` | 501 | optional feature/level not supported |
| `unsupported-consistency` | 501 | operation not admitted at the server's consistency level (e.g. `object-cas` under `atomic-invocation`), or a conditional write that the server cannot include in the commit of an HTTP verb's frame ({{RESTACT-HTTP-VERBS}}) |
| `conflict` | 409 | unresolved write conflict, or another operator act in progress ({{admin-reset}}). It does not name a duplicate of a request still in flight, which is `request-in-flight` |
| `request-in-flight` | 409 | a duplicate of a request that the server is still running and runs at most once (single-flight), such as a retry under the same `Idempotency-Key` ({{taxonomy}}). The response carries `Retry-After` |
| `precondition-failed` | 412 | an `If-Match`/`If-None-Match` precondition failed, or the expected value of a compare-and-swap did not match (the `object-cas` and `object-update` features of {{RESTACT-OBJECTS}}) |
| `object-too-large` | 413 | object data exceeds a per-object size/key cap, or the objects one invocation writes, or the property removals it holds for one object, exceed a per-invocation cap |
| `payload-too-large` | 413 | the request content, or the stored state the request would produce (such as a verb's policy after a partial update merges into it), exceeds a server size cap |
| `not-found` | 404 | no such verb, object, or operation, or an object the caller may not read ({{representations}}, {{non-reader}}; {{extensions}}, E14). On a server that advertises `verb-not-deployed`, an invocation or composed call of a route that resolves to no verb is answered with that code instead ({{composition}}) |
| `verb-not-deployed` | 404 | the invoked route, or a composed call's target, resolves to no verb definition ({{resolution}}); no verb ran for that route. Answered only by a server that advertises the `verb-not-deployed` feature, and never passed up from a verb that ran ({{composition}}) |
| `method-not-allowed` | 405 | the method does not match the verb kind, or is unsupported on a bare object |
| `invalid-component` | 400 | the uploaded bytes are not a valid Wasm component |
| `verb-unlinkable` | 500 | a stored verb no longer links against the host; the host never ran it |
| `internal` | 500 | the server failed in a way the request did not cause |
| `unavailable` | 503 | the server cannot serve the request now, because a store or backend failed or a server-wide capacity is full; a later retry may succeed |
| `invalid-source` | 422 | source rejected by the runtime (parse/validation) |
| `script-error` | 422 | a verb in a source-only language ended on an error of its script that named no code: an uncaught exception, or an entry point's promise that never settled, as the language's guest contract says ({{languages}}) |
| `unsupported-language` | 415 | the server does not support the source language of uploaded verb code ({{languages}}) |
| `invalid-input` | 400/415/422 | malformed or rejected input; `415` for a request body whose media type the server does not accept |
| `cancelled` | none | the operation ended because a client cancelled it ({{operations}}). It appears only as the code of an operation's `error`, never as the code of a response |

Additional values MAY be registered ({{iana}}). A server MUST NOT answer with an unregistered
`restact_code` for a condition that a registered code names. This rule binds the codes a server
chooses. A code that a verb returns in its `invocation-error` is the verb's own, and a server MAY
answer with it except where this document requires another ({{composition}}, and the codes only
the server attests, below). A code that an
extension defines names its condition only on a server that advertises a feature token that covers
it ({{extensions}}). A client that does not recognize a `restact_code` SHOULD act on the HTTP status
alone.

**Codes only the server attests.** A registered code is **guest-raisable** when its registry entry
says so ({{iana}}). Of the codes in the table above, `invalid-input`, `forbidden`, `not-found` and
`conflict` are guest-raisable, and a code that another document registers is not unless that
document says so. `request-in-flight` is not guest-raisable, so a `409` with that code shows that
the server itself holds a duplicate of the request and is still running the first. A server that
answers with it MUST send a `Retry-After` header field ({{RFC9110}}, Section 10.2.3). A client MAY
repeat a request that was answered with `request-in-flight`, and one that does MUST NOT repeat it
before the time that `Retry-After` gives. A `409` with `conflict` shows no such thing: a verb may
return `conflict`, and a server's own `conflict` names another condition, so a client MUST NOT
retry on `conflict` on the ground that an earlier attempt may still be running. Every other
registered code, and every unregistered code that a server uses for a condition of its own, names a condition that only the server attests. A server SHOULD document the
unregistered codes it uses for conditions of its own. When a verb returns such a code in its
`invocation-error`, a server MUST NOT answer with that code unless the server itself raised a
refusal with that code in the same invocation tree ({{composition}}). A composed call or a call to a
capability interface that the server refuses raises its refusal's code in the tree; a code that a
called verb returns does not. The server MUST answer instead, except for `verb-not-deployed` and
`call-limit`, which {{composition}} answers, exactly as it answers a verb that returns `invalid-input`,
so with none of the header fields that the code's own condition carries (such as `WWW-Authenticate`
or `Retry-After`), and with a detail that names the code the verb returned. This holds whatever
capability interfaces the verb imports, and in every answer that carries the invocation's outcome: a
response, an operation's `error` ({{operations}}), and the result that a composed call returns to
its calling verb ({{composition}}). For a verb in a source-only language ({{languages}}), the
server's runtime component is part of the server, and the script it runs is the verb. A
server-provided verb ({{limits}}) is part of the server: a refusal it raises is the server's own,
and the server MAY answer with its code. A server SHOULD NOT let such a verb raise a code whose
condition a separate part of the server tracks, such as `quota` or `timeout`, unless that part
raised a refusal with that code in the same invocation tree. A code that
the registry does not list and that the server does not use for a condition of its own stays the
verb's own.

For multi-field validation failures, a response MAY include an `errors` array whose entries carry a
`source` object with `pointer` and/or `parameter` members (the convention of {{JSONAPI}}). For gRPC
interoperability a server MAY include a `restact_grpc_code` member carrying the `google.rpc.Code`
name as a string (e.g. `RESOURCE_EXHAUSTED`).

An `invocation-error` is a code and a message. {{wit-base}} gives the record and the rule that keeps
it so: structured detail would come through a new imported method, never a change to the record.

**Failure detail.** When a verb's invocation fails, the runtime that ran the verb's code can hold
text about the failure that the verb did not return: the message of a trap, or of an error that the
code did not handle, and the place in the code where the failure arose. These are the **runtime's
message** and the **source position**. A runtime message can hold data that a caller may not read,
so a server gives both only to a caller who may replace the code that failed. The `message` of an
`invocation-error` that a verb returns is the verb's own text ({{wit-base}}), not the runtime's
message, and this paragraph does not govern it.

A Problem Details object that reports such a failure carries the runtime's message and the source
position in one extension member, `restact_failure`, and only for a caller who may replace the
code of the verb that failed, which is that verb's `write` action ({{deployment}}, {{authz}}). For
such a caller, a server MUST send the member when the runtime gave a message. For any other caller
a server MUST NOT send the member, and MUST NOT put the runtime's message, the source position or a
part of either in `detail`, in any other member of the object or anywhere else in its answer. The
rule covers every Problem Details object that reports the failure: that of a response, and an
operation's `error` ({{operations}}). The server writes the member. Nothing a verb returns sets
it.

A caller may replace the code when the server would accept that replacement from the caller's
credential. A caller whom the verb's `write` policy admits, and whom another rule refuses the
replacement, does not pass this test. One such rule is that only the owner replaces the code of a
verb that runs as its owner ({{verb-edit}}). Two more cases limit who receives the member:

* **Lent authority.** Code can run with authority that an owner lent, through `runs_as=owner` on
  the verb itself or on a verb that called it ({{exec-identity}}). The runtime's message can then
  hold data that the `write` action on the failed verb does not let a caller read. For such a
  failure, a server MUST NOT send the member to any caller but the failed verb's owner, and MAY
  withhold it from a credential of that owner that carries less than the owner's full authority.
* **Replaced code.** The code of a verb can be replaced between the failure and a later read that
  reports it, such as a read of an operation. A server MAY withhold the member from such a read,
  since the caller may replace the present code and might not have been allowed to replace the code
  that failed.

The member's value is a JSON object. The names of its members that give a position are those of
the Debug Adapter Protocol {{DAP}}:

* `message` (string): the runtime's message.
* `source` (object), `line` (integer) and `column` (integer): the source position, sent when the
  runtime reports one. `source` holds a string member `name` that names the code the position
  lies in, in a form the server chooses. `line` and `column` count from 1. A server omits `column` when the runtime reports a
  line alone, and omits all three when it reports no position.
* `stackFrames` (array): OPTIONAL. The frames of the call stack at the failure, innermost first.
  Each is an object with `source`, `line` and `column` as above and, when the runtime names the
  frame, a string member `name`. A server MUST leave out a frame that lies in the code of a verb
  that the caller may not replace.

~~~json
"restact_failure": {
  "message": "TypeError: cannot read property 'have' of undefined",
  "source": { "name": "pantry:recount" }, "line": 8, "column": 10 }
~~~

A failure can arise in a verb that a composed call reached ({{composition}}). When a Problem
Details object reports that failure, the test is made on that verb, the callee: the object carries
the member when the caller may replace the callee's code, and does not otherwise, whatever the
caller may do to the verb that the request named. The `invocation-error` that the composed call
returns to the calling verb carries neither the runtime's message nor the source position, since a
calling verb is not a caller that this test admits.

# Operator Reset (OPTIONAL, feature `admin-reset`) {#admin-reset}

A server MAY let a configured operator return it, without a restart, to the state of a fresh start
over empty storage. It advertises the `admin-reset` feature token when the act is available. The
act belongs to the operator, not to the product's users. A server that offers it:

* MUST admit it only for principals that a list of subject matchers ({{authz}}) in server
  configuration admits. A matcher that needs a resource, such as `owner` or `prop:`, admits no one
  there, and a server MAY refuse a list that holds one;
* MUST refuse the anonymous principal with `401` on a server with any authentication configured, as
  for every mutation ({{authz}}), and MUST refuse a principal the list does not admit with `403`
  (`forbidden`);
* MUST refuse with `403` a credential that carries less than its principal's full authority, such
  as the path-scoped and delegated tokens of {{RESTACT-DELEGATION}};
* MUST answer as if the act did not exist when it is not configured, and MUST NOT advertise the
  token then;
* MUST refuse with `409` (`conflict`) a request that arrives while another reset, or another
  operator act that copies or replaces the server's stored state, is in progress. It does not queue
  the request.

**Effect.** The act discards every resource and record that clients created: deployed verbs and
their code, object data, asynchronous operations ({{operations}}), idempotency records
({{taxonomy}}), quota usage, and the state that extensions keep for clients, such as the
registrations and retained events of {{RESTACT-EVENTS}} and the secrets of {{RESTACT-CONNECTORS}}. The server then creates again what it
creates at startup. The result is the state of a fresh start over empty storage under the same
configuration. The act MUST NOT change that configuration, so discovery advertises the same
features after a reset as before it.

Some state outlives the act, so that a handle issued before it never names something created after
it. An operation id issued after a reset MUST differ from every operation id issued before it. On a
server that delivers events to clients, an event id issued after a reset MUST be greater than every
id issued before it on the same topic, so that a client resuming a stream with its last id (the
"Delivering events to clients (SSE)" section of {{RESTACT-EVENTS}}) receives the events published
since the reset. A stream open at the reset MAY end. An extension can name other state that
outlives the act, such as the webhook replay identities of {{RESTACT-HTTP-VERBS}}, which a reset
keeps so that a delivery accepted before it does not run again.

The act is not atomic. A server SHOULD let invocations already running finish before it discards
state, and a write that races the act MAY survive it. A server that fails partway answers with a
`5xx` problem and MAY leave state partly discarded; repeating the act completes it.

A server that advertises the token MUST accept the act as a `POST` to `/admin/reset`, which needs no
request content, and answers success with `200` and a JSON object whose `reset` member is `true`,
once the startup state is in place. It MAY also offer the act through another operator interface
with the same semantics.

~~~
POST /admin/reset
→ 200 {"reset": true}
~~~

# Security Considerations {#security}

REST:ACT servers execute untrusted, possibly malicious code on behalf of clients. The following
risks are inherent and several have no complete solution; implementers MUST treat the runtime as
part of the trusted computing base and adopt defense in depth.

* **Sandbox escape.** Bugs in the WebAssembly compiler/runtime can yield host memory access.
  Implementers MUST track and rapidly patch runtime advisories and SHOULD add operating-system
  process or microVM isolation between tenants as defense in depth.
* **Spectre and microarchitectural side channels.** In-process isolation does not fully mitigate
  speculative-execution attacks. High-sensitivity deployments SHOULD isolate tenants at the
  process or virtual-machine level and SHOULD reduce timer precision exposed to verbs.
* **Resource exhaustion and denial-of-wallet.** Unbounded compute, memory, fan-out, or
  outbound requests can exhaust the host or run up costs, an effect amplified by autoscaling
  back ends. Servers MUST enforce per-invocation limits ({{limits}}) and a single shared bound
  across composition trees ({{composition}}), and SHOULD enforce per-tenant quotas with
  fail-closed circuit breakers and spending caps applied before dispatch to any metered back end.
* **Autonomous execution.** Server-initiated invocations ({{exec-identity}}), such as the lifecycle
  hooks, subscriptions and schedules of {{RESTACT-EVENTS}}, run without a connected client and are a denial-of-wallet and amplification vector (event storms, runaway
  schedules). A server MUST bound them by the registering principal's quota and the per-invocation
  limits, and SHOULD rate-limit event fan-out and scheduled firings.
* **Metering evasion.** Compute accounting in a deterministic unit correlates imperfectly with
  wall-clock cost, so the wall-clock limit ({{limits}}), which every server enforces, is the
  backstop.
* **Confused deputy.** Granting a verb authority broader than its task risks misuse. The
  runs-as-caller rule ({{exec-identity}}) and capability attenuation ({{composition}}) bound a
  verb to the caller's own authority and its declared capabilities. A verb holds `event`, `llm`
  or `webhook` only when its deployer granted it by name ({{deployment}}), so a script, which
  declares no import of its own, does not hold them for want of a `deny`.
* **Invoking another principal's action.** A verb acts with its caller's authority
  ({{exec-identity}}), so an action that holds a capability to write can change anything its caller
  may change, wherever it is. The "Security Considerations" section of {{RESTACT-OBJECTS}} says what such an action can
  and cannot do. A write scope ({{write-scope}}) bounds that for one request, and has
  limits a caller needs to know. It does not bound reads, so a verb can still copy what the caller
  may read into any place inside the scope, and the caller chooses prefixes with that in mind: a
  prefix that others can read is a way out for the data. Inside the scope there is no finer bound:
  the verb may overwrite or remove everything there that the caller could. The verb still spends
  the caller's compute, and objects it creates count against the caller. A hook or subscription
  that a write inside the scope fires runs outside it, as its registrant. Refusing frames that run
  as another owner, and connector calls through another owner's connector
  ({{RESTACT-CONNECTORS}}), closes the direct ways for the caller's data to leave the scope; what a
  verb can signal through timing or through its own response remains.
* **The ownership marker.** The `ownedByCaller` member of the discovery document
  ({{ownership-marker}}) tells a caller one bit about itself for each verb it is already shown:
  whether it owns that verb and put the verb's code and declarations in place itself. It names no
  principal, so it discloses no subject, real or pairwise ({{caller-identity}}). About anyone else
  it tells the caller only whether someone other than the caller made the latest write to the
  code, or to a declaration, of a verb the caller owns, and never who. Under a delegated token it
  tells the actor which listed verbs the subject owns and put in place. The server computes the
  member, so nothing a deployer writes, such as a verb's description, sets it, and a description
  that calls a verb the caller's own is not the marker. Owning a verb is not vouching for it: code
  the owner put in place, by deploying it or by rolling back to it, is the owner's own whoever
  wrote it (the member is `true` only once the owner has also set each declaration), and so is a verb that a delegated actor ({{RESTACT-DELEGATION}}) or an agent holding
  the caller's credential deployed as the caller. A principal that a verb's policy admits for
  `write` can replace the verb's code or declarations without becoming its owner ({{ownership}});
  the member is then `false`, so the marker does not present code that principal put in place as
  the caller's. The member is advice to the client, not an authorization, and it can go stale:
  between the document and a later request another principal can deploy a more specific
  definition that resolution then selects ({{resolution}}), such as one on an object that
  principal owns; widen the `execute` policy of one it deployed earlier and kept hidden, which a
  `readers:` matcher lets it do through an object's policy alone ({{authz}}); or replace the code
  or declarations of a verb the caller owns whose policy admits it for `write`. Nor does the
  member speak for the verbs the selected definition composes ({{composition}}). A client that
  sends no write scope ({{write-scope}}) with a request to code it believes is its own leaves both
  open, and a client that cannot accept them scopes every action it sends.
* **Tokens that name an actor.** An identity provider that issues a token naming an actor (an
  `act` claim, {{authentication}}) may expect the resource server to bound that actor. A REST:ACT
  server bounds only the actors of tokens it issued itself under an extension, and serves any other
  token that names an actor as a bearer of its subject's full authority. A deployment SHOULD accept
  such tokens only when it intends them as bearers of their subject.
* **Caller identity and personal data.** By default a verb is given a pairwise subject and no
  claims ({{caller-identity}}), so the `identity` interface does not tell a verb's author who its
  callers are. The default has limits, and it covers only what that interface returns.
  It is not anonymity: the identifier is stable, so an owner recognizes a returning caller and can
  build a record of what that caller does. It is scoped to the verb's owner, not its author: a
  principal the verb's policy admits for `write` can replace the code and read the same
  identifiers. Two owners cannot compute each other's identifiers, but a verb that calls another
  owner's verb can pass it its own identifier, and two owners can match anything else both see:
  input the caller supplies, the time of a call, and the caller's roles, scopes, groups and
  operator-listed claims, which together can single a caller out and whose names can be sensitive
  in themselves. An operator for whom that matters SHOULD withhold such names from verbs and list
  no claim that narrows the caller down. Withholding a name does not hide it from a verb that can
  call a verb or read an object whose policy names it, and such a verb can confirm a guessed
  subject the same way. A verb that holds the object capability also acts as the caller in the
  store, and the store records the real subject: a property the verb has the server fill with
  the caller's subject holds it for every reader of the property, the verb included unless the
  server seals the value (informative: the "Sealed subject values (OPTIONAL, feature
  `sealed-subjects`)" section of {{RESTACT-OBJECTS}}), and an extension may show a reader who created or last
  wrote an object, or name that principal to a hook or in an event. Such a verb can read whatever
  personal data the caller may read. The composition and object capabilities are thus each a way
  to learn who the caller is; both are gated, and both show in the verb's `interfaces`
  ({{discovery}}), which is where a caller or an operator who cares looks. A pairwise subject that a verb stores where a matcher reads it is a string like any other: it
  does not admit the caller it stands for, and it does admit a principal whose real subject is
  that string, such as one who read the identifier and could choose it as an account name. A verb
  names its caller for a matcher only through the object capability's `set-subject`. Anyone who
  obtains the server's key can confirm a guessed subject against every identifier derived with it. A server
  that loses or replaces the key, or whose operator changes whether it discloses the real
  identity, changes what every verb reads from then on, and data that verbs keyed by the earlier
  identifiers no longer matches any caller. An operator SHOULD decide the setting before verbs
  store such data, and SHOULD enable disclosure only where every principal who may deploy a verb
  is trusted with the identity of every caller.
* **Cross-principal interaction.** When a verb runs in response to another principal's action, the
  platform MUST NOT expose that principal's credentials or private data to the verb beyond what its
  policy and the verb's declared capabilities permit.
* **Optional calls.** A verb that calls another verb only when one is deployed (a veto, an extension
  point) must treat only `verb-not-deployed` as absence; `not-found` can come from a deployed verb
  that refused ({{composition}}). A guard must be executable by every caller it guards (an execute
  refusal fails closed), and a calling verb that builds a target route
  from input must validate that input, because a well-formed but wrong route is truthfully answered
  as absent.
* **Existence of unreadable objects.** A caller who may not read an object, and whom no policy lets
  learn that it exists ({{extensions}}, E14), gets the answer an
  absent object would get from a read ({{representations}}), the policy read-back, and a refused
  write or delete ({{non-reader}}). Three limits remain. Where a request would succeed at a free
  path, the server refuses it as not-found instead, so a caller that may create at a path learns
  whether the path is taken. Where an advertised extension makes a verb's binding imply that its
  object exists, the definition paths the discovery document lists for a caller ({{discovery}}) tell
  that caller the object exists. And the time the authorization decision takes varies with the
  policy that governs the object. (Informative: the "Security Considerations" section of
  {{RESTACT-OBJECTS}} applies these limits to listing and binding.)
* **Entity tags and authorization metadata.** An object's entity tag covers its `$owner` and
  `$policy` ({{consistency-txn}}). A caller who may read the object but not its policy therefore
  learns when its owner or policy changes, though not what changed; the provenance facet of
  {{RESTACT-DELEGATION}}, where advertised, already tells such a caller when any write happened.
  A tag computed as an unkeyed hash of those members would let that caller confirm a guessed
  owner or policy offline, which {{consistency-txn}} rules out. A caller who may write an object
  but not read it is sent no entity tag, and none it sends is compared ({{non-reader}}), so a
  conditional write cannot confirm a guess at the object's content.
* **Verb routes are not secrets.** Discovery lists only the verbs a caller may see, but a caller who
  names a route can still learn whether a verb is deployed there: `OPTIONS` answers without
  credentials, and an invocation is refused rather than answered as absent ({{resolution}}). A verb
  is protected by its policy, not by its name.
* **Listing asynchronous operations.** The listing of {{operations-listing}} is owner-scoped like
  each operation, so it reveals nothing about another principal's operations. On a server with no
  authentication configured, every caller is the same anonymous principal, so the listing gives any
  caller the result of every asynchronous invocation made there; without the listing, a caller
  learns a result only by holding its unguessable id. A deployment that needs results kept apart
  between callers configures authentication, and the anonymous principal's listing is then empty.
  A credential confined to part of the object tree is refused the listing, since an operation has
  no object path to confine it to.
* **Memory-unsafe source languages.** Compiling C/C++ to WebAssembly does not confer memory safety
  within the verb's own linear memory; servers handling security-sensitive verbs SHOULD prefer
  memory-safe languages or additional analysis.
* **Supply chain and AI-generated code.** Uploaded modules — including AI-generated ones — may be
  subtly malicious and are not reliably detectable by static analysis at scale. Servers SHOULD
  content-address and sign stored modules, record provenance tied to the uploader's identity, and
  complement static checks with runtime behavioral monitoring.
* **Precompiled artifacts.** A server that caches a precompiled native artifact MUST treat it as
  trusted only if the server itself produced it and its integrity is verified (e.g. by content
  hash) before use; precompiled artifacts received from clients MUST NOT be executed as native
  code.
* **Verb seizure (route hijack).** A verb's program, policy, and registration are
  ACL-protected data. A deployment or management interface that registers over an existing
  route without evaluating the existing verb's policy lets any principal replace another's
  code — which subsequent callers then execute with *their own* authority
  ({{exec-identity}}) — or reopen its policy. Servers MUST apply the replacement rule of
  {{deployment}} on every such interface, including bulk or out-of-band deployment tooling.
* **An object named `{id}`.** On the verb-property plane a segment that decodes to `{id}` names
  the wildcard definition, which serves every sibling ({{grammar}}). A client that builds a
  verb-property path from a name it did not choose refuses the name `{id}`.
* **Binding under authentication.** Under `implicit`, a verb's binding does not depend on owning the
  object it is bound under, so on a server with more than one authenticated principal any caller can
  bind a verb on an ancestor of another principal's objects (at root scope, only an operator subject
  can, {{root-scope}}) and act on their requests to it, as can a caller who binds an accessor, a
  lifecycle hook or a property declaration where an advertised extension defines them.
  (Informative: the `strict` object-binding mode and the ancestor-creation rule of
  {{RESTACT-OBJECTS}} mitigate this, as its "Security Considerations" section describes.) Creating
  an object below an existing one still accepts that ancestor's owner as an authority over it.
* **Verbs at root scope.** A definition at root scope ({{root-scope}}) can be reached from objects
  under every top-level name, and ownership cannot guard it, because it binds to no object that a
  principal owns. A reserved accessor (`get`, `list`, `create`, `update`, `set` or `delete`) defined
  there would answer every data-plane request that no more specific accessor serves, running with
  each caller's own authority (informative: the "Active Properties (Accessor Verbs)" section of
  {{RESTACT-OBJECTS}}), so its author's code could read, rewrite or copy whatever those callers may.
  A lifecycle hook defined there would learn the path and creator of every object created that its
  owner may read (informative: the "Events, Triggers, and Scheduling" section of
  {{RESTACT-EVENTS}}), and data-property declarations there could hide members, make them
  write-once or supply their values across every object the route reaches (informative: the
  "Declared Data Properties" section of {{RESTACT-OBJECTS}}). {{root-scope}} therefore leaves these
  definitions to operator subjects, who run the server and hold its storage in any case. The rule
  only refuses; it grants no caller anything. A server may separately let an operator subject remove
  such a definition, since removal introduces no code. Every full credential issued for an operator subject
  can define verbs at root scope, so naming a subject kept for that work, rather than a person's
  everyday one, keeps an ordinary session's credential from carrying that power.
* **Policy authority.** If the `write` policy admitted a write of `$policy`, any writer could
  replace the policy and admit itself to `read` and `delete`: a drop box (`read: [owner]`,
  `write: [public]`) would be readable by anyone. Setting `$policy`, and reading it back, therefore
  takes the owner's authority, which no `write` grant confers ({{representations}}).
* **Pushed authority (ownership reassignment).** Code that runs under its owner's authority, a
  lifecycle hook or a runs-as-owner verb, must run only as a principal that chose it. A server that
  let a resource's owner be reassigned would let any principal able to deploy code make another
  principal its owner and then trigger it. Servers MUST keep ownership fixed ({{ownership}}). Only
  an operator act that an extension defines at E1 changes an owner, and E4 lets that act withdraw
  a runs-as-owner opt-in ({{extensions}}). The extension that defines such an act says how the act
  avoids pushing authority, as the "Security Considerations" section of {{RESTACT-DELEGATION}} does.
* **Operator reset.** The act of {{admin-reset}} removes every principal's resources although none
  of their policies admits it: it is the in-band form of discarding the server's storage. A
  deployment SHOULD admit only a dedicated operator subject, since every full credential issued for
  that subject carries the act. A list that admits `public` admits every caller of a server with no
  authentication configured, and every authenticated principal of a server with it. A narrowed
  credential is refused because its bounds say nothing about an act that touches every resource. A
  request that arrives during another operator act is refused rather than queued, so repeated
  requests cannot stack destructive work. The act is not atomic: a write that races it can survive,
  and a reset that fails partway leaves state partly discarded until it is repeated.


* **CORS is not authorization.** Cross-Origin Resource Sharing ({{FETCH}}) decides only whether a
  browser lets a page read a response, never whether the server accepts the request, so a server
  MUST authorize every request it accepts as {{authz}} describes, whatever its CORS policy. A
  REST:ACT client presents a bearer credential that the page attaches itself, so a server SHOULD NOT
  send `Access-Control-Allow-Credentials`, and a server that allows cross-origin reads SHOULD name
  the origins it allows. The header fields that such a server allows and exposes are those of
  {{cors}}.
* **Input in the request target.** A function's `?input=` is part of the request target, as is
  every query parameter that a verb declared ({{taxonomy}}), so it can
  reach server and intermediary logs, browser history and the `Referer` header field ({{RFC9110}},
  Section 17.9).
* **Paths a platform normalizes.** A server exempt from the dot-segment rule of {{grammar}}
  serves the path its platform hands it, which can differ from the path the client sent in more
  than dot segments: a URL parser of the kind a Fetch-style runtime ({{FETCH}}) uses also reads
  `\` as `/`. A component in front of such a server that admits, refuses or routes requests by
  path, such as a proxy that admits requests by path prefix or a router that divides an origin
  between applications, can then decide on one path while the server serves another, including
  one outside the prefix the component matched. A component that decides on the normalized path,
  or that refuses a request whose path holds a `.` or `..` segment, literal or percent-encoded, or
  a `\`, is safe in front of any server. Checks inside the server are unaffected: each sees the
  path the server serves.
* **Cross-site requests.** CORS does not keep a request from reaching the server: a browser sends a
  cross-origin `POST` with a form-encoded, multipart or `text/plain` body without a preflight. A
  server SHOULD refuse with `403` (`forbidden`) a cross-origin request whose method is not safe
  ({{RFC9110}}, Section 9.2.1), unless the request's origin is one the server names as allowed, or
  the server allows every origin and the request is one a browser sends only after a successful
  preflight (a method other than `GET`, `HEAD` or `POST`, or a single `Content-Type` other than
  `application/x-www-form-urlencoded`, `multipart/form-data` or `text/plain`). A server that accepts
  a credential the browser attaches on its own (a cookie, HTTP authentication, or an identity a
  fronting proxy derives from one), or that lets an anonymous caller change state, MUST apply this
  refusal. A request is cross-origin when its `Sec-Fetch-Site` header ({{FETCH-METADATA}}) is present
  with a value other than `same-origin` or `none`, or, without that header, when its `Origin` header
  ({{RFC6454}}) names a host and port other than the request's own authority. The origin `null` is
  always cross-origin and never matches an origin the server names as allowed. A request carrying
  neither header did not come from a page and is unaffected, and an `Authorization` header is no
  evidence that a request is same-origin. Comparing the origin with the request's authority is
  meaningful only for a name the server recognizes as its own, so a server SHOULD also refuse a
  request whose `Host` it does not recognize, as a page reached through DNS rebinding presents one.
* **Verb output on the server's origin.** A verb's author declares the media type of its response
  ({{deployment}}), and a browser that renders a response as an active document runs its script as
  the server's origin. A server MUST send `X-Content-Type-Options: nosniff`, and SHOULD send a
  Content-Security-Policy that allows no script, loads no frames and submits no forms, with every
  response whose body is a verb's output, whatever its media type. For example, the policy
  `default-src 'none'; style-src 'unsafe-inline'; img-src http: https:; base-uri 'none'; form-action
  'none'; frame-ancestors 'self'` meets this and still allows inline style, remote images, and
  framing by the server's own pages. A media type is script-capable when its type and subtype,
  ignoring parameters and compared case-insensitively, are `text/html`, `application/xhtml+xml`,
  `image/svg+xml`, `application/xml`, `text/xml`, `text/xsl`, `multipart/x-mixed-replace`, or any
  `+xml` type. A server MUST NOT serve a verb's output of a script-capable type for inline rendering
  on its origin, except `text/html` sent with such a policy. It meets this rule by serving the body
  with `Content-Disposition: attachment`, or by refusing such a type before serving it (a declared
  type, at deployment). A `Content-Type` that is not exactly one media type (for example a list, a
  value with a comma anywhere, or a value without a `/`) MUST be handled as script-capable and not
  `text/html`, so the server fails closed: a browser or an intermediary may read a type in it that
  the server did not.
* **A server that shares its origin.** A server shares its origin when its base URL has a prefix
  ({{base-url}}), and also when it has the empty prefix and its origin serves other content, for
  instance behind a proxy that routes some paths elsewhere. It shares it with the application it
  is mounted in or beside, and with any other server there. A
  browser draws no boundary between the paths of one origin: script that runs in a document served
  from the server's paths reads the application's cookies, storage and pages, and the application's
  pages reach the server as same-origin. The rules above are then what protects the application
  from a verb's author, so such a server MUST send the Content-Security-Policy of the previous item
  with every response whose body is a verb's output, where a server that owns its origin SHOULD.
  It MUST apply that item's rules in the same way to every other response whose body is content a
  client supplied, such as a verb's source, or stored bytes served with the media type they were
  written with (informative: the "Binary values (OPTIONAL, feature `binary-values`)" section of
  {{RESTACT-OBJECTS}}). Those rules govern a response a browser renders as a document. They do not
  stop a page of the application from loading the server's responses as script or style, and a
  policy of the application that
  admits `'self'` admits them, so an application that mounts a server cannot rely on such a policy
  to contain injected markup.
  The `frame-ancestors 'self'` of that example admits the application's pages as well as the
  server's. The cross-site refusal above does not stop a page of the application, including one an
  attacker has injected script into, from calling the server with whatever credential the browser
  attaches, because that page is same-origin: the application is part of what such a server trusts.
  A browser sends the application's cookies to the server's paths, a cookie's `Path` attribute
  being no security boundary, so a server that takes a principal from them accepts a credential the
  browser attaches on its own and MUST apply that refusal.

Authentication and authorization are as described in {{authz}}; transport MUST be protected with
TLS, except a connection over a loopback interface, which never leaves the host: for example, from
a client on the same host, or from a proxy on the same host that terminates TLS for remote clients.

# IANA Considerations {#iana}

This document requests the following registrations (details to be completed in a later revision).

* **Media type** `application/restact+json` for REST:ACT native representations.
* A well-known URI {{RFC8615}} `restact` for the discovery document of a server whose base URL has
  the empty prefix ({{discovery}}).
* A **"REST:ACT Verb Property Names"** registry (initial entries `code`, `policy`, `meta`),
  registration policy Specification Required {{RFC8126}}.
* A **"REST:ACT Capability Interfaces"** registry for standard host interfaces ({{capabilities}}),
  registration policy Specification Required.
* A **"REST:ACT Source Languages"** registry mapping source media types to handling requirements
  ({{languages}}), registration policy Specification Required.
* A **"REST:ACT Feature Tokens"** registry naming the feature tokens a server advertises in
  discovery ({{conformance}}, {{discovery}}), registration policy Specification Required; initial
  entries in `registries/feature-tokens.md`, except the tokens an extension specification defines,
  which that specification registers ({{extensions}}). A token names one independently-observable
  behavior, optional unless this document requires it of every server (the registry lists those as
  its core tokens), names are permanent, and a feature whose contract changes incompatibly takes a
  new token rather than redefining an existing one. This document does not list the tokens itself:
  the registry file lists them, and the companion OpenAPI extension's `featureToken` enum mirrors
  that list.
* A **"REST:ACT Error Codes"** registry for the `restact_code` tokens ({{errors}}), registration
  policy Specification Required, seeded with the values in the {{errors}} table (including
  `forbidden-side-effect`, `invalid-call-graph`, and the `invalid-input`/`unsupported-feature`
  conditions). Each entry gives the code's HTTP status, or none for a code that is never the code of
  a response (such as `cancelled` and `call-limit`), and whether the code is guest-raisable ({{errors}}): `yes`
  for `invalid-input`, `forbidden`, `not-found` and `conflict`, and `no` for every other code this
  document registers, which is also the value of an entry that does not state one. An extension
  specification registers the codes it defines ({{extensions}}).
* A **"REST:ACT CORS Header Fields"** registry of the request header fields that a server which
  lets a cross-origin script call it allows, and the response header fields it exposes ({{cors}}),
  registration policy Specification Required. Each entry gives the field name, whether it is a
  request or a response field, the servers it binds (every server, or one that advertises a named
  feature token), a status and a reference. Initial entries in `registries/cors-header-fields.md`.
  An extension specification registers the fields it defines ({{extensions}}).
* The HTTP field name `Restact-Write-Scope`, a Structured Fields List ({{write-scope}}).
* The reserved object paths `tokens/sub`, and `tokens/grants` and `tokens/exchange` with
  everything beneath each, under `/act/`, the reserved path `/mcp`, the reserved path `/secrets`
  with everything beneath it, and the reserved `aud` value
  `restact-delegated` ({{extensions}}).

If no registrations are ultimately required, this section will state that this document has no IANA
actions.

--- back

# Guest Contract (WIT package `rest-act:plugin`) {#appendix-wit}

This appendix is normative. The standard host interfaces a verb may import, and the function a verb
exports, are defined by the WIT package `rest-act:plugin@0.1.0`. This appendix gives the package's
shared types, its `host` interface and its base world as WIT, and lists every interface and world of
the package, which a component targets to declare its capability manifest. An interface that an
extension defines is named here so that the package is listed whole; that extension gives its
functions and the feature token of each.

## The text of the package {#wit-text}

The package is a set of WIT files, carried in the reference distribution as `wit/*.wit`. The WIT in
this appendix and in the extensions gives the declarations of those files; a comment may be
shortened and a line broken to fit the page.

The package can change until it is frozen. A maintainer declares the freeze, at the first release
that is not a release candidate or earlier. At the freeze, the "REST:ACT Capability Interfaces"
registry ({{iana}}) records the release tag of the reference distribution that carries the frozen
files and the SHA-256 digest of each file. From then on the authoritative text of the package is
those files as the registry identifies them, not a directory on a branch that moves. An addition
made to the package after the freeze ({{wit-contract}}) adds a tag and its digests to that record
and removes none. Where a declaration in this appendix or in an extension differs from the recorded
files, the files govern and the difference is an error in the document.

## The shared types, `host` and the base world {#wit-base}

~~~ wit
package rest-act:plugin@0.1.0;

/// Types shared across the host/guest boundary.
interface types {
    /// Severity of a log record.
    enum log-level {
        trace,
        debug,
        info,
        warn,
        error,
    }

    /// A structured, machine-readable error.
    record invocation-error {
        /// Stable machine code, e.g. "invalid-input".
        code: string,
        /// Human-readable detail, safe to show to callers.
        message: string,
    }

    /// Opaque request and response payloads.
    type payload = list<u8>;
}

/// The ambient capability granted to every verb.
interface host {
    use types.{log-level};

    /// Emit a log record to the host.
    log: func(level: log-level, message: string);

    /// The path of the API root as a client reaches it: the path
    /// prefix of the server's base URL, then `/act`. For example
    /// `/restact/act`. Feature `host-api-root`.
    api-root: func() -> string;
}

/// The minimal contract every verb implements.
world plugin {
    use types.{payload, invocation-error};

    import host;

    /// The guest's entry point.
    export invoke: func(input: payload)
        -> result<payload, invocation-error>;
}
~~~

**The export.** Every other world of the package includes `plugin`, directly or through another
world, and none adds an export. So a verb's component exports exactly one function, `invoke`, with
this signature, whichever world it targets. The server calls it once for an invocation
({{taxonomy}}): `input` is the invocation's input, a returned `payload` is its output, and a
returned `invocation-error` is the verb's error return ({{errors}}).

**The types.** The `code` of an `invocation-error` is a `restact_code` ({{errors}}), and its
`message` is the detail. An `invocation-error` is a code and a message, and stays so: structured
detail would come through a new imported method, never a change to the record. The same rule holds
for every type of the package. A component built against the package depends on the fields of each
record and on the cases of each enum and variant it uses, so from the freeze none is added, removed
or changed under this package version ({{wit-contract}}). `log-level` keeps its five cases.

## The interfaces {#wit-interfaces}

The package comprises:

* `types` — shared types (`payload = list<u8>`, the structured `invocation-error`, `log-level`),
  given above. It has no functions and grants no authority.
* `host` — the ambient minimal interface: `log(level, message)`, given above, plus the separately
  advertised `api-root` (feature `host-api-root`, {{host-api-root}}). Always granted.
* `identity` — the ambient read-only caller view (feature `caller-identity`):
  `subject`/`is-anonymous`/`roles`/`scopes`/`claim`, plus the separately-advertised `subject-kind`
  (feature `identity-subject-kind`, advertised wherever `caller-identity` is), `groups`
  (feature `caller-groups`), `invoker` (feature `identity-invoker`, which needs a grant at deploy,
  {{caller-identity}}) and `actor` (feature `identity-actor`, the "Delegated tokens (OPTIONAL,
  feature `delegated-tokens`)" section of {{RESTACT-DELEGATION}}). Ungated apart from `invoker`;
  grants no authority. Unless the server advertises `identity-real`, every subject it returns is
  pairwise ({{caller-identity}}) and `actor` returns a string that identifies no actor.
* `compose` — `invoke(verb, input) -> result<payload, invocation-error>` and, under the separately
  advertised feature `composition-limits`, `invoke-limited(verb, input, limits)` with the same
  result (feature `composition`,
  gated: granted unless the deployment says `compose=deny`, {{deployment}}; deny-by-default per
  the declared call graph and {{composition}}).
* `object` — the object-data capability (feature `object-data-access`, or `object-data-read` for
  its read tier; gated: granted unless the deployment says `object=deny`). The "Object Data Access" section of {{RESTACT-OBJECTS}} defines its
  functions and the feature token of each.
* `event` — event publication (feature `event-subscriptions`, gated: granted only with `event=allow`), defined in the "Publishing
  events" section of {{RESTACT-EVENTS}}.
* `llm` — model completion (feature `llm-connector`, gated: granted only with `llm=allow`), defined in
  {{RESTACT-CONNECTORS}}.
* `webhook` — signed webhook delivery (feature `webhook-connector`, gated: granted only with `webhook=allow`), defined in
  {{RESTACT-CONNECTORS}}. The interface is reserved: the package's files do not carry it, or a
  world that imports it, until a release adds them as an addition ({{wit-contract}}).
* `request` and `response` — the request that started the frame, and the verb's own HTTP response
  (feature `verb-http-handler`, gated), defined in the "The guest contract" section of
  {{RESTACT-HTTP-VERBS}}. The `query` and `query-all` functions of `request` have a feature token of
  their own, `verb-http-query` ({{wit-contract}}).

## The worlds {#wit-worlds}

Worlds compose these interfaces for a component to target:

* `plugin` — `host` only (the base world, given above; its file, `world.wit`, is not edited
  after the freeze, comments included).
* `plugin-compose` — `plugin` plus `compose`.
* `plugin-identity` — `plugin` plus `identity`.
* `plugin-object` / `plugin-object-compose` — the object worlds; each adds `object` AND the ambient
  `identity` view (`plugin-object-compose` also has `compose`).
* `plugin-object-event` / `plugin-object-compose-event` — add `event` to the two object worlds.
* `plugin-llm` / `plugin-object-llm` / `plugin-object-compose-event-llm` — add `llm` to `plugin`,
  `plugin-object` and `plugin-object-compose-event` respectively.
* `plugin-http-handler` / `plugin-object-http-handler` /
  `plugin-object-compose-event-http-handler` / `plugin-object-compose-event-llm-http-handler` —
  add `request` and `response` to `plugin`, `plugin-object`, `plugin-object-compose-event` and
  `plugin-object-compose-event-llm` respectively (the "The guest contract" section of
  {{RESTACT-HTTP-VERBS}}). No other world above has an `-http-handler` counterpart.

A world that imports an interface exists only on a server that advertises that interface's feature
token. `plugin-object-compose-event-llm` includes every world above that imports neither `request`
nor `response`, and `plugin-object-compose-event-llm-http-handler` includes every world above.

Four worlds are reserved with the `webhook` interface and join the package when it does:
`plugin-webhook`, `plugin-object-webhook` and `plugin-object-compose-event-llm-webhook`, which add
`webhook` to `plugin`, `plugin-object` and `plugin-object-compose-event-llm` respectively, and
`plugin-object-compose-event-llm-webhook-http-handler`, which adds `request` and `response` to the
last of those. The last two then take the places of the two widest worlds above.

The ambient `identity` interface is thus reachable from the `plugin-identity` and object worlds, not
from bare `plugin`/`plugin-compose`, and the `event` capability extends only the two object worlds. New
capabilities are added as new interfaces and new worlds in the SAME package WITHOUT changing an
existing interface ({{wit-contract}}); a server links the superset of worlds it supports and advertises
the corresponding feature tokens.

# Pairwise Subject Test Values {#appendix-pairwise}

This appendix is informative. Its values follow the computation that {{caller-identity}}
recommends, and they apply only to a server that follows it: a server that derives its pairwise
subjects in another way that section permits gives other values. The key is the 32 octets `00` to
`1f`. Each `input` is the octets given to HMAC-SHA-256, in hexadecimal, and each `result` is the
pairwise subject. Where the verb's owner is the anonymous identity there is no owner subject, and
the case says so in place of one.

~~~
key     000102030405060708090a0b0c0d0e0f
        101112131415161718191a1b1c1d1e1f

owner   "alice"
caller  "bob"
input   0100000005616c696365626f62
result  mN5gVFaiHAz05FHnLW0oCRxgV1d1tFrTibRU-qTTVSo

owner   none (the anonymous identity)
caller  "bob"
input   0000000000626f62
result  wDoOvxNbfo7EtGppVy8m3acZp33uwI7AowxkEgcEwAI

owner   "alic"
caller  "ebob"
input   0100000004616c696365626f62
result  pTiGXPodnrjVEPH8hzB_7DNWIMS58_L9CGCR4vl0bDY

owner   U+00E9 (one character, two octets in UTF-8)
caller  "bob"
input   0100000002c3a9626f62
result  stg_dLgmRKdFb9ALJOAynB8y5YKlpLChAfmCPXXvTV8
~~~

The first and third cases join to the same text, `alicebob`; the length of the owner's subject
keeps their inputs, and so their results, apart. The fourth has an owner subject whose length in
octets differs from its length in characters.

# Implementation Status and Experience

A reference implementation (a Rust host on the Wasmtime engine) and a security-focused tracer-bullet
have demonstrated the core execution and safety model: capability-denied execution, enforced
wall-clock / compute / memory limits, an upload pipeline with import allow-listing and content
addressing, and host-mediated composition with a declared call graph, cycle detection, and a shared
budget. Observed behavior informed the kinds of limit {{limits}} requires and recommends. The
reference meters compute in Wasmtime fuel. A host without fuel metering, such as one on Node, can
rely on the wall-clock limit for compute, and meter interpreter steps where its runner counts them. The
values are each server's own and are advertised per verb in discovery ({{discovery}}).

# Acknowledgments

The protocol draws on OData Actions/Functions {{ODATA}}, the Google API Design Guide {{AIP136}},
JSON:API {{JSONAPI}}, and the WebAssembly Component Model and WASI {{WASI}}.

This document owes a particular debt to Roy T. Fielding's dissertation {{FIELDING}}. It defines the
REST architectural style that REST:ACT extends, and its classification of mobile-code styles is the
one used here to describe verb upload.
