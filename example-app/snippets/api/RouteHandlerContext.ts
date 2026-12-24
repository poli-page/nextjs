import type { PoliPage } from '@poli-page/nextjs'

export interface RouteHandlerContext<TParams> {
  req: Request
  params: TParams
  client: PoliPage
}
