# REST:ACT guest contract for `text/x-python`

This document is the contract between a verb whose source is Python and the server that runs it.
The `text/x-python` row of the [Source Languages registry](source-languages.md) references it.

- **A declared subset.** The row names a subset of Python, under the subset rule of the registry:
  the server's runtime implements part of the language and of its standard library. A server MUST
  refuse at upload, with `422` (`invalid-source`), a script that it can detect as outside the
  subset, MUST document what else is outside it, and MUST NOT run a script it accepted with
  semantics other than the language's. Which subset a server implements is the server's to define.
- **What is normative.** This document is normative only for the [entry points](#entry-points),
  the [input](#input), the [return value](#return-value), the [bindings](#bindings) and the
  [errors](#errors). A server that lists `text/x-python` in `acceptedSourceLanguages` (draft
  §Discovery) MUST follow it in those.
- **Not portable.** Two servers that advertise `text/x-python` may implement different subsets,
  so a Python verb is not promised to run on a server other than the one it was written for.
- The script is the verb, and the runtime component that runs it is part of the server (draft
  §Verb code, §Errors). Where this document says "the server", the runtime is included.
- No revision of this contract is advertised. Each binding below is covered by a feature token
  that the server advertises in discovery, and the contract only grows: a later version adds
  to it and does not change what this one defines.

## Entry points

For each invocation the server runs the script's top level and then calls one entry point, once,
with one argument, the [input](#input):

- **`invoke(input)`.** The script binds the top-level name `invoke` to a function, as
  `def invoke(input):` does.
- **`handle(input)`, for an HTTP verb.** An HTTP verb is a verb deployed with the `http`
  declaration on a server that advertises `verb-http-handler`
  ([draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Deployment parameters). When the script of an HTTP verb binds the top-level name
  `handle`, the server calls `handle` and does not call `invoke`. When it binds none, the server
  calls `invoke`. The server never calls `handle` for a verb that is not an HTTP verb, so a
  function of that name in such a script is the script's own.

The server calls the entry point directly and uses the value it returns. This contract defines no
awaiting of a returned coroutine: an entry point defined with `async def` is outside the subset.

## Input

`input` is always a `str`. It is the invocation's input decoded as UTF-8, with each ill-formed
sequence replaced by U+FFFD. An invocation without input passes the empty string. The script does
not receive the input's bytes.

## Return value

The value that `invoke` returns becomes the invocation's output:

| Returned value | Output |
|---|---|
| a `str` | the string, encoded as UTF-8 |
| `None` | no bytes |
| `bytes` | the bytes, unchanged |
| a `bool`, an `int`, a finite `float`, a `list`, or a `dict` whose keys are `str`, made of such values and `None` | the value as JSON text, encoded as UTF-8 |

What the server does with any other value is the server's to define and document. The mapping
does not choose a media type: the output is served under the media type that the verb's
deployment declares (draft §Verb declaration (deployment profile)).

**`handle`.** The value that `handle` returns is a `dict`, or `None`, which is read as `{}`. The
server reads these keys of it, and applies each as it applies a call of the `response` binding
with the same value, after every call the script made itself:

- `"status"`: an `int`, applied as `response.set_status(status)`.
- `"headers"`: a `dict` of header field names to `str` values. The name `content-type`, in any
  case, is applied as `response.set_content_type(value)`, and every other name as
  `response.set_header(name, value)`.
- `"body"`: mapped to the output as the table above maps the return value of `invoke`.

A key that is absent, or whose value is `None`, leaves what the script set through `response`.
The invocation fails with `500` (`invalid-verb-response`) when the returned value is neither a
`dict` nor `None`, or when it has any other key.

## Bindings

A script reaches the server through the names declared here, written as a Python stub. The
runtime provides them; the script does not import them. Each bridges to the function of the WIT
package `rest-act:plugin` that the table below names, and that function's defining section says
what the call does, what it authorizes and which errors it returns. A script passes arguments by
position, and may pass those of `obj.query` by the keywords the declaration gives.

```python
PropertyValue = Union[str, int, float, bool, Sequence[Optional["PropertyValue"]], Mapping[str, Optional["PropertyValue"]]]

def log(message: str, /) -> None: ...
def api_root() -> str: ...
def compose(verb: str, input: str = "") -> str: ...
def compose_limited(verb: str, input: str = "", fuel: Optional[int] = None, wall_ms: Optional[int] = None) -> str: ...
def publish(topic: str, name: str, data: str = "") -> None: ...

class BinaryValue(NamedTuple):
    content_type: str
    data: bytes

class ObjShape:
    properties: list[str]
    children: list[str]
    verbs: list[str]

class QueryCursor:
    order_value: str
    path: str

class QueryRow:
    path: str
    properties: dict[str, PropertyValue]
    order_value: PropertyValue

class QueryPage:
    objects: list[QueryRow]
    cursor: Optional[QueryCursor]

class Obj:
    def path(self) -> Optional[str]: ...
    def get(self, name: str) -> Optional[PropertyValue]: ...
    def get_at(self, path: str, name: str) -> Optional[PropertyValue]: ...
    def set(self, name: str, value: PropertyValue) -> None: ...
    def set_at(self, path: str, name: str, value: PropertyValue) -> None: ...
    def set_at_if(self, path: str, name: str, value: PropertyValue, expected: Optional[PropertyValue] = None) -> None: ...
    def update_at(self, path: str, name: str, value: PropertyValue) -> None: ...
    def update_at_if(self, path: str, name: str, value: PropertyValue, expected: Optional[PropertyValue] = None, compare: Optional[str] = None) -> None: ...
    def remove(self, name: str) -> None: ...
    def remove_at(self, path: str, name: str) -> None: ...
    def delete(self) -> None: ...
    def delete_at(self, path: str) -> None: ...
    def set_subject(self, name: str) -> None: ...
    def set_subject_at(self, path: str, name: str) -> None: ...
    def get_bytes(self) -> Optional[BinaryValue]: ...
    def get_bytes_at(self, path: str) -> Optional[BinaryValue]: ...
    def remove_bytes(self) -> None: ...
    def remove_bytes_at(self, path: str) -> None: ...
    def shape(self) -> ObjShape: ...
    def shape_at(self, path: str) -> ObjShape: ...
    def query(
        self,
        prefix: Optional[str] = None,
        order_by: Optional[str] = None,
        descending: bool = False,
        predicate: Optional[dict[str, str]] = None,
        limit: Optional[int] = None,
        cursor: Optional[QueryCursor] = None,
    ) -> QueryPage: ...
    def query_select(
        self,
        prefix: Optional[str],
        properties: Sequence[str],
        order_by: Optional[str] = None,
        descending: bool = False,
        predicate: Optional[dict[str, str]] = None,
        limit: Optional[int] = None,
        cursor: Optional[QueryCursor] = None,
    ) -> QueryPage: ...

class Caller:
    def subject(self) -> Optional[str]: ...
    def is_anonymous(self) -> bool: ...
    def roles(self) -> list[str]: ...
    def scopes(self) -> list[str]: ...
    def groups(self) -> list[str]: ...
    def claim(self, name: str) -> Optional[str]: ...
    def subject_kind(self) -> str: ...
    def invoker(self) -> Optional[str]: ...
    def actor(self) -> Optional[str]: ...

class LlmMessage(TypedDict):
    role: Literal["user", "assistant"]
    content: str

class LlmRequest(TypedDict):
    connector: str
    messages: list[LlmMessage]
    system: NotRequired[Optional[str]]
    model: NotRequired[Optional[str]]
    max_output_tokens: NotRequired[Optional[int]]
    temperature: NotRequired[Optional[float]]

class LlmUsage:
    input_tokens: int
    output_tokens: int
    cache_read_tokens: int
    estimated_usd_micros: Optional[int]
    meter_tier: int

class LlmCompletion:
    text: str
    dropped_content: bool
    stop_reason: str
    model: str
    usage: LlmUsage

class Llm:
    def complete(self, request: LlmRequest, /) -> LlmCompletion: ...

class Request:
    def method(self) -> str: ...
    def header(self, name: str) -> Optional[str]: ...
    def query(self, name: str) -> Optional[str]: ...
    def query_all(self, name: str) -> list[str]: ...

class Response:
    def set_status(self, status: int) -> None: ...
    def set_header(self, name: str, value: str) -> None: ...
    def set_content_type(self, value: str) -> None: ...

obj: Obj
caller: Caller
llm: Llm
request: Request
response: Response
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
| `api_root` | `host.api-root` | `host-api-root` | always | draft §The API root's path |
| `compose` | `compose.invoke` | `composition` | unless its deployment says `compose=deny` | draft §Composition |
| `compose_limited` | `compose.invoke-limited` | `composition-limits` | as `compose` | draft §Composition |
| `obj.get`, `obj.get_at`, `obj.set`, `obj.set_at`, `obj.shape`, `obj.shape_at` | `object.get`, `get-at`, `set`, `set-at`, `shape`, `shape-at` | `object-data-access`; for the reads, also `object-data-read` | unless its deployment says `object=deny` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.path` | `object.path` | `object-self-path` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.set_at_if` | `object.set-at-if` | `object-cas` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.update_at`, `obj.update_at_if` | `object.update-at`, `update-at-if` | `object-update` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.remove`, `obj.remove_at` | `object.remove`, `remove-at` | `object-remove` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.delete`, `obj.delete_at` | `object.delete`, `delete-at` | `object-delete` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.set_subject`, `obj.set_subject_at` | `object.set-subject`, `set-subject-at` | `object-set-subject` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.get_bytes`, `obj.get_bytes_at` | `object.get-bytes`, `get-bytes-at` | `object-binary` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.remove_bytes`, `obj.remove_bytes_at` | `object.remove-bytes`, `remove-bytes-at` | `object-binary-write` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.query` | `object.query` | `verb-object-query` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `obj.query_select` | `object.query-select` | `verb-object-query-select` | as `obj.get` | [draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Object Data Access |
| `publish` | `event.publish` | `event-subscriptions` | only when its deployment says `event=allow` | [draft-byrd-restact-events-00](../draft-byrd-restact-events-00.md) §Publishing events |
| `llm.complete` | `llm.complete` | `llm-connector` | only when its deployment says `llm=allow` | [draft-byrd-restact-connectors-00](../draft-byrd-restact-connectors-00.md) §Model Completion |
| `caller.subject`, `caller.is_anonymous`, `caller.roles`, `caller.scopes`, `caller.claim` | `identity.subject`, `is-anonymous`, `roles`, `scopes`, `claim` | `caller-identity` | always: the interface is not gated | draft §Caller Identity |
| `caller.subject_kind` | `identity.subject-kind` | `identity-subject-kind` | always | draft §Caller Identity |
| `caller.groups` | `identity.groups` | `caller-groups` | always | draft §Caller Identity |
| `caller.invoker` | `identity.invoker` | `identity-invoker` | always; a call ends the verb with `forbidden` where the verb may not read the originator, as without the `invoker` grant | draft §Caller Identity |
| `caller.actor` | `identity.actor` | `identity-actor` | always | draft §Caller Identity |
| `request.method`, `request.header` | `request.method`, `header` | `verb-http-handler` | only an HTTP verb | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §The guest contract |
| `request.query`, `request.query_all` | `request.query`, `query-all` | `verb-http-query` | only an HTTP verb | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §Declared query parameters |
| `response.set_status`, `response.set_header`, `response.set_content_type` | `response.set-status`, `set-header`, `set-content-type` | `verb-http-handler` | only an HTTP verb | [draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §The guest contract |

A call through a binding whose capability the verb does not hold has the outcome that the
defining section gives a verb that does not hold it: a refusal, raised as [Errors](#errors) says;
an absent or empty result where that section returns one; and, for `request` and `response`, the
end of the invocation with `trap`.

### Values

- **Property values.** A `str` is written as `text` and reads back as the same `str`. An
  `int`, a `float`, a `bool`, a `list` or a `dict` whose keys are `str` is written as `json`
  and reads back as the value its JSON text parses to. `None` is not a value: `obj.set`,
  `obj.set_at`, `obj.set_at_if`, `obj.update_at` and `obj.update_at_if` raise `invalid-input` for
  it. The `expected` of `obj.set_at_if` and `obj.update_at_if` maps the same way, and `None` there, or leaving it out, means that the
  property is not set.
- **Absent results.** A function that returns none returns `None`.
- **Text.** The `input` of `compose` and `compose_limited` and the `data` of `publish` are sent as UTF-8, and are
  empty when left out. The output of a composed verb is returned decoded as UTF-8, as the
  [input](#input) is.
- **Records.** A record that a binding returns is an object whose attributes are the record's
  field names in snake case, as the declarations give them. `get_bytes` returns a named tuple.
  A record that a binding takes is a `dict` keyed by those names (the `predicate` of
  `obj.query`, the request of `llm.complete`), in which a key that is `None` or left out is
  none.

## Errors

- **An uncaught exception.** When an exception leaves the entry point and carries no tag
  (below), the invocation fails with `422` (`script-error`). The server attests that code; a
  script cannot return it as a code of its own (draft §Errors).
- **A refusal.** A binding whose interface function returns an `invocation-error` raises a
  `RuntimeError` that the script may catch. The exception has no attribute for the code. Its
  message, as `str(e)` gives it, is the tag `\u0001restact-host-error\u0001<code>\u0001<message>`,
  where `\u0001` is the character U+0001, `<code>` is the code of the `invocation-error` and
  `<message>` is its message. The code ends at the first U+0001 after it.
- **The verb's error return.** When the message of the exception that leaves the entry point
  begins with a tag, the invocation ends with the verb's error return: an `invocation-error`
  with the tag's code and message. A script therefore passes a refusal on by raising it again,
  and returns an error with a code of its own by raising an exception whose message is a tag it
  wrote. The server answers that code as it answers the code a component returns, the rule for
  codes only the server attests included (draft §Errors). A code that is not a lower-kebab-case
  token of at most 64 bytes is answered as `invalid-input`, with the message kept.
- **Only the last exception counts.** The server reads the exception that leaves the entry
  point and no other. A refusal that the script caught and did not raise again leaves no code
  in the outcome, unless the draft that defines the call says that the refusal ends the
  invocation, as for a write refused under a property's `final` or `acl`
  ([draft-byrd-restact-objects-00](../draft-byrd-restact-objects-00.md) §Declared Data Properties)
  and a refused `response` setter
  ([draft-byrd-restact-http-verbs-00](../draft-byrd-restact-http-verbs-00.md) §The guest contract).
  The outcome is then the one that the draft gives that refusal, whatever the script returns or
  raises after it.

## Left to the server

- The subset: the version of Python it is taken from, the syntax and the standard library
  modules it holds, and what the server refuses at upload. The server documents it.
- The limits of an invocation and their values (draft §Resource Limits), and any the runtime
  adds, such as a heap size, a recursion depth, a source size or the length of a log line. An
  invocation that passes a limit ends with the outcome the core protocol gives that limit, and a
  script cannot rely on catching it.
- The `detail` of a `script-error`. It can carry the text of the exception, so a script keeps
  out of its error messages what its caller may not read.
- Whether anything a script leaves in its global state is still there at a later invocation.

## Not in this contract

- Any name the runtime provides other than those above. A server MAY provide more.
- A binding for `set-bytes` and `set-bytes-at` of the `object` interface, or for the reserved
  `webhook` interface.
- What a script sees under the name of a binding whose feature token the server does not
  advertise.
- The outcome of an invocation whose script defines no entry point.
