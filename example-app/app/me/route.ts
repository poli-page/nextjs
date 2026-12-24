import { createPoliPageRouteHandler } from '@poli-page/nextjs'

// Answers the documented identity fields only, not the whole body of the API's answer.
// Why: a demo route. It tells any caller who the server's API key is (organization, key name and
// preview), so a real app must put it behind its own access control.
export const GET = createPoliPageRouteHandler(async ({ client }) => {
  const { auth, key, org } = await client.auth.whoami()
  return Response.json({ auth, key, org })
})
