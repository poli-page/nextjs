import { createPoliPageRouteHandler } from '@poli-page/nextjs'

// Checks a stored document by the SHA-256 recorded when it was rendered.
export const GET = createPoliPageRouteHandler<{ id: string }>(async ({ client, params }) => {
  const { sha256 } = await client.documents.get(params.id)
  if (sha256 === null) {
    return Response.json(
      { code: 'NOT_FOUND', message: 'No SHA-256 was recorded for this document', status: 404 },
      { status: 404 },
    )
  }
  return Response.json(await client.documents.verify(sha256))
})
