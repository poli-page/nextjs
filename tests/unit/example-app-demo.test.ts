import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PoliPageError } from '@poli-page/sdk'

// The demo routes import the package by name; point it at this repo's source and give every
// handler a stub client, so the tests see what the routes hand to the SDK.
const mocks = vi.hoisted(() => ({
  client: {
    render: { pdf: vi.fn(), pdfStream: vi.fn(), document: vi.fn(), preview: vi.fn() },
    documents: { thumbnails: vi.fn(), get: vi.fn(), verify: vi.fn() },
  },
  renderToFile: vi.fn(),
}))

vi.mock('@poli-page/nextjs', async () => {
  const src = await vi.importActual<typeof import('../../src/index.js')>('../../src/index.js')
  return {
    createPoliPageRouteHandler: (
      handler: Parameters<typeof src.createPoliPageRouteHandler>[0],
      options?: Parameters<typeof src.createPoliPageRouteHandler>[1],
    ) => src.createPoliPageRouteHandler(handler, { ...options, client: mocks.client as never }),
  }
})
vi.mock('@poli-page/sdk/node', () => ({ renderToFile: mocks.renderToFile }))
vi.mock('node:fs/promises', () => ({ stat: vi.fn(async () => ({ size: 1234 })) }))

// Why: the example app has its own dependencies and is outside the root tsconfig, so the routes
// are loaded by a computed path (Vitest still applies the mocks above) and typed here.
type RouteContext = { params: Promise<Record<string, string>> }
type Route = (req: Request, ctx: RouteContext) => Promise<Response>

async function loadRoute(path: string, method: 'GET' | 'POST'): Promise<Route> {
  const mod = (await import(/* @vite-ignore */ resolve(here, '../../example-app/app', path))) as
    Record<string, Route>
  return mod[method] as Route
}

const here = dirname(fileURLToPath(import.meta.url))
const getPdf = await loadRoute('render/pdf/route.ts', 'GET')
const getStream = await loadRoute('render/stream/route.ts', 'GET')
const postFile = await loadRoute('render/file/route.ts', 'POST')
const postDocument = await loadRoute('documents/route.ts', 'POST')
const getRenderPreview = await loadRoute('render/preview/route.ts', 'GET')
const getDocument = await loadRoute('documents/[id]/route.ts', 'GET')
const getThumbnails = await loadRoute('documents/[id]/thumbnails/route.ts', 'GET')
const getVerify = await loadRoute('documents/[id]/verify/route.ts', 'GET')

const pdfBytes = new TextEncoder().encode('%PDF-1.4\nstub\n')
const origin = 'http://localhost:3000'
const noParams = { params: Promise.resolve({}) }

// Shaped like the SDK's DocumentDescriptor: the document's id is `documentId`, there is no `id`.
const descriptor = { documentId: 'doc_1', presignedPdfUrl: 'https://s3.example/doc_1.pdf' }

const DEFAULT_INPUT = {
  project: 'getting-started',
  template: 'welcome',
  data: { name: 'SDK Demo' },
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.client.render.pdf.mockImplementation(async (input: { template: string }) => {
    if (input.template === 'does-not-exist') {
      throw new PoliPageError('Template not found', 'TEMPLATE_NOT_FOUND', 404, 'req_1')
    }
    return pdfBytes
  })
  mocks.client.render.pdfStream.mockImplementation(
    async () =>
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(pdfBytes)
          c.close()
        },
      }),
  )
  mocks.client.render.document.mockResolvedValue(descriptor)
  mocks.client.render.preview.mockResolvedValue({ html: '<p>stub</p>' })
  mocks.client.documents.get.mockResolvedValue(descriptor)
  mocks.client.documents.thumbnails.mockResolvedValue([])
  mocks.renderToFile.mockResolvedValue(undefined)
})

/** The routes that render `{ project, template, data: { name } }`. */
const renderRoutes: ReadonlyArray<{
  name: string
  method: string
  call: (query: string) => Promise<Response>
  sdkInput: () => unknown
}> = [
  {
    name: 'GET /render/pdf',
    method: 'GET',
    call: (q) => getPdf(new Request(`${origin}/render/pdf${q}`), noParams),
    sdkInput: () => mocks.client.render.pdf.mock.calls[0]?.[0],
  },
  {
    name: 'GET /render/stream',
    method: 'GET',
    call: (q) => getStream(new Request(`${origin}/render/stream${q}`), noParams),
    sdkInput: () => mocks.client.render.pdfStream.mock.calls[0]?.[0],
  },
  {
    name: 'POST /render/file',
    method: 'POST',
    call: (q) => postFile(new Request(`${origin}/render/file${q}`, { method: 'POST' }), noParams),
    sdkInput: () => mocks.renderToFile.mock.calls[0]?.[1],
  },
  {
    name: 'POST /documents',
    method: 'POST',
    call: (q) => postDocument(new Request(`${origin}/documents${q}`, { method: 'POST' }), noParams),
    sdkInput: () => mocks.client.render.document.mock.calls[0]?.[0],
  },
  {
    name: 'GET /render/preview',
    method: 'GET',
    call: (q) => getRenderPreview(new Request(`${origin}/render/preview${q}`), noParams),
    sdkInput: () => mocks.client.render.preview.mock.calls[0]?.[0],
  },
]

describe.each(renderRoutes)('$name', ({ call, sdkInput }) => {
  it.each([
    ['no parameter keeps the default input', '', DEFAULT_INPUT],
    ['?name reaches the SDK as data.name', '?name=Ada', { ...DEFAULT_INPUT, data: { name: 'Ada' } }],
    [
      '?project and ?template reach the SDK',
      '?project=acme&template=invoice',
      { project: 'acme', template: 'invoice', data: { name: 'SDK Demo' } },
    ],
    ['an empty parameter keeps the default', '?name=&template=', DEFAULT_INPUT],
  ])('%s', async (_label, query, expected) => {
    const res = await call(query)
    expect(res.status).toBe(200)
    expect(sdkInput()).toEqual(expected)
  })
})

describe('GET /render/pdf errors', () => {
  it('answers the 404 TEMPLATE_NOT_FOUND payload for an unknown template', async () => {
    const res = await getPdf(new Request(`${origin}/render/pdf?template=does-not-exist`), noParams)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 'TEMPLATE_NOT_FOUND',
      message: 'Template not found',
      status: 404,
      requestId: 'req_1',
    })
  })
})

// The explorer kit reads the stored document's id from the JSON field `id` of POST /documents.
describe('the routes the explorer kit reads', () => {
  it('POST /documents answers the descriptor with a string `id` (the kit unlocks the other calls on it)', async () => {
    const res = await postDocument(new Request(`${origin}/documents`, { method: 'POST' }), noParams)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ...descriptor, id: 'doc_1' })
  })
})

// One route for the two callers: the explorer's fetch() sends `Accept: */*` and cannot follow a
// redirect to a presigned URL on another origin; a browser navigation asks for text/html.
describe('GET /documents/{id}', () => {
  const call = (headers: Record<string, string>): Promise<Response> =>
    getDocument(new Request(`${origin}/documents/doc_1`, { headers }), {
      params: Promise.resolve({ id: 'doc_1' }),
    })

  it('answers the explorer the descriptor of documents.get() as JSON', async () => {
    const res = await call({ accept: '*/*' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/json')
    // Two representations on one URL, and this one carries the presigned URL.
    expect(res.headers.get('cache-control')).toBe('no-store, private')
    expect(res.headers.get('vary')).toBe('Accept')
    expect(mocks.client.documents.get).toHaveBeenCalledWith('doc_1')
    expect(await res.json()).toEqual(descriptor)
  })

  it.each<[string, Record<string, string>]>([
    ['a browser navigation', { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' }],
    ['a client that sends no Accept header', {}],
  ])('redirects %s to the presigned URL', async (_label, headers) => {
    const res = await call(headers)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(descriptor.presignedPdfUrl)
  })
})

describe('GET /documents/{id}/thumbnails', () => {
  const call = (query: string): Promise<Response> =>
    getThumbnails(new Request(`${origin}/documents/doc_1/thumbnails${query}`), {
      params: Promise.resolve({ id: 'doc_1' }),
    })

  it.each([
    ['no parameter, leaving the API its defaults,', '', {}],
    ['blank parameters', '?shortSide=&format=', {}],
    ['shortSide and format', '?shortSide=800&format=webp', { shortSide: 800, format: 'webp' }],
    ['a shortSide below the API\'s bounds', '?shortSide=1&format=png', { shortSide: 1, format: 'png' }],
    ['a shortSide above the API\'s bounds', '?shortSide=9999&format=jpeg', { shortSide: 9999, format: 'jpeg' }],
    ['the deprecated width, which the route does not read,', '?width=800', {}],
  ])('passes %s to the SDK', async (_label, query, expected) => {
    const res = await call(query)
    expect(res.status).toBe(200)
    expect(mocks.client.documents.thumbnails).toHaveBeenCalledWith('doc_1', expected)
  })

  const notInteger = 'shortSide must be an integer'

  it.each([
    ['a shortSide that is not a number', '?shortSide=wide', notInteger],
    ['a fractional shortSide', '?shortSide=100.5', notInteger],
    ['an unknown format', '?format=gif', 'format must be one of png, jpeg, webp'],
  ])('answers 400 with a JSON body for %s', async (_label, query, message) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(await res.json()).toStrictEqual({
      code: 'VALIDATION_ERROR',
      message,
      requestId: null,
      status: 400,
    })
    expect(mocks.client.documents.thumbnails).not.toHaveBeenCalled()
  })
})

describe('GET /documents/{id}/verify', () => {
  it('answers 404 without calling verify when no SHA-256 was recorded', async () => {
    mocks.client.documents.get.mockResolvedValue({ ...descriptor, sha256: null })
    const res = await getVerify(new Request(`${origin}/documents/doc_1/verify`), {
      params: Promise.resolve({ id: 'doc_1' }),
    })
    expect(res.status).toBe(404)
    expect(await res.json()).toMatchObject({ code: 'NOT_FOUND', status: 404 })
    expect(mocks.client.documents.verify).not.toHaveBeenCalled()
  })
})

// The demo explorer: the kit page, its manifest and the vendored kit's stamp.
const app = resolve(here, '../../example-app')
const publicDir = join(app, 'public')

interface ManifestCall {
  id: string
  group: string
  label: string
  call: string
  method: string
  route: string
  fields: string[]
  code: string
  needsDocument?: boolean
  storesDocument?: boolean
  deletesDocument?: boolean
}
interface Manifest {
  framework: string
  package: string
  version: string
  docs: string
  calls: ManifestCall[]
}

const manifest = JSON.parse(readFileSync(join(publicDir, 'demo-manifest.json'), 'utf8')) as Manifest
// The SDK is a commit of sdk-node (sdk.pin), so its version is the installed package's.
const sdk = JSON.parse(
  readFileSync(resolve(here, '../../node_modules/@poli-page/sdk/package.json'), 'utf8'),
) as { version: string }

const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** `/documents/{id}/preview` is handled by `app/documents/[id]/preview/route.ts`. */
const handlerPath = (route: string): string =>
  join(app, 'app', route.replace(/\{(\w+)\}/g, '[$1]'), 'route.ts')

describe('GET / (example-app/app/page.tsx)', () => {
  it('redirects to the kit page, which the app serves from public/', async () => {
    const { default: Page } = (await import(/* @vite-ignore */ join(app, 'app/page.tsx'))) as {
      default: () => never
    }
    // Next's redirect() throws an error whose digest reads `NEXT_REDIRECT;<type>;<url>;<status>;`.
    let digest = ''
    try {
      Page()
    } catch (e) {
      digest = (e as { digest?: string }).digest ?? ''
    }
    const target = digest.split(';')[2] ?? ''
    expect(target).toBe('/poli-demo/index.html')
    expect(existsSync(join(publicDir, target))).toBe(true)
  })
})

describe('public/demo-manifest.json', () => {
  it('names the framework and the version of the installed SDK', () => {
    expect(manifest.framework).toBe('Next.js')
    expect(manifest.package).toBe('@poli-page/sdk')
    expect(manifest.version).toBe(sdk.version)
    expect(manifest.docs).toBe('https://poli-page.github.io/nextjs/')
  })

  it('lists one call per route of the app', () => {
    expect(manifest.calls.map((c) => `${c.method} ${c.route}`)).toEqual([
      'GET /render/pdf',
      'GET /render/stream',
      'GET /render/preview',
      'GET /me',
      'POST /render/file',
      'POST /documents',
      'GET /documents/{id}',
      'GET /documents/{id}/preview',
      'GET /documents/{id}/thumbnails',
      'GET /documents/{id}/proof',
      'GET /documents/{id}/verify',
      'DELETE /documents/{id}',
      'GET /errors/not-found',
    ])
  })

  it.each(manifest.calls.map((c) => [c.id, c] as const))(
    '%s: its code is verbatim in its handler',
    (_id, call) => {
      const source = readFileSync(handlerPath(call.route), 'utf8')
      expect(source).toContain(`export const ${call.method} =`)
      expect(call.code.trim()).not.toBe('')
      expect(normalize(source)).toContain(normalize(call.code))
    },
  )

  it('names only fields and groups that the demo explorer knows', () => {
    const explorer = readFileSync(join(publicDir, 'poli-demo/demo.js'), 'utf8')
    const declared = (pattern: RegExp): string => pattern.exec(explorer)?.[1] ?? ''
    const fields = declared(/const FIELDS = \{\n([\s\S]*?)\n\};/)
    const groups = declared(/const GROUPS = \[(.*)\];/)

    for (const call of manifest.calls) {
      expect(groups).toContain(`'${call.group}'`)
      for (const field of call.fields) expect(fields).toMatch(new RegExp(`^\\t${field}: `, 'm'))
    }
  })

  it("lists the identity call in the explorer's Identity group", () => {
    expect(manifest.calls.find((c) => c.id === 'auth-whoami')?.group).toBe('Identity')
  })

  it('flags the calls that need, store or delete a document', () => {
    const byFlag = (flag: 'needsDocument' | 'storesDocument' | 'deletesDocument'): string[] =>
      manifest.calls.filter((c) => c[flag]).map((c) => c.id)
    expect(byFlag('storesDocument')).toEqual(['documents-store'])
    expect(byFlag('deletesDocument')).toEqual(['documents-delete'])
    expect(byFlag('needsDocument')).toEqual([
      'documents-get',
      'documents-preview',
      'documents-thumbnails',
      'documents-proof',
      'documents-verify',
      'documents-delete',
    ])
  })
})

describe('public/poli-demo/STAMP.json', () => {
  const stamp = JSON.parse(readFileSync(join(publicDir, 'poli-demo/STAMP.json'), 'utf8')) as {
    files: Record<string, string>
  }

  it.each(Object.entries(stamp.files))('%s matches its sha256', (file, sha256) => {
    const bytes = readFileSync(join(publicDir, 'poli-demo', file))
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(sha256)
  })
})
