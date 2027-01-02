# Changelog

All notable changes to `@poli-page/nextjs` are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- **Breaking (example app):** `GET /documents/{id}/thumbnails` reads `shortSide` (the short side of each page in pixels) in place of `width`, which the API deprecates; the route ignores `width`. Any integer goes to the API, which owns the bounds (50 to 2000): the route refused a width outside 64 to 1200. The demo explorer's field is now Short side, and it lists Who am I in its new Identity group.
- The SDK types `shortSide` on `ThumbnailOptions` and deprecates `width`; the API refuses both together.
- `@poli-page/sdk` is installed from a commit of `sdk-node`'s main branch, named in `sdk.pin` (SDK 0.33.0), in place of the npm range `^0.19.0`. A release goes back to an npm range first.
- Contract tests: CI runs the integration cases of the contract that SDK commit pins (v0.33.0-dev.3, was v0.22.0), and every one must pass: the skip list is gone, and a run without `POLI_CONTRACT` fails.
- The SDK knows the error code `UNSUPPORTED_FEATURE` (422, not retried): the document uses something the renderer does not support. The route handler answers it like any other API error.
- The SDK's document descriptor types the optional `diagnostics`: what a render did silently (`clipped`, `missing-asset`, `dropped-font`, `missing-character`, `ignored-attribute`, `ignored-style`). The example app's `POST /documents` answers it when the API sends it.
- Example app: new routes `GET /render/preview`, `GET /me`, `GET /documents/{id}/proof` and `GET /documents/{id}/verify`.
- Example app: the 400 answers of `GET /documents/{id}/thumbnails` have `requestId: null`, and a `shortSide` that is not an integer answers `shortSide must be an integer`. Without `shortSide`, the route sends no size, and the API's default (400) applies.
- Contract tests: the example app's demo manifest is checked against the contract's demo routes, their groups and their fields, and the demo kit against the one the contract publishes.
- Example app: the demo explorer lists the four new routes, and its Get a document call uses `GET /documents/{id}`, which answers the descriptor as JSON to a request whose `Accept` header has no `text/html`. `GET /documents/{id}/descriptor` is gone.
- Docs: every page's TypeScript comes from files of `example-app/`, which its build type-checks (the API page's declarations are also checked against the package's), and the README links to such files. The README and the Route handlers page list the example app's routes, and the contract tests check that both name every demo route.

## [0.17.0] - 2026-12-01

Requires `@poli-page/sdk` 0.17 (`^0.17.0`, `>=0.17.0 <0.18.0`) and passes the Poli Page API contract v0.17.0. There is no 0.16: the package shares its major.minor with the Poli Page API and had nothing to ship for that minor.

### Changed

- **Breaking:** requires `@poli-page/sdk` `^0.17.0` (was `^0.15.0`), in `package.json` and the example app.
- Contract tests: CI runs the integration cases of the Poli Page API contract v0.17.0 (was v0.15.0).
- API 0.17 adds the error codes `API_KEY_EXPIRED` (401, not retried: create a new key in the dashboard and update `POLI_PAGE_API_KEY`) and `PROJECT_OUT_OF_SCOPE` (403, not retried: use a key that includes the project). `INVALID_API_KEY` now also covers a revoked key, a deleted environment and a disabled or deleted service account. The route handler already answers any `PoliPageError` with its `toPayload()` and the API's status, so these codes need no change in the package.

## [0.15.0] - 2026-11-17

Requires `@poli-page/sdk` 0.15 (`^0.15.0`, `>=0.15.0 <0.16.0`) and passes the Poli Page API contract v0.15.0. There is no 0.14: the package shares its major.minor with the Poli Page API and had nothing to ship for that minor.

### Changed

- **Breaking:** requires `@poli-page/sdk` `^0.15.0` (was `^0.13.0`), in `package.json` and the example app.
- Contract tests: CI runs the integration cases of the Poli Page API contract v0.15.0 (was v0.13.0). Its integration cases are unchanged.
- **Breaking:** the minimum Node.js version is now 22.12.0 (was 20.18.0). Node 20 reached end of life on 2026-04-30, and Vitest 5 needs Node 22.12 or later. CI now tests Node 22 and 24 (was 20 and 22).
- The tests run on Vitest 5. No effect on the published package.

## [0.13.0] - 2026-11-04

First release on npm. It requires `@poli-page/sdk` 0.13 and passes the Poli Page API contract v0.13.0. The package shares its major.minor with the Poli Page API, so its first version is 0.13.0; a 0.11.0 was prepared and never published, and neither was the 0.1.0 development line. The **Breaking** markers describe changes against that unreleased code.

### Added

- `createPoliPageClient()`: memoised factory that reads `POLI_PAGE_API_KEY` (plus optional `POLI_PAGE_BASE_URL` / `POLI_PAGE_TIMEOUT` / `POLI_PAGE_MAX_RETRIES` / `POLI_PAGE_RETRY_DELAY`) from `process.env`. Explicit options bypass the memo. Throws synchronously on a missing or empty key (key format under Changed).
- `createPoliPageRouteHandler()`: App Router route handler factory with a discriminated-union return type (`Uint8Array` / `ArrayBuffer` / `ReadableStream` / `{ kind: 'pdf' | 'stream' | 'preview' | 'redirect' }` / `Response`), automatic error → `Response` mapping for `PoliPageError` (under Changed), and an `onError` hook for user-owned errors.
- `createPoliPageRouteHandler(handler, { handleErrors: false })` turns off the default `PoliPageError` handling for a route: the error is rethrown to Next.js.
- Response helpers: `pdfResponse()`, `previewResponse()`, `documentRedirectResponse()`. RFC 5987 filename encoding for non-ASCII names. Default headers: `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`.
- First-class Edge runtime support: `src/` uses only Web standards (`fetch` / `Request` / `Response` / `ReadableStream` / `TextEncoder`). Enforced at lint time (`no-restricted-imports` blocks `node:*`, `Buffer`) and verified at test time under `@edge-runtime/vm`.
- Vitest project layout (`unit`, `integration-node`, `integration-edge`) with `tests/setup.ts` snapshotting `process.listeners('unhandledRejection' | 'uncaughtException')` to catch leaks.
- Example Next 15 App Router app under `example-app/` covering the SDK surface with route handlers and a standalone CLI script, and an interactive dashboard at `/`.
- Public surface frozen at five named exports plus matching option types and curated SDK type re-exports; an `index.test.ts` asserts no accidental surface widening.
- Contract tests: CI runs the integration cases of the Poli Page API contract v0.13.0 (`poli-page/api-contract`), including `impl.invalid-response`, against the example app, built and served by a Next.js production server.
- Release workflow: pushing a `vX.Y.Z` tag runs the checks, then publishes to npm with provenance (OIDC Trusted Publishing) after approval on the `npm-publish` environment, and creates the GitHub Release. A version already on npm is skipped only when npm's `gitHead` for it is the tagged commit; otherwise `verify` and `publish` fail instead of creating a GitHub Release for code that is not on npm.
- Release workflow: the tag's major.minor must be the pinned API contract's (a stable contract tag on the pinned commit, not the comment next to it; `release.yml` must pin the same commit as `ci.yml`) and the required `@poli-page/sdk`'s (`scripts/check-release-versions.sh`); the error names both versions.

### Changed

- **Breaking:** `createPoliPageClient()` accepts API keys from any environment (`pp_sandbox_…`, `pp_live_…`, `pp_staging_…`). It no longer throws on a key from an unknown environment (it used to accept only `pp_test_` / `pp_live_`): a key that does not match `pp_{environment}_{32 hex characters}` logs one warning per key (naming the expected format, showing no part of the key, not even its `pp_{environment}_` prefix) and the client starts anyway, leaving the API to answer `401 INVALID_API_KEY`. A missing or empty key still throws.
- **Breaking:** requires `@poli-page/sdk` `^0.13.0` (`>=0.13.0 <0.14.0`), with environment keys and no template versions. Render inputs no longer take `version`, and the `ProjectModeInput` type re-export is replaced by `RenderInput`. With it, a 2xx from the API whose body is not JSON (usually from a proxy) raises `PoliPageError` with code `invalid_response`, which the route handler answers `502` (the error's own `status` keeps the 2xx); a `renderToFile()` that cannot write its file raises `io_error`, answered `500` with `"status": null`; and the PDF download is bounded by the `timeout` option (`POLI_PAGE_TIMEOUT`; the whole download for `render.pdf`, an idle timeout for `render.pdfStream`), failing with `DOWNLOAD_FAILED`.
- **Breaking:** the route handler answers a `PoliPageError` with the SDK's `toPayload()` as is: `{ code, message, status, requestId }`, `Content-Type: application/json` (no `charset` parameter), and the payload's `status` as the HTTP status: the API's status, `503` for `network_error`, `504` for `timeout`, `502` for `invalid_response`, or `500` for an SDK error with no status, whose body now keeps `status: null` (it said `500`).
- Example app: depends on this repository's package (`file:..`) and commits its lockfile; renders `getting-started/welcome` with a `pp_sandbox_…` key and no `version`; its error demo is now `GET /errors/not-found` (template `does-not-exist`, `404 TEMPLATE_NOT_FOUND`). The integration tests run only with a `pp_sandbox_…` key.

### Removed

- **Breaking:** the `InlineModeInput` type re-export, following the SDK's removal of `render.preview()` and inline templates. `documents.preview(id)` with `previewResponse()` / `{ kind: 'preview' }` still serves a stored document's HTML.
- Example app: the `/render/preview` route (including its inline `?html=` branch), its button and its README row; the `/errors/bad-version` route.

### Fixed

- Route handler: a stream result (`{ kind: 'stream' }`, a bare `ReadableStream`) is read up to its first chunk before the `Response` is built, so a `PoliPageError` the stream raises before any byte (e.g. `DOWNLOAD_FAILED` from `render.pdfStream()`) is answered with its `toPayload()` JSON instead of a dropped connection. An error after the first chunk still aborts the response.
- `createPoliPageClient()` (no arguments) memoised its client by API key only, so a changed `POLI_PAGE_BASE_URL`, `POLI_PAGE_TIMEOUT`, `POLI_PAGE_MAX_RETRIES` or `POLI_PAGE_RETRY_DELAY` kept the client built from the old values. It now keeps one client, rebuilt when any of them changes.
- `pdfResponse()` / route handler: the `Content-Disposition` filename is now escaped per RFC 6266 / RFC 9110 (`\` and `"` as quoted-pairs, ASCII fallback included) and stripped of control characters (CR/LF, TAB, DEL, C1), so a filename can no longer break the header or inject parameters.
- README: the Node.js requirement is `>=20.18.0`, as `engines` says.
- Package `exports`: `require` now resolves the CommonJS type declarations (`dist/index.d.cts`). It resolved the ESM ones, so TypeScript with `node16` / `nodenext` module resolution typed a CommonJS consumer's import as ESM-only.

[Unreleased]: https://github.com/poli-page/nextjs/compare/v0.17.0...HEAD
[0.17.0]: https://github.com/poli-page/nextjs/compare/v0.15.0...v0.17.0
[0.15.0]: https://github.com/poli-page/nextjs/compare/v0.13.0...v0.15.0
[0.13.0]: https://github.com/poli-page/nextjs/releases/tag/v0.13.0
