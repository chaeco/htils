# @chaeco/htils

TypeScript utilities for everyday applications: data shaping, HTTP, caching and browser helpers.

[![npm](https://img.shields.io/npm/v/@chaeco/htils.svg)](https://www.npmjs.com/package/@chaeco/htils)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

[简体中文](./README.md) · [Install](#install) · [Quick start](#quick-start) · [Modules](#modules) · [HTTP requests](#http) · [Project site](https://chaeco.github.io/htils/en/) · [Changelog](./CHANGELOG.md)

<details open>
<summary><strong>Architecture · From the public entry to the runtime</strong></summary>

```mermaid
flowchart LR
    A["Application"] --> B["@chaeco/htils"]
    B --> C["Data, cache, events and async"]
    B --> D["request → Fetch / AbortSignal"]
    B --> E["DOM, clipboard, files and browser APIs"]
    B --> F["crypto → crypto-js"]
```

The public entry ships one CommonJS bundle, TypeScript declarations and named imports for Node.js ESM. Module names organize the API; they are not separate package subpaths or a guarantee of tree shaking.

</details>

## Install

<details open>
<summary>npm and pinned GitHub installation</summary>

```bash
npm install @chaeco/htils@0.1.0
```

You can also pin the Git release tag:

```bash
npm install github:chaeco/htils#v0.1.0
```

HTTP helpers require Fetch and Abort APIs (for example Node.js 18+). DOM, browser events, browser performance and clipboard operations require the relevant browser APIs; clipboard access also depends on security context and permissions. The package has one runtime dependency, crypto-js.

</details>

## Quick start

<details open>
<summary>Normalize API fields for the application</summary>

```ts
import { scformat, array } from '@chaeco/htils'

const rows = scformat.snakeDataToCamel([
  { user_id: 7, display_name: 'Lin' },
  { user_id: 9, display_name: 'Wei' },
])

const byId = array.groupBy(rows, 'userId')
```

Key conversion can traverse nested arrays and objects. Validate external input separately: key conversion is not validation.

</details>

## Modules

<details open>
<summary>Public exports grouped by use case; expand the examples for details</summary>

| Area | Public exports | Behavior and boundary |
| --- | --- | --- |
| Data shaping | `scformat` · `string` · `array` · `object` · `number` · `date` · `type` · `validate` · `format` · `tree` | Convert object keys, work with collections, and validate or format values. |
| HTTP and async | `request` · `url` · `promise` · `debounceThrottle` | Wrap Fetch, query parameters, concurrency, retries and deferred calls. |
| Cache, events and storage | `Cache` · `EventBus` · `eventBus` · `Storage` · `getLocalStorage` · `getSessionStorage` | Use TTL/LRU caching, event dispatch and storage; Node.js storage is in-memory. |
| Browser and files | `dom` · `cookie` · `TokenManager` · `form` · `FormValidator` · `formRules` · `device` · `clipboard` · `fileHandler` · `file` | Call DOM, cookie, clipboard and browser file operations only where those APIs exist. `file` is for paths. |
| Diagnostics and utilities | `Logger` · `logger` · `performance_` · `PerformanceMonitor` · `FPSMonitor` · `crypto` · `sensitive` · `id` · `IncrementalId` · `Snowflake` · `createSnowflake` | Logging, browser performance, encoding compatibility, display masking and IDs. Masking is not access control. |

Prefer named imports for consistency across Node.js ESM, CommonJS and TypeScript. Do not import internal implementation paths.

</details>

<a id="http"></a>
## HTTP requests

<details open>
<summary>Retries, cancellation and upgrading from 0.0.x</summary>

| Case | Behavior |
| --- | --- |
| `GET` / `HEAD` / `OPTIONS` | Retry network errors, timeouts, HTTP 429 and 5xx only. |
| `POST` / `PATCH` / `PUT` / `DELETE` | One attempt by default. Use `retryUnsafeMethods: true` only with a replayable body and an operation the server can safely deduplicate or run idempotently. |
| Streaming body | Never replayed, even with explicit opt-in. |
| `AbortSignal` | Caller cancellation stops the request and any pending backoff, without a retry. |
| `timeout` / `maxRetries` | Timeout is per attempt, up to response headers, not body consumption. Up to 3 retries by default, excluding the first attempt. |

```ts
import { request } from '@chaeco/htils'

const controller = new AbortController()
const response = await request.fetchWithRetry(
  '/api/items',
  { signal: controller.signal, maxRetries: 2 },
)
if (!response.ok) throw new Error(`HTTP ${response.status}`)
const items = await response.json()
```

`fetchWithRetry` returns the final `Response`; check its status. Transport errors throw after attempts are exhausted. For a base URL, interceptors and parsed response bodies, use `new request.HttpClient(baseUrl)`, which throws on unsuccessful responses.

</details>

<a id="examples"></a>
## Examples

<details>
<summary>TTL / LRU cache</summary>

```ts
import { Cache } from '@chaeco/htils'

const cache = new Cache({ ttl: 60_000, maxSize: 100 })
cache.set('item:7', { label: 'Notebook' })
const item = cache.get('item:7')
```

`get` returns null on a miss. An invalidated in-flight load cannot put a stale value back after deletion or clearing.

</details>

<details>
<summary>Subscribe and unsubscribe</summary>

```ts
import { EventBus } from '@chaeco/htils'

const bus = new EventBus()
const stop = bus.on('item:updated', (id) => {
  console.log(id)
})

bus.emit('item:updated', 7)
stop()
```

`on` and `once` return unsubscribe functions. A once-only listener is detached before invocation, so nested dispatch does not call it again.

</details>

<details>
<summary>Build a tree from a flat list</summary>

```ts
import { tree } from '@chaeco/htils'

const nodes = tree.listToTree([
  { id: 1, parentId: null, name: 'root' },
  { id: 2, parentId: 1, name: 'leaf' },
])

const path = tree.findPath(nodes, (node) => node.id === 2)
```

</details>

<details>
<summary>Debounce, concurrency and browser file reads</summary>

```ts
import { debounceThrottle, fileHandler, promise } from '@chaeco/htils'

const refresh = debounceThrottle.debounce(() => console.log('refresh'), 250)
refresh()
await promise.sleep(300)

// Call where a browser File is available:
const readText = (file: File) => fileHandler.readFileAsText(file)
```

`promise.concurrency` returns results in input order. Handle failures from browser clipboard, DOM or file APIs at their call sites.

</details>

<details>
<summary>File names, display masking and IDs</summary>

```ts
import { file, sensitive, createSnowflake } from '@chaeco/htils'

const extension = file.getExtension('receipt.pdf')
const label = sensitive.maskEmail('example@example.com')
const ids = createSnowflake(1)
const nextId = ids.nextId()
```

For Snowflake across processes, allocate distinct worker IDs per deployment and convert to strings where required. Compatibility hashing and encoding are not password protection or substitutes for access and key management.

</details>

<a id="development"></a>
## Verify locally

<details>
<summary>Check types, tests, release metadata and public package entries</summary>

```bash
npm ci
npm run type-check
npm test -- --run
npm run build
npm run check:release
npm run check:package
```

The package check imports a real tarball through CommonJS and Node.js ESM. See the changelog for release details.

</details>

## License

[MIT](./LICENSE) · [Chaeco](https://github.com/chaeco)
