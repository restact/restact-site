---
title: "REST:ACT Objects and Data"
abbrev: "REST:ACT Objects"
docname: draft-byrd-restact-objects-00
category: exp
submissiontype: independent
ipr: trust200902
area: "Applications"
keyword:
  - REST
  - WebAssembly
  - object data
  - authorization
  - capability security
stand_alone: yes
pi: [toc, sortrefs, symrefs, comments]
author:
  -
    ins: N. Byrd
normative:
  RFC9110:
  RFC8785:
  RFC6839:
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
  RFC7396:
  AIP136:
    title: "AIP-136: Custom Methods (Google API Improvement Proposals)"
    target: https://google.aip.dev/136
  AIP158:
    title: "AIP-158: Pagination"
    target: https://google.aip.dev/158
  AIP160:
    title: "AIP-160: Filtering"
    target: https://google.aip.dev/160
  AIP161:
    title: "AIP-161: Field Masks"
    target: https://google.aip.dev/161
  JSONAPI:
    title: "JSON:API v1.1"
    target: https://jsonapi.org/format/

--- abstract

REST:ACT lets clients invoke server-side programs called verbs over
HTTP. This extension defines how a verb can read or change stored data
and how a server can use a verb to handle requests for that data.

It also defines object listings and queries, property storage and
access controls, policy inheritance, object binding, binary values
and a JSON:API representation. Clients can use conditional requests
to protect concurrent edits and deployment history to restore earlier
code. Servers advertise these optional features individually.

--- middle

# Introduction {#objects-introduction}

A library member renews a loan. The next time the member checks
the due date, the new date appears.

~~~
GET  /act/loans/42:due    June 4
POST /act/loans/42:renew
GET  /act/loans/42:due    June 18
~~~

Both {{RESTACT}} verbs use the `dueDate` property of `loans/42`.
The `due` function reads it. The `renew` action checks eligibility
and updates it. The `object` interface ({{object-data}}) gives both
verbs access to the same data, subject to grants and policy.

A librarian can also change how `due` formats dates. This extension
lets an editor detect a concurrent edit ({{verb-conditional}}) or
restore earlier code ({{verb-history}}). Restoring the old format
leaves the new due date in place.

## Relationship to REST:ACT {#objects-relationship}

The "Extension specifications" section of {{RESTACT}} governs which
requirements apply.

* **Servers.** A server advertises each feature it offers that has a
  token. A section's server requirements apply only to servers that
  advertise a token the section names, as listed below. If a requirement
  also depends on a feature or mechanism from another document, such as
  a delegated credential, it applies when the server also offers that
  feature or mechanism. A requirement on a mechanism with no token,
  such as a lifecycle hook outside the data-plane CRUD subset, applies
  to every server offering that mechanism.
* **Clients and verb authors.** A client does not assume support for
  a feature whose token is absent. Requirements on clients or verb
  authors apply to everyone in that role using the feature or mechanism
  concerned.

| Feature tokens | Section |
|---|---|
| `object-listing`, `object-query`, `object-listing-prefix` | {{object-listing}} |
| `object-binding`, `ancestor-creation-guard` | {{object-binding}} |
| `delete-refuse-cascade` | {{object-binding}} |
| `object-policy-inheritance`, `inherited-matcher`, `governed-creation` | {{object-policy-inheritance}} |
| `object-read-inheritance` | {{object-read-inheritance}} |
| `object-list-policy` | {{object-list-policy}} |
| `jsonapi` | {{optional-json-api-representation}} |
| `verb-history` | {{verb-history}} |
| `verb-conditional-requests` | {{verb-conditional}} |
| `object-data-access`, `object-data-read`, `object-cas`, `object-update`, `verb-object-query`, `verb-object-query-select`, `object-self-path`, `object-remove`, `object-delete`, `object-set-subject`, `object-binary`, `object-binary-write` | {{object-data}} |
| `sealed-subjects` | {{sealed-subjects}} |
| `active-properties`, `set-list-accessors`, `bare-path-accessor-dispatch` | {{active-properties}} |
| `data-properties`, `property-inheritance`, `property-defaults`, `put-null-removes` | {{data-properties}} |
| `binary-values` | {{binary-values}} |
| `object-set-invoker` | Registered and reserved. No server advertises it yet. |

Most of these features only add requirements. Six of their tokens change a rule of {{RESTACT}},
each at the extension point that the "Extension specifications" section of {{RESTACT}} names for it, and
only while the token is advertised:

* `put-null-removes` gives a `null` member of a `PUT` a meaning: it removes the property (E5).
* `object-policy-inheritance` supplies the policy of an object that stores no `$policy` of its own:
  that of its nearest governing anchor (E6).
* `object-read-inheritance` supplies the `read` list of an object that stores no `$policy` of its own
  and has no governing anchor: that of the nearest object above it that stores a `$policy`, when that
  policy hands reading down (E6).
* `object-list-policy` lets a `$policy` name who may learn that the object exists, apart from who may
  read it (E14).
* `active-properties` and `bare-path-accessor-dispatch` serve data-plane methods through accessor
  verbs, whose `execute` policy then governs the method (E7).

A credential's own bounds, wherever this document checks them, are the bounds that an advertised
extension sets on the credential. Such bounds only narrow what the credential may do, which the
"Extension specifications" section of {{RESTACT}} lets any extension do.

{::boilerplate bcp14-tagged}

# Object collection listing {#object-listing}

A server MAY support enumerating the objects that have stored data. When it does, it advertises the
`object-listing` token (distinct from the `data-plane` token for the object data plane itself) and
answers `GET` at the API root (`/act`, the "API root" section of {{RESTACT}}) with a JSON object whose `objects` member lists each
client-addressable object the caller may read, as `{ "path", "properties" }` entries (`properties`
is the count of caller-readable members). Where the policy of an object has a `list` member,
{{object-list-policy}} decides whether the listing has an entry for the object and what the entry holds; the rest of
this paragraph covers every other object. The listing MUST be filtered by the same per-property read
authorization as `GET` on the object itself, so it never reveals an object — or a property count —
the caller could not already read directly. An object the caller can read but that has zero
caller-readable members MAY be listed with `properties: 0` ONLY when the caller could read the object
directly anyway — for example an empty object the caller OWNS; an object the caller does NOT own and
none of whose members are readable by the caller MUST be omitted entirely (no existence oracle). The reserved internal namespace
(object keys beginning with `@`) MUST NOT appear.

A server SHOULD paginate the listing ({{AIP158}}): it MAY accept a `pageSize` and a `pageToken` and
return a `nextPageToken` when more results remain, and MAY impose a maximum page size, so a single
request cannot force unbounded work. Because the listing shows what the caller may
read or may list, on an anonymous, public-read deployment it is anonymously enumerable (as the data plane itself
is); a server exposing it to untrusted callers SHOULD require authentication and apply rate limiting.

A server that advertises the `object-query` token MAY further accept a `filter` parameter
({{AIP160}}) and a `readMask` parameter ({{AIP161}}) on the listing. The `filter` restricts the
result to objects matching the expression — at minimum a single `key=value` property equality — and
a `key=value` literal matches a stored string byte-for-byte, and any other stored value whose canonical
form {{RFC8785}} equals the literal parsed as JSON (so `n=3` matches `"3"` and `3`).
`readMask` is a comma-separated set of property names whose values are projected into a `values`
member on each entry. Both MUST operate over only the caller-readable members: a property the caller
cannot read MUST NOT match a `filter` and MUST NOT be projected by `readMask`, so neither parameter
reveals a value the caller could not already read with `GET` on the object. A malformed `filter`
SHOULD be rejected with a `400` problem (`invalid-filter`) rather than answered with an empty
result.

The field mask has two spellings on this listing. `readMask` is the preferred one, the spelling of
the "Collections: Listing, Pagination, Filtering, Field Masks" section of {{RESTACT}}, and a client
SHOULD send it. `read_mask` is an alias with the same meaning, kept for clients written before
`readMask` was accepted here. A server that accepts either MUST accept both. A request MAY carry
both when their decoded values are identical, and is then treated as carrying one; a server MUST
reject with a `400` problem (`invalid-input`) a request that carries both with values that differ,
and MUST NOT let either one win.

A server that advertises the `object-listing-prefix` token accepts a `prefix` parameter on the
listing. Its value, decoded as `application/x-www-form-urlencoded` (so `+` is a space and `%2B` a
literal `+`), is either empty, which is the same as no `prefix`, or ends in `/`. The server MUST then
list only objects whose path begins with that value, compared code point by code point,
case-sensitive and with no normalization: `ws/1/` lists every object below `ws/1` and not `ws/1`
itself. The prefix only narrows the listing; authorization, `filter`, `readMask`, pagination and
any page-size limit apply exactly as without it. A server first removes one leading `/` from the
value (the "API root" section of {{RESTACT}}), so `/ws/1/` is the prefix `ws/1/` and `/` alone is
the empty prefix. A server MUST reject with a `400` problem
(`invalid-input`) a non-empty prefix that does not end in `/`, and a prefix that no object path can
begin with: one that still begins with `/`, contains `//`, or has a segment beginning with `@`. It MAY
reject a prefix holding a character it cannot store in the same way. A prefix is judged by its form and
never by its length: a server that limits the length of an object path MUST NOT reject a prefix as
longer than that limit, and the listing under such a prefix is empty. A limit on the size of the whole
request still applies. The trailing `/` keeps a timed
probe to whole path segments ({{objects-security}}). A `pageToken` is bound to the prefix it was issued
under, and the server MUST reject it with a `400` problem (`invalid-input`) when it arrives with a
different prefix or none. A server that does not advertise the token may ignore the parameter, so a
client MUST NOT send it unless the token is advertised.

# Object Binding {#object-binding}

A verb is always *bound to* an object — the object named before the colon in its definition path. How
that binding relates to the **existence** of the object varies by deployment: in a function-as-a-
service style, a verb is a free-standing program and the object is merely an addressing handle; in an
object-oriented style (the MOO lineage, after which the "The simple (MOO-style) profile" section of {{RESTACT}} is named), the
object is a first-class entity that must exist before a verb can be defined on it, and it *owns* its
verbs. Rather than prescribe one, this
document defines a vocabulary of **object-binding modes** and requires a server to advertise the one
it enforces in discovery, as the `objectBinding` member of the discovery document's `service`
object: `strict` under `strict`, and under `implicit` either `implicit` or no member at all (the "Discovery" section of
{{RESTACT}}). This is server policy, not a per-verb declaration; a server MUST NOT advertise a mode it
does not enforce.

The modes are:

* **`implicit`** — the object and the verb plane are independent. Deploying a verb neither requires
  nor creates the object it binds to, and an object's stored data is independent of the verbs defined
  on it. It is the mode {{RESTACT}} defines and assumes, and a server whose discovery document
  names no mode uses it (the "Conformance and Feature Discovery" section of {{RESTACT}}). Which mode a server uses by default, and when
  it warns its operator, follows the "Conformance and Feature Discovery" section of {{RESTACT}},
  which binds every server that supports `strict`.
* **`strict`** — the object is the entity that owns its verbs. Deploying a verb on an object that
  does not yet exist MUST be refused (a `409`) rather than creating the object. A caller that wants
  a verb on a new object creates the object first, for example with a data-plane `PUT` (the "Object
  data (the noun)" section of {{RESTACT}}), and then deploys. The two requests are not atomic, so a
  refused deploy leaves the object in place, owned by the caller.

`strict` tests existence against the **deepest concrete ancestor** of the verb's binding path: the
longest prefix of literal (non-wildcard) segments. A verb
bound to a concrete object (`a/b:verb`) tests `a/b`; a *bound* entity verb whose path ends in a
wildcard (`counters/{id}:verb`) tests its concrete collection ancestor (`counters`); an **unbound**
verb (`/:verb`) binds to no concrete object and is exempt from this test. A verb whose binding path
*begins* with a wildcard (`{id}:verb`) has no concrete ancestor yet binds to every entity; under
`strict` a server MUST refuse it with `409` (`object-binding`), since it owns no object, rather
than treat it as exempt. Both are verbs at root scope, and on a server with authentication
configured the "Verbs at Root Scope" section of {{RESTACT}} admits only an operator subject to
define, replace or roll back either one, in every mode; the exemption of the unbound verb does not
lift that rule. On such a server under `strict`, a caller who is not an operator subject and
asks to define a verb whose binding path begins with a wildcard receives the `403` (`forbidden`) of
that section, which a server decides before this `409`. Existence is tested against
the server's object registry, not against the caller's read authorization: an object the caller may not
read still exists for this test and is subject to the authorization rule below. Only the answer such
a caller receives differs ({{objects-non-reader}}).

Under `strict`, because the object owns its verbs, a server MUST require that the caller is
authorized to **write** the object before defining, replacing, or removing a verb on an object that
already exists — whether the verb is created by upload or by writing its `code`/`policy` property
(the "Verb properties (the program itself)" section of {{RESTACT}}). Defining a verb on an object owned by another principal MUST be refused
(`403`, or, to a caller who may not read the object, the answer an absent object would get,
{{objects-non-reader}}), and the existence rule above applies equally to these property writes (a `strict`
server MUST NOT let `PUT …:verb/code` shadow a verb onto a non-existent object); the one exception is the
`props` write that {{data-properties}} permits, which defines no verb. These rules keep every verb on
an object within the authority of that object's owner, so the cascading `DELETE` below can never
remove a verb the caller could not have removed directly.

**Ancestor creation.** Under `strict`, or on a server that advertises
`object-policy-inheritance` or `object-read-inheritance`, an object's ancestors carry authority over it: definitions bound on
an ancestor resolve for it (the "Verb Resolution and Inheritance" section of {{RESTACT}}), lifecycle hooks bound there observe its writes
(the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}), a governing anchor governs its policy ({{object-policy-inheritance}}), and a policy that hands reading
down decides who may read it ({{object-read-inheritance}}). Such a
server, when it has authentication configured, MUST refuse a write that would create an object
while any object stored below the new object's path is owned by a principal other than the
principal the write would record as the new object's owner, with `409` (`ancestor-claim`). For
this rule, an object with no recorded owner and an object owned by the anonymous identity are each
foreign to every writer. (The "Ownership is fixed" section of {{RESTACT}} treats the first as owned
by the anonymous identity only for its own rule and for a `$policy` write.) The refusal MUST NOT identify the object below or its
owner, and SHOULD state that resubmitting the request unchanged will not succeed. A server
evaluates this rule after every other check that would refuse the write (authentication, the
creation rule of a governing anchor, and write authorization); a write refused for another
reason receives that refusal. A server MAY bound the work it spends on this check. A creating
write whose check reaches the bound is refused as if such an object existed, and the refusal's
status, code and detail MUST NOT reveal which of the two occurred. The rule applies to every
interface that can create an object, including a verb's object writes. For a write a verb performs,
a server reports the refusal to the verb as that write's error with this code where it can decide it
at the write; a refusal it can decide only
when the invocation's writes commit discards them as the "Consistency" section of {{RESTACT}} specifies. A server MAY
exempt operator subjects (the "Operator Subjects" section of {{RESTACT}}: never a role, group,
scope, claim, `public` or `owner` matcher, never the anonymous identity, a path-scoped sub-token or
a delegated request), for requests whose write the server performs itself rather than through a
verb (including an accessor) or hook, and MUST NOT extend that exemption to a write performed by a
verb or hook. The rule governs creation only: it does not remove, re-own or refuse objects or
verbs that already exist, and does not restrict creating an object below an existing one. A server
with authentication configured that enforces it advertises the `ancestor-creation-guard` feature
token, and MUST do so whenever its advertised object-binding mode is `strict` or it advertises
`object-policy-inheritance` or `object-read-inheritance`.

Object **deletion** is symmetric with the mode. Under `strict`, `DELETE` on an object removes
the object together with the verbs bound *exactly* to it (not those merely inherited from an ancestor
or matched through a `{id}` pattern, which belong to other objects) and any object-scoped state those
verbs declared; under `implicit`, `DELETE` removes only the object's stored data and leaves its verbs
in place. The cascade MUST be **fail-closed**: a server MUST refuse the object `DELETE` (rather than
remove anything) unless the caller is authorized to delete *every* verb the cascade would remove — the
same authority a direct `DELETE /obj:verb/code` requires — so the cascade can never remove a verb the
caller could not have removed directly. The same `DELETE` also removes every definition whose
binding path's deepest concrete ancestor is the deleted object, under the same fail-closed precheck.
Removing a verb (`DELETE /obj:verb/code`) never deletes the object in any mode. In every mode, on a
server that advertises `object-policy-inheritance`, the `DELETE` of a governing anchor is subject
to the further rule of {{object-policy-inheritance}}.

Under `strict`, a server MAY let a `DELETE` at a path that holds no object remove the verb
definitions that the same `DELETE` of an object there would remove, together with the object-scoped
state those verbs declared. It MUST do so only when the caller is authorized to manage every one of
them, and MUST otherwise answer not-found, as for a path with no such definition. The rules below for verbs that
lend authority or see the originator and for verbs with a closed declaration apply unchanged.

**Verbs that lend authority or see the originator.** Under `strict`, a `DELETE` on an object MUST
NOT remove a verb that runs as its owner (the "Execution identity" section of {{RESTACT}}) or a verb
with the invoker grant where supported (the "Caller Identity" section of {{RESTACT}}), including one
deployed while the request is processed. While the cascade would remove such a verb, the server MUST
refuse the `DELETE` with `409` (`object-binding`), removing nothing. Who owns the verb makes no
difference. A client deletes each such verb first (`DELETE /obj:verb/code`) and then the object, with which the
remaining verbs are removed, subject to the next rule.

**Verbs with a closed declaration.** On a server that implements `data-properties` and accepts declarations
through `props`, the server MUST refuse a `DELETE` on an object under `strict` in the same way while the cascade
would remove a verb with a closed declaration ({{data-properties}}) and an object that the declaration might
govern is stored below the deleted one. The exception of that section for another definition with the same
`read` list applies here too, but a definition that the same `DELETE` would remove does not count. A client
opens the declaration as that section describes and then repeats the `DELETE`.

The server evaluates these two rules after every other check that would refuse the `DELETE`, except the
`governing-anchor` rule of {{object-policy-inheritance}}, so the refusal reaches only a caller
authorized to remove every verb the cascade would remove. The problem MUST carry the extension member
`restact_blocking_verbs`, a JSON array of strings: the definition path of each verb that blocks the
`DELETE`, as the discovery document writes it. A server MAY limit the number of entries to a bound
that it documents. The bound MUST be at least one, and an array of that length may be incomplete. The
refusal SHOULD state that resubmitting the request unchanged will not succeed. This document defines the member
for the refusals of these two rules and for that of `_cascade=refuse` below only.

~~~json
{ "status": 409, "restact_code": "object-binding",
  "restact_blocking_verbs": [ "notes/{id}:archive", "notes:purge" ] }
~~~

**Refusing the cascade (OPTIONAL, feature `delete-refuse-cascade`).** A client can ask that a
`DELETE` remove no verb, for example because the person it acts for may delete data and not code:

~~~
DELETE /act/notes/42?_cascade=refuse
~~~

A server that advertises the token accepts the query parameter `_cascade` on the `DELETE` of an
object, with the value `refuse`. While that `DELETE` would remove any verb, including one deployed
while the request is processed, the server MUST refuse it with `409` (`object-binding`), removing
nothing. The refusal is evaluated where the two rules above are and carries `restact_blocking_verbs` in the
same way, listing any verb the cascade would remove. The parameter changes no answer that is decided
before this refusal: a caller whose `DELETE` is refused by an earlier check gets the same refusal with
it.

Under `implicit` a `DELETE` removes no verb, so the parameter has no effect there. The same holds for a
`DELETE` served by a deployed accessor, whose own delete never removes a verb ({{object-data}}); the
accessor does not receive the parameter.

A server MUST refuse any other value, and a request that carries the parameter with two different
values, with `400` (`invalid-input`) and a detail that names the parameter. It MUST refuse in the same
way, changing nothing, a request on a verb property (the "Verb properties (the program itself)"
section of {{RESTACT}}) that carries the parameter with any value. A `DELETE` of a verb's `code`
that ignored it would remove a verb for a client that asked for the opposite. A server that does not
advertise the token refuses the parameter as one it does not recognize (the "Object data (the
noun)" section of {{RESTACT}}). A client MUST NOT rely on that refusal, since the `DELETE` it guards
cannot be undone: it checks the token first.

The mode governs **deployment and deletion** only; it does not change **invocation**. A deployed verb
is still invoked on any concrete object the resolution rules (the "Verb Resolution and Inheritance" section of {{RESTACT}}) match — including an
entity instance that does not yet hold data — and the verb's own writes bring that instance into
existence, exactly as under `implicit`.

# Prefix-inherited object policy {#object-policy-inheritance}

A server MAY additionally support **prefix inheritance** of object policy, advertised as the
`object-policy-inheritance` feature. When supported, `$policy` accepts an OPTIONAL boolean member
`inherit`; a policy with `inherit: true` is a **governing anchor**. The effective policy for an
object is resolved as: (1) if the object stores its own `$policy`, that
policy governs, with `owner`/`prop:` matchers resolving against the object's own `$owner`/members;
(2) otherwise, the nearest strict ancestor (by path hierarchy, nearest first) whose stored `$policy`
is a governing anchor supplies the WHOLE effective policy, with its `owner`/`prop:` matchers
resolving against the ANCHOR's `$owner`/members — an unmarked ancestor policy governs only its own
object and is skipped in this walk; (3) otherwise {{object-read-inheritance}} applies where the server
advertises it, and the omitted-policy defaults decide what it leaves open. A server that does not
advertise the feature refuses `inherit: true`, as the "Native representation" section of {{RESTACT}}
requires.

Under a governing anchor the effective policy governs descendants **absolutely**: a descendant's own
`$owner` receives no exemption (so revoking a subject at the anchor revokes it everywhere beneath).
Two rules protect the tree: **creation** — a first write that would create a new object under a
governing anchor MUST be admitted by the anchor's `write` policy before first-writer-owns assigns
`$owner` (a denied create behaves as not-found when the creator also cannot read the location, else
as forbidden); and **descendant-policy management** — writing a descendant's own `$policy` (including
that of a descendant that is itself a governing anchor) under a governing anchor is a **manage** act that MUST require the anchor's owner,
in place of the descendant's own (the "Native representation" section of {{RESTACT}}). Where somebody
else owns the descendant, that `$policy` names `read`, `write` and `delete`, and `owner` in it admits
the descendant's owner, not the anchor's (the "Authorization policy" section of {{RESTACT}}). Creating
an object is also subject to the ancestor-creation rule ({{object-binding}}). An object's own declared-member ACLs, and the rule that ownership is fixed
(the "Ownership is fixed" section of {{RESTACT}}), are unchanged by inheritance. When the feature is enabled, `?meta=policy` gains an additive
`source` member — `"self"`, `"default"`, or the governing anchor's path — reporting where the
effective policy came from; the `raw=1` view is unchanged (the object's own stored record, including
an `inherit` marker if present). Under this feature the access read of {{RESTACT}} (`?meta=access`, feature `object-access-read`) reflects the governing anchor's policy and does not name the anchor. An object's entity tag covers only its own stored `$policy` (the
"Consistency" section of {{RESTACT}}): changing a governing anchor's policy changes the anchor's tag
and not the tags of the descendants it governs, so a client that rewrites a descendant's policy from
its inherited view cannot make that write conditional on the anchor's.

**Adding to the policy above (OPTIONAL, feature `inherited-matcher`).** An object that stores its own
`$policy` takes nothing from above. A document that one more person should read would have to repeat
its folder's list, and would miss every later change to that list. The matcher `inherited` in the
`read` list of an object's `$policy` adds the readers from above:

~~~ json
{"$policy":{"read":["inherited","sub:guest"]}}
~~~

A server that advertises `inherited-matcher` MUST also advertise a feature through which an object
takes its policy from above, such as `object-policy-inheritance`. It MUST resolve the matcher in this
way for every decision to read the object, whichever interface makes it:

* It stands for the policy that would come to the object from above if the object stored none. Under
  this section that is the policy of the nearest governing anchor strictly above it. The matcher
  admits a principal exactly when the `read` list of that anchor does, with `owner` and `prop:`
  matchers resolving against the anchor. The object's other entries resolve against the object.
* The `read` list of that anchor can itself hold `inherited`, which is then resolved in the same way
  from above the anchor. The search only goes up the path, so it ends.
* Where nothing above the object supplies a policy, it admits nobody. It never stands for the
  omitted-policy defaults.
* A server that cannot read a policy that the answer depends on MUST NOT admit the principal, and
  SHOULD answer with a server error (`5xx`) rather than as for an absent object.

The object keeps a policy of its own in every other respect. Its `write` and `delete` lists decide
alone, writing its `$policy` is the manage act described above, and `?meta=policy` reports `source` as
`"self"` and shows `inherited` as an entry of `read`.

**Deleting a governing anchor.** Deleting a governing anchor removes the policy it supplies, as
removing its `$policy` does ({{data-properties}}): each descendant that stores no `$policy` of its
own and has no nearer governing anchor would fall to the next governing anchor above it, or would have
none and leave the control of the anchor's owner. Two rules therefore govern a `DELETE` of an
object whose stored `$policy` is a governing anchor. First, the delete needs, in addition to the
`delete` policy, exactly the authority that writing that object's `$policy` needs there; a caller
without it is refused as a caller the `delete` policy refuses is (`403`, or the non-reader answer
of {{objects-non-reader}}), whether or not the anchor has descendants. Second, a server MUST refuse
the delete with `409` (`governing-anchor`), removing nothing, while any object exists below the
anchor whose effective policy the anchor supplies, whole or through an `inherited` matcher, that is,
one that stores no `$policy` of its own or one whose `read` list holds `inherited`, and that has no
nearer governing anchor above it. Any other descendant does not block the delete. The server evaluates the second rule after
every other check that would refuse the delete (authentication, both authorities above, the
authority over the verbs a cascading delete would remove, and the refusal of a cascade that would
remove a verb that runs as its owner or has the invoker grant, or any verb where the request carries
`_cascade=refuse`, {{object-binding}}); a delete refused for another reason receives that refusal,
so the `409` reaches only a caller who would otherwise have been allowed. The refusal MUST NOT
identify a descendant, and SHOULD state that resubmitting the request unchanged will not succeed. A
server MAY bound the work it spends on this check. A delete whose check reaches the bound is refused
as if such a descendant existed, and the refusal's status, code and detail MUST NOT reveal which of
the two occurred. A server SHOULD make the check and the removal one step, so that an object created
below the anchor in between is not left ungoverned. An owner who means to remove the anchor first
deletes the descendants it governs, gives them policies of their own without `inherited`, or removes the anchor's policy
or its `inherit` marker with a `$policy` write, which the owner's authority already covers; an
object whose stored `$policy` is no longer a governing anchor is deleted under the `delete` policy
alone. The rule applies to every interface that can delete an object, including a deletion a verb
performs where an advertised feature lets a verb delete one (`object-delete`, {{object-data}}), for
which the authority is that of the principal the deletion runs as. Where a `delete` accessor serves
the `DELETE` ({{active-properties}}), the accessor's policy governs the method, and any deletion of
the object that follows is subject to this rule.

**Governed creation (OPTIONAL, feature `governed-creation`).** The creation rule above governs only
paths a governing anchor reaches; where none does, first-writer-owns applies and the new object belongs
to whoever wrote first. On a
multi-principal deployment that is a squatting surface at every never-yet-written path. A server MAY
therefore support a stricter regime, advertised as the `governed-creation` feature and available
only on a server that also supports prefix inheritance. Under it, a write that would create an
object is admitted only if **either** a governing anchor reaches the path (in which case the rule
above applies unchanged) **or** that same write itself carries an explicit `$policy` for the object
being created — the object self-governs from birth. A creating write satisfying neither MUST be
refused with `403`, and MUST NOT be refused with `404`: there is no anchor whose read-denial a
not-found could mirror, and a server without the feature already discloses strictly more through the
same probe. An explicit `$policy` satisfies the rule whether or not it is a governing anchor
(`inherit: true`); requiring the marked form would make every seeded intermediate parent an anchor
and thereby block the very descendant creations it was seeded to permit.

This is a **client-observable change to the calling convention**, which is why it takes a feature
token rather than being a silent operator setting: a client that creates an object and then writes
its `$policy` as a second request MUST merge them into a single creating write when the token is
advertised. The feature governs creation only — it applies no retroactive requirement to objects
that already exist, and does not change reads, deletes, ownership (the "Ownership is fixed" section of {{RESTACT}}), or policy management.

# Handing reading down (OPTIONAL, feature `object-read-inheritance`) {#object-read-inheritance}

An object without a `$policy` is private to its owner (the "Authorization policy" section of
{{RESTACT}}), so what one person adds to a shared folder is hidden from everybody else who uses the
folder. A folder whose `$policy` carries `inherit: ["read"]` lets the people who may read the folder
read what is below it as well. Nothing else about those objects changes hands.

~~~ json
{"$policy":{"read":["public"],"inherit":["read"]}}
~~~

On a server that advertises `object-read-inheritance`, the `inherit` member of `$policy` also accepts
the value `["read"]`. A policy that carries it **hands reading down**. For every decision to read an
object that stores no `$policy` of its own and that no governing anchor governs
({{object-policy-inheritance}}), whichever interface makes the decision, the server takes the nearest
strict ancestor that stores a `$policy`:

* If that policy hands reading down, a principal may read the object when the `read` list of that
  ancestor admits the principal, with `owner` and `prop:` matchers resolving against the ancestor's
  `$owner` and members. The object's own owner may read the object too, unless that owner is the
  anonymous identity.
* If that policy does not hand reading down, or if no ancestor stores a `$policy`, the omitted-policy
  defaults apply. The server MUST NOT look past the nearest ancestor that stores a `$policy`.
* Where the decision depends on an ancestor or a policy that the server cannot read, the server MUST
  NOT decide by the defaults or by an ancestor farther up. It answers as it does when it cannot read
  the object's own policy.

An `inherited` matcher ({{object-policy-inheritance}}) in the `read` list of an object that has no
governing anchor above it stands for the list that this section would hand to the object if it stored no
`$policy`, and admits nobody where none is handed down.

Handing reading down grants reading alone. Who may write, delete or create the object, and who may set
its `$policy`, stay as they are without it.

A server MUST refuse a write that would store `inherit: ["read"]` on an object below a governing
anchor, with `400` (`invalid-input`): the anchor's whole policy decides there. Where an anchor comes to
govern the path later, the anchor's policy applies.

**Deleting a policy that decides who reads below.** Deleting an object removes its `$policy`. An object
below it that took its readers from there, or was shielded by it, could then be read by others: by the
readers of an ancestor farther up that hands reading down, or by everyone, where the object has no
recorded owner or the anonymous identity owns it. A server MUST refuse the `DELETE` of an object that
stores a `$policy` with `409` (`governing-anchor`), removing nothing, while an object below it takes its
`read` list from above (it stores no `$policy`, or one whose `read` list holds `inherited`), has the
deleted object as its nearest ancestor that stores a `$policy`, and would after the deletion

* be read under the `read` list of an ancestor farther up, or
* be readable by everyone by default, where the deleted policy handed reading down.

A policy that hands down a `read` list with `public` in it is exempt, since nobody can be a new reader.
The order of the checks, the bound on the work, the rule on what the refusal may reveal and the
interfaces it covers are those of {{object-policy-inheritance}}. No other deletion is refused under this
rule: the objects below are then left to their own owners.

**Reading the policy back.** For an object whose readers come from above under this section,
`?meta=policy` returns the `read` list of that ancestor and a member `readFrom`, the path of that
ancestor. `owner` in that list is the ancestor's owner. The `raw=1` view is unchanged.

# A separate list permission (OPTIONAL, feature `object-list-policy`) {#object-list-policy}

Whoever may read an object finds it in listings, and nobody else learns that it exists. With this
feature the `$policy` of an object can say who finds it, apart from who reads it.

A server that advertises `object-list-policy` MUST also advertise `object-policy` and
`object-listing`, and accepts an optional member `list` in `$policy`. It is a list of authorization
subjects with the rules of the `read` list, except that a server MUST refuse `inherited` in it with
`400` (`invalid-input`). A caller **may list** the object when that list admits the caller. The list is
exact: an owner it leaves out does not find the object in a listing.

~~~ json
{"$policy":{"read":["role:staff"],"list":["public"]}}
~~~

~~~ json
{"$policy":{"read":["public"],"list":["owner"]}}
~~~

Everyone may learn that the first object exists, and only staff may read it. Everyone may read the
second object, and only its owner finds it in a listing.

Where the policy that governs an object has no `list`, a caller may list the object when
{{object-listing}} gives that caller an entry for it, and no answer changes.

**What `list` decides.** Where the policy has a `list`:

* The object listing has an entry for the object when the caller may list it, and none otherwise. For a
  caller who may also read the object it is the entry {{object-listing}} describes, with
  `properties: 0` when the caller may read none of the members. For a caller who may not read the object
  the entry holds `path` and no other member, and no `filter` matches it.
* The rows of `query`, and the `children` of `shape` and `shape-at` ({{object-data}}), leave the object
  out unless the principal may both read it and list it.
* A subtree subscription (the "Delivering events to clients (SSE)" section of {{RESTACT-EVENTS}}) receives an event of
  the object only when the subscriber may both read it and list it. For a deletion the server decides both
  on the policy that held immediately before the removal.
* A `GET` or `HEAD` that asks for the object's representation, from a caller who may list the object and
  may not read it, is answered with `403` (`forbidden`) in place of not-found. The answer MUST NOT carry
  an entity tag or anything else stored with the object. `?meta=access`, which answers such a caller as a
  `GET` does, answers the same. Where an accessor verb serves the `GET` ({{active-properties}}), the
  `execute` policy of that verb governs it and `list` does not.

**What it does not decide.** Every other request is decided and answered as it is without a `list`. To
the rule on callers who may not read ({{objects-non-reader}}) a caller who may only list the object is one
of them: a refused write or delete, `?meta=policy`, a subscription and every call of the `object`
interface answer as they do at a path that holds no object. A caller who may read the object and not list
it reads it at its path, subscribes to its events there, and is admitted by a `readers:` matcher that names
it.

**Handing a list down.** On a server that also advertises `object-read-inheritance`
({{object-read-inheritance}}), the array in `inherit` holds `"read"`, `"list"` or both, each at most once.
One ancestor decides for both: the nearest strict ancestor that stores a `$policy`.

* A policy that hands down `"list"` lets the principals its own `list` admits, or its `read` list where it has no `list`, list
  an object below it that stores no `$policy`. That object's own owner may list it too, unless the owner is
  the anonymous identity.
* A policy that hands down only `"read"` leaves such an object listed to those who may read it.
* A policy that hands down only `"list"` leaves the `read` list of such an object to the omitted-policy
  defaults.

So `{"read":["public"],"inherit":["list"]}` shows everyone the names of the objects below, and each
object stays private to its owner. A governing anchor, whose `inherit` is `true`
({{object-policy-inheritance}}), governs with its `list` as with its other lists.

A server refuses an array with `"list"` in it below a governing anchor as it refuses `["read"]` there. The
rule on deleting a policy that decides who reads below covers `list` in the same way: the server MUST
refuse the `DELETE` while it would let a principal list an object below who could not list it before.

**Reading it back.** `?meta=policy` returns `list` when the policy that applies has one, and a member
`listFrom`, the path of the ancestor, when that list was handed down.

# Optional JSON:API representation {#optional-json-api-representation}

A server MAY offer the JSON:API media type {{JSONAPI}} (`application/vnd.api+json`) as a
content-negotiated alternative representation, in which child and verb paths are expressed as
`relationships` links. When serving JSON:API, a server MUST NOT use JSON:API's colon-prefixed
extension-member mechanism, as `:` is reserved by {{RESTACT}} as the verb separator.

# Deployment history and rollback (OPTIONAL, feature `verb-history`) {#verb-history}

A rollback restores a verb's code. The object's data and the verb's
current access policy stay in place.

A server MAY offer this OPTIONAL profile by advertising `verb-history` (the "Discovery"
section of {{RESTACT}}). It adds two verb properties (the "Verb properties
(the program itself)" section of {{RESTACT}}).

~~~
GET  /act/loans/42:due/history   Find an earlier version
POST /act/loans/42:due/rollback  Restore its code
~~~

**Reading history.** For each verb registration the server MUST keep a bounded
history of superseded deployments, newest first, and MUST expose it through
`GET …:verb/history`. The verb's `write` action governs access (the "Authorization
and Identity" section of {{RESTACT}}). A caller with only `execute` permission
MUST NOT see the history. The response MUST NOT include code bytes.

The response is a JSON object describing the current version. Its
`history` array contains one object per earlier version retained. Each entry MUST identify the
superseded version by its full **hash triple**. Both the top-level object and
each entry use the same fields.

| Field | Identifies | When present |
|-------|------------|--------------|
| `sha256` | Executable | Always |
| `sourceSha256` | Source | Only for a verb with source |
| `sourceMediaType` | Source media type | Only for a verb with source |

The two source fields appear together for a source-language verb and are
omitted for a verb with no source. Each content address is the SHA-256 digest
of the corresponding bytes in 64 lowercase hexadecimal digits.

An entry SHOULD also record who deployed the code, when it was deployed
and when it was superseded. It MAY carry `kind` (`function` or `action`),
`deployedBy` (the deployer's subject) and `supersededAtUnix`. The top-level
object MAY carry `kind`, `deployedBy` and `codeDeployedAtUnix` for the current
version. Times are in seconds since the Unix epoch. Clients ignore unknown members.

A property write that leaves the hash triple unchanged, such as a policy edit,
MUST NOT add an entry. The server MAY limit history to a fixed depth per
registration, dropping the oldest entries first, and MUST document the bound.

**Choosing a version.** A server supporting this profile SHOULD expose
`POST …:verb/rollback`. Two checks serve different purposes.

* **Which version to restore?** The request body MUST be a JSON object
  repeating the selected entry's full hash triple (the **expected echo**).
  Copy `sha256` and, exactly when present, `sourceSha256` and `sourceMediaType`.
  The server MUST match these values exactly against this registration's
  current history. If no entry matches, it MUST refuse with `409`. For
  example, the server may have dropped the oldest entry since the client
  read the history.
* **Which version to replace?** The selected entry may still be available
  after another edit. With `verb-conditional-requests` ({{verb-conditional}}),
  a client can send the current code's entity tag in `If-Match` to detect
  a change to that code.

**Authorization.** Rollback follows the rules for `PUT …:verb/code` (the
"Verb properties (the program itself)" section of {{RESTACT}}). Only the owner
can roll back a verb that runs as its owner, a verb with the invoker grant
where supported (the "Caller Identity" section of {{RESTACT}}), or a lifecycle
hook (the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}).

In `strict` mode the server MUST exempt rollback from the ancestor-ownership
requirement ({{object-binding}}). The target is already in this route's own
history. The operator restriction still applies (the "Verbs at Root Scope"
section of {{RESTACT}}). A server with authentication configured refuses a
non-operator's rollback at root scope with `403` (`forbidden`).

**Restoring the code.** For a wasm verb the server rebinds `code` directly
to the named executable. For a source-language verb the server MUST deploy
the stored source again using the current runtime for its media type (the
"Verb code: source and executable" section of {{RESTACT}}). It MUST NOT
reinstate the former runtime. If the target executable or source cannot
be retrieved, the server MUST fail the request.

A rollback MUST add the version it replaces to history, so another rollback
can restore it. A rollback MUST NOT change the verb's owner or policy and
MUST NOT accept parameters that would.

# Conditional verb management (OPTIONAL, feature `verb-conditional-requests`) {#verb-conditional}

A server MAY support conditional requests on the verb-property plane (the "Verb properties (the program itself)" section of {{RESTACT}}) and its
deployment profile (the "Verb declaration (deployment profile)" section of {{RESTACT}}), advertised via the `verb-conditional-requests` feature token
(the "Discovery" section of {{RESTACT}}). It lets a client change a verb without silently overwriting a concurrent change,
and create a verb without silently replacing one a concurrent deployer created. A server that does
not advertise the token need not honour these preconditions on the verb-property plane (the "Verb properties (the program
itself)" section of {{RESTACT}}). On a deployment profile it honours or refuses them (the "Creating a verb" section of {{RESTACT}}). (Informative:
the reference host honours `If-Match` on `PUT …:verb/code` whether or not it advertises the token.)

**Per-property validators.** A server supporting this profile MUST give each mutable verb property
its own strong entity tag ({{RFC9110}}, Section 8.8.3): `code`, whose tag is the one `GET …:verb/code` returns for
the verb's source representation (or its executable, for a verb with no source representation,
the "Verb code: source and executable" section of {{RESTACT}}); `policy`; and, where the server exposes it, `props` (in the
representation of {{data-properties}}). A `GET` of
each MUST carry its tag in `ETag`, and a successful `PUT` of it, or a rollback ({{verb-history}})
for `code`, MUST return the property's new tag. A property's tag MUST change whenever that
property's value changes and MUST NOT change when only a different property changes, so a policy
change never invalidates a precondition on the code, nor the reverse. A server MAY return the same
tag for an identical value.

**Preconditions on writes.** A server supporting this profile MUST honour `If-Match` on
`DELETE …:verb/code`, on `POST …:verb/rollback`, on `PUT …:verb/policy` and on `PUT …:verb/props`,
as well as on `PUT …:verb/code`. A rollback's precondition is compared against the CURRENT `code`
tag, the version the rollback would supersede; it is independent of the request's expected echo,
which names the target. The comparison is strong, and `*` matches any existing verb, except in the `props` write
for which {{data-properties}} requires the current tag. On a mismatch
the server MUST respond `412` (`precondition-failed`, the "Errors" section of {{RESTACT}}) and change nothing. Each
precondition is compared against the property as a `GET` at the request's own path would serve it
(the "Verb Resolution and Inheritance" section of {{RESTACT}}).

**Create-only deployment.** A server supporting this profile MUST honour `If-None-Match: *` on its
deployment profile (`POST /act/modules` in the reference profile). If the request would otherwise be
a replacement (the "Verb declaration (deployment profile)" section of {{RESTACT}}), because a definition exists on the same path pattern and verb name,
the server MUST respond `412` and change nothing, unless the deployer could not have replaced the
existing verb, in which case that refusal (`401`/`403`) comes first (Evaluation, below). Path
patterns are compared as for replacement (the "Verb declaration (deployment profile)" section of {{RESTACT}}); a server that accepts other spellings of
a pattern MUST canonicalize them identically for both comparisons. The existence check and the creation MUST be one atomic step: of
concurrent create-only requests for the same pattern and verb name, at most one succeeds, and every
other receives `412`. `If-None-Match: *` is the only precondition the deployment profile accepts
under this profile; a server MUST refuse any other `If-None-Match` value, and any `If-Match`, with
`400` (`invalid-input`) rather than ignore it. This deliberately fails loud where an unsupported
precondition is commonly ignored: a client that expected a conditional replacement must not
silently replace. A conditional replacement uses `If-Match` on `PUT …:verb/code`.

**Evaluation.** Authentication, authorization (the "Authorization and Identity" section of {{RESTACT}}) and any object-binding refusal
({{object-binding}}) MUST be decided before these preconditions are evaluated, so a caller without
authority for the write receives that refusal and learns nothing from the tag comparison. Other
failures are ordered as {{RFC9110}}, Section 13.2.1 allows: a server MAY answer `412` before it
validates the request content, for example for a stale `If-Match` on a `PUT …:verb/code` whose body
is also invalid, or a create-only deployment whose module it has not yet compiled. Apart from create-only, a precondition here carries
at least the best-effort semantics of the `conditional` level (the "Consistency" section of {{RESTACT}}). A server SHOULD
evaluate it in the same serialized step as the write, so that at most one of two concurrent
conditional writers to the same property succeeds.

# Object Data Access {#object-data}

The `due` function uses `get("dueDate")`. The read tier
(`object-data-read`, {{object-data-read}}) suffices. The `renew`
action also needs `set`, which requires `object-data-access`.

This is the OPTIONAL "world" tier of the "Capability Model" section
of {{RESTACT}}. A verb imports the `object` capability interface to
work with the bound object's data properties ({{data-properties}}).
The server still checks the verb's grant and the authority under which
it runs. The interface provides the following operations.

* `path() -> option<string>` returns the path of the bound object itself (OPTIONAL feature, token
  `object-self-path`). The value MUST be the **concrete** object the verb was invoked on, never the
  route pattern the verb was deployed at: a verb deployed at `ws/{id}/pages/{id}:render` and invoked
  on `ws/w1/pages/p3` MUST read `ws/w1/pages/p3`. It MUST be none when, and only when, there is no
  bound object — an `unbound` verb (the "Verb Resolution and Inheritance" section of {{RESTACT}}), or a verb the server has not granted the `object`
  capability. It is a property of the INVOCATION: a server MUST NOT vary it with the runs-as-caller
  principal (so a verb executing under runs-as-owner reads the object it was addressed at, not its
  owner's), and under composition each frame MUST observe its OWN bound object rather than its
  caller's. Where a server dispatches an invocation the caller did not name — a representation
  accessor ({{active-properties}}) or a lifecycle hook (the "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}) — the value is the concrete
  object dispatched for, respectively the requested object and the mutated one. It is a pure read
  disclosing only what the caller supplied in the request URL, so it grants no authority and a
  `function` verb MAY call it.
* `get(name) -> option<property-value>` reads a property of the bound object. A property the caller is not
  permitted to read (per its ACL, {{data-properties}}) is indistinguishable from an absent one
  (both return none). A value is a `property-value`: `text` carries a stored string raw, and `json`
  carries any other JSON value as JSON text in the RFC 8785 canonical form {{RFC8785}} (feature
  `typed-values`; top-level `null` is not a value). A write of `json` whose text is invalid, breaks
  the number rule (the "Representations" section of {{RESTACT}}) or is `null` fails with `invalid-input`, and a `json` that
  parses to a string is stored as that string. The same type is used by `set`, `get-at`, `set-at`,
  `set-at-if`, `update-at` and `update-at-if` (including the `expected` of both conditional writes), and
  in the rows of `query` and `query-select`.
* `set(name, value) -> result<_, invocation-error>` writes a property of the bound object. A write the caller
  is not permitted to make returns `forbidden`; when the caller may not read the object it returns
  what a write to an absent object would (`not-found`, or the creation refusal, {{objects-non-reader}}). A
  write to an already-set write-once (`final`) property returns `property-final`.
* `get-at(path, name) -> option<property-value>` reads a property of another object (an ancestor on the
  inheritance chain, or any other path), gated by that object's `read` policy and the property's read ACL — both must allow. As with
  `get`, a read-denied property is indistinguishable from an absent one.
* `set-at(path, name, value) -> result<_, invocation-error>` writes a property of another object by path. The
  write is permitted only where the **runs-as-caller** principal could have written it directly (the
  cross-object write-policy intersection), so a verb is never a confused deputy; the same
  `forbidden`/`not-found`/`property-final` rules as `set` apply, and the
  reserved (`@`/`$`) namespaces and `shared`-scoped properties are refused.
* `set-at-if(path, name, value, expected) -> result<_, invocation-error>` writes a property of another object
  by path only if its stored value equals `expected`; otherwise it fails with `precondition-failed`
  and writes nothing (OPTIONAL feature, token `object-cas`). It is authorized, and refused, as a
  `set-at` of the same `path` and `name` is, except where its `expected` is not compared (below).
  `expected` is compared with the stored value by stored form: a string byte-for-byte, any other
  value by its canonical form, and a string never equals a non-string. An `expected` of none
  matches a property that is not set. The comparison is made only for a principal who may read the
  property. Where an object is stored at `path` and a `get-at` of the same `path` and `name` would
  withhold the property from the principal for want of read authority (the object's `read` policy,
  the property's read `acl`, or any other bound on what the principal or its credential may read),
  the server MUST NOT compare `expected` with the stored value or with anything else stored with
  the object: once the authority the write needs is decided, and before `final` or any other check
  on stored state, the call MUST fail with `precondition-failed` and write nothing, whatever
  `expected` is, none included. The server MUST decide whether the principal may read on the state
  the comparison would be made against, in one atomic step with it. Were the comparison made, a
  failed call, which changes nothing, would let a principal who may write a property and may not
  read it test guesses at its value, and `get-at` does not tell that principal even whether the
  property is set. This failure does not clear on a retry, so a verb's compare-and-swap loop needs
  a bound, and a verb that must compare-and-swap for such a principal needs to run under an
  authority that may read the property. At a path that holds no object nothing is stored, and
  `expected` is evaluated as for any caller; that discloses only whether an object exists there,
  which a principal who may write it is not kept from learning
  (the "Refusing a caller who may not read" section of {{RESTACT}}).
* `update-at(path, name, value) -> result<_, invocation-error>` writes a property of an object by
  path only if an object is stored there (OPTIONAL feature, token `object-update`, which covers
  `update-at-if` too). It is evaluated in the order given for `remove-at` below: it fails with
  `not-found` where no object is stored at the target, as the invocation sees it, since it never
  creates an object, and with the refusals of a `set-at` of the same `path` and `name` otherwise. It
  commits when that `set-at` would. Where it commits at the call, the server MUST check that the
  object exists and write in one atomic step. Where it is held, the server MUST check again at the
  commit; if an object that was stored at the call is gone, the invocation MUST fail with `conflict`
  and the server MUST NOT store any write it holds for the invocation. A `shared`-scoped name of the
  bound object is written without the check, since the state of a declaration is not an object.
* `update-at-if(path, name, value, expected, compare) -> result<_, invocation-error>` writes `name`
  as `update-at` does, and only if the property that `compare` names, or `name` where `compare` is
  none, equals `expected`. It fails with `not-found` where no object is stored at `path`, whatever
  `expected` is, and with `precondition-failed` where one is and the value differs. Whether an
  object is stored is decided on committed state, except that an object the invocation has deleted is
  absent. An `expected` of none matches a property that is not set on an object that is stored. Every rule this document
  gives for `set-at-if` holds for it, with the compared property in the place of the written one
  where the rule is about the comparison: equality by stored form, no comparison for a principal who
  may not read the property, one atomic step, the commit at the call, and the refusal at the
  `atomic-invocation` level and in the frame of an HTTP verb. A `compare` in the reserved
  namespaces, or of a `shared`-scoped property, is refused as `forbidden`. A server that does not
  advertise `object-cas` MUST refuse the call with `unsupported-consistency`.
* `set-subject(name) -> result<_, invocation-error>` and `set-subject-at(path, name) -> result<_, invocation-error>`
  write, as the value of a property of the bound object or of the object at `path`, the subject of
  the frame's **runs-as-caller** principal (OPTIONAL feature, token `object-set-subject`). The
  value is the real subject, the string that the `owner`, `sub:` and `prop:` matchers compare (the
  "Authorization policy" section of {{RESTACT}}), whatever form the `identity` interface gives the
  verb (the "Caller Identity" section of {{RESTACT}}). A verb uses it to name its caller in a
  property that a `prop:<name>` matcher reads, which a pairwise subject cannot do. In a frame that
  runs as the verb's owner or as a registrant (the "Execution identity" section of {{RESTACT}}),
  the principal is that owner or registrant, not whoever invoked the verb, and no function writes
  the real subject of the frame originator. Each call is authorized, refused and committed exactly
  as a `set` or a `set-at` of the same property with a string would be, whoever the principal is,
  and a `function` verb that calls either gets `forbidden-side-effect`. Only a call that would
  otherwise succeed depends on the subject: for the anonymous principal, which has none, it fails
  with `forbidden` and writes nothing. A principal who may not read the object gets the answer the
  same call gets at a path that holds no object ({{objects-non-reader}}).
  A server MAY also require the principal's consent. Such a
  server decides it after the refusals that depend on no stored state (a missing grant of the
  capability and `forbidden-side-effect`) and before any check against stored state, so a call it
  refuses fails with `forbidden`, writes nothing and learns nothing of the object or its policy.
  A call needs no consent when every frame from the outermost one down to the calling frame runs
  as the owner of its own verb (the "Execution identity" section of {{RESTACT}}): a verb that runs
  as its owner, a hook, schedule or subscription firing its registrant's own verb, a caller
  invoking a verb it owns, and a verb that one of those composes and that has the same owner. Such
  a frame writes its owner's own subject. Any other call fails with `forbidden`, and writes
  nothing, unless the frame carries no delegation actor ({{RESTACT-DELEGATION}}) and the
  principal's scopes (the "Authentication" section of {{RESTACT}}) include `identity:disclose`. A
  delegated credential never gives consent, whatever scopes its grant holds. A principal with no
  subject needs no consent. A server that requires consent documents it. The
  functions return nothing of the subject, but the property then holds it, and whoever may read the
  property reads it. On a server that does not seal the value ({{sealed-subjects}}) that includes
  the verb's own later `get`: the functions then add a convenient way to learn the caller's real
  subject to the ways this capability already gives (the "Security Considerations" section of
  {{RESTACT}}), and no protection against a verb that wants it.
  By design, no function writes the frame originator's real subject. A frame that runs as the
  verb's owner writes on the owner's authority, so such a function would let the owner have the
  real subject of everyone who invokes the verb written wherever the owner can read it, while on a
  server that does not disclose the real identity `invoker()` gives the verb only the originator's
  pairwise subject, so that the owner does not learn who it is (the "Caller Identity" section of
  {{RESTACT}}). A verb that has to name its invoker for a matcher runs as the caller, so that the
  invoker's own authority decides where its subject is written. The token `object-set-invoker` is
  reserved for a later function that writes the originator's subject ({{objects-relationship}}).
* `remove(name) -> result<_, invocation-error>` removes a property of the bound object (OPTIONAL feature, token
  `object-remove`). Afterwards the property reads as one that was never set: absent, or, for an
  `inherit` property, the inherited value or the declared `default` ({{data-properties}}). It is
  authorized exactly as a `set` of the same name, and a `shared`-scoped property is removed from the
  state of its declaration, where `set` writes it. Removing a property that is not set succeeds and
  changes nothing, unless the removal exceeds the server's limit on held removals (step 7 of the
  order below).
* `remove-at(path, name) -> result<_, invocation-error>` removes a property of another object by path (token
  `object-remove`), under the same cross-object write-policy intersection as `set-at`: it is
  permitted only where the **runs-as-caller** principal could have written that property directly,
  so a verb is never a confused deputy. It returns `not-found` when no object is stored at `path`,
  since a removal never creates an object, and it refuses the reserved (`@`/`$`) namespaces and
  `shared`-scoped properties as `set-at` does. A `remove-at` of the verb's own bound object is
  equivalent to `remove`.
* `delete() -> result<_, invocation-error>` and `delete-at(path) -> result<_, invocation-error>` delete
  the bound object, or the object at `path` (OPTIONAL feature, token `object-delete`). Each is
  authorized exactly as a data-plane `DELETE` of that object by the **runs-as-caller** principal
  would be: by the object's `delete` policy (the "Object data (the noun)" section of {{RESTACT}}),
  by the credential's own bounds ({{objects-relationship}}), and, where the object is a governing
  anchor, by both rules of {{object-policy-inheritance}}, whose refusal the call returns as
  `governing-anchor`. A verb is therefore never a confused deputy. The answers are those of the
  `DELETE`: a refused caller who may read the object gets `forbidden`, and one who may not gets
  `not-found`, which is also the answer where no object is stored at the target, as the invocation
  sees it with its own buffered writes applied ({{objects-non-reader}}). A `delete-at` whose path
  does not address an object, such as an empty path or one in the reserved `@` namespace, fails
  with `forbidden`, as does either call by a verb the server has not granted the `object`
  capability. A `function` verb that calls either gets `forbidden-side-effect`.
  A `delete` or `delete-at` never removes a verb, and a server MUST NOT remove a verb definition
  as an effect of one. Under the `strict` object-binding mode, where a data-plane `DELETE` of the
  object would remove a verb definition ({{object-binding}}: a verb bound exactly to the object,
  or a definition whose binding path's deepest concrete ancestor is the object), the server MUST
  refuse the call with `object-binding` and delete nothing, whether or not the principal could
  have removed that verb. Under `strict`, then, a verb cannot delete the object it is bound to,
  and no verb changes the set of deployed verbs through this interface. An object to which no
  definition is bound in either way is deleted as under `implicit`: the record `notes/42`, reached
  by a verb defined at `notes/{id}:archive`, has no verb a `DELETE` would remove. The server
  decides this refusal after the authority above, so that it reaches only a principal who may
  delete the object, and before the `governing-anchor` refusal, which {{object-policy-inheritance}}
  places after every other check.
  The delete is recorded with the invocation's writes (the "Consistency" section of {{RESTACT}}): a
  `delete` with the bound object's buffered writes, and a `delete-at` at the call, as a `set-at`
  commits. A `delete-at` of the bound object is equivalent to `delete`. A delete of a stored object
  that is held until the invocation commits is decided again at the commit. If no object is stored
  there by then, or the principal may neither read nor delete it, the server MUST refuse the commit
  with `conflict`, with the same detail in both cases. A later read of the object in the same
  invocation sees it absent ("What a read sees", below), and a later write of the object, other than
  a removal, a delete, an `update-at`, an `update-at-if` or a write of a `shared`-scoped property,
  fails with `conflict`. An `update-at` or `update-at-if` of an `instance`-scoped name of it
  fails with `not-found`. A committed
  delete is a
  `DELETE` of the object to everything that observes one: the server fires the lifecycle hook and
  publishes the lifecycle event that a data-plane `DELETE` of the object would (`onDelete`, the
  "Events, Triggers, and Scheduling" section of {{RESTACT-EVENTS}}), under the same gates. A server
  that advertises `object-data-access` but not `object-delete` MUST refuse at upload a component
  that imports either function, with `403` (`disallowed-import`), as it refuses any import it does
  not support.
* `shape() -> object-shape` and `shape-at(path) -> object-shape` enumerate an object's shape — the
  `properties` it exposes (readable property names), its direct `children` (readable child object
  paths), and the `verbs` invokable on it — each ACL-filtered against the runs-as-caller principal
  (verb names follow the runs-as-caller principal's discovery listing (the "Discovery" section of {{RESTACT}})). Both read committed state only: they do not see the
  invocation's own buffered writes ("What a read sees", below).
  A server MAY bound the number of direct children that one call examines, at a limit of its
  choosing that is not less than 1,000, and then lists the readable children among those it
  examined. The limit counts every child the call examines, whether or not the principal may read
  it, so that it bounds the server's work whatever the principal may read; which children a bounded
  call examines is the server's choice. Nothing in the result shows that a `children` list is
  incomplete: a verb that must see every child pages the objects under the path with `query`
  (feature `verb-object-query`), whose cursor reaches them all ({{objects-security}}).
* `get-bytes() -> option<tuple<string, list<u8>>>` and `get-bytes-at(path) -> option<tuple<string,
  list<u8>>>` read the binary value ({{binary-values}}) of the bound object or of the object at
  `path`, as its media type and its bytes (OPTIONAL feature, token `object-binary`). Each is gated by
  the `read` policy of the object it reads, as a `GET` of that object by the **runs-as-caller**
  principal would be. An absent object, an object with no binary value, an object the caller may not
  read and a path that does not address an object all return none, so the call is no existence
  oracle. An unbound verb's `get-bytes`, and either call by a verb the server has not granted the
  `object` capability, also return none. Both see the invocation's own earlier `set-bytes` and
  `set-bytes-at`, buffered or not ("What a read sees", below). A server that fails to read a stored value MUST fail the invocation rather than
  return none. A server MAY fail the invocation with `memory-limit` when the value is larger than a
  bound it sets for the frame's memory. Both are pure reads, so a `function` verb MAY call them.
* `set-bytes(content-type, data) -> result<_, invocation-error>` and `set-bytes-at(path, content-type, data) ->
  result<_, invocation-error>` write the binary value of the bound object or of the object at `path` (OPTIONAL
  feature, token `object-binary-write`). Each is authorized exactly as a binary `PUT` of that object
  by the **runs-as-caller** principal would be ({{binary-values}}), and `set-bytes-at` under the same
  cross-object write-policy intersection as `set-at`, so a verb is never a confused deputy.
  A `content-type` that is not exactly one media type, that contains a control character or a
  character outside ASCII, or that is one of the JSON media types of {{binary-values}} fails with `invalid-input`; an empty one
  stores `application/octet-stream`. A `set-bytes-at` whose path does not address an object, such
  as an empty path or one in the reserved `@` namespace, fails with `forbidden`. A value over the
  server's size cap fails with `object-too-large` and a refused write with `forbidden`; when the
  caller may not read an existing object, the result is what the same call gets with nothing stored
  there ({{objects-non-reader}}). The object's properties are left as they are. `set-bytes` commits
  with the verb's own bound-object writes and `set-bytes-at` commits as `set-at` does, and a
  `set-bytes-at` of the bound object is equivalent to `set-bytes`. A `function` verb that calls either
  gets `forbidden-side-effect`. A server that advertises `object-binary` or `object-binary-write` MUST
  also advertise `binary-values`.
* `remove-bytes() -> result<_, invocation-error>` and `remove-bytes-at(path) -> result<_, invocation-error>`
  remove the binary value of the bound object or of the object at `path` (token
  `object-binary-write`). Each is authorized, and refused, exactly as a `set-bytes` or a
  `set-bytes-at` of that object is, except that it fails with `not-found` where no object is
  stored at the target, since a removal never creates an object; that is then also the answer to a
  caller who may not read an existing object ({{objects-non-reader}}). Afterwards the object reads
  as one that never held a binary value. Its properties and its `$owner` are left as they are, and
  the call never deletes the object. Removing the binary value of an object that holds none
  succeeds and changes nothing. `remove-bytes` commits as `set-bytes` does and `remove-bytes-at`
  as `set-bytes-at` does, and a `remove-bytes-at` of the bound object is equivalent to
  `remove-bytes`. A `function` verb that calls either gets `forbidden-side-effect`.
* `query(prefix, order-by, descending, predicate, limit, cursor) -> query-page` reads a PAGE of the
  objects under a path prefix — each row carrying the object's path and its caller-**readable**
  property map — in ONE call, rather than one `get-at` per property per object (OPTIONAL feature,
  token `verb-object-query`). Rows order by the named property's type first (strings and absent, then numbers,
  booleans, arrays, objects), then within a type: strings bytewise, with an absent property
  ordering as the empty string, numbers numerically, `false`
  before `true`, arrays and objects unordered, with the path breaking ties (`order-by` absent = path
  order). A row whose order-by property the caller may not read is ordered as a row where it is
  absent, with an order-value of `text("")`. `descending` reverses the whole order, the path
  tie-break included. `prefix` is empty or ends in `/`, as the object-listing prefix
  ({{object-listing}}). A server MUST fail the invocation with `invalid-input`, before it reads any
  object, on a prefix that the listing rejects with `400`: a non-empty prefix that does not end in
  `/`, or one that no object path can begin with. It MAY fail the invocation in the same way on a
  prefix holding a character it cannot store. As on the listing, a prefix's length is never a reason to
  refuse it. A verb can therefore query the `path` of any row it was given with `/` added, however long
  a path another principal chose. A call by a verb the server has not granted the
  `object` capability returns a `query-page` with no rows and no cursor, whatever its arguments.
  `predicate` is a single `key == literal` equality, the
  literal being a string that matches a stored string byte-for-byte and any other stored value whose
  canonical form equals the literal parsed as JSON, applied to the **readable** value, so a property the caller may not read never matches and the filter is no
  information-leak oracle; `cursor` is an opaque keyset continuation the caller threads back
  unmodified. A server MUST bound the page: it MUST clamp `limit` to a server-chosen maximum and
  MUST NOT interpret any `limit` as unbounded, so a guest cannot force an unbounded result set into
  its runtime. A page MAY be shorter than `limit`, or hold no row at all, while further rows remain,
  so a caller MUST drive pagination off the returned cursor rather than off a short or empty page. A
  server MAY end a page by the size of its rows; such a page holds at least one row.
  A server MAY bound the objects one query call examines, at a limit not less than 10,000 that counts objects
  the caller may not read. On reaching its bound the server either returns the rows it found with a cursor from
  which a later call continues, or fails the invocation with `unsupported-feature`, meaning this server does
  not examine that many objects in one call; at its bound it MUST NOT return a page with no cursor while
  objects it has not examined remain. Every row is filtered by exactly
  the gate `get-at` applies — the query is an access *accelerator*, never a widening of authority —
  and it is a pure read, so a `function` verb MAY call it.
  `query` reads committed state only. It does not see the invocation's own buffered writes: which
  objects are under the prefix, which rows the predicate matches, where a row orders and the
  properties a row carries are all those of committed state ("What a read sees", below).
* `query-select(prefix, order-by, descending, predicate, limit, cursor, properties) -> query-page`
  is `query` with a selection (OPTIONAL feature, token `verb-object-query-select`): each row carries
  only those readable properties that `properties` names. An empty list selects none, and each row
  then carries its path, its order value and no properties. Every rule for `query` holds. Over all
  its pages the query yields the same rows, in the same order and with the same order values, as
  `query` with the same arguments, and `order-by` and `predicate` MAY name a property that is not
  selected. A name that is not set, not readable by the caller or reserved is absent from the row
  and is not an error, so a row does not tell the caller which of these it is. A server that
  advertises the token MUST also advertise `verb-object-query`. A server MUST NOT refuse a cursor
  because the selection differs from that of the page before. A server MAY bound the number of
  names, at not less than the number of properties an object can hold, and fails the invocation with
  `invalid-input` past it.

Access is evaluated against the **runs-as-caller** principal (the "Authorization and Identity" section of {{RESTACT}}): a verb can read or write a
property only where the caller could on the data plane — where the object's own policy allows it **and** the property's ACL allows it. The capability is gated
exactly like composition — a server MUST link it only for components that import it, and a server
that implements neither `object-data-access` nor `object-data-read` MUST refuse at upload a
component that imports the `object` interface, with `403` (`disallowed-import`), as it refuses any
import it does not implement (the "Capability Model" section of {{RESTACT}}). Property storage
semantics (scope `instance`/`shared`, `final`, ACL) are those of {{data-properties}}; a value is a
`property-value` as above.

**A verb does not change a member list.** A verb runs with its caller's authority, so code that
somebody else wrote could add a name to a list whenever a person who may write that list calls it, and
the name would keep its access after the call. Where the object's own `$policy` names a property with
`prop:<name>` (feature `prop-matchers`), a server MUST therefore refuse, with `forbidden`, every call
of this interface that writes or removes that property while its stored value or the value written is
an array, whoever the principal is. The refusal's message SHOULD say that the list is changed with a
`PUT` of the object. A server decides it after the authority that the write needs, on the state the
write would apply to, at the call before `final`, and for `set-at-if` after the check of who may read
the property. Naming one person stays possible: where the property holds one name or none, a call that
writes one name, such as `set-subject`, is an ordinary write.

The interface is `object` in the WIT package `rest-act:plugin` (the "Guest Contract (WIT package
`rest-act:plugin`)" appendix of {{RESTACT}}). Its types and functions are the following. Each function is bound to the feature
token given for it above. Of those for which none is given, `get` and `get-at` are bound to
`object-data-read`, and `set`, `set-at`, `shape` and `shape-at` to `object-data-access`.
The error of a `result` is the package's `invocation-error`, whose `code` is a registered
`restact_code` (the "Errors" section of {{RESTACT}}).

~~~ wit
interface object {
    use types.{invocation-error};

    variant property-value { text(string), json(string) }

    record object-shape {
        properties: list<string>,
        children: list<string>,
        verbs: list<string>,
    }

    record query-cursor { order-value: string, path: string }

    record query-object {
        path: string,
        properties: list<tuple<string, property-value>>,
        order-value: property-value,
    }

    record query-page {
        objects: list<query-object>,
        cursor: option<query-cursor>,
    }

    path: func() -> option<string>;
    get: func(name: string) -> option<property-value>;
    set: func(name: string, value: property-value)
        -> result<_, invocation-error>;
    get-at: func(path: string, name: string)
        -> option<property-value>;
    set-at: func(path: string, name: string,
                 value: property-value)
        -> result<_, invocation-error>;
    set-at-if: func(path: string, name: string,
                    value: property-value,
                    expected: option<property-value>)
        -> result<_, invocation-error>;
    update-at: func(path: string, name: string,
                    value: property-value)
        -> result<_, invocation-error>;
    update-at-if: func(path: string, name: string,
                       value: property-value,
                       expected: option<property-value>,
                       compare: option<string>)
        -> result<_, invocation-error>;
    set-subject: func(name: string)
        -> result<_, invocation-error>;
    set-subject-at: func(path: string, name: string)
        -> result<_, invocation-error>;
    remove: func(name: string) -> result<_, invocation-error>;
    remove-at: func(path: string, name: string)
        -> result<_, invocation-error>;
    delete: func() -> result<_, invocation-error>;
    delete-at: func(path: string)
        -> result<_, invocation-error>;
    shape: func() -> object-shape;
    shape-at: func(path: string) -> object-shape;
    get-bytes: func() -> option<tuple<string, list<u8>>>;
    get-bytes-at: func(path: string)
        -> option<tuple<string, list<u8>>>;
    set-bytes: func(content-type: string, data: list<u8>)
        -> result<_, invocation-error>;
    set-bytes-at: func(path: string, content-type: string,
                       data: list<u8>)
        -> result<_, invocation-error>;
    remove-bytes: func() -> result<_, invocation-error>;
    remove-bytes-at: func(path: string)
        -> result<_, invocation-error>;
    query: func(prefix: string, order-by: option<string>,
                descending: bool,
                predicate: option<tuple<string, string>>,
                limit: u32, cursor: option<query-cursor>)
        -> query-page;
    query-select: func(prefix: string,
                       order-by: option<string>,
                       descending: bool,
                       predicate: option<tuple<string, string>>,
                       limit: u32,
                       cursor: option<query-cursor>,
                       properties: list<string>)
        -> query-page;
}
~~~

In a `query-object`, `properties` is sorted by name, and `order-value` is the value the row was
ordered on: the `order-by` property, or the path as `text` when `order-by` is none, and `text("")`
when the property is absent. A `query-cursor` is opaque to the verb, which passes back the one it
received unchanged. The server chooses what both members hold, and a server MAY fail the invocation
with `invalid-input` on a cursor it did not issue for the same query and caller.

Whether mutations are durable, and their consistency across a composition tree, follow the server's
advertised consistency level (the "Consistency" section of {{RESTACT}}). At every level, a verb's writes
to its own bound object are buffered and committed only when the invocation succeeds; a server
advertising only `conditional` MAY apply that commit property by property, last-writer-wins
against concurrent writers, rather than as one atomic step. A `set-at` write
to a foreign object commits at the call rather than as part of the verb's bound-object transaction —
so on a server advertising only `conditional`, a foreign `set-at` is NOT rolled back if the invoking
verb later traps; only the verb's OWN bound-object writes (buffered and committed on success) are
atomic with the invocation. A precondition on an action request is therefore refused (the
"Consistency" section of {{RESTACT}}). A verb that needs a lost-update-free write makes it through
its object capability instead (`object-cas`). A server providing a transactional consistency level
MAY make the whole tree atomic.

**What a read sees.** A read of a named object sees the invocation's own buffered writes. `get`,
`get-at`, `get-bytes` and `get-bytes-at` answer from the object as the invocation's own earlier
writes and removals leave it, whether or not they have committed, and after its own `delete` or
`delete-at` of the object they answer as for a path that holds no object. `query`, `shape` and `shape-at`
read committed state only, and do not see the invocation's own buffered writes. A verb that
writes a property and then calls `query` in the same invocation, while that write is buffered,
therefore gets the page that committed state gives: a row for the object it wrote carries the
committed value and is matched and ordered on it, and an object that the write would create has
no row. The verb reads its own write back with `get` or `get-at`. The reason is the page: its
rows are ordered and its cursor continues that order on a later call, and a page built partly
from writes that have not committed would have no coherent order and no cursor that means the
same on the next call.

A server that advertises both `atomic-conditional` (the "Consistency" section of {{RESTACT}}) and
`object-cas` exposes the atomic compare-and-swap of `atomic-conditional` to verb code as a
per-property compare-and-swap on the object capability, a write conditioned on the property's current value, so a verb can run a
read-modify-write loop that loses no update. At the `atomic-invocation` level (the "Consistency"
section of {{RESTACT}}) a server MUST NOT admit the `object-cas` compare-and-swap within an
invocation — the call MUST fail without writing — and MUST NOT advertise the `object-cas` feature:
a compare-and-swap commits against committed state synchronously and therefore cannot join a
buffered frame. A server MAY re-admit it at the `atomic-invocation` level only by committing the
compare-and-swap atomically with the invocation's write set.

A server MUST evaluate a `remove` or `remove-at` call in the following order and return the error
of the first step that fails. A call that fails removes nothing.

1. The verb has been granted the `object` capability; else `forbidden`.
2. The verb is not a `function` (the "Verb invocation (the bare verb)" section of {{RESTACT}}); else `forbidden-side-effect`.
3. The name, and for `remove-at` the path, pass the checks `set` and `set-at` make, with the same
   `forbidden` refusals: no name in the reserved `@` or `$` namespaces, so no verb removes `$policy`
   or `$owner`; no path that is not client-addressable (the "Addressing" section of {{RESTACT}});
   and, for `remove-at`, no `shared`-scoped name. The credential's own bounds
   ({{objects-relationship}}) are checked at this step too: they do not depend
   on what is stored, so their refusal is the same whether or not an object exists (the "Refusing a caller who may not read" section of {{RESTACT}}).
4. For an `instance`-scoped or undeclared name (an undeclared name is `instance`-scoped,
   {{data-properties}}), an object is stored at the target, as the
   invocation sees it with its own buffered writes applied; else `not-found`. The target is the
   bound object for `remove` and `path` for `remove-at`, even when the property is declared on
   another object. A `remove` of a `shared`-scoped name skips this step, since the state of a
   declaration is not an object and need not exist.
5. The caller has the authority a `set` of the same name needs: the object's `write` policy and the
   property's write `acl` ({{data-properties}}), or, for a `shared`-scoped name, that `acl` alone,
   as for `set`. A refused caller who may read the object gets `forbidden`, and one who may not
   gets `not-found` ({{objects-non-reader}}).
6. A property that holds a member list named by the object's own `$policy` gives `forbidden` (above),
   and a `final` property that is set gives `property-final`.
7. The removal fits the server's limit on held removals, if it has one; else `object-too-large`. A
   server MAY limit the removals that one invocation holds for one object until it commits, by the
   number of distinct names and by the total size of those names. The limit MUST be large enough to
   remove every property an object can hold on that server, and a name already held MUST NOT count
   again. Whether a removal fits MUST be decided from the invocation's own calls, never from whether
   the property is set, so the refusal tells the caller nothing about stored data. A `remove-at` that
   commits at the call is not held, so the limit does not apply to it.
8. The removal is recorded with the invocation's writes (the "Consistency" section of {{RESTACT}}): a `remove` with the
   bound object's buffered writes, and a `remove-at` at the call, as a `set-at` commits. Whether the
   property is set is decided against the state the removal commits to. A property that is not set
   there is left alone, and the call still succeeds.

Authority is decided before `final` and before the property's presence, so a caller who lacks it
learns neither. The two functions are bound to the `object-remove` feature token
(the "The guest contract (WIT)" section of {{RESTACT}}). A server that advertises `object-data-access` but not `object-remove` MUST
refuse at upload a component that imports either function, with `403` (`disallowed-import`), as it
refuses any import it does not support.

**Write scope.** On a server that advertises `invocation-write-scope` (the "Invocation write scope
(OPTIONAL, feature `invocation-write-scope`)" section of {{RESTACT}}), every function of the
`object` interface that writes, removes or deletes is a write that the scope bounds: `set`, `set-at`,
`set-at-if`, `update-at`, `update-at-if`, `remove`, `remove-at`, `delete`, `delete-at`, `set-bytes`,
`set-bytes-at`, `remove-bytes`, `remove-bytes-at`, `set-subject` and
`set-subject-at`, and the creation of an object by any of them. The target is the path of the
object written or deleted; for a `shared`-scoped name it is the path of the object the property is declared on
({{data-properties}}). When that path is a definition pattern with a wildcard segment, such as
`counters/{id}`, no member names it, since a member holds no brace. Such a target is inside only a
member that stops before its first wildcard segment, such as `counters`. A call the scope refuses
fails with `forbidden` before any step above that reads stored state.

## The read tier (OPTIONAL, feature `object-data-read`) {#object-data-read}

A server MAY advertise the feature token `object-data-read` without `object-data-access`, and so
offer verbs the reads of the `object` interface without its writes, for example because it cannot
write the store that holds its object data. A server that advertises `object-data-access` MUST also
advertise `object-data-read`, so a client learns whether verbs may read object data from
`object-data-read` alone, and whether they may also write it from `object-data-access`.

A server's **read tier** is `get` and `get-at`, which `object-data-read` covers, together with each
function that reads under a token of its own that the server advertises: `path`
(`object-self-path`), `get-bytes` and `get-bytes-at` (`object-binary`), `query`
(`verb-object-query`), and `query-select` (`verb-object-query-select`). Each of those stays bound to
its own token alone, which `object-data-read`
does not cover: a server offers `path`, for example, exactly when it advertises `object-self-path`,
with or without `object-data-access`. A server that advertises `object-self-path`,
`object-binary` or `verb-object-query` MUST also advertise `object-data-read`. A server that
advertises a token whose functions write, `object-cas`, `object-update`, `object-set-subject`, `object-remove`,
`object-delete` or `object-binary-write`, MUST also advertise `object-data-access`. `shape` and `shape-at` are outside
the read tier: only `object-data-access` covers them. A function of the read tier is authorized,
and answers, exactly as on a server that advertises `object-data-access`.

A server that advertises `object-data-read` and not `object-data-access` offers no function of the
interface outside its read tier. Such a server:

* MUST refuse at upload, with `403` (`disallowed-import`), a component that imports a function
  outside the read tier, naming each such function the component imports, as it refuses any import
  it does not implement (the "Capability Model" section of {{RESTACT}}). A component whose imports
  of the interface are all in the read tier is not refused for them.
* MUST deny at the host boundary, to a verb in a source-only language, every function outside the
  read tier, exactly as if the runner had not imported it (the "Verb code: source and executable"
  section of {{RESTACT}}), since that runner imports the whole interface. The call reaches no
  stored state and changes nothing. A function that returns a `result` fails with `forbidden`
  before any other check and writes nothing, as a `remove` by a verb without the capability does
  (step 1 of the order above). `shape` and `shape-at` return an `object-shape` whose three lists
  are empty. Where the server does not advertise their tokens, `path`, `get-bytes` and
  `get-bytes-at` return none, and `query` and `query-select` return a `query-page` with no rows and no
  cursor. The
  result is the same for every argument, so it tells the verb nothing about any object.

A server that advertises `object-data-read` and not `object-data-access`, and still runs a component
importing a function outside the read tier, such as one stored while the server advertised
`object-data-access`, MUST give the component's calls of that function the results a script gets.
A server that cannot link such a component treats it as any stored verb that no longer links, and
the "Errors" section of {{RESTACT}} gives its invocation `500` (`verb-unlinkable`). A script whose
code writes object data can declare `object-data-access` among the features it requires. A server
offering only the read tier then refuses to deploy it, as the "Conformance and Feature Discovery"
section of {{RESTACT}} requires for any required feature a server does not advertise, rather than
run it to fail at its first write; that section recommends `501` (`unsupported-feature`) for the
refusal.

**What discovery shows.** A verb's `interfaces` in discovery (its `capabilities` member, the
"Discovery" section of {{RESTACT}}) lists the `object` interface when the verb may call it, under
either token. A caller therefore tells from discovery that a verb can read object data and cannot
write it when the verb's `interfaces` lists the `object` interface and the `service.features` array
carries `object-data-read` and not `object-data-access`. Where `object-data-access` is advertised,
discovery does not show whether a given verb writes: a component's `interfaces` names the
interfaces it imports and not their functions, and a script whose `interfaces` lists the `object`
interface may call every function the server offers. There, only a verb of kind `function` is known
not to write, since the server refuses its writes (the "Verb invocation (the bare verb)" section of
{{RESTACT}}).

# Sealed subject values (OPTIONAL, feature `sealed-subjects`) {#sealed-subjects}

A server that gives verbs pairwise subjects (the "Caller Identity" section of {{RESTACT}}) and
offers `set-subject` ({{object-data}}) MAY **seal** the values that function writes, so that verb
code reads them only in the form `subject()` gives it and never as the real subject. A server that
seals advertises the feature token `sealed-subjects`. It MUST also advertise `object-set-subject`,
and MUST NOT advertise `identity-real`: a server that discloses the real identity to verbs has
nothing to seal.

**The seal.** A value that `set-subject` or `set-subject-at` writes is a **sealed subject value**:
the real subject the function wrote, stored with the fact that the function wrote it. The seal is
part of the stored value. Only those two functions create one, and any write that replaces or
removes the value replaces or removes the seal in the same step, so that no reader can see a new
value under an old seal or an old value without its seal. Apart from the two writes below that
leave a sealed value as it is, a `set`, `set-at`, `set-at-if`, `update-at` or `update-at-if` of a string, and a data-plane write
of one, store a plain value, even where the string is a subject.

**Policy evaluation is unchanged.** A matcher compares a sealed value as it compares any stored
string, by the real subject it holds (the "Authorization policy" section of {{RESTACT}}). Sealing
changes what verb code reads, never whom a policy admits: a plain string equal to a subject admits
that subject as it always has, and a sealed value admits no one that a plain string of the same
text would not.

**What a verb reads.** Wherever a verb reads a sealed value through the `object` capability, from
`get`, `get-at` or a `query` row, and whether the value is stored on the object or inherited
({{data-properties}}), it reads `text` holding the stored subject's pairwise subject for the owner
of the verb that runs in the frame: what `subject()` returns to that verb when it runs as that
principal. A verb can therefore tell whether a sealed value names its current caller by comparing
it with `subject()`, and learns nothing else about whom it names. Under composition each frame
reads the form for its own verb's owner. In addition:

* `set-at-if` and `update-at-if` compare their `expected` with a sealed value in that same form, never with
  the real subject. A compare-and-swap loop then works, and a failed call does not tell a verb whether a
  guess at the real subject was right.
* A `query` predicate never matches a sealed value, and a `query` ordered by a property places a
  row whose value is sealed as it places a row where the property is absent, with an `order-value`
  of `text("")`. The row's `properties` give the sealed value in pairwise form, as `get-at` does.
  A predicate or an ordering on the real subject would let a verb test guesses at it, or narrow it
  down by bisection; one on the pairwise form would make the server compute that form for every row
  a query examines, which no index of the stored values serves. A verb that looks for the objects
  naming its caller pages them and compares each row's value with `subject()`.
* `shape` and `shape-at` give names only, and are unchanged.

**Writing a value back.** Two writes leave a sealed value as it is, seal included, because without
them an application that writes back what it read would strip the seal, and a matcher would then
compare a pairwise subject that admits no one:

* a `set`, `set-at`, `set-at-if`, `update-at` or `update-at-if` whose new value is the string that the writing verb reads for
  the property, given as `text` or as a `json` that parses to that string; and
* a data-plane write whose new value for the property is the string the property holds, by a
  principal who may read the property. The server decides whether the principal may read it on
  the state the write applies to, in one atomic step with the write.

Each is otherwise authorized, refused and committed as any write of the property, and is a write to
anything that observes writes. Neither tells the writer anything: a verb that writes a string reads
that string back whether or not the seal was kept, and the data-plane writer can already read the
subject. A principal who may write the property and may not read it never keeps a seal, so it
cannot learn by writing whether a guess was right.

**Clients.** The data plane gives a client that may read the property the real subject, as it gives
any stored string, and carries it back as above. A representation that a verb serves, such as an
accessor's ({{active-properties}}), holds what the verb read: the pairwise form.

**Copies.** A server that copies object data, for a backup, a restore or a move to another server,
SHOULD carry each seal with its value. A value restored without its seal is plain, and verb code
then reads it in full.

Sealing does not change what a client reads ({{objects-security}}), nor how a lifecycle hook's
input or an event names the principal a write ran as (the "Events, Triggers, and Scheduling"
section of {{RESTACT-EVENTS}}).

# Refusing a caller who may not read {#objects-non-reader}

The non-reader rule (the "Refusing a caller who may not read" section of {{RESTACT}}) covers the
requests this document defines: the `object` capability's `set`, `set-at`, `set-at-if`,
`update-at`, `update-at-if`, `set-subject`, `set-subject-at`, `remove`,
`remove-at`, `delete`, `delete-at`, `remove-bytes` and `remove-bytes-at` ({{object-data}}); a `PUT` with `null` members ({{data-properties}}); a refusal by a
declared member's `acl` ({{data-properties}}); and, under the `strict` object-binding mode
({{object-binding}}), defining, replacing or removing a verb bound to the object, a `DELETE`'s
authority over the verbs it would remove, and that mode's authority over the object's verbs. It
also covers, on a server that advertises `object-policy-inheritance`, the authority over `$policy`
that the `DELETE` of a governing anchor needs ({{object-policy-inheritance}}). That section's `409`
(`governing-anchor`) and the `409` (`object-binding`) of a `DELETE` that would remove a verb that
runs as its owner or has the invoker grant, or any verb
where the request carries `_cascade=refuse` ({{object-binding}}), are not refusals for want of
authority and are decided after it, so the rule does not change them.

The rule governs only how a refusal is answered, so it does not refuse a `set-at-if` or `update-at-if` by a principal
who may write a property and may not read it. That call fails with `precondition-failed` without
comparing its `expected` ({{object-data}}), as an `If-Match` from such a caller fails without the
object's entity tag (the "Refusing a caller who may not read" section of {{RESTACT}}).

For a path that holds no object, the answers to these requests are:

* a `remove` or `remove-at` of an `instance`-scoped or undeclared property gets an
  `invocation-error` with code `not-found`, since a removal never creates an object, as do
  an `update-at` or `update-at-if`, a `remove-bytes` or `remove-bytes-at` and a `delete` or `delete-at`. A data-plane
  `PUT` with `null` members is a write and gets the answer of the next item;
* a write that would create the object gets the answer of the creation rules
  ({{object-policy-inheritance}}). Those rules refuse it as not-found where a governing anchor's
  `write` policy refuses the caller and its `read` policy does too, as `forbidden` (`403`) where that
  anchor's `read` policy admits the caller, and, on a server advertising `governed-creation`, with
  that feature's `403` where no anchor reaches the path and the write does not carry a `$policy` of
  its own. Where no anchor reaches the path, a server whose operator limits who may create objects
  (the "Ownership is fixed" section of {{RESTACT}}) refuses any other caller as `forbidden`
  (`403`). At the verb tier the same refusal is an `invocation-error` with code `not-found` or
  `forbidden`;
* under `strict`, a verb definition or a write to a verb's `code` or `policy` property gets `409`
  (`object-binding`).

A request that would succeed at a free path, and that the non-reader rule therefore refuses as
not-found, includes a write the creation rules admit (no governing anchor reaches the path and
first-writer-owns applies, or an anchor's `write` policy admits the caller).

# Active Properties (Accessor Verbs) {#active-properties}

Retrieving or mutating an object's representation MAY be mediated by code rather than served from
storage, using ordinary verbs under a naming convention. This feature is entirely OPTIONAL: a
server that does not implement it serves stored representations.

The verb names `get`, `list`, `create`, `update`, `set`, and `delete` are RESERVED as
representation accessors. These are the standard data-method names that {{AIP136}} already forbids
as custom-method names, so they do not collide with application verbs. An accessor verb produces
(for reads) or accepts (for writes) the representation of the object or property it is bound to,
and MAY compose child accessors. For example, `GET /pet/dog:get` invokes the `get` accessor, which
MAY itself invoke `/pet/dog/tail:get`, `/pet/dog/legs:get`, and so on, assembling the result. This
is ordinary composition (the "Composition" section of {{RESTACT}}); the shared budget, cycle detection, depth and fan-out
bounds, and authority attenuation all apply unchanged.

A `get` or `list` accessor is a function (no observable side effects), so it is safe and cacheable
per the "Verb invocation (the bare verb)" section of {{RESTACT}}; `set`, `update`, `create`, and `delete` accessors are side-effecting (actions). A
server MUST reject an accessor deployed with a kind inconsistent with this (a non-function `get`/`list`
or a non-action `create`/`update`/`set`/`delete`). When a server dispatches a bare-object data-method
request to an accessor, it maps the HTTP method to the accessor as follows, trying each candidate in
order and dispatching to the first one defined:

| Method | Accessor (preference order) |
|--------|----------|
| `GET`  | `get` (own representation), else `list` (collection enumeration) — both functions |
| `PUT`  | `update` (full replace, action) |
| `PATCH` | `set` (partial/property write), else `update` — both actions |
| `POST` | `create` (action) |
| `DELETE` | `delete` (action) |

A server that dispatches the `set` (`PATCH`) and `list` (`GET`-collection) accessors in addition to
`get`/`update`/`create`/`delete` advertises the `set-list-accessors` feature; the `get`→`list` and
`set`→`update` fall-throughs make the extension backward-compatible (an object defining only the latter
four behaves unchanged). The accessor's result and errors propagate to the outer response. A data method that a `set`,
`update`, `create` or `delete` accessor serves is an action, so a server MUST refuse it with `400`
(`invalid-input`) when it carries `If-Match` or `If-None-Match`, and the accessor does not run
(the "Consistency" section of {{RESTACT}}). A `get` or `list` accessor is a function, and a precondition on it is evaluated
against its output tag, as for any function (the "Verb invocation (the bare verb)" section of {{RESTACT}}). Because the dispatched verb is
invoked through the ordinary invocation path, its own `execute` policy governs the request — so an
accessor's policy is the object-level authorization for that operation, layered above the baseline
object policy (the "Representations" section of {{RESTACT}}) that applies when no accessor is defined. Accessor verbs resolve
up the inheritance chain (the "Verb Resolution and Inheritance" section of {{RESTACT}}), so a base type MAY define default accessors that a subtype
overrides and MAY invoke explicitly (a "super" call). A server MAY use a `readMask` (the "Collections: Listing, Pagination, Filtering, Field Masks" section of {{RESTACT}})
to limit which child accessors a `get` composes.

Whether a request to an object's data path (for example, `GET /pet/dog`) is served from storage or
dispatched to a defined accessor verb is a server-selected behavior: a server MAY dispatch by default,
MAY serve stored representations by default, or MAY make it configurable, and a server that dispatches
MUST advertise it in discovery (the "Discovery" section of {{RESTACT}}): the `bare-path-accessor-dispatch` feature, and
`true` as the `accessorDispatch` member of the discovery document's `service` object while
dispatch is enabled (a document without the member describes a server that does not dispatch). When dispatch is enabled but no accessor is defined for the request, the
server serves the stored representation unchanged. A bare-path request names
no verb, so it is never answered `verb-not-deployed`; an explicit accessor invocation such as
`GET /pet/dog:get` is an ordinary invocation. Whether an accessor wraps underlying storage or
computes a purely virtual representation is determined solely by the capabilities granted to the verb
(the "Capability Model" section of {{RESTACT}}); neither {{RESTACT}} nor this document defines a
separate mechanism for it.

A server MAY mediate any of the data-plane methods on an object (the "Object data (the noun)"
section of {{RESTACT}}) through a defined accessor verb, in which case the accessor's `execute`
policy governs.

A request that a server dispatches to an accessor verb passes its body to the verb as it arrived,
`null` members included; the rules for `null` members ({{data-properties}}) govern only the
server's own handling of `PUT`.

**Query parameters.** The "Object data (the noun)" section of {{RESTACT}} sets which query
parameters a request on an object path may carry. When a server dispatches such a request to a
deployed accessor, they are `input`, the names that accessor declared, and the names the server
answers before it chooses an accessor, which never reach the accessor. A `get` or `list` accessor
is a function, and the request's `input` parameter is its input, as in a request to its route (the
"Verb invocation (the bare verb)" section of {{RESTACT}}); an accessor that is an action takes the
request body, and `input` is refused as that section requires for an action. An accessor MAY
declare a name of the object listing ({{object-listing}}), such as `pageSize` and `pageToken`, so
that a `list` accessor can page. It cannot declare a name that the server answers before it
chooses an accessor: a server refuses that deployment. A request that carries any other name is
refused as that section of {{RESTACT}} requires, after the authorization checks.

# Declared Data Properties {#data-properties}

This OPTIONAL feature (token `data-properties`) lets an object **declare** named data properties with
storage and access semantics, so that shared or sensitive state is defined deliberately rather than
emerging by accident. A server that does not implement it treats all object state as undeclared (see
below). A server that does SHOULD advertise `data-properties` in discovery, and MAY advertise each
object's declarations.

A **declaration** has a `name` (a data-property name; user data MUST NOT use a `$`-prefixed name,
which is reserved for system fields, or an `@`-prefixed name, which is reserved for the server's
internal storage), an optional advisory `type`, an optional `default` value, and
the following modifiers:

- **`scope`** — `instance` (default) or `shared`. An `instance` property's value is stored on the
  concrete object the verb is invoked on, so sibling instances under one bound-verb definition (for
  example `counters/{id}`) have independent values. A `shared` property's value is stored on the
  object the property is **declared on** (the definition object — the resolution ancestor reached by
  the inheritance walk, the "Verb Resolution and Inheritance" section of {{RESTACT}}), so every instance observes and updates one common value. A
  global counter is a `shared` property; the absence of a declaration MUST NOT be treated as shared.

- **`final`** — when true, the property is write-once: a write to a value that is already set, and a
  removal of a value that is already set (by a `null` member of a `PUT` under `put-null-removes`, as
  this section describes, or by `remove` or `remove-at`, {{object-data}}), MUST fail with
  `property-final` (409) and MUST NOT mutate state. Removing a `final` property that is not set
  changes nothing. The refusal does not depend on the value offered: a write of the value already
  stored is refused like any other, so `property-final` tells a principal who may write the
  property and may not read it that it is set, and nothing about its value.

- **`inherit`** — when true (default false), value inheritance is enabled: reading a concrete object
  that has no locally-stored value for the property returns the value stored on the **nearest
  ancestor** object on the inheritance chain (the "Verb Resolution and Inheritance" section of {{RESTACT}}), and if no ancestor holds one, the
  declared `default`. When false the property never inherits a value (an absent value reads as absent),
  preserving plain stored-representation behavior. Inheritance and the declared `default` apply only to an object that
  exists, that is, one holding stored data of its own: an object that does not exist yields neither,
  whether it is read through the object data plane (`not-found`) or through a verb's object-data
  capability (the value is absent), so a verb invoked on a path where no object exists reads no
  inherited value. Within one invocation, the writes the invocation has made and not yet committed
  count toward existence, so once a verb has written to the object it is bound to, its reads of
  that object inherit. `inherit` applies only to `instance` scope — a
  `shared` property already resolves to a single value — and a server SHOULD reject `inherit` on a
  `shared` declaration. Inheritance MUST be applied identically whether the property is read through
  the object data plane or through a verb's object-data capability (the "Capability Model" section of {{RESTACT}}), and is gated by
  the property's read `acl` exactly as a local read is, so it never reveals more than a direct read.
  For an inherited value that `acl` is evaluated against the ancestor that holds the value, not the
  object being read: `owner` matches that ancestor's `$owner` and `prop:` reads that ancestor's
  stored values (the "Authorization and Identity" section of {{RESTACT}}), so a value reaches a principal through a descendant only if the
  principal could read it on the ancestor directly.

- **`acl`** — an optional `{ read, write }` pair, each a list of authorization subjects (the "Authorization and Identity" section of {{RESTACT}}:
  `public`, `owner`, `sub:`, `role:`, `group:`, `scope:`, `claim:`). A read or write is permitted only if the
  caller (the runs-as-caller principal, the "Authorization and Identity" section of {{RESTACT}}) matches a listed subject; an omitted list defaults
  to `read: [public]`, `write: [owner]`. The property ACL is evaluated **in addition to** the object's own policy
  (`$policy`, the "Representations" section of {{RESTACT}}, or the policy it inherits from a governing anchor) and, for an
  access made through a verb, the verb's own `execute` policy. It can only further restrict, never widen:
  a read needs both the object's `read` and the property's `read`; a write needs both the object's
  `write` and the property's `write` (a write that creates the object, or the first write to an
  existing object with no recorded owner, passes the object-level gate exactly as it would for an
  undeclared member); and a server MUST NOT let a property ACL admit a principal the object's policy
  refuses. A `shared` property is state of its declaration, not of an object: its writes are gated by
  its ACL and `final`; a read of it through an object path additionally needs that object's `read`. A denied read behaves as if the property is
  absent; a denied write MUST fail with `forbidden` (403), or as for an absent object when the caller
  may not read the object ({{objects-non-reader}}), and MUST NOT mutate state. This version
  defines exactly the two property actions `read` and `write`; finer per-property actions (e.g. a
  separate `manage`, or distinct code-vs-value actions) are a reserved increment, and a server MUST
  reject an `acl` naming an unknown action with `400 invalid-input` rather than silently ignoring it.

An **undeclared** property is equivalent to `{ scope: instance, final: false, acl: { read:
[public], write: [public] } }` — i.e. governed by the object's own policy alone, the pre-existing behavior — so adding
this feature is backward-compatible. A write refused under `final` or `acl` MUST end the
invocation, whether or not the verb catches the error, and the server MUST discard every state
change of the invocation that it has not yet committed. At the `atomic-invocation` level and above
(the "Consistency" section of {{RESTACT}}) that is every change the invocation made. Below that
level, a change to another object that the server committed before the refusal MAY remain.
Concurrent writers of a `shared` property MUST NOT lose updates; a server MAY serialize them or use the optimistic-concurrency / transactional mechanisms of
the "Consistency" section of {{RESTACT}}.

**Several declarations of one name.** Definitions on different path patterns can declare the same
property for one object. The server looks at the object's own level first, then at each ancestor in
turn, and stops at the first level where the name is declared. Every declaration that matches there
applies: a read or write MUST be admitted by each of their `acl` lists, and the property is
write-once if any of them is `final`. Its scope is `instance` if any of them says so; `inherit`,
`default` and `type` come from the most specific one of that scope. A server MUST refuse with `409`
(`conflict`), changing nothing, a declaration of a name that another principal's declaration already
covers for some object at the same level, unless the writer is the one of the two who owns the
higher object on the literal path both patterns share. It MUST also refuse a `shared` declaration
where any other declaration of the name overlaps. The refusal MUST NOT disclose the other
declaration's owner, lists or default. A server SHOULD tell the writer when an accepted declaration
overlaps another.

How declarations are submitted is server-defined: a server MAY derive them from the object's
schema, or accept them through a `props` verb property (the "Verb properties (the program itself)"
section of {{RESTACT}}). A server that exposes `props` serves and accepts it as a JSON object whose
`dataProperties` member is an array of declarations. A declaration is a JSON object with the
members `name`, `scope`, `final`, `type`, `default`, `inherit` and `acl` described above, of which
only `name` is required; `acl` holds `read` and `write`. A `PUT` of `props` replaces every
declaration of the verb, and a server MUST refuse with `400` (`invalid-input`), changing nothing,
a body with any other member at any of these levels, other than one that a feature the server
advertises defines. On a server with authentication configured, a write of `props` on a verb at
root scope by a caller who is not an operator subject is refused with `403` (`forbidden`), as the
"Verbs at Root Scope" section of {{RESTACT}} requires.

**Keeping a closed declaration.** A declaration is *closed* when its `scope` is `shared` or its `read` list does not
contain `public`. On a server that accepts declarations through `props`, a closed declaration is not dropped while an
object that it might govern is stored. The server MUST then refuse with `409` (`conflict`), changing nothing:

- a `PUT` of `props` that leaves out the declared name; and
- a `DELETE` of the verb's `code`, which would remove the declaration with the verb.

A `PUT` that keeps the name is not refused under this rule, whatever scope and lists it gives. To drop the
declaration, a client first writes it with `scope` `instance` and a `read` list of `public` alone, and then repeats
the request. The server MAY decide from paths alone, counting every object stored at or below the literal segments
that the path pattern begins with, or every stored object where it begins with a parameter. The server MAY admit the
request for an `instance` declaration where another definition, which the request does not remove, declares the name
as `instance` with the same `read` list for every object the first one covers. The server evaluates the rule after
authorization and after preconditions. The refusal SHOULD name the properties and state that resubmitting the request
unchanged will not succeed. It MUST NOT identify an object, another definition or a principal. {{object-binding}} applies
this rule to an object `DELETE` that removes verbs, and says what that refusal lists.

**Opening a closed declaration.** A server MAY accept a `PUT` of `props` from a caller who is authorized to remove
the verb, where another rule of this document or of {{RESTACT}} would refuse that caller the write, if the `PUT`
keeps every declaration and only changes the `scope` and `read` of closed ones as described above. It MUST then
require `If-Match` with the current entity tag of `props`, MUST NOT take `*` for it, and MUST answer with the other
rule's refusal where the field is missing. It MAY serve that caller a `GET` of `props` for the purpose. A server that
gives `props` no entity tag does not accept such a `PUT`.

**Removing a property (OPTIONAL, feature `put-null-removes`).** On a server that advertises
`put-null-removes`, a `PUT` body member whose value is JSON `null` removes that property, the
meaning a JSON merge patch gives `null` {{RFC7396}}; every other member keeps its rule
(the "Representations" section of {{RESTACT}}). The property then reads as one that was never set: absent, or, for an
`inherit` property, the inherited value or the declared `default` ({{data-properties}}). A `null`
member is authorized exactly as a write of that member would be, by the object's `write` policy,
the member's `acl` and the credential's own bounds ({{objects-relationship}}),
and it gets any refusal such a write would get. A `null` for a `final` member that is set MUST be
refused with `409` (`property-final`). The server MUST decide that authority before it checks
`final` or a precondition (the "Consistency" section of {{RESTACT}}), and the "Refusing a caller who may not read" section of {{RESTACT}} applies unchanged.

A `PUT` that mixes sets and removals is one write, under the rule of the "Object data (the noun)"
section of {{RESTACT}}. A `null` for a property that is not set changes nothing for that property, but the `PUT` around it is still a write: it needs write authority, as a `PUT` that
changes no value does, and once admitted it is handled as such a `PUT` is. A `PUT` whose members
are all `null`, sent to a path that holds no object, creates an empty object as `PUT {}` would,
under the same creation rules ({{object-policy-inheritance}}, {{object-binding}}) and with the same
answers to a caller who may not create it ({{objects-non-reader}}). A removal never deletes the object, even
when it removes the last data member: the object keeps its `$owner`, and only `DELETE`, or a verb's `delete` or `delete-at`
({{object-data}}), deletes it.
The rules for a `null` system field follow. A server that does not advertise `put-null-removes`
refuses every `null` member, as the "Native representation" section of {{RESTACT}} requires.

**A `null` system field (feature `put-null-removes`).** On a server that advertises
`put-null-removes`, `"$policy": null` in a `PUT` removes the object's own policy, and the object
falls back to its governing anchor's policy ({{object-policy-inheritance}}), to a `read` list handed
down ({{object-read-inheritance}}) or to the omitted-policy defaults of the "Native representation"
section of {{RESTACT}}. Since that can widen access, the removal needs exactly the authority that
writing `$policy` needs there. Removing the policy of a governing anchor, or one that hands reading down
or shields the objects below from one that does, changes in the same way the effective policy of every
descendant that stores no policy of its own. A server MUST refuse the removal where it
requires an object to carry a policy of its own, since the removal would leave an object the server
would not let anyone create. On a server advertising `governed-creation`, that requirement covers a
path no governing anchor reaches, and the refusal there is that feature's `403`. (Informative:
{{RESTACT-CONNECTORS}} names one more such place.)

The server decides these refusals after the authority decision, so a caller without that authority
gets only the authority answer ({{objects-non-reader}}), and it decides them on the path and on the policy
the write would leave, whatever is stored there. At a path that holds no object there is no policy
to remove: a `PUT` whose only member is `"$policy": null` is `PUT {}` and gets that request's answer
there, and a `null` `$policy` never counts as a creating write's own `$policy`
({{object-policy-inheritance}}).

`put-null-removes` does not change the answer to `"$owner": null`: the "Ownership is fixed" section
of {{RESTACT}} refuses it with `400` (`invalid-input`) on every server, in place of the `403` it
gives other `$owner` members, since ownership is fixed and no request removes it. On a server that
advertises `put-null-removes`, a `null` for any other `$`-prefixed name MUST be refused with `400`
(`invalid-input`).

A removal of a property, whether a `null` member of a data-plane `PUT` (the "Native representation" section of
{{RESTACT}}, at extension point E5) or a call
to the `object` capability's `remove` or `remove-at` ({{object-data}}), is a write. It joins the
write set exactly as a write of the same property would: a `remove` commits with the invocation's
other writes to its bound object, a `remove-at` commits at the call as a `set-at` does, and at
`atomic-invocation` both join the invocation's write set, which commits on return or is discarded
as a whole. Unlike the compare-and-swap, `remove` and `remove-at` are admitted at every level. The
invocation's own later reads of that object see a removal and answer as for a property that was never set
(a `query` or a `shape` reads committed state, {{object-data}}), and
of a `set` and a `remove` of the same property, the later call wins. Where a `set` and a later
`remove` of the same property are buffered in one write set at a path that holds no object, nothing
is written there for that property. Unless another buffered write leaves a property or a binary
value set at that path, the invocation's later calls that see its buffered writes ({{object-data}})
see no object there, as if neither call had been made, and its commit creates none. A removal is decided against
the state it commits to: a property that is not set there is left alone, a server that re-checks a
buffered write at commit re-checks a removal the same way, and an object deleted while the
invocation ran is not a refusal, since there is nothing left to remove.

# Binary values (OPTIONAL, feature `binary-values`) {#binary-values}

A server that advertises `binary-values` lets an object hold a **binary value**: bytes stored as a
client wrote them, with the media type they were written with, beside the object's properties
({{data-properties}}).

A `PUT /act/<obj>` whose body is not empty and whose `Content-Type` is a single media type other than
`application/json`, `text/json`, and a type with the structured syntax suffix `+json` {{RFC6839}}
writes the body as the object's binary value, with that media type. A body with one of those JSON
media types keeps the meaning that the "Object data (the noun)" section of {{RESTACT}} gives it.
That section also has a server refuse with `415` (`invalid-input`) a `PUT` whose body is not empty
and whose `Content-Type` is absent or is not exactly one media type, and has a server that does not
advertise `binary-values` refuse a body of any other media type the same way. A server MUST refuse
with `422` (`invalid-input`) a binary write whose `Content-Type` contains a control character.

A binary write is authorized exactly as any other write of the object (the "Object data (the noun)"
section of {{RESTACT}}): by the object's `write` policy, and, for a caller who may not read an
existing object, with the answer an absent object would get. Property ACLs do not apply to it. It
replaces the object's binary value and leaves the object's properties as they are, and a `PUT` with
a JSON body leaves the binary value in place. Like any other `PUT`, a binary write counts as one
write for everything that observes writes, such as events and lifecycle hooks. A server MAY cap the
size of a
binary value, and MUST refuse a larger one with `413` (`object-too-large`).

A `GET` of an object that holds a binary value returns that value: the stored bytes unchanged, with
the stored media type as the `Content-Type` and a strong entity tag that changes whenever the bytes
change; a matching `If-None-Match` returns `304`. The object's properties are not part of that
response, and a verb reads them through the `object` capability ({{object-data}}). Such a response
is content a client supplied, so a server MUST send it with the headers, and the handling of
script-capable media types, that the "Security Considerations" section of {{RESTACT}} requires for a
verb's output. A server MUST NOT answer `404` for an object whose stored binary value the server
fails to read: a
store failure is `503` (`unavailable`), and a stored value whose bytes are missing or no longer match
what was written is a server error (`500`).

# Security Considerations {#objects-security}

* **Listing by prefix.** A listing narrowed by a client-chosen prefix ({{object-listing}}) still
  reads, and then drops, each object in range that the caller cannot read, as does a verb's `query`
  ({{object-data}}), so the response time of either grows with the number of such objects. Were any
  string accepted as a prefix, a caller could extend it one character at a time toward whichever
  request ran slow and recover the names of paths it cannot read. Requiring the prefix to end in `/`
  limits each probe to one whole guessed path segment; timing still reveals whether unreadable
  objects sit below a guessed name, and roughly how many. A server exposing the listing to untrusted
  callers SHOULD require authentication and SHOULD rate-limit it.
* **A bounded shape.** A server that bounds the children a `shape` or `shape-at` call examines
  ({{object-data}}) counts the children the caller may not read, so that the bound limits its work.
  A caller who finds through `query` a readable child that `shape` did not list therefore learns
  that the path holds more children than the server examined, and the time a call takes shows
  roughly how many it examined, as for the listing by prefix. A principal who may create children
  under a path can create enough of them to keep another child out of what a call examines, so a
  verb whose correctness depends on seeing every child, such as one that checks that no child holds
  a value, uses `query`.
* **A bounded query.** A server that fails a query at its bound lets anyone who can create more objects
  than that bound under a shared prefix make every caller's property-ordered query there fail; a server
  that returns a short page with a cursor instead makes those callers page further.
* **What an action that holds the `object` capability can do.** An action that runs as its caller
  can make every data-property write its caller could make directly, and create objects. It cannot
  write `$policy`, ownership, code or credentials; and a function can write nothing at all. A caller sees before calling
  what the action may do: the discovery document lists its `interfaces`, its `callGraph` and its
  kind, and carries the `ownedByCaller` member (the "Ownership marker (OPTIONAL, feature
  `verb-owned-by-caller`)" section of {{RESTACT}}). A caller can do something about it: call a
  function, use a read-only grant ({{object-data-read}}), or set a write scope (the "Invocation write
  scope (OPTIONAL, feature `invocation-write-scope`)" section of {{RESTACT}}).
* **A read-only grant.** The read tier ({{object-data-read}}) limits what a verb writes through the
  `object` interface, not what it reads. A verb with the read tier alone reads whatever its
  runs-as-caller principal may read, as a verb with the whole interface does, and can return it in
  its response, so what a verb whose `interfaces` lists the `object` interface can read is the same
  under either token. Nor does the tier make an invocation free of effects: an action on such a
  server can still compose, publish an event or call a connector where the server grants it those
  capabilities, so a caller that needs an invocation to change nothing invokes a `function`. A
  refused call outside the tier depends on nothing stored, so a verb cannot use it to learn whether
  an object exists or what its policy is ({{objects-non-reader}}).
* **Declaration is not a grant.** A data-property declaration can only narrow access to the objects
  its route reaches. Were a property ACL able to admit a principal the object's policy refuses, any
  principal able to declare a property on a verb whose route reaches another principal's object could
  open it. Declarations can still narrow, hide (a read ACL), make a member write-once (`final`), or
  supply values (`inherit`, `default`) across every object their route reaches, so who may declare is
  itself an authority: under `strict` ({{object-binding}}) only the owner of the
  route's deepest concrete ancestor may, and at root scope on a server with authentication
  configured only an operator subject may, in every mode (the "Verbs at Root Scope" section of
  {{RESTACT}}).
  A declaration made earlier by the owner of a nearer object stays in force beside a later, wider
  one, and can stop an object's own owner from changing the property. An owner whose definitions
  rely on a property SHOULD declare it at the depth of the objects that carry it, before others can
  declare below, or keep those objects below an object it owns. A definition SHOULD treat a missing
  property as the restrictive case, since a read list can hide it.
* **Existence of unreadable objects.** The limits in the "Security Considerations" section of
  {{RESTACT}} apply here. A caller who may not read an object gets the answer an absent object would
  get from the listing ({{object-listing}}), unless the object's policy lets that caller list it
  ({{object-list-policy}}), and from a verb definition refused under `strict`
  ({{objects-non-reader}}). A request that succeeds at a free path includes a write the creation
  rules admit ({{object-policy-inheritance}}). Under `strict` the discovery document lists the
  definition path of each verb the caller may see, so an object with such a verb bound to it is
  known to that caller to exist.
* **A path can say too much.** Where a policy lets more principals list an object than read it
  ({{object-list-policy}}), they learn its path and whether it exists now, and a path often holds a
  name, a customer or a date. The owner of a folder that hands its `list` down decides this for objects
  that others put there without a `$policy`. Such principals SHOULD choose paths that say nothing, or
  state a `$policy`.
* **An unlisted object is not a secret.** Where a policy lets more principals read an object than list
  it, whoever `read` admits opens the object once the path is known. The path can reach them through a value
  in another object, a route in the discovery document, the read set of an invocation, the event of a
  lifecycle hook or a log, and the time a listing takes grows with what it leaves out. Only `read`
  keeps the content from somebody.
* **Deleting a governing anchor.** A governing anchor's `delete` list can name a principal who is
  not its owner, and deleting the anchor would otherwise do what only a `$policy` write may do:
  move every object the anchor governs to the next anchor's policy or out of the control of any anchor.
  The deletion rule of {{object-policy-inheritance}} therefore asks for the authority a `$policy`
  write needs and refuses the delete while the anchor governs any object. The refusal is decided
  after authority, so only a caller who holds that authority learns from it that a governed
  descendant exists, or that the server's check reached its bound. A descendant with its own
  `$policy`, and no `inherited` in it, does not block the delete and afterwards stands alone under that policy. The rule does
  not cover an owner who un-marks the anchor or removes its policy: that is a `$policy` write, it
  changes the effective policy of the same descendants, and the server answers it with an ordinary
  success. A server that cannot make the check and the removal one step can leave an object created
  below the anchor in between on the defaults.
* **Readers chosen by the owner of a folder.** Where an object stores no `$policy`, the owner of the
  folder that hands reading down ({{object-read-inheritance}}) decides who may read it, now and later,
  and can open it to everyone. Whoever is the first to create a free name near the root becomes the
  owner of that folder. A principal who does not want this states a `$policy` in the creating write, and
  finds the folder's path in the `readFrom` member of `?meta=policy`. On a server with more than one
  principal, the operator SHOULD create the objects near the root before others can. The ancestor-creation
  rule ({{object-binding}}) keeps a principal from placing such a folder above objects that already belong
  to somebody else. A verb never gains this power: no capability writes `$policy`.
* **Deleting an object with elevated verbs.** A cascading `DELETE` names one object and can remove
  several verbs. Without a further rule, a guard, a log or a person that watches changes to verbs
  would not see the removal of a verb that runs with its owner's authority. The rule of
  {{object-binding}} makes each such removal a request that names the verb. It gives no protection
  against a caller who holds the owner's authority and names the verbs. The refusal lists only verbs that caller
  may remove, and so discloses nothing that discovery would not show.
* **Ending a closed declaration.** The rule of {{data-properties}} makes the end of a `read` list a request that
  names the property. The refusal tells a caller who is authorized for the request that an object is stored
  which the declaration might govern, and identifies none. `write` lists and `final` end with their declaration.
* **Binding under authentication.** Under `implicit`, a principal can bind a verb on an ancestor
  of another principal's objects and act on requests to them. The `strict` object-binding mode ties
  each binding to ownership of the bound object, and the ancestor-creation rule keeps a principal
  from creating an ancestor above objects it does not own ({{object-binding}}). A binding at root
  scope reaches objects under every top-level name and has no owned object to tie it to, so on a
  server with authentication configured only an operator subject may make one, in every mode (the
  "Verbs at Root Scope" section of {{RESTACT}}).
* **What a seal protects.** A sealed subject value ({{sealed-subjects}}) keeps a caller's real
  subject from verb code, and so from a principal who controls a verb's code but may not read
  what the verb writes. It does not keep it from a principal who may read the property, to whom
  the data plane gives the real subject. A verb chooses where it writes, and can write into an
  object its owner may read; an owner who then reads the property holds both the real subject and
  the pairwise form its verbs read for that caller, and from then on knows the caller whenever it
  calls one of the owner's verbs. Against an owner who may read what its verbs write, sealing adds
  nothing. It closes the read-back by verb code, one of the ways the "Security Considerations"
  section of {{RESTACT}} lists for a verb that holds the object capability to learn who its caller
  is, and leaves the others. A server that requires consent for `set-subject` ({{object-data}})
  stores no caller's subject without it, sealed or not.
* **Size of an object a writer may not read.** A server's per-object size cap is checked against
  the object as the write would leave it, with the stored members and the new value. A principal who may
  write an object but may not read it, such as a drop box with `write` open to the public and `read`
  kept to the owner, can therefore vary the size of what it writes until the answer turns from
  success to `object-too-large`, and so learn roughly how much is stored. The rule of the "Refusing
  a caller who may not read" section of {{RESTACT}} governs refusals for want of authority. This
  writer has the authority, and `object-too-large` is decided after it, so the rule does not apply.
  The cap is not relaxed for it, since checking only the new value would let the
  stored object grow past the cap. A deployment where that size is sensitive keeps such objects
  apart from the ones untrusted principals write, for example one object per writer.

The security considerations of {{RESTACT}} apply.

# IANA Considerations {#objects-iana}

This document requests the following registrations in registries that {{RESTACT}} creates. It
creates no registry.

* In the "REST:ACT Feature Tokens" registry: the tokens in the table of {{objects-relationship}},
  with `object-set-invoker` registered as reserved.
* In the "REST:ACT Error Codes" registry: the codes in the table below.
* In the "REST:ACT Verb Property Names" registry: `props` ({{data-properties}}), and `history` and
  `rollback` ({{verb-history}}).
* In the "REST:ACT Capability Interfaces" registry: `rest-act:plugin/object` ({{object-data}}).

The error codes this document defines, with the HTTP status of each, are:

| `restact_code` | Status | Meaning |
|---|---|---|
| `object-binding` | 409 | the `strict` object-binding mode ({{object-binding}}) refused the deploy/bind: the object is absent, the caller may not read it, or the verb's path begins with a wildcard ({{objects-non-reader}}); or it refused a verb's `delete` or `delete-at` of an object because a `DELETE` of that object would remove a verb ({{object-data}}); or it refused a `DELETE` of an object that would remove a verb that runs as its owner or has the invoker grant, or a verb with a closed declaration while an object is stored below ({{object-binding}}); or it refused a `DELETE` that carries `_cascade=refuse` and would remove a verb ({{object-binding}}) |
| `invalid-filter` | 400 | a malformed collection/listing `filter` ({{object-listing}}) |
| `ancestor-claim` | 409 | the object was not created because objects stored below its path might be owned by another principal ({{object-binding}}) |
| `governing-anchor` | 409 | the object was not deleted because it is a governing anchor and an object below it might take its effective policy from it ({{object-policy-inheritance}}), or because an object below it would get new readers ({{object-read-inheritance}}) |
| `property-final` | 409 | write to a write-once (`final`) data property, or removal of one that is set |
