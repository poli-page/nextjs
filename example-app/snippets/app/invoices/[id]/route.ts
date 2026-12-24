import { createPoliPageRouteHandler } from '@poli-page/nextjs'

export const runtime = 'edge'

export const GET = createPoliPageRouteHandler<{ id: string }>(async ({ client, params }) => ({
  kind: 'stream',
  stream: await client.render.pdfStream({
    project: 'billing',
    template: 'invoice',
    data: { invoiceNumber: params.id },
  }),
  filename: `invoice-${params.id}.pdf`,
  inline: true,
}))
