import { createPoliPageRouteHandler } from '@poli-page/nextjs'

export const GET = createPoliPageRouteHandler<{ id: string }>(async ({ client, params }) =>
  Response.json(await client.documents.proof(params.id)),
)
