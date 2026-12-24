import { createPoliPageRouteHandler } from '@poli-page/nextjs'
import { demoRenderInput } from '../../../lib/demo-input'

export const GET = createPoliPageRouteHandler(async ({ client, req }) => {
  const result = await client.render.preview(demoRenderInput(req))
  return { kind: 'preview' as const, html: result.html }
})
