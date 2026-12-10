import { createPoliPageRouteHandler } from '@poli-page/nextjs'
import { demoRenderInput } from '../../../lib/demo-input'

export const GET = createPoliPageRouteHandler(async ({ client, req }) => ({
  kind: 'stream' as const,
  stream: await client.render.pdfStream(demoRenderInput(req)),
  filename: 'welcome.pdf',
  inline: true,
}))
