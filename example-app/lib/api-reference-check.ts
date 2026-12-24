// Types only: the build fails when a declaration of snippets/api/, which the docs site's API page
// shows, differs from the package's.
import type * as pkg from '@poli-page/nextjs'
import type { createPoliPageClient } from '../snippets/api/createPoliPageClient'
import type { createPoliPageRouteHandler } from '../snippets/api/createPoliPageRouteHandler'
import type * as redirect from '../snippets/api/documentRedirectResponse'
import type * as pdf from '../snippets/api/pdfResponse'
import type { PoliPageClientOptions } from '../snippets/api/PoliPageClientOptions'
import type * as preview from '../snippets/api/previewResponse'
import type { RouteHandlerContext } from '../snippets/api/RouteHandlerContext'
import type { RouteHandlerOptions } from '../snippets/api/RouteHandlerOptions'
import type { RouteHandlerResult } from '../snippets/api/RouteHandlerResult'
import type * as sdk from '../snippets/api/sdk-types'

type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Holds<T extends true> = T

export type ApiReferenceChecks = [
  Holds<Same<typeof createPoliPageClient, typeof pkg.createPoliPageClient>>,
  Holds<Same<PoliPageClientOptions, pkg.PoliPageClientOptions>>,
  Holds<Same<typeof createPoliPageRouteHandler, typeof pkg.createPoliPageRouteHandler>>,
  Holds<Same<RouteHandlerContext<string>, pkg.RouteHandlerContext<string>>>,
  Holds<Same<RouteHandlerResult, pkg.RouteHandlerResult>>,
  Holds<Same<RouteHandlerOptions, pkg.RouteHandlerOptions>>,
  Holds<Same<typeof pdf.pdfResponse, typeof pkg.pdfResponse>>,
  Holds<Same<pdf.PdfResponseOptions, pkg.PdfResponseOptions>>,
  Holds<Same<typeof preview.previewResponse, typeof pkg.previewResponse>>,
  Holds<Same<preview.PreviewResponseOptions, pkg.PreviewResponseOptions>>,
  Holds<Same<typeof redirect.documentRedirectResponse, typeof pkg.documentRedirectResponse>>,
  Holds<Same<redirect.DocumentRedirectOptions, pkg.DocumentRedirectOptions>>,
  Holds<Same<sdk.PoliPage, pkg.PoliPage>>,
  Holds<Same<sdk.PoliPageError, pkg.PoliPageError>>,
  Holds<Same<sdk.PoliPageOptions, pkg.PoliPageOptions>>,
  Holds<Same<sdk.RenderInput, pkg.RenderInput>>,
  Holds<Same<sdk.RetryEvent, pkg.RetryEvent>>,
]
