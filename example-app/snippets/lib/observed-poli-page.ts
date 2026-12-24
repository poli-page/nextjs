import { createPoliPageClient } from '@poli-page/nextjs'

export const observedPoliPage = createPoliPageClient({
  onRequest: (event) => console.debug(`${event.method} ${event.url} attempt=${event.attempt}`),
  onResponse: (event) =>
    console.info(`${event.status} in ${event.durationMs}ms requestId=${event.requestId ?? '-'}`),
  onRetry: (event) => console.warn(`retry in ${event.delayMs}ms: ${event.reason.code}`),
  onError: (err) => console.error(`${err.code} requestId=${err.requestId ?? '-'}: ${err.message}`),
})
