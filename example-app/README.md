# example-app — `@poli-page/nextjs` interactive demo

A self-contained Next 16 App Router app that exercises every public surface of `@poli-page/nextjs` against the live develop API. Includes the shared Poli Page demo explorer at `/` (pick a call, edit its fields, run it, see its code and result) and a standalone CLI script for offline rendering.

## Prerequisites

A Poli Page sandbox API key (`pp_sandbox_…`). Put it in `.env` at the **parent repo root** (`../.env`); `POLI_PAGE_BASE_URL` is optional:

```bash
# ../.env
POLI_PAGE_API_KEY=pp_sandbox_…
# POLI_PAGE_BASE_URL=https://api.poli.page
```

The demo renders the `getting-started` project's `welcome` template, which every organization has in its `sandbox` environment. `next.config.ts` loads that file automatically and falls back to a per-app `./.env` if you prefer. Real shell exports always win.

## Setup

The app depends on the package in the parent directory (`"@poli-page/nextjs": "file:.."`) and on the `@poli-page/sdk` commit that `../sdk.pin` names, installed from GitHub. Build the package first, then install the app:

```bash
(cd .. && npm install && npm run build)
npm install
```

## Run

```bash
npm run dev               # → http://localhost:3000
```

`/` redirects to the demo explorer (the vendored kit in `public/poli-demo/`), which walks through every SDK call listed in `public/demo-manifest.json`: select a call, run it, and read the response next to the handler's own code. Store a document first to unlock the calls that need one.

## Routes

| Route | SDK demo step | What it returns |
|---|---|---|
| `GET /render/pdf` | 1. `render.pdf` | `application/pdf`, inline disposition |
| `GET /render/stream` | 2. `render.pdfStream` | streamed `application/pdf` |
| `POST /documents` | 4. `render.document` | `DocumentDescriptor` JSON, plus `id` (a copy of `documentId`, which the explorer reads) |
| `GET /documents/[id]` | 5. `documents.get` | 302 → presigned S3 URL for a browser navigation or a request with no `Accept` header; `DocumentDescriptor` JSON for an `Accept` header without `text/html`, such as the `*/*` of the explorer's `fetch()` (which cannot follow that redirect) and of `curl` |
| `GET /documents/[id]/thumbnails` | 6. `documents.thumbnails` | `Thumbnail[]` JSON |
| `GET /documents/[id]/preview` | 7. `documents.preview` | stored doc's HTML preview |
| `DELETE /documents/[id]` | 8. `documents.delete` | 204 |
| `GET /errors/not-found` | 9. error mapping | 404 `{ code: 'TEMPLATE_NOT_FOUND', status, message, requestId }` (renders template `does-not-exist`) |
| `GET /render/preview` | `render.preview` | the render's HTML preview, without storing a document |
| `GET /documents/[id]/proof` | `documents.proof` | the document's proof JSON |
| `GET /documents/[id]/verify` | `documents.get`, `documents.verify` | verification of the recorded SHA-256, or 404 `NOT_FOUND` when none was recorded |
| `GET /me` | `auth.whoami` | the API key's identity: `{ auth, key, org }` |

`GET /me` tells any caller who the server's API key is (organization, key name and preview). A real app must put such a route behind its own access control.

### Query parameters

The render routes (`GET /render/pdf`, `GET /render/stream`, `GET /render/preview`, `POST /render/file`, `POST /documents`) read the optional `project`, `template` and `name` parameters. The SDK input is `{ project, template, data: { name } }`, defaulting to `getting-started`, `welcome` and `SDK Demo`: `?name=Ada` renders the default template for Ada, `?template=does-not-exist` answers the 404 `TEMPLATE_NOT_FOUND` payload.

These parameters are a demo convenience: they let anyone who can reach the app render any template of the API key's organization and environment. Do not copy that into a real route; take the project and template from your own code, or check them against an allow-list.

`GET /documents/[id]/thumbnails` reads the optional `shortSide` (the short side of each page in pixels, an integer; the API checks its bounds) and `format` (`png`, `jpeg`, `webp`). A value it does not accept answers 400 with a JSON `{ code: 'VALIDATION_ERROR', message, requestId: null, status }` body.

## Snippets

`snippets/` holds the code the documentation site shows and the repository's README links to. `snippets/app/` and `snippets/lib/` are laid out as in your own app, and `snippets/api/` holds the declarations of the site's API page. These files are not routes of this app: `npm run build` only type-checks them, and `lib/api-reference-check.ts` fails it when a declaration differs from the package's.

## CLI script (SDK demo step 3)

```bash
npm run render-to-file    # writes output/welcome.pdf
```

Runs the standalone `scripts/render-to-file.ts` via `tsx`. Demonstrates calling the SDK outside Next entirely.

## Architecture

- Every route is a one-liner: `export const GET = createPoliPageRouteHandler(async ({ client, params }) => …)`. The factory builds the SDK client from `process.env`, materialises the discriminated-union return into a `Response`, and answers any thrown `PoliPageError` with its `toPayload()` JSON body (`{ code, message, status, requestId }`).
- `/` redirects (`app/page.tsx`) to the shared demo kit vendored in `public/poli-demo/` (never edited here; `STAMP.json` holds the sha256 of each file). The kit reads `public/demo-manifest.json`: its calls, each with its `code` copied verbatim from the handler. `tests/unit/example-app-demo.test.ts` checks both the code and the stamp.
- `next.config.ts` shims env loading from the parent repo's `.env` if present (workspace pattern; no per-app `.env.local` needed).
