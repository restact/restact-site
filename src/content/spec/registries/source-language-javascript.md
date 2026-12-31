# REST:ACT guest contract for `text/javascript`

This document is the contract between a verb whose source is JavaScript and the server that runs
it. The `text/javascript` row of the [Source Languages registry](source-languages.md) references
it. It is normative: a server that lists `text/javascript` in `acceptedSourceLanguages`
(draft §Discovery) MUST run a verb uploaded in that language as this document says.

- The script is the verb, and the runtime component that runs it is part of the server (draft
  §Verb code, §Errors). Where this document says "the server", the runtime is included.
- `text/javascript` is under the intrinsics rule of the registry in full, so a script also has
  the ECMAScript standard intrinsics with their ordinary semantics.
- No revision of this contract is advertised. Each binding below is covered by a feature token
  that the server advertises in discovery, and the contract only grows: a later version adds
  to it and does not change what this one defines.

## Entry points

For each invocation the server evaluates the script and then calls one entry point, once, with
one argument, the [input](#input):

- **`invoke(input)`.** The script defines a function as the property `invoke` of the global
  object, as a top-level `function invoke(input) { … }` declaration does.
- **`handle(input)`, for an HTTP verb.** An HTTP verb is a verb deployed with the `http`
  declaration on a server that advertises `verb-http-handler`
  ([draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Deployment parameters). When the script of an HTTP verb defines a function as the
  property `handle` of the global object, the server calls `handle` and does not call `invoke`.
  When it defines none, the server calls `invoke`. The server never calls `handle` for a verb
  that is not an HTTP verb, so a function of that name in such a script is the script's own.

## Input

`input` is always a string. It is the invocation's input decoded as UTF-8, with each ill-formed
sequence replaced by U+FFFD. An invocation without input passes the empty string. The script does
not receive the input's bytes.

## Return value

The value that `invoke` returns, or that its promise resolves to
([below](#asynchronous-entry-points)), becomes the invocation's output:

| Returned value | Output |
|---|---|
| a string | the string, encoded as UTF-8 |
| `null` or `undefined` | no bytes |
| a `Uint8Array` or an `ArrayBuffer` | its bytes, unchanged |
| any other value | the text that `JSON.stringify(value)` returns, encoded as UTF-8, and no bytes when it returns `undefined` |

A value on which `JSON.stringify` throws fails the invocation as an uncaught throw
([Errors](#errors)). The mapping does not choose a media type: the output is served under the
media type that the verb's deployment declares (draft §Verb declaration (deployment profile)).

**`handle`.** The value that `handle` returns or resolves to is an object, or `undefined`, which
is read as `{}`. The server reads these own properties of it, and applies each as it applies a
call of the `response` binding with the same value, after every call the script made itself:

- `status`: an integer, applied as `response.setStatus(status)`.
- `headers`: an object whose property names are header field names and whose values are strings.
  The name `content-type`, in any case, is applied as `response.setContentType(value)`, and every
  other name as `response.setHeader(name, value)`.
- `body`: mapped to the output as the table above maps the return value of `invoke`.

A property that is absent or `undefined` leaves what the script set through `response`. The
invocation fails with `500` (`invalid-verb-response`) when the returned value is neither an
object nor `undefined` (`null` and an array are not objects here), when it has any other own
property, when `status` is not an integer, when `status` or `headers` is `null`, or when a header
value is not a string.

## Asynchronous entry points

Either entry point may return a promise, as an `async function` does. The server awaits it: it
runs the promise jobs the script queues, inside the invocation and under the invocation's limits.
Unless [Queued jobs](#queued-jobs) says otherwise:

- When the promise is fulfilled, the value it resolved to is the entry point's return value, and
  is mapped as [above](#return-value).
- When the promise is rejected, the invocation ends as if the entry point had thrown the
  rejection's reason ([Errors](#errors)).
- When the promise never settles, the invocation fails with `422` (`script-error`). A promise
  never settles when it is still pending and the script has no queued job left to run: every
  binding below returns synchronously, and this contract defines nothing outside the invocation
  that could settle a promise later.

### Queued jobs

The server runs the jobs the script queues until the queue is empty, whether or not the entry
point returns a promise. It does so after the script's top level is evaluated and before it calls
the entry point, again after the entry point returns, and again once it has read the return value
without an error, since a getter or a `toJSON` method can queue a job. When the entry point throws
instead of returning, no queued job runs. An `async function` that throws returns a rejected
promise, so its queued jobs do run.

- When a promise other than the one the entry point returned is rejected and has no handler once
  the queue is empty, the invocation ends as if the entry point had thrown the rejection's reason
  ([Errors](#errors)), even when the entry point returned a value. If it is handled before then,
  the rejection has no effect. A rejection from the top level has to be handled before the entry
  point is called.
- When a job throws, the invocation ends in the same way with what it threw, and no later job
  runs. A promise callback that throws does not make its job throw: it rejects a promise
  instead.

Where several of these apply at one emptying of the queue, a job that throws counts first, then a
rejection of the entry point's own promise, then the earliest other rejection, then an entry
point's promise that never settles.

## Bindings

A script reaches the server through the global names declared here, written as TypeScript
declarations. Each bridges to the function of the WIT package `rest-act:plugin` that the table
below names, and that function's defining section says what the call does, what it authorizes and
which errors it returns. A parameter marked optional is left out, not passed as `undefined`.

```ts
declare function log(...data: unknown[]): void;
declare function apiRoot(): string;
declare function compose(verb: string, input?: string): string;
declare function composeLimited(verb: string, input: string | undefined, limits: { fuel?: number | null; wallMs?: number | null }): string;
declare function publish(topic: string, name: string, data?: string): void;

type Value = string | number | boolean | (Value | null)[] | { [key: string]: Value | null };

declare const obj: {
  path(): string | null;
  get(name: string): Value | undefined;
  getAt(path: string, name: string): Value | undefined;
  set(name: string, value: Value): void;
  setAt(path: string, name: string, value: Value): void;
  setAtIf(path: string, name: string, value: Value, expected: Value | null | undefined): void;
  updateAt(path: string, name: string, value: Value): void;
  updateAtIf(path: string, name: string, value: Value, expected: Value | null | undefined, compare?: string | null): void;
  remove(name: string): void;
  removeAt(path: string, name: string): void;
  delete(): void;
  deleteAt(path: string): void;
  setSubject(name: string): void;
  setSubjectAt(path: string, name: string): void;
  getBytes(): { contentType: string; data: Uint8Array } | undefined;
  getBytesAt(path: string): { contentType: string; data: Uint8Array } | undefined;
  removeBytes(): void;
  removeBytesAt(path: string): void;
  shape(): { properties: string[]; children: string[]; verbs: string[] };
  shapeAt(path: string): { properties: string[]; children: string[]; verbs: string[] };
  query(options?: {
    prefix?: string | null;
    orderBy?: string | null;
    descending?: boolean | null;
    predicate?: { key: string; value: string } | null;
    limit?: number | null;
    cursor?: { orderValue: string; path: string } | null;
  }): {
    objects: { path: string; properties: { [name: string]: Value }; orderValue: Value }[];
    cursor: { orderValue: string; path: string } | null;
  };
  querySelect(options: {
    properties: string[];
    prefix?: string | null;
    orderBy?: string | null;
    descending?: boolean | null;
    predicate?: { key: string; value: string } | null;
    limit?: number | null;
    cursor?: { orderValue: string; path: string } | null;
  }): {
    objects: { path: string; properties: { [name: string]: Value }; orderValue: Value }[];
    cursor: { orderValue: string; path: string } | null;
  };
};

declare const caller: {
  subject(): string | undefined;
  isAnonymous(): boolean;
  roles(): string[];
  scopes(): string[];
  groups(): string[];
  claim(name: string): string | undefined;
  subjectKind(): "real" | "pairwise";
  invoker(): string | undefined;
  actor(): string | undefined;
};

declare const llm: {
  complete(request: {
    connector: string;
    messages: { role: "user" | "assistant"; content: string }[];
    system?: string | null;
    model?: string | null;
    maxOutputTokens?: number | null;
    temperature?: number | null;
  }): {
    text: string;
    droppedContent: boolean;
    stopReason: string;
    model: string;
    usage: {
      inputTokens: number;
      outputTokens: number;
      cacheReadTokens: number;
      estimatedUsdMicros: number | null;
      meterTier: number;
    };
  };
};

declare const request: {
  method(): string;
  header(name: string): string | null;
  query(name: string): string | null;
  queryAll(name: string): string[];
};

declare const response: {
  setStatus(status: number): void;
  setHeader(name: string, value: string): void;
  setContentType(value: string): void;
};
```

### Features and grants

A binding is part of this contract on a server that advertises the feature token the table gives
for it. A verb holds a gated capability by the grant rule of the core protocol, which is the same
for a script as for a component: a script declares every gated capability that its runtime
imports, and the flags of its deployment grant or withhold each (draft §Verb declaration
(deployment profile), "Capability grants").

| Binding | Interface function | Feature token | The verb holds it | Reference |
|---|---|---|---|---|
| `log` | `host.log`, at level `info` | none: every server | always | draft §Capability Model |
| `apiRoot` | `host.api-root` | `host-api-root` | always | draft §The API root's path |
| `compose` | `compose.invoke` | `composition` | unless its deployment says `compose=deny` | draft §Composition |
| `composeLimited` | `compose.invoke-limited` | `composition-limits` | as `compose` | draft §Composition |
| `obj.get`, `obj.getAt`, `obj.set`, `obj.setAt`, `obj.shape`, `obj.shapeAt` | `object.get`, `get-at`, `set`, `set-at`, `shape`, `shape-at` | `object-data-access`; for the reads, also `object-data-read` | unless its deployment says `object=deny` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.path` | `object.path` | `object-self-path` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.setAtIf` | `object.set-at-if` | `object-cas` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.updateAt`, `obj.updateAtIf` | `object.update-at`, `update-at-if` | `object-update` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.remove`, `obj.removeAt` | `object.remove`, `remove-at` | `object-remove` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.delete`, `obj.deleteAt` | `object.delete`, `delete-at` | `object-delete` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.setSubject`, `obj.setSubjectAt` | `object.set-subject`, `set-subject-at` | `object-set-subject` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.getBytes`, `obj.getBytesAt` | `object.get-bytes`, `get-bytes-at` | `object-binary` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.removeBytes`, `obj.removeBytesAt` | `object.remove-bytes`, `remove-bytes-at` | `object-binary-write` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.query` | `object.query` | `verb-object-query` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.querySelect` | `object.query-select` | `verb-object-query-select` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `publish` | `event.publish` | `event-subscriptions` | only when its deployment says `event=allow` | [draft-byrd-restact-events-00](../draft-byrd-restact-events-00.md) §Publishing events |
| `llm.complete` | `llm.complete` | `llm-connector` | only when its deployment says `llm=allow` | [draft-byrd-restact-connectors-00](../draft-byrd-restact-connectors-00.md) §Model Completion |
| `caller.subject`, `caller.isAnonymous`, `caller.roles`, `caller.scopes`, `caller.claim` | `identity.subject`, `is-anonymous`, `roles`, `scopes`, `claim` | `caller-identity` | always: the interface is not gated | draft §Caller Identity |
| `caller.subjectKind` | `identity.subject-kind` | `identity-subject-kind` | always | draft §Caller Identity |
| `caller.groups` | `identity.groups` | `caller-groups` | always | draft §Caller Identity |
| `caller.invoker` | `identity.invoker` | `identity-invoker` | always; a call ends the verb with `forbidden` where the verb may not read the originator, as without the `invoker` grant | draft §Caller Identity |
| `caller.actor` | `identity.actor` | `identity-actor` | always | draft §Caller Identity |
| `request.method`, `request.header` | `request.method`, `header` | `verb-http-handler` | only an HTTP verb | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §The guest contract |
| `request.query`, `request.queryAll` | `request.query`, `query-all` | `verb-http-query` | only an HTTP verb | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Declared query parameters |
| `response.setStatus`, `response.setHeader`, `response.setContentType` | `response.set-status`, `set-header`, `set-content-type` | `verb-http-handler` | only an HTTP verb | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §The guest contract |

A call through a binding whose capability the verb does not hold has the outcome that the
defining section gives a verb that does not hold it: a refusal, thrown as [Errors](#errors) says;
an absent or empty result where that section returns one; and, for `request` and `response`, the
end of the invocation with `trap`.

### Values

- **Property values.** A string is written as `text` and reads back as the same string. A
  number, a boolean, an array or an object is written as `json`, as the text that
  `JSON.stringify` gives, and reads back as `JSON.parse` of the stored text gives. `null` and
  `undefined` are not values: `obj.set`, `obj.setAt`, `obj.setAtIf`, `obj.updateAt` and
  `obj.updateAtIf` throw `invalid-input` for one. The `expected` of `obj.setAtIf` and
  `obj.updateAtIf` maps the same way, and `null` or `undefined` there means that the property is
  not set.
- **Selected names.** `obj.querySelect` without `properties` throws `invalid-input`. An empty
  array selects no property.
- **Absent results.** A function that returns none returns `undefined`, except `obj.path`,
  `request.header` and `request.query`, which return `null`, as does the `cursor` of a last page.
- **Text.** The `input` of `compose` and `composeLimited` and the `data` of `publish` are sent as UTF-8, and are
  empty when left out. The output of a composed verb is returned decoded as UTF-8, as the
  [input](#input) is.
- **Records.** A record of the interface is an object whose property names are the record's
  field names in camel case, as the declarations give them. In an options or request object, a
  field that is `null` or left out is none.

## Errors

- **An uncaught throw.** When the entry point throws, or the invocation ends as if it had, and the
  exception carries no tag (below), the invocation fails with `422` (`script-error`). The server
  attests that code; a script cannot return it as a code of its own (draft §Errors).
- **A refusal.** A binding whose interface function returns an `invocation-error` throws an
  `Error` that the script may catch. The `Error` has no property for the code. Its `message` is
  the tag `\u0001restact-host-error\u0001<code>\u0001<message>`, where `\u0001` is the character
  U+0001, `<code>` is the code of the `invocation-error` and `<message>` is its message. The
  code ends at the first U+0001 after it.
- **The verb's error return.** When the exception that leaves the entry point, or that ends the
  invocation as [Queued jobs](#queued-jobs) says, is an `Error` whose `message` begins with a tag,
  the invocation ends with the verb's error return: an `invocation-error` with the tag's code and
  message. A script therefore passes a refusal on by rethrowing it, and returns an error with a
  code of its own by throwing an `Error` whose `message` is a tag it wrote. The server answers
  that code as it answers the code a component returns, the rule for codes only the server attests
  included (draft §Errors). A code that is not a lower-kebab-case token of at most 64 bytes is
  answered as `invalid-input`, with the message kept.
- **Only one exception counts.** The server reads the exception that leaves the entry point, or
  the one that ends the invocation as [Queued jobs](#queued-jobs) says, and no other. A refusal
  that the script caught and did not rethrow leaves no code in the outcome, unless the draft that
  defines the call says that the refusal ends the invocation, as for a write refused under a
  property's `final` or `acl` ([draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md)
  §Declared Data Properties) and a refused `response` setter
  ([draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §The guest contract).
  The outcome is then the one that the draft gives that refusal, whatever the script returns or
  throws after it.

## Left to the server

- The edition of ECMAScript the runtime implements (the intrinsics rule of the registry).
- The limits of an invocation and their values (draft §Resource Limits), and any the runtime
  adds, such as a heap size, a stack depth, a source size or the length of a log line. An
  invocation that passes a limit ends with the outcome the core protocol gives that limit, and a
  script cannot rely on catching it.
- The `detail` of a `script-error`. It can carry the text of the thrown value, so a script keeps
  out of its error messages what its caller may not read.
- How `log` renders a value that is not a string, and how it joins several values.
- Whether anything a script leaves in its global state is still there at a later invocation.
- Whether and when a `FinalizationRegistry` callback runs.

## Not in this contract

- Any global other than those above and the ECMAScript intrinsics, such as `console`, a text
  encoder or a timer. A server MAY provide more. A script that uses one tests for it, as with
  `typeof`, and is portable only to servers that provide it.
- A binding for `set-bytes` and `set-bytes-at` of the `object` interface, or for the reserved
  `webhook` interface.
- What a script sees under the name of a binding whose feature token the server does not
  advertise.
- The outcome of an invocation whose script defines no entry point.
