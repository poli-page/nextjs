import { createPoliPageRouteHandler } from '@poli-page/nextjs'

// A browser navigation gets the 302 to the presigned PDF URL, and so does a client that sends no
// Accept header. Any other client, the explorer's fetch() among them, gets the descriptor as JSON:
// fetch() cannot follow a redirect to a presigned URL on another origin.
export const GET = createPoliPageRouteHandler<{ id: string }>(async ({ client, req, params }) => {
  const descriptor = await client.documents.get(params.id)
  const accept = req.headers.get('accept')
  return accept === null || accept.includes('text/html')
    ? { kind: 'redirect' as const, url: descriptor.presignedPdfUrl }
    : Response.json(descriptor, {
        headers: { 'Cache-Control': 'no-store, private', Vary: 'Accept' },
      })
})

export const DELETE = createPoliPageRouteHandler<{ id: string }>(async ({ client, params }) => {
  await client.documents.delete(params.id)
  return new Response(null, { status: 204 })
})
