import type { ThumbnailOptions } from '@poli-page/sdk'

export const DEFAULT_PROJECT = 'getting-started'
export const DEFAULT_TEMPLATE = 'welcome'
export const DEFAULT_NAME = 'SDK Demo'

export const THUMBNAIL_WIDTH_MIN = 64
export const THUMBNAIL_WIDTH_MAX = 1200
export const THUMBNAIL_FORMATS = ['png', 'jpeg', 'webp'] as const

export interface DemoRenderInput {
  project: string
  template: string
  data: { name: string }
}

// Why: an absent or empty parameter keeps the default, so a demo form that
// leaves a field blank behaves like a call without parameters.
function param(params: URLSearchParams, key: string, fallback: string): string {
  const value = params.get(key)
  return value === null || value === '' ? fallback : value
}

/**
 * The SDK input of the render routes: `?project=`, `?template=` and `?name=` over the defaults.
 *
 * Why: the caller picks the project and template only so the demo page can try other inputs. The
 * routes render with the server's API key and have no access control, so a real route must not
 * forward a caller-chosen `project` or `template`: fix them in code or check them against an allow-list.
 */
export function demoRenderInput(req: Request): DemoRenderInput {
  const params = new URL(req.url).searchParams
  return {
    project: param(params, 'project', DEFAULT_PROJECT),
    template: param(params, 'template', DEFAULT_TEMPLATE),
    data: { name: param(params, 'name', DEFAULT_NAME) },
  }
}

export type ThumbnailParse =
  | { ok: true; options: ThumbnailOptions }
  | { ok: false; message: string }

/**
 * The thumbnail options from `?width=` (64 to 1200) and `?format=` (png, jpeg, webp). An absent one
 * is left out, so the API's default applies.
 */
export function parseThumbnailOptions(req: Request): ThumbnailParse {
  const params = new URL(req.url).searchParams
  const rawWidth = params.get('width')
  const options: ThumbnailOptions = {}
  if (rawWidth !== null && rawWidth !== '') {
    const width = Number(rawWidth)
    if (!Number.isInteger(width)) return { ok: false, message: 'width must be an integer' }
    if (width < THUMBNAIL_WIDTH_MIN || width > THUMBNAIL_WIDTH_MAX) {
      return {
        ok: false,
        message: `width must be an integer from ${THUMBNAIL_WIDTH_MIN} to ${THUMBNAIL_WIDTH_MAX}`,
      }
    }
    options.width = width
  }
  const rawFormat = params.get('format')
  if (rawFormat !== null && rawFormat !== '') {
    const format = THUMBNAIL_FORMATS.find((f) => f === rawFormat)
    if (format === undefined) {
      return { ok: false, message: `format must be one of ${THUMBNAIL_FORMATS.join(', ')}` }
    }
    options.format = format
  }
  return { ok: true, options }
}
