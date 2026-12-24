import type { PoliPage, RouteHandlerContext } from '@poli-page/nextjs'

export interface RouteHandlerOptions<TParams = Record<string, string>> {
  client?: PoliPage
  onError?: (err: unknown, ctx: RouteHandlerContext<TParams>) => Response | void
  handleErrors?: boolean
}
