import { describe, it, expect, vi, beforeEach } from 'vitest'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PoliPageError } from '@poli-page/sdk'

// The demo routes import the package by name; point it at this repo's source and give every
// handler a stub client, so the tests see what the routes hand to the SDK.
const mocks = vi.hoisted(() => ({
  client: {
    render: { pdf: vi.fn(), pdfStream: vi.fn(), document: vi.fn() },
    documents: { thumbnails: vi.fn() },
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
const getThumbnails = await loadRoute('documents/[id]/thumbnails/route.ts', 'GET')

const pdfBytes = new TextEncoder().encode('%PDF-1.4\nstub\n')
const origin = 'http://localhost:3000'
const noParams = { params: Promise.resolve({}) }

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
  mocks.client.render.document.mockResolvedValue({ id: 'doc_1' })
  mocks.client.documents.thumbnails.mockResolvedValue([])
  mocks.renderToFile.mockResolvedValue(undefined)
})

/** The four routes that render `{ project, template, data: { name } }`. */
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

describe('GET /documents/{id}/thumbnails', () => {
  const call = (query: string): Promise<Response> =>
    getThumbnails(new Request(`${origin}/documents/doc_1/thumbnails${query}`), {
      params: Promise.resolve({ id: 'doc_1' }),
    })

  it.each([
    ['no parameter', '', { width: 400 }],
    ['width and format', '?width=800&format=webp', { width: 800, format: 'webp' }],
    ['the lower bound', '?width=64&format=png', { width: 64, format: 'png' }],
    ['the upper bound', '?width=1200&format=jpeg', { width: 1200, format: 'jpeg' }],
  ])('passes %s to the SDK', async (_label, query, expected) => {
    const res = await call(query)
    expect(res.status).toBe(200)
    expect(mocks.client.documents.thumbnails).toHaveBeenCalledWith('doc_1', expected)
  })

  it.each([
    ['a width below 64', '?width=63'],
    ['a width above 1200', '?width=1201'],
    ['a width that is not a number', '?width=wide'],
    ['a fractional width', '?width=100.5'],
    ['an unknown format', '?format=gif'],
  ])('answers 400 with a JSON body for %s', async (_label, query) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    expect(res.headers.get('content-type')).toContain('application/json')
    const body = (await res.json()) as { code: string; status: number; message: string }
    expect(body).toMatchObject({ code: 'VALIDATION_ERROR', status: 400 })
    expect(body.message).not.toBe('')
    expect(mocks.client.documents.thumbnails).not.toHaveBeenCalled()
  })
})
