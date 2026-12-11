import { createPoliPageRouteHandler } from '@poli-page/nextjs'
import { demoRenderInput } from '../../lib/demo-input'

export const POST = createPoliPageRouteHandler(async ({ client, req }) => {
  const descriptor = await client.render.document(demoRenderInput(req))
  return Response.json({ ...descriptor, id: descriptor.documentId })
})
