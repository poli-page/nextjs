import { createPoliPageRouteHandler } from '@poli-page/nextjs'

// The explorer reads this with fetch(), which cannot follow the 302 of GET /documents/[id] to a
// presigned URL on another origin; this route answers the same documents.get() as JSON.
export const GET = createPoliPageRouteHandler<{ id: string }>(async ({ client, params }) => {
  const descriptor = await client.documents.get(params.id)
  return Response.json(descriptor)
})
