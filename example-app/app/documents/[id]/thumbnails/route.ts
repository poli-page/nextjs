import { createPoliPageRouteHandler } from '@poli-page/nextjs'
import { parseThumbnailOptions } from '../../../../lib/demo-input'

export const GET = createPoliPageRouteHandler<{ id: string }>(async ({ client, params, req }) => {
  const parsed = parseThumbnailOptions(req)
  if (!parsed.ok) {
    return Response.json(
      { code: 'VALIDATION_ERROR', message: parsed.message, requestId: null, status: 400 },
      { status: 400 },
    )
  }
  const result = await client.documents.thumbnails(params.id, parsed.options)
  return Response.json(result)
})
