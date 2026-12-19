# htils

[简体中文与完整 API](./README.md) · [Changelog](./CHANGELOG.md)

TypeScript tools for strings, collections, HTTP, cache and events. The distribution provides a CommonJS entry, named imports from Node ESM, and bundled type declarations. DOM and clipboard helpers need the corresponding browser APIs.

## Install a tagged version

```sh
npm install github:chaeco/htils#v0.1.0
```

```ts
import { scformat } from '@chaeco/htils'

scformat.snakeToCamel('first_name') // 'firstName'
```

## Upgrading from 0.0.x

- `fetchWithRetry` and `HttpClient` no longer retry writes by default. Automatic retries are limited to `GET`, `HEAD` and `OPTIONS` on network errors, timeout, HTTP 429 and 5xx.
- Opt in with `retryUnsafeMethods: true` only for a replayable body and a server operation with safe deduplication. A stream body is never replayed. Caller cancellation also stops a backoff in progress; a per-attempt timeout runs until headers arrive.
- Invalidated asynchronous cache loads cannot restore stale entries; once-only event listeners detach before invocation, even if their callback dispatches another event.

## Verify locally

```sh
npm ci
npm run type-check
npm test -- --run
npm run build
npm run check:release
npm run check:package
```

The package check imports a real tarball through its public CommonJS and ESM entries. The tagged GitHub workflow validates the version before attempting npm publication.
