import { createPoliPageRouteHandler } from '@poli-page/nextjs'
import { demoRenderInput } from '../../../lib/demo-input'

export const GET = createPoliPageRouteHandler(async ({ client, req }) => ({
  kind: 'pdf' as const,
  bytes: await client.render.pdf(demoRenderInput(req)),
  filename: 'welcome.pdf',
  inline: true,
}))
