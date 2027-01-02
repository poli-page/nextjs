# @poli-page/nextjs

[![Npm](https://img.shields.io/npm/v/@poli-page/nextjs?style=flat&logo=nodedotjs&logoColor=ffffff&label=Npm)](https://www.npmjs.com/package/@poli-page/nextjs)
[![Downloads](https://img.shields.io/npm/dm/@poli-page/nextjs?style=flat&logo=nodedotjs&logoColor=ffffff&label=Downloads)](https://www.npmjs.com/package/@poli-page/nextjs)
[![Ci](https://img.shields.io/github/actions/workflow/status/poli-page/nextjs/ci.yml?branch=main&style=flat&logo=githubactions&logoColor=ffffff&label=Ci)](https://github.com/poli-page/nextjs/actions/workflows/ci.yml)
[![Codeql](https://img.shields.io/github/actions/workflow/status/poli-page/nextjs/codeql.yml?branch=main&style=flat&logo=github&logoColor=ffffff&label=Codeql)](https://github.com/poli-page/nextjs/actions/workflows/codeql.yml)
[![Coverage](https://img.shields.io/codecov/c/github/poli-page/nextjs/main?style=flat&logo=codecov&logoColor=ffffff&label=Coverage)](https://codecov.io/gh/poli-page/nextjs)
[![Node](https://img.shields.io/node/v/@poli-page/nextjs?style=flat&logo=nodedotjs&logoColor=ffffff&label=Node)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14%20%7C%2015-blue?style=flat&logo=nextdotjs&logoColor=ffffff)](https://nextjs.org/)
[![Types](https://img.shields.io/npm/types/@poli-page/nextjs?style=flat&logo=nodedotjs&logoColor=ffffff&label=Types)](https://www.npmjs.com/package/@poli-page/nextjs)
[![Install size](https://img.shields.io/npm/unpacked-size/@poli-page/nextjs?style=flat&logo=nodedotjs&logoColor=ffffff&label=Install%20size)](https://www.npmjs.com/package/@poli-page/nextjs)
[![Bundle](https://img.shields.io/bundlephobia/minzip/@poli-page/nextjs?style=flat&logo=nodedotjs&logoColor=ffffff&label=Bundle)](https://bundlephobia.com/package/@poli-page/nextjs)
[![Deps](https://img.shields.io/badge/Deps-up%20to%20date-brightgreen?style=flat&logo=nodedotjs&logoColor=ffffff)](https://github.com/poli-page/nextjs/network/dependencies)
[![Docs](https://img.shields.io/badge/Docs-online-brightgreen?style=flat&logo=readthedocs&logoColor=ffffff)](https://poli-page.github.io/nextjs/)
[![License](https://img.shields.io/npm/l/@poli-page/nextjs?style=flat&logo=gnu&logoColor=ffffff&label=License)](LICENSE)

> Render Poli Page documents from Next.js App Router route handlers.

→ **Documentation**: https://poli-page.github.io/nextjs/

## About

This package adapts [Poli Page](https://poli.page) to the Next.js App Router. You get a memoised SDK client that reads `POLI_PAGE_*` from `process.env`, a route handler factory that turns one async function into an App Router route handler export (`GET`, `POST` or any other method) with the right PDF headers, and response helpers (`pdfResponse`, `previewResponse`, `documentRedirectResponse`) you reach for when you keep your own handler signature. Everything in `src/` is Web-standards-only, so the same exports run on Node and on the Edge runtime.

**When to use this:**

- You want a `route.ts` handler that returns a PDF in one line.
- You target the Edge runtime and need a `fetch`-based client.
- You return streamed PDFs and want backpressure honoured end-to-end.

**When not to:**

- You're on the Pages Router — this package targets App Router only.
- You want a drop-in `<PoliPagePDF />` React component or a `next.config.js` plugin; this package ships neither.

## Requirements

- Node.js `>=22.12.0`
- Next.js `>=13.4.0` (App Router)
- [`@poli-page/sdk`](https://www.npmjs.com/package/@poli-page/sdk) `^0.17.0` (installed with the package), the same minor as this package
- TypeScript `>=5.4` (optional, but the public types assume it)

## Install

```bash
npm install @poli-page/nextjs @poli-page/sdk
```

Set your key — Next.js loads the project-root `.env` automatically:

```bash
# .env
POLI_PAGE_API_KEY=pp_sandbox_...
```

An API key is `pp_{environment}_{32 hex characters}`. The environment it belongs to decides what a render does ("Counted" means the render counts toward the organization's monthly PDF quota):

| Environment                           | Key            | Watermark | Counted |
| ------------------------------------- | -------------- | --------- | ------- |
| `sandbox` (every org)                 | `pp_sandbox_…` | yes       | no      |
| `live` (every org, deletable on Pro+) | `pp_live_…`    | no        | yes     |
| created on Pro+ (e.g. `staging`)      | `pp_staging_…` | no        | yes     |

Next.js has no per-app CLI smoke test; the example app's `npm run dev` plays that role (see **Example app**).

## Quick start

The route handler is one file: [`app/welcome/[name]/route.ts`](example-app/snippets/app/welcome/%5Bname%5D/route.ts).

`GET /welcome/world` returns a PDF rendered from the public `getting-started/welcome` template. The factory sets `Cache-Control: no-store, private`, an RFC 5987 `Content-Disposition`, `X-Content-Type-Options: nosniff`, and maps any thrown `PoliPageError` to a typed JSON response.

## Configuration

You configure the client through environment variables or by passing options to `createPoliPageClient`. Explicit options always win.

| Variable | Default | Description |
|---|---|---|
| `POLI_PAGE_API_KEY` | required | Your API key, for example `pp_sandbox_…`. A missing or empty key throws. A key that does not match `pp_{environment}_{32 lowercase hex characters}` logs one warning that names the expected format and shows no part of the key, and the client starts anyway: the API decides whether the key is valid (`401 INVALID_API_KEY`). |
| `POLI_PAGE_BASE_URL` | SDK default | Override the API host. |
| `POLI_PAGE_TIMEOUT` | SDK default | Per-request timeout in milliseconds. It also bounds the PDF download: the whole download for `render.pdf`, the wait for each chunk for `render.pdfStream`. A download that outlasts it fails with `DOWNLOAD_FAILED` (no status, so the error handler answers `500`), not `timeout`. |
| `POLI_PAGE_MAX_RETRIES` | SDK default | Maximum retry attempts on retryable failures. |
| `POLI_PAGE_RETRY_DELAY` | SDK default | Base delay between retries, in milliseconds. |

To share one client that has options, build it once in a module: [`lib/poli-page.ts`](example-app/snippets/lib/poli-page.ts).

The no-arg form (`createPoliPageClient()`) keeps the client built from the current environment configuration (the `POLI_PAGE_*` variables above) and builds a new one when it changes; passing options bypasses the memo.

## API at a glance

| Symbol | Purpose |
|---|---|
| `createPoliPageClient(options?)` | Build (or return the memoised) SDK client from env or explicit options. |
| `createPoliPageRouteHandler(handler, options?)` | Wrap an async handler into an App Router route handler export (`GET`, `POST`, any method). |
| `pdfResponse(body, options?)` | Build a `Response` with PDF headers from bytes or a `ReadableStream`. |
| `previewResponse(html)` | Build a `text/html; charset=utf-8` response for HTML previews. |
| `documentRedirectResponse(url, options?)` | Build a 302 (or 308) to a presigned document URL. |
| `PoliPageError` | Type-only re-export of the SDK error class, for annotations. Import the class from `@poli-page/sdk` for `instanceof` and its `isAuthError()` / `isRateLimitError()` / `isValidationError()` / `isNetworkError()` predicates. |

Full reference: [API](https://poli-page.github.io/nextjs/reference/api/) on the documentation site, which covers every export of [`src/index.ts`](src/index.ts). The SDK underneath is documented at [poli-page.github.io/sdk-node](https://poli-page.github.io/sdk-node/).

## Errors

The SDK raises a single `PoliPageError` class. You discriminate failure modes through its predicate methods, which align with the shared taxonomy:

- **Auth** — `err.isAuthError()` (HTTP 401 / 403).
- **Rate limit** — `err.isRateLimitError()` (HTTP 429, after the SDK's internal retries).
- **Request rejected** — `err.isValidationError()` (HTTP 400) or any 4xx/5xx with a render-related `code`.
- **Network / transport** — `err.isNetworkError()` (DNS, connection refused, TLS, timeout — no `status`).
- **Invalid response** — `code: 'invalid_response'`: a 2xx whose body is not JSON, usually from a proxy between the SDK and the API. `err.status` is that 2xx; `toPayload()` answers `502`.
- **File write** — `code: 'io_error'` (no `status`): `renderToFile` cannot write its file.

### Error handler

`createPoliPageRouteHandler` handles `PoliPageError` by default: it answers with the SDK's `err.toPayload()` as the JSON body (`Content-Type: application/json`, `Cache-Control: no-store, private`):

```json
{ "code": "TEMPLATE_NOT_FOUND", "message": "Template 'does-not-exist' not found in project 'getting-started'.", "status": 404, "requestId": "req_…" }
```

| Error | HTTP status | Body `status` |
|---|---|---|
| API error (4xx, 5xx) | the API's status | the API's status |
| `network_error` | `503` | `503` |
| `timeout` | `504` | `504` |
| `invalid_response` | `502` | `502` |
| SDK error with no status (e.g. `aborted`, `io_error`, `DOWNLOAD_FAILED`) | `500` | `null` |

`requestId` is the API's `x-request-id`, or `null` when there is none. Anything that is not a `PoliPageError` bubbles to Next.js as usual.

A stream result (`{ kind: 'stream' }` or a bare `ReadableStream`, e.g. from `render.pdfStream()`) is read up to its first chunk before the response is built, so an error the stream raises before any byte (such as `DOWNLOAD_FAILED`) is answered the same way. An error after the first chunk aborts the response, so a truncated PDF never looks complete.

To handle the errors yourself, turn it off for a route with `handleErrors: false`: the `PoliPageError` is then rethrown, and Next.js answers it like any other error. `options.onError` runs first either way, and a `Response` it returns is used as the answer.

See [a route with `handleErrors: false`](example-app/snippets/app/unhandled/route.ts).

Or catch a specific error inside the handler, as [this route does for a rate limit](example-app/snippets/app/reports/%5Bid%5D/route.ts).

## Example app

A Next 16 App Router demo lives in [`example-app/`](example-app/). It has one route for each demo call (below) and includes an interactive dashboard at `/` and a standalone `npm run render-to-file` script.

| Route | SDK call | Source |
| --- | --- | --- |
| `GET /render/pdf` | `render.pdf` | [`route.ts`](example-app/app/render/pdf/route.ts) |
| `GET /render/stream` | `render.pdfStream` | [`route.ts`](example-app/app/render/stream/route.ts) |
| `GET /render/preview` | `render.preview` | [`route.ts`](example-app/app/render/preview/route.ts) |
| `POST /render/file` | `renderToFile` | [`route.ts`](example-app/app/render/file/route.ts) |
| `POST /documents` | `render.document` | [`route.ts`](example-app/app/documents/route.ts) |
| `GET /documents/{id}` | `documents.get` | [`route.ts`](example-app/app/documents/%5Bid%5D/route.ts) |
| `GET /documents/{id}/preview` | `documents.preview` | [`route.ts`](example-app/app/documents/%5Bid%5D/preview/route.ts) |
| `GET /documents/{id}/thumbnails` | `documents.thumbnails` | [`route.ts`](example-app/app/documents/%5Bid%5D/thumbnails/route.ts) |
| `GET /documents/{id}/proof` | `documents.proof` | [`route.ts`](example-app/app/documents/%5Bid%5D/proof/route.ts) |
| `GET /documents/{id}/verify` | `documents.verify` | [`route.ts`](example-app/app/documents/%5Bid%5D/verify/route.ts) |
| `DELETE /documents/{id}` | `documents.delete` | [`route.ts`](example-app/app/documents/%5Bid%5D/route.ts) |
| `GET /me` | `auth.whoami` | [`route.ts`](example-app/app/me/route.ts) |
| `GET /errors/not-found` | `render.pdf`, on a template that does not exist | [`route.ts`](example-app/app/errors/not-found/route.ts) |

It depends on this repository's package (`file:..`), so build the package first:

```bash
npm install && npm run build
cd example-app
npm install
npm run dev
```

## Going further

The [documentation site](https://poli-page.github.io/nextjs/) goes into each topic in depth:

- [Route handlers](https://poli-page.github.io/nextjs/concepts/route-handlers/): what a handler returns, and opting a route into the Edge runtime with `export const runtime = 'edge'`.
- [Responses](https://poli-page.github.io/nextjs/concepts/responses/): PDFs, streaming large PDFs end-to-end with `client.render.pdfStream`, HTML previews and document redirects.
- [Client access](https://poli-page.github.io/nextjs/concepts/client-access/): the client in route handlers, server actions and Server Components.
- [Observability](https://poli-page.github.io/nextjs/production/observability/): the `onRequest` / `onResponse` / `onRetry` / `onError` hooks.
- [Testing](https://poli-page.github.io/nextjs/production/testing/): calling a route handler with a fake client.

## Compatibility

| Package | `@poli-page/sdk` | Next.js | Node |
|---|---|---|---|
| `0.17.x` | `0.17.x` | `>=13.4.0` (App Router); CI runs `^14` and `^15` | `>=22.12.0` (`22` / `24`) |
| `0.15.x` | `0.15.x` | `>=13.4.0` (App Router); CI runs `^14` and `^15` | `>=22.12.0` (`22` / `24`) |
| `0.13.x` | `0.13.x` | `>=13.4.0` (App Router); CI runs `^14` and `^15` | `>=20.18.0` (`20` / `22`) |

Pages Router is not supported. The package ships dual ESM + CJS and runs in both the Node and Edge runtimes.

## Contributing

`npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:coverage` (the test suite with a coverage report, uploaded to Codecov) are what CI runs. CodeQL scans the code on every push and pull request to `main`, and weekly.

The documentation site lives in [`docs/`](docs/), an Astro Starlight site on the shared Poli Page docs preset (vendored in `docs/src/preset/`). Build it with `npm ci && npm run build` in `docs/`: the build fails when a page is missing or breaks the page rules. The Docs workflow deploys it to GitHub Pages when a push to `main` changes it.

Releases are cut by pushing a `vX.Y.Z` tag; see [RELEASING.md](RELEASING.md).

### Contract tests

`tests/contract/contract.test.ts` runs the integration cases (`impl.*`) of the [Poli Page API contract](https://github.com/poli-page/api-contract) against the example app, served by a Next.js production server started from its build, with its SDK pointed at a local mock API. The package and the example app install `@poli-page/sdk` from the commit of [`sdk-node`](https://github.com/poli-page/sdk-node) that `sdk.pin` names, and `api-contract.pin` is that commit's own contract pin; CI runs the cases of that contract, and every one must pass. The same test file runs the contract repository's `check-consumer.py manifest` on the example app's `public/demo-manifest.json`, which must list exactly the contract's demo routes (`implDemo`), plus `POST /render/file` and `GET /errors/not-found`, each with the contract's `group` and `fields`; the files of `example-app/public/poli-demo/` (all but `STAMP.json`) must be the `demo-kit/` that the pinned contract commit publishes. It also runs `check-consumer.py docs`: this README and the documentation site must each name every `implDemo` route, and an `api-contract.pin` moved since the last release needs a `CHANGELOG.md` entry under "Unreleased", or under a version not tagged yet, as on a release branch. That check reads the release tags, so in a shallow clone, such as CI's, the test first fetches the history. The script is downloaded at the pinned commit and needs Python 3.9 or later. Locally, build the package and the example app, then point `POLI_CONTRACT` at the `contract.json` of that commit (without it, the run fails):

```bash
npm run build && (cd example-app && npm ci && npm run build)
POLI_CONTRACT=/path/to/contract.json npm test
```

The example app always runs on its own locked Next.js 16 (its `next.config.ts` needs Next 15 or later), so on the Next 14 CI legs only the unit tests and the typecheck run against Next 14.

## License

Released under the MIT License — see [LICENSE](LICENSE).
