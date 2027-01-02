/**
 * Conformance with the Poli Page API contract (https://github.com/poli-page/api-contract).
 *
 * CI copies the pinned `contract.json` with the `poli-page/api-contract` action and sets
 * `POLI_CONTRACT` to its path. Every `kind: 'impl'` case runs against the example app, served by
 * a real Next.js production server started in this process from the example app's build
 * (`example-app/.next`, built against this repo's `dist/`). A local HTTP server answers the
 * case's `responses` in order and records each request; the example app's SDK points at it
 * through `POLI_PAGE_BASE_URL` (read by `createPoliPageClient()`), the case's `request` is sent
 * to the Next server over HTTP, and the app's answer and the recorded requests are compared with
 * the case's `expect`. `sdk` cases are the SDK's own and are ignored here. The SDK's retry
 * settings are the defaults.
 *
 * Every impl case must pass: the last test compares the passed ids with the impl ids.
 *
 * The SDK under test is the `@poli-page/sdk` commit `sdk.pin` names, and `api-contract.pin` is
 * that commit's own contract pin.
 *
 * The contract repo's `check-consumer.py` (Python 3.9+), downloaded at the commit
 * `api-contract.pin` names, checks the example app's demo manifest against the contract's
 * `implDemo` (each route's group and fields included), its demo kit (`public/poli-demo/`) against
 * the one that commit publishes, and that the README and the docs site name every `implDemo`
 * route, with a CHANGELOG entry for a pin moved since the last release.
 *
 * Locally: build first (`npm run build`, then `npm ci && npm run build` in `example-app/`), then
 * `POLI_CONTRACT=/path/to/contract.json npm test`. A missing POLI_CONTRACT fails the run.
 */
import { afterAll, beforeAll, describe, it, expect } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import {
  createServer,
  request as httpRequest,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type RequestListener,
  type Server,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { ROOT } from '../unit/repo-files.js'

// ---------------------------------------------------------------------------
// Contract format 6 (README of poli-page/api-contract)
// ---------------------------------------------------------------------------

const KNOWN_FORMAT_VERSION = 6

/** The example app's key: a well-formed sandbox key, `pp_sandbox_` + 32 hex. */
const TEST_API_KEY = 'pp_sandbox_0123456789abcdef0123456789abcdef'

/** The slowest cases retry twice with the SDK's default backoff (at most 2.25 s in all). */
const CASE_TIMEOUT_MS = 30_000

const EXAMPLE_APP = resolve(ROOT, 'example-app')

interface MockResponse {
  status: number
  headers?: Readonly<Record<string, string>>
  json?: unknown
  text?: string
  base64?: string
}

interface MockFault {
  fault: 'drop' | 'hang'
}

type MockStep = MockResponse | MockFault

interface ExpectedRequest {
  method: string
  path: string
  auth: 'bearer' | 'none'
  idempotencyKey: 'stable' | 'absent'
  json?: unknown
}

interface ImplExpect {
  status: number
  location?: string
  contentType?: string
  json?: unknown
  text?: string
  base64?: string
  requests?: readonly ExpectedRequest[]
}

interface ImplCase {
  kind: 'impl'
  id: string
  title: string
  request: { method: string; path: string }
  responses: readonly MockStep[]
  expect: ImplExpect
}

interface ContractCase {
  kind: string
  id: string
}

interface Contract {
  formatVersion: number
  cases: readonly ContractCase[]
}

/** The `expect` fields this file compares; any other field fails the case. */
const KNOWN_EXPECT_FIELDS = new Set([
  'status',
  'location',
  'contentType',
  'json',
  'text',
  'base64',
  'requests',
])

function isImplCase(c: ContractCase): c is ImplCase {
  return c.kind === 'impl'
}

function loadContract(path: string): Contract {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (typeof parsed !== 'object' || parsed === null || !('formatVersion' in parsed)) {
    throw new Error(`${path} is not a contract.json: it has no formatVersion`)
  }
  if (parsed.formatVersion !== KNOWN_FORMAT_VERSION) {
    throw new Error(
      `contract.json formatVersion ${String(parsed.formatVersion)} is not supported ` +
        `(this test reads format ${KNOWN_FORMAT_VERSION}): update tests/contract/contract.test.ts`,
    )
  }
  if (!('cases' in parsed) || !Array.isArray(parsed.cases)) {
    throw new Error(`${path} has no cases array`)
  }
  return parsed as Contract
}

// ---------------------------------------------------------------------------
// Placeholders: {{mock}}, {{httpDate+N}}
// ---------------------------------------------------------------------------

function substitute(value: unknown, mock: string): unknown {
  if (typeof value === 'string') {
    return value.replace(/\{\{([^}]*)\}\}/g, (_match, name: string) => {
      if (name === 'mock') return mock
      const date = /^httpDate\+(\d+)$/.exec(name)
      if (date) {
        // An HTTP-date has whole seconds: round to the nearest one.
        const at = Date.now() + Number(date[1]) * 1000
        return new Date(Math.round(at / 1000) * 1000).toUTCString()
      }
      throw new Error(`Unknown contract placeholder {{${name}}}`)
    })
  }
  if (Array.isArray(value)) return value.map((item) => substitute(item, mock))
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, substitute(item, mock)]),
    )
  }
  return value
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

async function listen(handler: RequestListener): Promise<{ server: Server; origin: string }> {
  const server = createServer(handler)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  return { server, origin: `http://127.0.0.1:${port}` }
}

function closeServer(server: Server): Promise<void> {
  return new Promise<void>((done) => {
    server.closeAllConnections()
    server.close(() => done())
  })
}

interface HttpAnswer {
  status: number
  headers: IncomingHttpHeaders
  body: Buffer
}

/** One request, no redirect following: the app's own answer. */
function send(origin: string, method: string, path: string): Promise<HttpAnswer> {
  return new Promise((done, fail) => {
    const req = httpRequest(new URL(path, origin), { method }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () =>
        done({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }),
      )
      res.on('error', fail)
    })
    req.on('error', fail)
    req.end()
  })
}

// ---------------------------------------------------------------------------
// Mock Poli Page API
// ---------------------------------------------------------------------------

interface RecordedRequest {
  method: string
  path: string
  headers: IncomingMessage['headers']
  body: string
}

interface MockServer {
  origin: string
  requests: RecordedRequest[]
  close(): Promise<void>
}

function answer(res: ServerResponse, step: MockResponse, origin: string): void {
  const headers = substitute(step.headers ?? {}, origin) as Record<string, string>
  const hasHeader = (name: string): boolean =>
    Object.keys(headers).some((key) => key.toLowerCase() === name)
  let body: string | Buffer | undefined
  if (step.json !== undefined) {
    body = JSON.stringify(substitute(step.json, origin))
    if (!hasHeader('content-type')) headers['content-type'] = 'application/json'
  } else if (step.text !== undefined) {
    body = step.text
  } else if (step.base64 !== undefined) {
    body = Buffer.from(step.base64, 'base64')
  }
  res.writeHead(step.status, headers)
  res.end(body)
}

async function startMockServer(steps: readonly MockStep[]): Promise<MockServer> {
  const requests: RecordedRequest[] = []
  let origin = ''
  const started = await listen((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      requests.push({
        method: req.method ?? '',
        path: req.url ?? '',
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      })
      const step = steps[requests.length - 1]
      if (step === undefined) {
        // More requests than the case has answers: make it visible in the diff.
        answer(res, { status: 599, json: { error: 'MOCK_EXHAUSTED' } }, origin)
      } else if ('fault' in step) {
        if (step.fault === 'drop') req.socket.destroy()
        // 'hang': never answer.
      } else {
        answer(res, step, origin)
      }
    })
  })
  origin = started.origin
  return { origin, requests, close: () => closeServer(started.server) }
}

// ---------------------------------------------------------------------------
// The example app on a Next.js production server
// ---------------------------------------------------------------------------

interface NextServerLike {
  prepare(): Promise<void>
  getRequestHandler(): (req: IncomingMessage, res: ServerResponse) => Promise<void>
  close(): Promise<void>
}

type CreateNextServer = (options: { dir: string; dev: boolean; quiet: boolean }) => NextServerLike

interface ExampleApp {
  origin: string
  close(): Promise<void>
}

async function startExampleApp(): Promise<ExampleApp> {
  if (!existsSync(resolve(EXAMPLE_APP, '.next/BUILD_ID'))) {
    throw new Error(
      'example-app is not built: run `npm run build`, then `npm ci && npm run build` in example-app/',
    )
  }
  // The example app's own Next.js, the one that built `.next`.
  const loaded: unknown = createRequire(resolve(EXAMPLE_APP, 'package.json'))('next')
  if (typeof loaded !== 'function') throw new Error('example-app: next does not export a function')
  const createNextServer = loaded as CreateNextServer
  const app = createNextServer({ dir: EXAMPLE_APP, dev: false, quiet: true })
  await app.prepare()
  const handle = app.getRequestHandler()
  const { server, origin } = await listen((req, res) => {
    void handle(req, res)
  })
  return {
    origin,
    close: async () => {
      await closeServer(server)
      await app.close()
    },
  }
}

// ---------------------------------------------------------------------------
// Running and comparing one case
// ---------------------------------------------------------------------------

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function header(req: RecordedRequest, name: string): string | undefined {
  const value = req.headers[name]
  return Array.isArray(value) ? value.join(', ') : value
}

/** The body as JSON, or a note with the raw text when it is not JSON. */
function jsonBody(req: RecordedRequest): unknown {
  try {
    return JSON.parse(req.body) as unknown
  } catch {
    return `not JSON: ${req.body}`
  }
}

/**
 * The recorded requests in the shape of `expect.requests`, with the body only where the case
 * expects one. A field that breaks the expectation keeps the observed value, so the diff shows
 * it. `stable` means the same lowercase UUID v4 on every attempt of the one SDK call a case makes.
 */
function describeRequests(
  recorded: readonly RecordedRequest[],
  expected: readonly ExpectedRequest[],
): unknown[] {
  let firstKey: string | undefined
  return recorded.map((req, i) => {
    const authorization = header(req, 'authorization')
    const auth =
      authorization === undefined
        ? 'none'
        : authorization === `Bearer ${TEST_API_KEY}`
          ? 'bearer'
          : `unexpected Authorization: ${authorization}`
    const key = header(req, 'idempotency-key')
    let idempotencyKey: string
    if (key === undefined) {
      idempotencyKey = 'absent'
    } else if (!UUID_V4.test(key)) {
      idempotencyKey = `not a lowercase UUID v4: ${key}`
    } else {
      firstKey ??= key
      idempotencyKey = key === firstKey ? 'stable' : `changed: ${firstKey} then ${key}`
    }
    const body = expected[i]?.json === undefined ? {} : { json: jsonBody(req) }
    return { method: req.method, path: req.path, auth, idempotencyKey, ...body }
  })
}

/** The media type of a Content-Type header, without parameters such as charset. */
function mediaType(contentType: string | undefined): string | undefined {
  return contentType?.split(';')[0]?.trim().toLowerCase()
}

/**
 * Sets the example app's environment for one case, and gives back a function that restores it.
 * The SDK's retry and timeout settings are unset, so a local `.env` cannot change the defaults
 * the cases expect.
 */
function exampleAppEnv(baseUrl: string): () => void {
  const names = [
    'POLI_PAGE_API_KEY',
    'POLI_PAGE_BASE_URL',
    'POLI_PAGE_MAX_RETRIES',
    'POLI_PAGE_RETRY_DELAY',
    'POLI_PAGE_TIMEOUT',
  ] as const
  const saved = names.map((name) => [name, process.env[name]] as const)
  delete process.env.POLI_PAGE_MAX_RETRIES
  delete process.env.POLI_PAGE_RETRY_DELAY
  delete process.env.POLI_PAGE_TIMEOUT
  process.env.POLI_PAGE_API_KEY = TEST_API_KEY
  process.env.POLI_PAGE_BASE_URL = baseUrl
  return () => {
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

async function runCase(app: ExampleApp, c: ImplCase): Promise<void> {
  const unknownFields = Object.keys(c.expect).filter((field) => !KNOWN_EXPECT_FIELDS.has(field))
  expect(unknownFields).toEqual([])

  const server = await startMockServer(c.responses)
  const restoreEnv = exampleAppEnv(server.origin)
  try {
    const req = substitute(c.request, server.origin) as ImplCase['request']
    const res = await send(app.origin, req.method, req.path)

    const want = substitute(c.expect, server.origin) as ImplExpect
    expect(res.status).toBe(want.status)
    if (want.location !== undefined) {
      expect(res.headers.location).toBe(want.location)
    }
    if (want.contentType !== undefined) {
      expect(mediaType(res.headers['content-type'])).toBe(mediaType(want.contentType))
    }
    if (want.json !== undefined) {
      // Deep equality with the exact key set.
      expect(JSON.parse(res.body.toString('utf8')) as unknown).toStrictEqual(want.json)
    }
    if (want.text !== undefined) {
      expect(res.body.toString('utf8')).toBe(want.text)
    }
    if (want.base64 !== undefined) {
      expect(res.body.toString('base64')).toBe(want.base64)
    }
    if (want.requests !== undefined) {
      expect(describeRequests(server.requests, want.requests)).toEqual(want.requests)
    }
  } finally {
    restoreEnv()
    await server.close()
  }
}

// ---------------------------------------------------------------------------
// The contract repo's check-consumer.py
// ---------------------------------------------------------------------------

const DEMO_MANIFEST = resolve(EXAMPLE_APP, 'public/demo-manifest.json')

/** The body at `url`; a network error or a 5xx is retried for a minute, as in the workflows. */
async function downloadText(url: string, retries = 12): Promise<string> {
  try {
    const res = await fetch(url)
    if (res.ok) return await res.text()
    if (res.status < 500) retries = 0
    throw new Error(`${url} answered ${res.status}`)
  } catch (error) {
    if (retries === 0) throw error
    await new Promise((done) => setTimeout(done, 5000))
    return downloadText(url, retries - 1)
  }
}

/** Downloads `check-consumer.py`, at the commit `api-contract.pin` names, into `dir`. */
async function downloadCheckConsumer(dir: string): Promise<string> {
  const [sha] = readFileSync(resolve(ROOT, 'api-contract.pin'), 'utf8').split(' ')
  const url = `https://raw.githubusercontent.com/poli-page/api-contract/${sha}/check-consumer.py`
  const script = join(dir, 'check-consumer.py')
  writeFileSync(script, await downloadText(url))
  return script
}

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

/**
 * `check-consumer.py docs` reads the release tags, and refuses a shallow clone. CI checks out one
 * commit without them, so fetch that commit's history and the tags. `--force`: the checkout of a
 * tag writes it as a lightweight one, and the fetch would refuse to replace it with the annotated one.
 */
function fetchReleaseHistory(): void {
  if (git('rev-parse', '--is-shallow-repository') !== 'true') return
  git('fetch', '--quiet', '--unshallow', '--tags', '--force', 'origin', git('rev-parse', 'HEAD'))
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

const contractPath = process.env.POLI_CONTRACT

if (!contractPath) {
  describe('API contract', () => {
    it('POLI_CONTRACT is set', () => {
      throw new Error(
        'POLI_CONTRACT is not set: give the path of the contract.json of the commit ' +
          'api-contract.pin names (CI does it in the "API contract" step)',
      )
    })
  })
} else {
  const contract = loadContract(contractPath)
  const implCases = contract.cases.filter(isImplCase)

  describe('check-consumer.py', () => {
    let dir = ''
    let script = ''

    beforeAll(async () => {
      dir = mkdtempSync(join(tmpdir(), 'check-consumer-'))
      script = await downloadCheckConsumer(dir)
      fetchReleaseHistory()
    }, 120_000)

    afterAll(() => {
      rmSync(dir, { recursive: true, force: true })
    })

    /** One run from the repo root, with the contract `POLI_CONTRACT` names unless `env` does. */
    function checkConsumer(
      args: string[],
      env: Record<string, string> = {},
    ): { status: number | null; output: string } {
      const run = spawnSync('python3', [script, ...args], {
        cwd: ROOT,
        encoding: 'utf8',
        env: { ...process.env, ...env },
      })
      // Python that cannot start sets `error` and no status or output.
      if (run.error) throw run.error
      return { status: run.status, output: `${run.stdout}${run.stderr}` }
    }

    it('makes exactly the demo calls of implDemo, plus renderToFile and the error one', () => {
      expect(checkConsumer(['manifest', DEMO_MANIFEST])).toEqual({ status: 0, output: '' })
    })

    it('fails on an extra demo route', () => {
      const manifest = JSON.parse(readFileSync(DEMO_MANIFEST, 'utf8')) as { calls: unknown[] }
      manifest.calls.push({ call: 'documents.get()', method: 'GET', route: '/left/behind' })
      const file = join(dir, 'extra-route.json')
      writeFileSync(file, JSON.stringify(manifest))

      expect(checkConsumer(['manifest', file])).toEqual({
        status: 1,
        output: `${file}: not in the contract: documents.get() GET /left/behind\n`,
      })
    })

    it('has every demo route documented, and a moved pin in the CHANGELOG', () => {
      expect(checkConsumer(['docs'])).toEqual({ status: 0, output: '' })
    })

    it('has sdk.pin and api-contract.pin on the same contract', () => {
      expect(checkConsumer(['pins', '--sdk', 'poli-page/sdk-node'])).toEqual({ status: 0, output: '' })
    }, 120_000)

    it('fails on an undocumented demo route', () => {
      const extended = JSON.parse(readFileSync(contractPath, 'utf8')) as {
        implDemo: Record<string, { method: string; path: string }>
      }
      extended.implDemo['left.behind'] = { method: 'GET', path: '/left/behind' }
      const file = join(dir, 'extra-demo-route.json')
      writeFileSync(file, JSON.stringify(extended))
      const [commit] = readFileSync(resolve(ROOT, 'api-contract.pin'), 'utf8').split(' ')

      // The extended copy is itself refused: `docs` wants the pinned contract.
      expect(checkConsumer(['docs'], { POLI_CONTRACT: file })).toEqual({
        status: 1,
        output:
          'README.md: GET /left/behind is not documented\n' +
          'docs/src/content/docs: GET /left/behind is not documented\n' +
          `${file} is not the contract.json of poli-page/api-contract at ${commit}\n`,
      })
    })
  })

  describe('API contract', () => {
    let app: ExampleApp | undefined
    const passed: string[] = []

    beforeAll(async () => {
      app = await startExampleApp()
    }, 60_000)

    afterAll(async () => {
      await app?.close()
    })

    function exampleApp(): ExampleApp {
      if (app === undefined) throw new Error('the example app did not start')
      return app
    }

    it('has impl cases, and no case of a kind this test does not know', () => {
      expect(implCases.length).toBeGreaterThan(0)
      const unknownKinds = contract.cases
        .map((c) => c.kind)
        .filter((kind) => kind !== 'sdk' && kind !== 'impl')
      expect(unknownKinds).toEqual([])
    })

    // One test per case, named by its id.
    for (const c of implCases) {
      it(
        c.id,
        async () => {
          await runCase(exampleApp(), c)
          passed.push(c.id)
        },
        CASE_TIMEOUT_MS,
      )
    }

    // Last: a case that was skipped or filtered out has not passed.
    it('passed every impl case of the contract', () => {
      expect(passed).toEqual(implCases.map((c) => c.id))
    })
  })
}
