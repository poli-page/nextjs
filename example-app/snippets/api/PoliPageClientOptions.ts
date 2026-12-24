import type { PoliPageError, RetryEvent } from '@poli-page/nextjs'
import type { RequestEvent, ResponseEvent } from '@poli-page/sdk'

export interface PoliPageClientOptions {
  apiKey?: string
  baseUrl?: string
  maxRetries?: number
  retryDelay?: number
  timeout?: number
  onRequest?: (e: RequestEvent) => void
  onResponse?: (e: ResponseEvent) => void
  onRetry?: (e: RetryEvent) => void
  onError?: (err: PoliPageError) => void
}
