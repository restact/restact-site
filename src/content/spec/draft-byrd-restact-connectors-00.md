---
title: "REST:ACT Connectors"
abbrev: "REST:ACT Connectors"
docname: draft-byrd-restact-connectors-00
category: exp
submissiontype: independent
ipr: trust200902
area: "Applications"
keyword:
  - REST
  - WebAssembly
  - capability security
  - credentials
  - language models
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
  RFC3986:
  RFC8259:
informative:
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
  RFC8126:

--- abstract

This document specifies an optional extension to REST:ACT, the protocol for invoking sandboxed
verbs over HTTP. It defines how a server uses a credential that belongs to one of its users on that
user's behalf without releasing it. A webhook or a connector names a secret, and the server looks the
value up after it has checked who may use the secret and what for. A server can let its users manage
secrets under `/secrets`, which takes a value and never returns it, or take them from a system its
application already has. A mediated outbound call is one bounded HTTP request
that the server makes through an owner-governed connector object, placing a secret
into the request as it sends it. Model completion lets a verb ask a language model for one bounded,
text-only completion through such a connector, metered against a budget that the connector's owner
sets. Webhook delivery lets a verb send one signed JSON `POST` to the destination such a connector
names. A server advertises each feature with its own token: `secrets-management`, `mediated-egress`,
`llm-connector` and `webhook-connector`. This document also creates the REST:ACT LLM Providers
registry.

--- middle

# Introduction {#connectors-introduction}

A community wiki wants a "Draft translation" button. Editors can
change the instructions sent to a language model. How can the site
keep its API key private and limit spending?

The {{RESTACT}} action `POST /act/wiki:translate` can ask for a
bounded text completion ({{llm}}) through a **connector**. The
connector's owner selects the service and sets the budget. The
server checks permission, builds the request and bills the caller.
The action gets the result without direct network access or the key.

A second interface lets an action send a signed JSON webhook
({{webhook}}). The action supplies the message. The connector's owner
fixes the destination and path. A function cannot send a webhook, so
opening a page cannot trigger a delivery through that function.
For receiving signed notices, see {{RESTACT-HTTP-VERBS}}.

Each interface offers one operation. A different operation requires
its own interface and feature token. Both use a **mediated outbound
call** ({{mediated-egress}}), a bounded HTTP request the server
makes as the request's principal. This mechanism has no HTTP route
of its own.

A webhook key or a connector's credential is a **secret**. The server
looks it up by name each time it uses one, and first checks that the
principal may use it for that purpose ({{secret-lookup}}). An
application that already keeps secrets can answer the lookup itself.
A server can also let its users store secrets under `/secrets`
({{secrets-management}}). It passes each value to a secrets backend
and never returns it.

The decision records for this document are
[ADR-0087](https://github.com/restact/restactd/blob/main/spec/decisions/0087-secrets-backend-and-mediated-mount.md),
[ADR-0094](https://github.com/restact/restactd/blob/main/spec/decisions/0094-mediated-outbound-call.md)
and [ADR-0095](https://github.com/restact/restactd/blob/main/spec/decisions/0095-typed-connectors-llm.md)
in the reference implementation.

## Relationship to REST:ACT {#connectors-relationship}

Under the "Extension specifications" section of {{RESTACT}}, the
requirements for each feature apply only to a server advertising
its token. A client checks for the token before relying on the
feature. Where a rule also concerns another document's feature or
mechanism, such as the refusal of a path-scoped sub-token, it
applies when the server also offers that feature or mechanism.

| Feature token | Requirements |
|---|---|
| `secrets-management` | {{secrets-management}} |
| `mediated-egress` | {{secret-lookup}} and {{mediated-egress}} |
| `llm-connector` | {{secret-lookup}} and {{llm}}, including discovery in {{llm-discovery}} |
| `webhook-connector` | {{secret-lookup}} and {{webhook}}, including discovery in {{webhook-discovery}} |

{{secret-lookup}} also binds a server that advertises `webhook-verification` ({{RESTACT-HTTP-VERBS}}).
None of the features that use a secret requires `secrets-management`.

The paths of {{secrets-management}} lie outside the API root and name no object, so this document
relaxes no requirement of {{RESTACT}} and uses none of its extension points. Where
{{secrets-management}} applies a rule of a feature of {{RESTACT-OBJECTS}}, such as
`object-policy-inheritance`, it applies on a server that advertises that feature. The rules of the
object listing that {{secret-listing}} names apply on every server that advertises
`secrets-management`.

{::boilerplate bcp14-tagged}

# Using a secret {#secret-lookup}

A verified webhook needs a key, and a connector needs a credential. Each names a secret, and the
server looks up its value. Where the value comes from is the server's own affair: from the secrets
its users manage under {{secrets-management}}, or from a system that the application embedding the
server already has. The rules of this section hold for both.

**The name.** The name of a secret is a concrete object path, written as the "API root" section of
{{RESTACT}} writes one in a message, such as `ws/w1/stripe`. It is no longer than the server lets an
object path be. It holds only printable ASCII characters, and no space and none of `:`, `?`, `#`,
`%`, `\`, `{` and `}`. No segment is empty, is `.` or `..`, or begins with `@`. A server removes one
leading `/` from a name it is given, as that section directs. A server MUST refuse a malformed name
in a connector's `secretRefs` ({{mediated-egress}}) or in `verify_secret` ({{RESTACT-HTTP-VERBS}}) as
it refuses any other malformed value of that member or parameter. A secret is not an object: an
object can be stored at the path that a secret has as its name, and the two are unrelated.

**The question.** A lookup takes three things:

* the name of the secret;
* the principal that uses it: its subject, and the roles, groups, scopes and claims that the server
  knows of it;
* the use. For a connector, that is the connector's object path. For webhook verification, it is the
  verb's route and the verb's owner.

For a connector, the principal is the one whose use of the connector the server decides
({{mediated-egress}}, {{llm}}, {{webhook}}). For webhook verification it is the deployer when the verb
is deployed, and the verb's owner as an attenuated principal at each delivery (the "Verifying a
delivery" section of {{RESTACT-HTTP-VERBS}}).

**The answer.** A lookup ends in the value, a refusal or a failure. A server MUST NOT use a value
unless the lookup decided both that the principal may use the secret and that the secret is **bound**
to this use. The answers are:

| Outcome | A connector's call | A deployment with `verify` | A delivery, in the audit record |
|---|---|---|---|
| the principal may not use the secret, or no such secret exists | `secret-denied` | `secret-denied` | `secret-denied` |
| the secret is not bound to this use | `secret-not-bound` | `secret-not-bound` | `not-bound` |
| the lookup failed, or the secret has no value | `secret-unresolvable` | as {{RESTACT-HTTP-VERBS}} sets | `secret-unavailable` |

{{egress-codes}} defines the codes, and {{RESTACT-HTTP-VERBS}} the reasons of the audit record. A
server MUST NOT let the caller tell a secret that does not exist from one the principal may not use.

**Secrets the server manages.** For a secret of {{secrets-management}}, the server MUST decide in this
order, and stop at the first refusal:

1. The `read` list of the secret's own `$policy` admits the principal without the `inherited` matcher
   ({{RESTACT-OBJECTS}}). A principal that only `inherited` admits may see the secret's metadata, and
   may not use the secret.
2. The secret's own `connectors` or `verifiers` member lists the use ({{secret-members}}).
3. The secret has a `version`, and the backend returns the value of that version. A secret without a
   `version` has no value, whatever the backend holds under its name.

**Secrets an application supplies.** The application's code makes both decisions. The server MUST give
it the name as the connector or the deployment wrote it, less one leading `/`. The application MAY
refuse without saying which of the two reasons applied, and the server then answers `secret-denied`. A
server MUST NOT log, return or store the text of an error that the application's code raises, since
it may quote the value. One server takes its secrets from one of the two sources: a server MUST
refuse a configuration that names both. A server that takes them from its application does not
offer `secrets-management`.

**Every use asks again.** A server MUST make the lookup for every mediated call and every delivery, so
that withdrawing a permission or a binding stops the next use. It MUST NOT keep a value or a decision
of its application's code for a later use. It MAY keep a value from its own backend for a short time. It
MUST still decide the first two steps above at each use, and MUST use a kept value only for the same
record and the `version` that the record names at that use. A value kept by name alone could serve one
owner's old value to the next owner of the name.

**The value.** Only the server process makes a lookup. A server MUST NOT give the value to a verb, or
to a worker process that runs one. The value, whichever source it came from, MUST NOT appear in an
answer, a log, a trace, an event, an error, an operation record, the idempotency ledger, an audit
record or a stored object. "The invariant" in {{mediated-egress}} says how a connector's request
carries it.

# Managing secrets (OPTIONAL, feature `secrets-management`) {#secrets-management}

A workspace owner has an API key that a connector should use. The owner stores it once, shares its
use, replaces it when it leaks and deletes it at the end, and nobody can read it back.

~~~
PUT    /secrets/ws/w1/stripe   {"value":"sk-…"}   create or rotate
GET    /secrets/ws/w1/stripe                      metadata, never the value
DELETE /secrets/ws/w1/stripe                      remove value and metadata
GET    /secrets?prefix=ws/w1/                     the secrets you may read
~~~

A server that offers this advertises `secrets-management` and serves `/secrets` and the paths beneath
it, relative to its base URL (the "Base URL" section of {{RESTACT}}). It passes each value to a secrets
backend outside the server and stores a **record** with the secret's other members. The record MUST
NOT hold the value or anything computed from it.

A server MUST NOT advertise the token unless its own backend is configured. The "Extension
specifications" section of {{RESTACT}} says how a server without the token answers under `/secrets`: it
stores nothing of what it was sent. A client MUST check for the token before it sends a secret. This
document defines no other discovery member for the feature. A server with no authentication configured
SHOULD NOT offer it, since every caller is then the anonymous principal that owns every secret.

A secret is outside the object tree. It never governs, blocks or claims anything there, and creating
or deleting an object ignores the secrets above, at and below its path.

## The members of a secret {#secret-members}

| Member | In a `PUT` | In a `GET` |
|---|---|---|
| `value` | a JSON string. The secret is its UTF-8 octets | never present |
| `version` | refused | a string, absent until a value was set |
| `connectors` | an array of strings, each the object path of a connector that may use the secret | the array, `[]` when unset |
| `verifiers` | an array of objects with exactly the members `route` and `owner`, both strings (the "The verifiers member" section of {{RESTACT-HTTP-VERBS}}) | the array, `[]` when unset |
| `$policy` | who may do what ({{secret-access}}) | never present, read with `?meta=policy` |
| `$owner` | only the owner restating it, as on an object (the "Ownership is fixed" section of {{RESTACT}}) | never present |

**`version` is opaque.** The server gives the secret a new `version` each time a `PUT` sets a value. A
client MUST compare it only for equality and MUST NOT read an order or a count from it. A server MUST NOT
give a secret a `version` that an earlier value under the same name had, a deleted or reset secret
included. A random `version` meets this without a record of the old ones.

**The two lists.** `connectors` and `verifiers` bind the secret to its uses. Each is a JSON array: a
server MUST refuse a string that holds the JSON text of one. A server removes one leading `/` from each
path and route it stores there. It compares entries byte for byte with no other normalization, a path
with the connector's own path and a `verifiers` entry as {{RESTACT-HTTP-VERBS}} sets.

**A `PUT` merges.** On every server, a member that the `PUT` does not name keeps its value. An empty array
clears a list. A `PUT` without a `value` MAY create a secret, which then has no `version` and cannot be
used until a later `PUT` sets a value.

**What a `PUT` refuses.** A server MUST refuse the following with `400` (`invalid-input`), and store
nothing:

* content that is not a JSON object, or that names a member twice;
* a member that the table does not list, and `version`;
* a member of another type than the table gives;
* an entry of `connectors` that is not a well-formed object path once one leading `/` is removed;
* `null` as the value of any member, also on a server that advertises `put-null-removes`
  ({{RESTACT-OBJECTS}}).

It MUST refuse with `415` (`invalid-input`) content whose `Content-Type` is not one of the JSON types that
the "Object data (the noun)" section of {{RESTACT}} lists, and with `413` (`payload-too-large`) content
over its size cap. A server MUST document the largest `value` that it takes, in bytes of its UTF-8 form. Its
backend MUST be able to give a `value` of that size back, and the server MUST refuse a longer one with the
same `413`. No refusal quotes the content. The message of a JSON parser can hold part of it, so a server
MUST NOT pass that message on.

Nothing else supplies a member. A secret inherits nothing, no property that a verb declares applies to
it, and no default fills it.

## Writing, reading and deleting {#secret-requests}

**Paths.** The path of a secret is `/secrets/` followed by its name ({{secret-lookup}}), percent-encoded
where a URI path requires it. The server decodes it once. It MUST answer a request with any method on
a path beneath `/secrets` whose decoded name is malformed with `400` (`invalid-input`), before it reads
anything stored. A preflight is the exception: the server answers it as the "Cross-origin scripts" section
of {{RESTACT}} requires, whatever the name.

**Methods.** A secret has `GET`, `HEAD`, `PUT`, `DELETE` and `OPTIONS`, and `/secrets` itself has `GET`,
`HEAD` and `OPTIONS` ({{secret-listing}}). A server MUST answer any other method with `405`
(`method-not-allowed`) and an `Allow` header field that lists these. It answers `OPTIONS` as it does on
an object path.

**Query parameters.** A `GET` or a `HEAD` of a secret takes `meta`, with the values `policy` and `access`, and `raw`
with `meta=policy`, each on a server that advertises the feature that offers it on an object
(`object-policy-read` or `object-access-read`, the "Native representation" section of {{RESTACT}}). The
answers are those for an object with the secret's owner and policy. {{secret-listing}} gives the
parameters of the listing. A server MUST refuse every other parameter, and every parameter of a `PUT` or
a `DELETE`, with `400` (`invalid-input`) before it reads anything stored. The refusal carries an
`errors` entry whose `source` names the parameter in `parameter`. It MUST NOT repeat the parameter's
value, which may be a secret sent the wrong way.

**Answers.**

* A `PUT` answers `201` when it created the secret and `200` otherwise. A caller who may read the secret
  after the write gets what a `GET` returns, with its `ETag`. Any other caller gets no `ETag`, and an
  object that holds `version` alone when the write set a value and is empty otherwise.
* A `GET` answers `200` with a JSON object of the members in {{secret-members}}, a strong `ETag` and
  `Cache-Control: no-store`, or `304` for a matching `If-None-Match`.
* A `DELETE` answers `204`.

**Conditions.** A client that rotates a secret or changes its policy can make the write conditional:

~~~
PUT /secrets/ws/w1/stripe
If-Match: "9f2c…"

{"value":"sk-…"}
~~~

At every consistency level, a server MUST evaluate `If-Match` and `If-None-Match` on each `PUT` and
`DELETE` of a secret, under the rules for an object (the "Consistency" and "Refusing a caller who may
not read" sections of {{RESTACT}}), and the comparison and the write MUST be one atomic step. The
entity tag covers the members a `GET` returns and the stored `$owner` and `$policy`, and discloses
nothing about the last two, as an object's does. It MUST NOT equal the tag of another secret or of an
object at the same path because the contents are the same, and it MUST NOT be computed from the value,
since a reader could then test guesses at it. A policy change alters the tag too. A rotation that
races one gets `412` (`precondition-failed`), and the client reads the secret again and retries.

**Order.** A server MUST decide a request in this order, and answer with the first refusal:

1. what depends on the request alone: its credential, path, method, parameters, header fields and
   content;
2. the caller's authority ({{secret-access}}), and then, for a creating `PUT`, a `$policy` that is broader
   than owner-only;
3. the precondition;
4. a limit on the size of the record (`413`, `object-too-large`) or a quota;
5. the ancestor-creation rule (`409`, `ancestor-claim`);
6. the backend.

A refused write MUST have sent nothing to the backend. The order does not rank the refusals within the
first step.

**Setting a value.** The server MUST write the value to the backend first and then the record with its
new `version`. When the backend fails, the server MUST answer `503` (`unavailable`), leave the record as
it was and keep the value nowhere else. A server MUST NOT use a value for a `version` other than the one
it was stored for, so a backend that keeps one value for each name needs the `version` stored with the
value.

**Cleaning up.** Once the record names a new `version`, the server SHOULD remove the value of the earlier
one. A failure to do so does not fail the `PUT`. A later `DELETE` MUST still remove that value, also after a
crash between the two steps. How a server remembers the earlier versions is its own affair, but they
appear in no answer and do not change the entity tag. When the write of the record fails, the server
SHOULD remove the new value. A server MUST NOT remove a value in a clean-up while the record may name its
`version` or may yet come to name it. A write that failed without a clear answer can have taken effect, or
can still do so later, so a read that shows the earlier record is not enough. A crash, a failed clean-up or
a reset can therefore leave a value in the backend that no record names, and no lookup ever uses it.

A client that gets `503` for a `PUT` with a `value` cannot tell whether the new value is in service. It can
read the `version`, which shows only the state at that moment, or repeat the `PUT`, which settles the matter
once it succeeds.

**Writes at the same time.** The writes of one secret, `DELETE` included, MUST take effect as if they had run
one after another, over the record and the backend together. Two rotations that both succeed therefore
leave a record that names the `version` whose value the backend holds.

**Deleting.** `DELETE` removes the value as well as the record. The server MUST first remove from the
backend the value of every `version` that the record has named, and then the record. When the backend
fails, it MUST answer `503` (`unavailable`) and keep the record, so that a repeated `DELETE` can complete. A
value that the backend does not hold counts as removed. When the server cannot read the record, it MUST
answer `503` (`unavailable`), remove nothing and not call the backend. A `204` therefore says that the
backend holds no value that this secret ever had in use. What a backend keeps in its own backups is
outside this document.

After a `DELETE` that did not finish, another `DELETE` completes it, and a `PUT` with a `value` puts the
secret back in service. Until one of them succeeds, a server MAY refuse a `PUT` without a `value` with `409`
(`conflict`), at any point after the caller's authority and the precondition. A `DELETE` MUST NOT remove a
write that succeeded after the `DELETE` was decided, unless the server decides the `DELETE` again, authority
and precondition included, on the record as that write left it.

A server MUST NOT return the text of a backend's error, and SHOULD log only what kind of failure it was.

**Header fields with no effect.** A server ignores `Idempotency-Key` and `Prefer: respond-async` on these
requests. It MUST run each request synchronously and MUST NOT keep an operation or an idempotency record
of it. On a server that advertises `invocation-write-scope`, a request that carries
`Restact-Write-Scope` is refused with `400` (`invalid-input`), as the "Invocation write scope (OPTIONAL,
feature `invocation-write-scope`)" section of {{RESTACT}} requires for a request that is neither a verb
invocation nor one on an object's data. The request runs no code that a scope could bound.

## Who may do what {#secret-access}

**The rule.** The authority over `/secrets/P` is the authority the same principal would have over an
object at `P` that carries the secret's own `$policy` and owner. A server MUST decide it as it decides
that authority (the "Authorization policy" and "Native representation" sections of {{RESTACT}}, and the
features of {{RESTACT-OBJECTS}} it advertises). What follows from the rule, the few additions to
it and its one exception, for `$policy`, are:

* **Create.** The first `PUT` of a name creates the secret, and the caller becomes its owner. The server
  decides it as the creation of an object at `P` by a write that carries a `$policy`, whether or not the
  `PUT` has one, because every secret has a policy from its first write. Under a governing anchor above
  `P`, the creation is therefore reserved to the anchor's owner. The `governed-creation` rule is met. A
  limit that the operator sets on who may create objects applies. The ancestor-creation rule applies
  too: it looks at the objects stored below `P`. An object stored at `P` itself is not consulted.
* **Read.** The `read` list admits a `GET` and an entry in the listing. It also admits the use of the
  secret, except through `inherited` ({{secret-lookup}}).
* **Write.** The `write` list admits a change of `value`, `connectors` and `verifiers`.
* **Change the policy: the exception.** Only the secret's own owner may write its `$policy`, whatever
  governs the path. A server MUST refuse such a write from anyone else, the owner of a governing anchor
  above `P` included. This differs from an object only when the anchor was created, or changed hands, after the secret.
  An anchor gives its owner no authority over the secret: `?meta=policy` answers them as any other caller,
  and `manage` in `?meta=access` is `false` for them. Otherwise whoever can create an object above a secret
  could take over a credential that somebody else supplied.
* **Delete.** The `delete` list admits a `DELETE`.

**Owner-only from birth.** When the creating `PUT` carries no `$policy`, the server MUST store
`{"read":["owner"],"write":["owner"],"delete":["owner"]}`. When it carries one that admits anyone but
the owner to `read`, `write` or `delete`, the server MUST refuse it with `400` (`invalid-input`) and create
nothing. A `read` list that holds `inherited` is such a policy, whatever lies above the path. A caller who
may not read an existing secret, and whose `PUT` with such a policy is refused, gets the answer that the same
`PUT` would get at a free name. The owner
shares the secret with a later `PUT`, so nobody else can use it for an instant before the owner decides.

**What the policy may say.** The `$policy` of a secret takes `read`, `write` and `delete`, and `inherit` with
the value `false`. A server MUST refuse with `400` (`invalid-input`) any other member or value of
`inherit`, and a `prop:` matcher in any list. A secret has nothing below it to govern or to list,
publishes no events, and holds no property that names a subject.

**A caller who may not read.** When a server refuses a request on a secret to a caller who may not read it,
the server MUST answer as if the secret did not exist, under the "Refusing a caller who may not read"
section of {{RESTACT}}. A `GET` gets `404` (`not-found`), and the status, the header fields and the content
are the same in both cases, apart from the path. A caller who may read the secret, and lacks the authority
for the request, gets `403` (`forbidden`). A caller who may write or delete a secret and may not read it can
still do so.

**Credentials.** A server decides the following from the credential and the request, before it reads
anything stored, so the answer is alike for every name:

| Credential | Answer |
|---|---|
| fails verification | `401` (`unauthorized`) |
| none, on a server with authentication configured | `PUT` and `DELETE`: `401` (`unauthorized`). `GET` and the listing: by policy, as on an object |
| a path-scoped sub-token ({{RESTACT-DELEGATION}}) | `403` (`forbidden`) for every method except `OPTIONS` |
| a delegated token ({{RESTACT-DELEGATION}}) | `403` (`delegation-bound`) for a `PUT` that names `value`. Any other request: within the bounds the grant sets for an object at `P` |

## Listing secrets {#secret-listing}

~~~
GET /secrets?prefix=ws/w1/&pageSize=50

{"secrets":[{"name":"ws/w1/stripe","version":"k7Qm2x",
             "connectors":["ws/w1/conn/pay"],"verifiers":[]}],
 "nextPageToken":"…"}
~~~

`GET /secrets` answers `200` with a JSON object whose `secrets` member is an array, and with
`Cache-Control: no-store`. The array MUST hold exactly the secrets that the caller may read, in the order
of their names by code point, over all the pages. Each entry has the secret's `name` and the members that
a `GET` of the secret returns. The answer MUST NOT tell the caller that other secrets exist, by a count or
otherwise.

`prefix`, `pageSize`, `pageToken` and `nextPageToken` follow the rules of the object listing and of its
`object-listing-prefix` feature (the "Object collection listing" section of {{RESTACT-OBJECTS}}), with the
default and the maximum page size that the server has for that listing. A server without that listing sets
and documents its own two figures. A server MUST support all of these parameters
here, whichever tokens it advertises for objects. It MUST refuse a `pageSize` that is not a positive decimal
integer with `400` (`invalid-input`), and MUST treat one above the maximum as the maximum. It refuses `filter`, `readMask` and any other parameter
as {{secret-requests}} sets.

## What cannot reach a secret {#secret-reach}

**Code.** A server MUST NOT let a verb, a lifecycle hook, an accessor, a schedule, a subscription, a
composed call or a tool of the facet of {{RESTACT-MCP}} name a path under `/secrets` or read a record,
metadata included. A capability
interface takes object paths. The path `ws/w1/stripe` there names an object, never the secret, and a path
that begins with `@` is refused as {{RESTACT}} requires. A client that needs a secret's `version` reads it
from `/secrets`.

**Reactions.** No lifecycle hook of {{RESTACT-EVENTS}} runs for a secret, no event is published for one, and
there is no stream to subscribe to.

**Other views.** A server that keeps the records in its object store MUST leave them out of the object
listing, `query`, `shape`, the discovery document and the OpenAPI document. Each secret counts as one object
towards a limit on how many objects its owner may store.

**Operator acts.** A reset (the "Operator Reset (OPTIONAL, feature `admin-reset`)" section of {{RESTACT}})
discards the records with the other state that clients created. The server SHOULD also remove the values
from the backend. A value it leaves there serves no later secret of the same name, since a `version` never
repeats and a value serves only its own ({{secret-members}}, {{secret-requests}}). The ownership recovery of
{{RESTACT-DELEGATION}} never moves a secret.

**Audit.** A server SHOULD record each request on a secret, refusals included, with the operation, the name,
the caller and the outcome. The record never holds the value or its length.

# The mediated outbound call (OPTIONAL, feature `mediated-egress`) {#mediated-egress}

A secret is only useful if something can SPEND it. A server MAY
support performing one bounded outbound HTTP request **on the caller's behalf**, splicing the
owner's credential in server-side at the moment of sending — so the credential is used without ever
being released. This profile defines no HTTP route: it is a capability of the server's own embedding
surface, which an embedder exposes through a route of its own. Absent the feature token, a client
MUST NOT assume any such route behind it performs a credentialed call.

**The connector.** The destination is named by an ordinary governed object — a **connector** — whose
server-read members are: `destination` (JSON `{"host", "port", "tls": "required"}`, where `host` is a
DNS name and MUST NOT be an address literal, and `port` is a string of decimal digits, without a
sign or a leading zero, for a number from 1 to 65535), optional `secretRefs` (JSON array of the names of
secrets, {{secret-lookup}}), `splice` (required exactly when `secretRefs` is non-empty: JSON `{"headers": {…}, "body":
{…}}` whose values are owner-written templates), optional `pathPrefixes`, and optional `limits`. A
connector is a **capability**: holding `read` on one means the server will splice its owner's
credential on the reader's behalf. A server MUST therefore refuse a call through a connector that
does not carry its own `$policy` — an inherited one is never a use-grant, and neither is an
`inherited` matcher in its own `read` list ({{RESTACT-OBJECTS}}) — or whose `write` and
`delete` matcher lists are not each exactly `["owner"]`, since those members ARE the capability. A
server MAY additionally declare a prefix under which connectors are created and refuse a creating
write there that is not born so governed. A server that declares such a prefix MUST refuse,
with the code `connector-birth-ungoverned` ({{egress-codes}}), each call by which a verb would create,
change or delete an object under it, whichever principal the verb runs as and whatever
{{RESTACT-OBJECTS}} would otherwise permit. It MUST decide that from the path alone, so that the refusal
is the same whether or not an object is stored there.

On a server that also advertises `put-null-removes`, a `"$policy": null` member under a prefix where
the server requires a connector to be born governed would leave a connector without the policy it
must carry. The server refuses it in the same way as it refuses a creating write there that
carries no `$policy`.

**Authorization.** The call executes as the principal the server's own identity chain resolved for
the inbound request; the embedder's handler MUST NOT be able to name a principal. An anonymous
principal and a path-scoped sub-token (the "Path-scoped sub-tokens (OPTIONAL, feature `path-scoped-tokens`)" section of {{RESTACT-DELEGATION}}) MUST both be refused. The use-grant
is `read` on the connector's own policy — evaluated by the server's one policy engine, with a
refusal indistinguishable from "no such connector" — and, for each spliced secret, the lookup's
decision that the principal may use it ({{secret-lookup}}). The connector's `read` is decided without
the `inherited` matcher, as a secret's is: a principal that only it admits may see the connector, and
may not use it.

**Destination affinity.** A `${secret:<name>}` placeholder is honored ONLY inside the connector's own
`splice` templates. It MUST name a secret the connector declares in `secretRefs`, and that secret MUST
be bound to the connector ({{secret-lookup}}). The binding has two sides: the connector names the
secret, and the secret's owner, or the application that supplies it, admits the connector. The caller's own headers, body and
request target are data: no placeholder in them is ever honored, and the literal `${secret:`
appearing in any of them MUST be refused rather than passed through. A caller header colliding with a
splice slot, an occupied body slot, and a non-JSON body when body slots are declared MUST each be
refused. Every declared secret resolves or the call is refused: there is never a partial send with
an empty credential.

**Reach.** Destinations are bounded by operator configuration, never by the connector alone. A server
MUST resolve the declared name, verify EVERY resolved address against the ranges no such call may
reach (loopback, private, link-local, unique-local, multicast, unspecified, and cloud-metadata
addresses), refuse the call if ANY of them is blocked rather than choosing among them, and connect to
exactly one verified address without a second lookup. These checks bind the address the server
connects to. A server whose platform does not let it learn or choose that address, such as a
runtime whose `fetch` resolves the name itself and exposes no resolved address, MUST send every
such call through a forward proxy that applies the range check to the address it connects to and
refuses as this paragraph requires, or MUST NOT advertise `mediated-egress`, `llm-connector` or
`webhook-connector`. TLS MUST be used and verified against the
declared name — except a destination an operator has explicitly acknowledged as a deterministic test
harness, which a server MAY admit despite failing the range check above and MAY reach over plain
`http` instead of TLS; absent that explicit acknowledgement, such a destination MUST be refused. A
`3xx` response MUST be returned to the caller as a refusal and MUST NOT be followed: a redirect names
a destination the owner never declared.

**Bounds.** Request and response bytes, header count and header bytes, and wall-clock time MUST be
bounded; a response cut at its bound MUST be reported as truncated rather than served as if complete;
returned response headers MUST be a fixed allowlist that excludes cookies and authorization echoes.

**The invariant.** A server MUST NOT format a resolved value into any string it could return, log,
audit, or persist — the value MUST be carried as opaque bytes through substitution and never
concatenated into a request line, header name, path, or diagnostic message of its own. This
structural rule, not after-the-fact recognition, is what a response, log line, audit record, or
stored object being free of the value depends on. Servers SHOULD ALSO scrub responses for a resolved
value as a backstop against an upstream that echoes it back (an error page quoting a header it
received, a `Location` built from the request); this is advisory, not a MUST, because no fixed scrub
granularity or encoding list can catch every re-encoding an upstream might apply, and a value short
enough that scrubbing it would also redact ordinary text of the same length cannot be protected by a
scrub at all. A server SHOULD refuse to splice a value shorter than whatever floor its own scrub can
protect, rather than send one it could not recover if echoed. Every call, including every refusal,
SHOULD be audited by the connector's path and the names of its secrets — never by value, and never by value length.

On a server that also advertises `llm-connector` or `webhook-connector`, a mediated call through a
typed connector, one whose `kind` is `llm` ({{llm}}) or `webhook` ({{webhook}}), is refused
(`connector-kind-mismatch`): a typed connector is reached only through its own interface.

**Discovery.** A server supporting this profile MUST advertise `mediated-egress`.

## Codes of the mediated call {#egress-codes}

The codes that the refusals of {{mediated-egress}} carry, with the HTTP status class of each and the
feature tokens that cover it (the "Extension specifications" section of {{RESTACT}}), are below.
Each refuses a mediated call, except `connector-birth-ungoverned`, which refuses a write. A
code that `llm-connector` or `webhook-connector` also covers is one a refusal of `complete` ({{llm}}) or of `post` ({{webhook}}) can carry. A mediated
call through a typed connector carries `connector-kind-mismatch` ({{llm-discovery}}). Another
extension MAY carry `secret-not-bound`, `secret-denied` or `secret-too-short`
in a refusal of its own feature's use of a secret: that extension defines the refusal,
which names the same kind of fault as the code's row, and a feature token of that extension then
also covers the code and is listed in the row's Covered by cell. REST:ACT HTTP Verbs
{{RESTACT-HTTP-VERBS}} carries all three in its refusals of a deployment with webhook verification.

| Code | Status | Covered by | Meaning |
|---|---|---|---|
| `egress-denied` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector` | the principal may not use the connector: it is anonymous or holds a path-scoped sub-token, or it lacks `read` in the connector's own `$policy`. A connector that does not exist is refused the same way |
| `egress-connector-ungoverned` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector` | the connector carries no `$policy` of its own, or its `write` or `delete` list is not exactly `["owner"]` |
| `egress-not-allowed` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector` | the destination is outside what the operator's configuration admits, or the request path is outside the connector's `pathPrefixes` |
| `egress-blocked-address` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector` | an address the destination's name resolves to is in a range no mediated call may reach |
| `egress-connector-invalid` | 422 | `mediated-egress`, `llm-connector`, `webhook-connector` | the call names a connector path that is not an object path, or a connector member is absent or malformed, such as an address-literal `host` or a `tls` other than `"required"`, or a member the server needs has a value the principal may not read; the answer does not name that member |
| `egress-bounds-exceeded` | 413 | `mediated-egress`, `llm-connector`, `webhook-connector` | the request is over a byte or header bound |
| `egress-redirect-refused` | 502 | `mediated-egress`, `llm-connector`, `webhook-connector` | the destination answered with a redirect (`3xx`), which the server does not follow |
| `egress-upstream-error` | 502 | `mediated-egress`, `llm-connector`, `webhook-connector` | the destination could not be reached: name resolution, connection or TLS failed, or the wall-clock bound ran out |
| `connector-birth-ungoverned` | 422 | `mediated-egress` | a write that creates an object under the prefix the server declares for connectors carries no `$policy` of its own, or one whose `write` or `delete` list is not exactly `["owner"]`, or a verb would create, change or delete an object under that prefix |
| `splice-slot-conflict` | 422 | `mediated-egress` | a caller header collides with a splice slot, or the caller's body occupies a body slot |
| `splice-body-not-json` | 422 | `mediated-egress` | the connector declares body slots and the caller's body is not JSON |
| `placeholder-in-caller-data` | 403 | `mediated-egress` | the literal `${secret:` appears in the caller's headers, body or request target |
| `secret-not-declared` | 403 | `mediated-egress` | a placeholder names a secret that the connector does not declare in `secretRefs` |
| `secret-not-bound` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector`, `webhook-verification` | the secret is not bound to the connector, or, for webhook verification, to the route and the verb's owner ({{secret-lookup}}) |
| `secret-denied` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector`, `webhook-verification` | the principal may not use the secret, or no such secret exists; for webhook verification, the principal deploying the verb |
| `secret-too-short` | 403 | `mediated-egress`, `llm-connector`, `webhook-connector`, `webhook-verification` | a resolved value is shorter than the floor the server's scrub can protect, or, for webhook verification or webhook delivery, a key shorter than 16 bytes or, for delivery, one that does not decode |
| `secret-unresolvable` | 503 | `mediated-egress`, `llm-connector`, `webhook-connector` | the lookup of a declared secret failed, or the secret has no value |
| `secret-not-utf8` | 422 | `mediated-egress`, `llm-connector` | a resolved value is not UTF-8 text, so it cannot be placed into a header or a JSON string unchanged. It stays unusable until its owner rewrites it |

# Model Completion (OPTIONAL, feature `llm-connector`) {#llm}

A server MAY let a verb ask a language model for a completion through an `llm` capability interface
the verb imports. The verb never reaches the network. It names a governed **connector** object, and
the server makes the call itself under the rules of the mediated outbound call
({{mediated-egress}}), placing the connector owner's credential, a secret
({{secret-lookup}}), into the request and returning a typed result. The verb sees no socket, no
request or response on the wire, and never the credential. The interface has one operation:

* `complete(request) -> result<completion, invocation-error>` performs one bounded, non-streaming,
  text-only completion. The request carries `connector` (the connector's object path), an optional
  `system` prompt, `messages` (each a `role`, `user` or `assistant`, and a string `content`), and
  an optional `model`, `max-output-tokens` and `temperature`. The completion carries the model's
  `text`; a boolean `dropped-content`;
  a `stop-reason` normalized to `end`, `max-tokens`, `stop-sequence` or `other`; the `model`
  the provider reports having used; and `usage`: input, output and cache-read token counts, an
  optional `estimated-usd-micros`, and the `meter-tier` that produced them ({{llm-budget}}).

A server MUST pass a finite `temperature` to the provider as given and never drop it silently.

A server MUST set `dropped-content` to true when it left a non-text block of the provider's response
out of `text`, and to false otherwise.

Every refusal is an `invocation-error` carrying a stable code ({{llm-discovery}}), never a trap, so
a verb can degrade.

The capability is gated: a server links it only for a component that imports it, a verb holds it
only when its deployment grants it with the flag `llm=allow`, an omitted flag withholding it as
`llm=deny` does
(the "Verb declaration (deployment profile)" section of {{RESTACT}}), and it is attenuated down a composition tree, so a called verb never holds it when
its caller's frame does not (the "Composition" section of {{RESTACT}}). A call from a verb that does not hold it is refused
with `forbidden`.

**Purity.** `complete` is effectful by construction: it spends money, its result is not
deterministic, and the prompt leaves the server for a third party. A `function` (the "Verb invocation (the bare verb)" section of {{RESTACT}}) MUST
NOT call it; a server refuses the call with `403` `forbidden-side-effect`. A server MUST also reject
at deployment, with `400` `forbidden-side-effect`, a `function` whose component imports `llm`,
wherever the verb's own imports are known to it. A source-language verb whose runner serves every
verb of its language (the "Verb code: source and executable" section of {{RESTACT}}) has no imports of its own, so for it the runtime refusal is the
only one. A completion that has been sent is an external effect outside the invocation's atomic
write set (the "Consistency" section of {{RESTACT}}): a later trap rolls back the verb's object writes but not the spend,
which the budget ledger records regardless. A connector's `purity` member (below) cannot make
`complete` safe.

**The connector.** A connector used through `llm` is a connector of {{mediated-egress}}, under every
rule there for its own `$policy`, its owner-only `write` and `delete`, reach, TLS, redirects and
bounds, with these members in addition (string values, JSON-encoded where structured):

* `kind` (required): `"llm"`. A call naming a connector of another kind is refused
  (`connector-kind-mismatch`).
* `provider` (required): a registered, versioned identifier from the REST:ACT LLM Providers
  registry ({{connectors-iana}}), such as `anthropic-messages/v1`. The registry row fixes the wire format, the
  request path under the connector's `destination`, the request header that carries the
  credential, and how the provider's usage and stop reason map onto `usage` and `stop-reason`. An
  unregistered or unversioned value makes the connector invalid. A server MAY decline to implement
  a registered provider, and then refuses a connector that names it (`llm-provider-unsupported`).
* `secretRefs` (required): exactly one secret, whose value the server places in the header the
  provider's row names. A typed connector MUST NOT carry `splice`: the registry row fixes where the
  credential goes, so there is no owner-written template and nothing a caller could collide with.
* `budget` (required): the path of a budget root ({{llm-budget}}) whose `state` object has the same
  stored `$owner` as the connector, so that nobody bills a ceiling someone else owns.
* `models` (optional): `{"default": "<id>", "allowed": ["<id>", …]}`. A request naming a model
  outside `allowed`, when `allowed` is present, is refused, and so is a request that names no model
  to a connector with no `default` (`llm-model-not-allowed`). A request naming none otherwise uses
  `default`.
* `pricing` (optional): `{"inputPerMTok", "outputPerMTok", "cacheReadPerMTok"}`, the owner's
  statement of the provider's prices in US-dollar micros per million tokens, used to reconcile at
  tier 2.
* `meterTier` (optional): `"0"`, `"1"` or `"2"` ({{llm-budget}}); absent is `"0"`.
* `estimateUsdMicrosPerCall` (required at tier 1 or 2): the conservative amount reserved per call.
* `purity` (optional): `"safe"` or `"effectful"`, absent meaning `"effectful"`. A server only ever
  narrows with it: an operation the server knows to be effectful stays effectful whatever the member
  says. It exists for later typed interfaces whose operations can be safe.

**Authorization.** The server evaluates the use-grant for the principal the calling frame runs as
(the "Execution identity" section of {{RESTACT}}): `read` in the connector's own `$policy`, and a lookup
that decides that the principal may use the secret and that the secret is bound to the connector
({{secret-lookup}}). An anonymous principal and a path-scoped sub-token
(the "Path-scoped sub-tokens (OPTIONAL, feature `path-scoped-tokens`)" section of {{RESTACT-DELEGATION}}) are refused. Under an authority switch the use-grant is evaluated for the
owner's frame while the spend is billed to the real caller ({{llm-budget}}), so a verb that runs as
its owner and imports `llm` spends its owner's connector for every principal its `execute` policy
admits. That policy, not the connector's `read` list, is then the effective spend policy, and an
owner SHOULD narrow it to the principals meant to use the credential.

**Write scope.** On a server that advertises `invocation-write-scope` (the "Invocation write scope
(OPTIONAL, feature `invocation-write-scope`)" section of {{RESTACT}}), a call from a frame the
scope binds, through this interface or through `webhook` ({{webhook}}), MUST be refused with
`forbidden` unless the stored `$owner` of the connector object is the scoping caller. The
destination, the credential and the budget are the connector owner's, so a call through another
principal's connector would send out of the scope what the verb can read. The server decides this
from the connector object the call names and before it sends anything.

**Bounds.** A server MUST hold every call within these ceilings. A server MAY apply lower bounds
that a connector's `limits` ({{mediated-egress}}) names; nothing raises them.

* At most 64 `messages`, and at most 64 KiB of serialized request (`llm-request-too-large`).
* `max-output-tokens` clamped to at most 4096, never raised; absent, the connector's or the
  server's default applies.
* At most 4 calls per invocation tree, counted across the whole composition tree under its one
  shared bound (the "Composition" section of {{RESTACT}}), every attempt included (`llm-calls-exceeded`). The cap is fixed,
  not configurable, so no configuration turns a bounded tree into an agent loop.
* The wall-clock bound of a mediated call ({{mediated-egress}}). The call also counts against
  the server's limit on mediated calls in flight.

Text is the only content. Images, documents, tool definitions and tool results, structured-output
schemas, streaming, and multi-turn continuation handles are not part of `complete`; each would be a
new method with its own records, behind its own feature token, or a new interface (the "The guest contract (WIT)" section of {{RESTACT}}), never an overload of this one. Later usage counts, such as cache-write or reasoning tokens, likewise arrive as new methods or records, never as a change to `usage`.

**Output.** The completion `text` is opaque, untrusted data to the verb and to everything
downstream. The server never interprets, parses or executes it, and a verb that renders it does so
under the same rules as any other string. Text a verb stores carries no mark of where it came from,
so an application that needs to tell model output apart keeps that record itself. An error answered
by the provider is returned as `llm-upstream-error`, carrying the provider's status
and a bounded excerpt scrubbed as {{mediated-egress}} recommends.

**Execution locus.** A credentialed call runs only in the server process. A server that runs a
verb's frame in a separate worker process (the "Security Considerations" section of {{RESTACT}}) MUST NOT resolve a secret value in that
worker. It refuses `complete` there with `typed-call-unavailable-under-isolation` before any policy
read, budget reservation or network I/O, rather than handing the credential to a weaker locus.

## The budget {#llm-budget}

Every `llm` connector names a budget, and the server meters every call against it. A budget is two
kinds of ordinary governed object under a root path `<b>`: `<b>/state`, the aggregate, and
`<b>/ledger/<seq>`, one row per charge. An application that also spends on the owner's behalf
(its own model calls, for example) keeps its spend in the same budget, so one ceiling covers both.

The owner creates `<b>/state`; the server never does, and refuses a call whose budget state is
absent (`budget-unconfigured`). `<b>/state` MUST carry its own `$policy` whose `write` and `delete`
lists are exactly `["owner"]`; otherwise the server refuses to use it (`budget-ungoverned`), since a
principal able to write it could raise the ceiling. The calling principal needs no authority over
the budget: its authority is `read` on the connector.

**Metering tiers.** The connector's `meterTier` decides how a call is costed.

| Tier | Source of the figure | What it bounds |
|---|---|---|
| `0` | what the server observes: calls, bytes, wall time | Safety: the call ceiling and the principal's quota. Needs nothing from the provider and records no dollar figure. |
| `1` | the connector's `estimateUsdMicrosPerCall` | A spending cap applied before dispatch: each call reserves the estimate and settles at it. |
| `2` | the provider's reported token usage times the connector's `pricing` | Accuracy: the reconciled figure, rounded up to the micro, replaces the estimate. |

Bounds never depend on the provider's cooperation; only accuracy does. Every dollar figure a server
records is an estimate built from the provider's reported usage and the owner's stated prices, and
is marked as one; the server never knows what is really billed. At tiers 1 and 2 a server MUST
reserve before it sends and reconcile afterwards: the estimate is debited before the request leaves
and the real figure replaces it after, so the next call is gated on what was spent, and a crash in
between leaves a conservative reservation rather than an unrecorded spend.

**`<b>/state`.** Members the owner decides on are top-level, written only by the owner through the
data plane, and never written by the server:

| Member | Meaning |
|---|---|
| `ceilingUsdMicros` | The period's ceiling for the whole root. |
| `ceilingCalls` | The period's call ceiling, which also bounds a tier-0 connector. |
| `periodSeconds` | The period length. |
| `subCeilings` | JSON `{"<key>": {"ceilingUsdMicros": "<n>"}, …}`, keyed by a principal's budget key (below). A principal whose key is absent from it is bounded by the root ceiling only. |
| `totals` | The accrual envelope below, and the only member the server writes. |

Members that change when money is spent live inside `totals`, one JSON-encoded property, because a
compare-and-swap of a single property (`set-at-if`, the "Object Data Access" section of {{RESTACT-OBJECTS}}, or a conditional `PUT`) is the
only atomic write available to an application sharing the budget. Values are decimal-integer
strings unless noted.

| Sub-member | Meaning |
|---|---|
| `periodStart` | The start of the current period, in epoch milliseconds. |
| `spentUsdMicros`, `calls` | The period's running totals. |
| `reservedUsdMicros` | Open reservations. Written by the server only. |
| `lastPeriodSpentUsdMicros` | The previous period's spend. |
| `bySubject` | An object `{"<key>": {"spentUsdMicros", "reservedUsdMicros", "calls"}}`, keyed by the billed principal's budget key (below), an entry created at zero when first touched. Only the server writes `reservedUsdMicros`. |
| `nextLedgerSeq` | The key of the next ledger row, taken and incremented in the same write. |
| `openReservations`, `foldedReservations` | The server's record of reservations in flight and of expired ones (below). Written by the server only. A record that names the billed principal names it by its budget key. |

A server refuses a `state` whose `totals` is absent, is not a JSON object, or lacks a usable
`periodStart` or `nextLedgerSeq`, and one that carries `periodStart`, `spentUsdMicros`, `calls` or
`bySubject` at the top level instead of inside `totals` (`budget-unconfigured`). It never defaults
`periodStart` or `nextLedgerSeq`: a default would invent a period or renumber a ledger.

**Every writer carries through what it does not own.** A writer that rewrites `totals` MUST read
it, change only the sub-members it is entitled to, and write back every other sub-member, and
every other key inside a `bySubject` entry, unchanged. A writer that rebuilt the envelope from a
fixed list of keys would erase the other writer's members: an application that erased a server
reservation would over-admit, and a server that erased an application's member would lose its data.
A writer admitting its own spend MUST compare the ceiling against `spentUsdMicros +
reservedUsdMicros` plus the new charge, never against `spentUsdMicros` alone. Inside `totals` the
server writes only the sub-members above; outside it, only ledger rows.

**Write authority.** The server's budget writes pass through the same policy gate as any data-plane
write, evaluated as the stored `$owner` of `<b>/state`, and each is one conditional write of
`totals` (`If-Match` on the representation just read, the "Consistency" section of {{RESTACT}}) retried from a fresh
read on `412`. An application writes as the owner in the same way, so the two writers are
serialized by the ordinary conditional-write mechanism.

**Reserve.** Before any I/O the server reads `state`, settles expired reservations and rolls the
period over if it has ended (below). It then refuses `budget-exhausted`, naming the ceiling that
bound, when `calls + 1` exceeds `ceilingCalls`; or, at tier 1 or 2, when `spentUsdMicros +
reservedUsdMicros` plus the estimate exceeds `ceilingUsdMicros`; or, where `subCeilings` has an
entry under the billed principal's budget key, when the spent and reserved figures of that key's
`bySubject` entry plus the estimate exceed its ceiling. Otherwise, in one conditional write, it adds
the estimate to `reservedUsdMicros`, increments `calls` (and both in the billed principal's
`bySubject` entry), takes `nextLedgerSeq` as the row key and increments it, and records the
reservation; then it creates the ledger row. A row the policy gate refuses is `budget-ungoverned`,
and the server releases the reservation before refusing.

**Reconcile, release and expiry.** After the call the server replaces the reservation with the
actual figure: at tier 2 the reported usage times `pricing`; at tier 1, or at tier 2 when the
response has no usage, the estimate; at tier 0, zero. A call that failed after the request was sent
and reported no usage settles at the estimate, never at zero. A failure after the reservation but
before any byte is sent is released instead: the row is written terminal with no spend, and the
reservation and its count in `calls` are removed. A reservation still open three times the
mediated-call wall-clock bound after it was made is presumed lost to a crash and is folded into
`spentUsdMicros` at its estimate; a reconcile that arrives later corrects that figure once. A ledger
row becomes terminal at most once and is never rewritten afterwards.

**Rows.** Every row carries `kind`, `principal` (the billed principal's budget key, below),
`usdMicros`, `calls`, `estimate` (whether the figure is an estimate), `reservedAt` (epoch
milliseconds) and optionally `connector`. A row the server writes has `kind` `"verb-llm"` and also
carries `verb`, `meterTier` and, at tier 2, the token counts. A row is created with the `$owner` of
`<b>/state` and an explicit `$policy` whose `read` list is that of `state` at the time and whose
`write` and `delete` lists are `["owner"]`: whoever may read the aggregate may read its rows, and
only the owner edits history. A server places no meaning on a `kind` it did not write. No row
carries the prompt or the completion.

**Rollover.** The server, on every reserve, and an application, on each of its own writes to
`totals`, that finds `now ≥ periodStart + periodSeconds × 1000` MUST, in the same write and before
its own changes, set `lastPeriodSpentUsdMicros` to `spentUsdMicros`; set `spentUsdMicros`, `calls`,
and each `bySubject` entry's `spentUsdMicros` and `calls` to zero; and set `periodStart` to the
start of the period that contains `now` on the owner's grid,
`periodStart + ⌊(now − periodStart) / (periodSeconds × 1000)⌋ × periodSeconds × 1000`, not to `now`
itself, which would lengthen every quiet period by the gap. Reservations, `nextLedgerSeq` and the
server's reservation records carry over. Rollover happens lazily, on the first of those writes that
finds the period over, needs no timer, and is idempotent.

**Billing.** The billed principal is always the real caller, also under an authority switch
(the "Execution identity" section of {{RESTACT}}): a row's `principal`, the `bySubject` entry and
the sub-ceiling consulted are the caller's, as for quota.

**The budget key.** A budget names a billed principal only by its **budget key**: the principal's
subject as a verb owned by the budget's owner (the `$owner` of `<b>/state`) would read it from
`subject()` if that principal called it (the "Caller Identity" section of {{RESTACT}}). On a server
that discloses the real identity to verbs, and so advertises `identity-real`, the key is the real
subject. On any other server it is the principal's pairwise subject for the budget's owner,
computed as that section sets out, whether or not the server offers the `identity` interface; such
a server MUST NOT itself write a billed principal's real subject into `<b>/state` or a ledger row.
An anonymous billed principal, which reaches a budget only through a verb that runs as its owner,
has no subject; its key is the string `anonymous` on every server. So that no principal shares that
key, a server that discloses the real identity MUST refuse with `401` a credential whose subject is
that string. The key is the same in every budget one owner holds, on every node and across
restarts, and it is what that owner's verbs read for the principal: from `subject()`, or from
`invoker()` in a verb that runs as its owner and is granted the frame originator. Therefore:

* The owner can cap a principal, in any of its budgets, once it holds the key, which it finds in
  the principal's `bySubject` entry after its first charge, or reads in a verb it owns that the
  principal calls. It cannot compute the key from a subject it knows by name, so on a server that
  does not disclose the real identity it cannot cap a principal who has done neither.
* An application that records its own spend per principal in `bySubject` uses the same keys, or
  the sub-ceilings do not cover that spend.
* On a server that does not disclose the real identity, a replacement of its key or an operator's
  reassignment of the budget's owner changes every key; on any server, so does a change to whether
  it discloses the real identity. Entries already in `subCeilings` and `bySubject` then match no
  principal that spends: each sub-ceiling stops binding until the owner sets it again under the new
  key, while the root ceilings still bind.

Attribution of spend to a real subject is the operator's concern, outside the budget.

**Out of scope.** A server does not create `state`, prune the ledger (deleting rows is the owner's
business), reconcile rows it did not write, convert currencies, know real prices, or enforce one
ceiling across several budget roots.

## Codes and discovery {#llm-discovery}

The codes a refusal of `complete` carries, with the HTTP status class of each, are:

| Code | Status | Meaning |
|---|---|---|
| `forbidden` | 403 | the verb does not hold the capability of the interface it called, `llm` or `webhook` ({{webhook}}) |
| `forbidden-side-effect` | 403 | a `function` called `complete` or `post` |
| `connector-kind-mismatch` | 422 | the connector's `kind` does not fit the call: a `complete` through a connector whose `kind` is not `llm`, a `post` through one whose `kind` is not `webhook` ({{webhook}}), or a mediated call through a typed connector ({{mediated-egress}}) |
| `llm-provider-unsupported` | 422 | the connector names a registered provider the server does not implement |
| `llm-model-not-allowed` | 403 | the model is outside `models.allowed`, or none was named and the connector has no default |
| `llm-request-too-large` | 413 | too many messages, or too many request bytes |
| `llm-calls-exceeded` | 429 | the invocation tree has used its calls |
| `budget-unconfigured` | 422 | the connector has no budget, or its `state` is absent, malformed or owned by someone else, or a member of `state` the server needs has a value the budget's owner may not read; the answer does not name that member |
| `budget-ungoverned` | 403 | the budget's `state` is writable by someone other than its owner, or its ledger refuses the owner's row |
| `budget-exhausted` | 429 | a root or per-principal ceiling would be exceeded; the detail names which, but not the principal. Transient: the caller backs off, and the server does not retry |
| `typed-call-unavailable-under-isolation` | 501 | the server runs the frame where no secret may be resolved, a fixed property of its configuration |
| `llm-upstream-error` | 502 | the provider answered with an error |

A refusal under a rule this section takes from {{mediated-egress}} (authorization, destination
affinity, reach, or bounds) carries that rule's code from the table of {{egress-codes}}.

A server SHOULD audit every call as {{mediated-egress}} describes, adding the connector's kind and
provider, the model, the metering tier, the token counts, and the reconciled figure with its
estimate flag. Neither an audit record nor a ledger row ever carries the prompt or the completion:
they record that a call happened and what it cost.

**The interface.** The `llm` interface of the WIT package `rest-act:plugin` has one function,
`complete(completion-request) -> result<completion, invocation-error>` (feature `llm-connector`,
gated): one bounded, text-only model completion through a connector object. The "Guest Contract
(WIT package `rest-act:plugin`)" section of {{RESTACT}} lists it with the package's other
interfaces.

**Discovery.** A server that implements the `llm` interface and can place a mediated credential (a
source of secrets, {{secret-lookup}}, and a destination allowlist configured, {{mediated-egress}}) MUST advertise
`llm-connector`. The token is independent of `mediated-egress`: a server can offer the mediated call
without linking `llm`, and a server that links `llm` advertises its token whether or not it offers
the mediated call to embedders. A server that refuses `complete` in worker processes still
advertises it, since the interface links; the refusal is per call. A component that imports `llm` on
a server without the token is refused at upload (the "The guest contract (WIT)" section of {{RESTACT}}). A verb that holds the capability
reports `networkAccess` `"outbound"` in its descriptor (the "Discovery" section of {{RESTACT}}), which here means outbound
calls the server itself makes through connector objects, never a socket the verb holds, and lists
`rest-act:plugin/llm` among its `interfaces`. Its reported `world` MAY be the one it would target
without `llm`.

# Webhook Delivery (OPTIONAL, feature `webhook-connector`) {#webhook}

A server MAY let a verb send a signed webhook through a `webhook` capability interface the verb
imports. As with {{llm}}, the verb never reaches the network. It names a governed connector object,
and the server builds the request, signs it with the connector owner's key, a secret
({{secret-lookup}}), and sends it under the rules of the mediated outbound call
({{mediated-egress}}). The interface has one operation:

* `post(request) -> result<delivery, invocation-error>` sends one `POST` with JSON content to the
  connector's destination. The request carries `connector` (the connector's object path), `body`
  (a string holding the JSON text {{RFC8259}} to send) and an optional `id`. The delivery carries
  `status`, the HTTP status code the destination answered with, and the `id` the server sent.

The verb chooses only the content and, optionally, the message identifier. The method, the
destination, the request target, the content type and every header field are fixed by this section
and by the connector's owner. Every refusal is an `invocation-error` carrying a stable code
({{webhook-discovery}}), never a trap.

The capability is gated as `llm` is ({{llm}}): a server links it only for a component that imports
it, a verb holds it only when its deployment grants it with the flag `webhook=allow`
(the "Verb declaration (deployment profile)" section of {{RESTACT}}), and it is attenuated down a
composition tree. A call from a verb that does not hold it is refused with `forbidden`.

**Purity.** `post` is effectful. A `function` MUST NOT call it; a server refuses the call with `403`
`forbidden-side-effect`, and MUST reject at deployment, with `400` `forbidden-side-effect`, a
`function` whose component imports `webhook`, wherever the verb's own imports are known to it. A
delivery that has been sent is an external effect outside the invocation's atomic write set (the
"Consistency" section of {{RESTACT}}): a later trap rolls back the verb's object writes but not the
delivery. A server sends each `post` at most once and never retries it. A refusal does not carry an
identifier the server made, so a verb that may retry a `post` passes its own `id`, the same one on
every attempt, and a receiver can then drop the duplicate.

**The connector.** A connector used through `webhook` is a connector of {{mediated-egress}}, under
every rule there for its own `$policy`, its owner-only `write` and `delete`, reach, TLS, redirects
and bounds, with these members in addition (string values):

* `kind` (required): `"webhook"`. A call naming a connector of another kind is refused
  (`connector-kind-mismatch`).
* `path` (required): the request target, which matches `path-absolute` of {{RFC3986}}, optionally
  followed by `?` and a query, holds no space or control character, and is at most 2048 bytes.
* `signing` (required): `"standard-webhooks"`, the only value of this version. The server signs as
  the `standard-webhooks` scheme of {{RESTACT-HTTP-VERBS}} verifies.
* `secretRefs` (required): exactly one secret, whose value is the signing key in the form that
  scheme reads. A key that does not decode, or decodes to fewer than 16 bytes, is refused
  (`secret-too-short`), and a server MUST NOT refuse a longer key for its length, so a key that
  verifies under {{RESTACT-HTTP-VERBS}} signs on every server. The key is never placed in the
  request, so the scrub floor of {{mediated-egress}} does not apply to it.

A webhook connector MUST NOT carry `splice` or `pathPrefixes`: the connector's `path` and this
section fix the whole request, so there is no owner-written template and nothing a caller could
collide with. A connector that breaks a rule of this list is refused (`egress-connector-invalid`).

**The request.** The server sends `POST` to the connector's `destination` at its `path`, with these
header fields and no others, apart from `Host`, a `User-Agent` of the server's choosing, and the
fields that framing the content needs:

* `Content-Type: application/json`;
* `webhook-id`: the request's `id` or, when it has none, an identifier of that form the server
  makes with at least 128 bits from a cryptographically secure random source. An `id` is 1 to 64 characters,
  each an ASCII letter, a digit, `_` or `-`; any other `id` is refused (`invalid-input`);
* `webhook-timestamp`: the server's clock when it signs, as that scheme writes a timestamp;
* `webhook-signature`: `v1,` and the signature over the `webhook-id`, `.`, the timestamp, `.`, and
  the content, as that scheme computes it.

The content is the UTF-8 encoding of the request's `body`, unchanged. The server MUST refuse a `body` that is
not JSON text (`webhook-body-invalid`) or is larger than 64 KiB (`egress-bounds-exceeded`), before
it resolves the key.

**The answer.** The verb learns only the status. Every status, a `3xx`, `4xx` or `5xx` included, is
a delivery and returns `status`, since the destination has received the request by then. A server
never follows a `3xx`; unlike the mediated call, it does not report one as a refusal. The
server reads the destination's response content only within the bounds of {{mediated-egress}} and
returns none of it, or any response header field, to the verb, so the interface carries data out and
brings back nothing an outside service chose beyond a status code.

**Authorization.** The server evaluates the use-grant for the principal the calling frame runs as,
as {{llm}} does: `read` in the connector's own `$policy`, and a lookup that
decides that the principal may use the secret and that the secret is bound to the connector
({{secret-lookup}}). An anonymous principal and a path-scoped sub-token are refused. A verb that
runs as its owner and imports `webhook` sends through its owner's connector for every principal its
`execute` policy admits; that policy is then the effective policy for who may cause a delivery, and
an owner SHOULD narrow it.

**Bounds.** At most 8 calls of `post` per invocation tree, counted across the whole composition tree
under its one shared bound (the "Composition" section of {{RESTACT}}), every attempt included
(`webhook-calls-exceeded`). Each call is a mediated call for the wall-clock bound and the limit on
mediated calls in flight ({{mediated-egress}}). A server MAY apply lower bounds that a connector's
`limits` names; nothing raises them.

**Execution locus.** As for `complete` ({{llm}}), a server MUST NOT resolve the signing key in a
worker process that runs a verb's frame. It refuses `post` there with
`typed-call-unavailable-under-isolation` before any policy read or network I/O.

## Codes and discovery {#webhook-discovery}

The codes a refusal of `post` carries, beyond those {{llm-discovery}} defines and uses alike
(`forbidden`, `forbidden-side-effect`, `connector-kind-mismatch` and
`typed-call-unavailable-under-isolation`), are:

| Code | Status | Meaning |
|---|---|---|
| `webhook-body-invalid` | 422 | the `body` is not JSON text |
| `webhook-calls-exceeded` | 429 | the invocation tree has used its calls |

A refusal under a rule this section takes from {{mediated-egress}} (authorization, destination
affinity, reach, or bounds) carries that rule's code from the table of {{egress-codes}}. A
destination that could not be reached is `egress-upstream-error`.

A server SHOULD audit every call as {{mediated-egress}} describes, adding the connector's kind, the
`webhook-id` and the status. No audit record carries the content.

**The interface.** The `webhook` interface of the WIT package `rest-act:plugin` has one function,
`post(webhook-request) -> result<webhook-delivery, invocation-error>` (feature `webhook-connector`,
gated). The "Guest Contract (WIT package `rest-act:plugin`)" section of {{RESTACT}} lists it with
the package's other interfaces.

**Discovery.** A server that implements the `webhook` interface and can place a mediated credential
MUST advertise `webhook-connector`, independently of `mediated-egress` and `llm-connector`. A
server that refuses `post` in worker processes still advertises it, since the interface links. A
component that imports `webhook` on a server without the token is refused at upload (the "The guest
contract (WIT)" section of {{RESTACT}}). A verb that holds the capability reports `networkAccess`
`"outbound"` in its descriptor, as {{llm-discovery}} describes, and lists `rest-act:plugin/webhook`
among its `interfaces`.

# Security Considerations {#connectors-security}

The requirements that keep a credential from leaking are in the sections that define each feature.
This section adds no requirement. It lists them by the party they constrain: the verb, the caller,
and the owner of a connector or a secret.

* A verb never holds a socket or a credential value. It can ask for a completion only through a
  connector whose use-grant its frame's principal holds, within the call cap of its invocation tree
  and the ceilings of the connector's budget, and the text it gets back is untrusted data ({{llm}},
  {{llm-budget}}). A verb that runs as its owner spends the owner's connector for every principal
  its `execute` policy admits, so that policy is then the effective spend policy ({{llm}}). It
  can send a webhook only as JSON content to a destination and path that a connector's owner fixed,
  signed with a key it never sees, and learns only the status ({{webhook}}). The content is
  whatever the verb chose, so a verb that may read data can send it to that destination: holding
  `read` on a webhook connector is a grant to send data there.
* A caller's headers, body and request target are data. A `${secret:` placeholder is honored only
  in the connector owner's `splice` templates, a secret is used only when it is bound to the connector, and the server connects only to a destination that the operator's configuration
  admits, at an address that passes the range check unless the operator has explicitly acknowledged
  that destination as a deterministic test harness, without following a redirect ({{mediated-egress}}). Holding `read` on a connector lets a caller have the server splice the
  owner's credential into a call; it never lets the caller see the credential.
* A secret travels only as the `value` of a `PUT` under `/secrets`, which no code sees: no verb, hook or
  accessor runs for the request, and none can name the path or read the record ({{secret-reach}}). The
  value goes to the secrets backend and appears in no answer, log, event, operation record, idempotency
  ledger or audit record ({{secret-lookup}}, {{secret-requests}}). A server without the token answers
  `404` and stores nothing, but the value has by then crossed the network and any proxy in front of the
  server, so a client checks for the token first. The same holds for a client with the wrong base URL.
* A secret's value in a query parameter would reach access logs before a server could refuse it, so a
  client sends one only in the content of a `PUT`.
* A secret's name is not secret. It appears in connectors, in deployments, in audit records and in the
  listing of whoever may read the secret. A caller who may not read a secret and tries to create one of
  the same name learns that the name is taken, as in the object tree. A name should therefore say
  nothing that its owner would not publish.
* A connector and a verb with `verify` name a secret by its name alone. After a `DELETE`, whoever may create
  a secret of that name can put a value of their own there and bind it to the same use. An owner therefore
  changes or removes what names a secret before deleting it.
* An application that supplies secrets makes the decisions that this document makes for a secret under
  `/secrets` ({{secret-lookup}}). A lookup that ignores the use lets every connector and every webhook route
  whose author can name a secret spend it.
* The MCP facet cannot reach `/secrets`, but a server cannot tell a third-party MCP wrapper
  that calls it over plain HTTP from any other client, so that rule does not keep a secret out of
  a model's context where such a wrapper is in use.
* The server refuses a call through a connector whose own `$policy`
  does not limit `write` and `delete` to its owner, and refuses to use a budget `state` whose own
  `$policy` does not, since those objects decide where a credential goes and how much may be spent
  ({{mediated-egress}}, {{llm-budget}}).
* A budget records, for each principal billed to it, what it spent and when, under its budget key
  ({{llm-budget}}). The key is what the budget owner's own verbs read for that principal, so on a
  server that does not disclose the real identity the budget tells its readers no more about who
  the principal is than those verbs are told; on one that does, it names real subjects, as every
  verb is then told them. It is still a record of each principal's use of the owner's connectors,
  which the owner can join to whatever its verbs keep under the same key, and whoever may read
  `<b>/state` reads it too, since each row takes the `read` list `state` had when the row was
  created. A verb of another owner that spends through the connector and may read the budget can
  see which entry its own call changed, and so pair the budget owner's key for its caller with its
  own: a match by the time of a call, as the "Security Considerations" section of {{RESTACT}}
  describes. An owner who does not want its callers' spending seen keeps `read` on `<b>/state` to
  itself from the start, or narrows `read` on the rows already written as well.

The security considerations of {{RESTACT}} apply.

# IANA Considerations {#connectors-iana}

This document requests the following registrations in registries that {{RESTACT}} creates, and one
new registry.

* In the "REST:ACT Feature Tokens" registry: `secrets-management` ({{secrets-management}}),
  `mediated-egress` ({{mediated-egress}}), `llm-connector` ({{llm}}) and `webhook-connector`
  ({{webhook}}).
* In the "REST:ACT Error Codes" registry: the codes in the tables of {{egress-codes}},
  {{llm-discovery}} and {{webhook-discovery}}, except `forbidden` and `forbidden-side-effect`,
  which {{RESTACT}} registers.
* In the "REST:ACT Capability Interfaces" registry: `rest-act:plugin/llm` ({{llm}}) and
  `rest-act:plugin/webhook` ({{webhook}}).
* A **"REST:ACT LLM Providers"** registry of the versioned wire-protocol identifiers an `llm`
  connector names in `provider` ({{llm}}), registration policy Specification Required {{RFC8126}};
  initial entry `anthropic-messages/v1`, in `registries/llm-providers.md`. A row pins the provider's
  wire format at a fixed API version, so a changed format is a new identifier, never an edit to a
  registered one.
