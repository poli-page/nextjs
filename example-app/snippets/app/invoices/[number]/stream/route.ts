import { createPoliPageRouteHandler } from '@poli-page/nextjs'

export const runtime = 'edge'

export const GET = createPoliPageRouteHandler<{ number: string }>(async ({ client, params }) => ({
  kind: 'stream',
  stream: await client.render.pdfStream({
    project: 'billing',
    template: 'invoice',
    data: { invoiceNumber: params.number },
  }),
  filename: `invoice-${params.number}.pdf`,
  inline: true,
}))
