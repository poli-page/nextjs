import type {
  RouteHandlerContext,
  RouteHandlerOptions,
  RouteHandlerResult,
} from '@poli-page/nextjs'

export declare function createPoliPageRouteHandler<TParams = Record<string, string>>(
  handler: (ctx: RouteHandlerContext<TParams>) => Promise<RouteHandlerResult>,
  options?: RouteHandlerOptions<TParams>,
): (req: Request, ctx: { params: Promise<TParams> }) => Promise<Response>
