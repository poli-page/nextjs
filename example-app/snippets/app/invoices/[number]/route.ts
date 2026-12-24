import { createPoliPageRouteHandler } from '@poli-page/nextjs'
import { poliPage } from '../../../lib/poli-page'

export const GET = createPoliPageRouteHandler<{ number: string }>(
  async ({ client, params }) => ({
    kind: 'pdf',
    bytes: await client.render.pdf({
      project: 'billing',
      template: 'invoice',
      data: { invoiceNumber: params.number },
    }),
  }),
  { client: poliPage },
)
