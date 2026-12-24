import { createPoliPageRouteHandler } from '@poli-page/nextjs'

export const GET = createPoliPageRouteHandler(
  ({ client }) =>
    client.render.pdf({
      project: 'getting-started',
      template: 'welcome',
      data: { name: 'Ada' },
    }),
  { handleErrors: false },
)
