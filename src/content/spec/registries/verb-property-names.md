# REST:ACT Verb Property Names registry

A *verb property* is a facet of a verb addressed as `/{object}:{verb}/{property}` and operated on
with ordinary HTTP methods (draft §Verb properties, [ADR-0006](https://github.com/restact/restactd/blob/main/spec/decisions/0006-verbs-are-objects-with-properties.md)).
Because a verb is itself an object, these are the named, HTTP-addressable parts of its program and
metadata. This registry reserves the well-known property names.

- Registration policy: **Specification Required** (see [`README.md`](README.md)).
- Conventions: names are `lower-kebab-case`. Support is **OPTIONAL and per-property**: a server MAY
  expose none, some, all, or additional properties, and MAY restrict the methods on a property (for
  example, accept `PUT …/code` but never serve `GET …/code`). A client discovers what is supported
  via `OPTIONS` and the discovery document, never by assumption. A server that serves `GET` on a
  property serves `HEAD` there too, under the action that governs `GET`.
- User-defined verb properties are permitted but MUST NOT reuse a registered name for a different
  purpose.

## Registered names

| Name | Typical methods | Governing action(s) | Description | Status | Reference |
|---|---|---|---|---|---|
| `code` | `GET`, `HEAD`, `PUT`, `DELETE` | `read-code` (`GET`), `write-code` (`PUT` of an existing definition), `manage` (`DELETE`) | The verb's program. `PUT` sets it (the `Content-Type` declares the source language): it edits the definition at that path, or creates a local one that overrides an inherited verb, owned by the caller and authorized as a creation, and is `404` where the verb is neither; `GET` returns a representation selected by `Accept` (source or the `application/wasm` executable). `DELETE` removes the verb on that object — deletion is registration lifecycle, not content, so it is governed by `manage` (owner-only) rather than `write-code`: `write-code` grants CONTENT replacement (a redeploy grant), never the right to remove or recreate the registration itself (ADR-0060). A `DELETE` is refused `409` (`conflict`) while it would drop a closed data property that a stored object might be governed by (the Objects draft, §Declared Data Properties). | provisional | draft §Verb code; draft §Verb declaration (deployment profile) |
| `policy` | `GET`, `HEAD`, `PUT` | `read`, `manage` | The authorization policy governing the verb (canonical rules or the simple MOO-style profile). | provisional | draft §Authorization policy |
| `meta` | `GET`, `HEAD` | `read` | The per-verb authoritative declaration record. A JSON object that holds the `route` and `verb` of the verb's discovery entry, unchanged, and MAY hold more: the draft names `owner`, `sourceMediaType`, `limits` and `grants`. Every caller who may read it sees the same body. | provisional | draft §Verb properties; draft §Discovery; [`openapi/`](https://github.com/restact/restactd/tree/main/openapi) |
| `props` | `GET`, `HEAD`, `PUT` | `read`, `write` | The declared **data properties** on the verb's object (the Declared Data Properties feature): each `name` with its `scope` (`instance`/`shared`), `final` flag, and `acl`. The reference host's submission surface for the `data-properties` feature; a server MAY instead derive declarations from an object schema. A `PUT` that leaves out a closed declaration is refused `409` (`conflict`) while an object it might govern is stored. A caller authorized to remove the verb may be allowed the `PUT` that only opens closed declarations, and a `GET` to prepare it. | provisional | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Declared Data Properties |
| `history` | `GET`, `HEAD` | `write` | With `verb-history`, get the current version and a bounded `history` array of earlier versions, newest first. Each version has `sha256` and, for source, `sourceSha256` and `sourceMediaType`. The response omits code bytes. It can include `deployedBy` and timestamps. | provisional | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Deployment history and rollback; [ADR-0089](https://github.com/restact/restactd/blob/main/spec/decisions/0089-verb-deployment-history.md) |
| `rollback` | `POST` | `write` | Where supported, restore a version by copying its identifying fields from `history` into the JSON body. No matching entry gives `409`. The server restores a Wasm executable directly or deploys saved source on the current runtime. Code replacement restrictions apply, including owner-only cases, with an exception for strict binding’s ancestor-ownership check. The owner and policy stay the same. | provisional | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Deployment history and rollback; [ADR-0089](https://github.com/restact/restactd/blob/main/spec/decisions/0089-verb-deployment-history.md) |
| `definition` | none defined | none defined | Reserved for a profile that has not been defined yet, which reads and writes a verb's code, policy and declarations in one request. A server that does not support that profile does not define the name for any purpose. | reserved | draft §Verb properties |
| `signature` | none defined | none defined | Reserved for a profile that has not been defined yet. A server that does not support that profile does not define the name for any purpose. | reserved | draft §Verb properties |
| `attestation` | none defined | none defined | Reserved for a profile that has not been defined yet. A server that does not support that profile does not define the name for any purpose. | reserved | draft §Verb properties |

## Notes

- `meta` is the per-verb counterpart of the service-level `/.well-known/restact` document and the
  `$verbs` representation field links into it.
- Verb **names** (the `:verb` token itself) are governed separately: application verb names follow
  AIP-136, the data-method names `get`/`list`/`create`/`update`/`set`/`delete` are reserved as
  accessors ([draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Active Properties), and names that begin with `on` followed by an uppercase
  letter are reserved as lifecycle hooks (draft §Grammar). Those are not verb-*property* names and are not registered here.
