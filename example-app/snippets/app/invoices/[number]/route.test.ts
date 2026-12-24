import { describe, expect, it, vi } from 'vitest'
import { createPoliPageRouteHandler, type PoliPage } from '@poli-page/nextjs'
import { PoliPageError } from '@poli-page/sdk'

const pdf = vi.fn()
const fakeClient = { render: { pdf } } as unknown as PoliPage

const GET = createPoliPageRouteHandler<{ number: string }>(
  async ({ client, params }) => ({
    kind: 'pdf',
    bytes: await client.render.pdf({
      project: 'billing',
      template: 'invoice',
      data: { invoiceNumber: params.number },
    }),
    filename: `invoice-${params.number}.pdf`,
  }),
  { client: fakeClient },
)

const call = (number: string) =>
  GET(new Request(`http://localhost/invoices/${number}`), {
    params: Promise.resolve({ number }),
  })

describe('GET /invoices/[number]', () => {
  it('answers the PDF with its headers', async () => {
    pdf.mockResolvedValue(new TextEncoder().encode('%PDF-1.4'))
    const res = await call('INV-001')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/pdf')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="invoice-INV-001.pdf"')
  })

  it('answers a PoliPageError as JSON', async () => {
    pdf.mockRejectedValue(
      new PoliPageError('Template not found', 'TEMPLATE_NOT_FOUND', 404, 'req_1'),
    )
    const res = await call('INV-002')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 'TEMPLATE_NOT_FOUND',
      message: 'Template not found',
      status: 404,
      requestId: 'req_1',
    })
  })
})
