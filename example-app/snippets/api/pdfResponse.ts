export declare function pdfResponse(
  body: Uint8Array | ArrayBuffer | ReadableStream<Uint8Array>,
  options?: PdfResponseOptions,
): Response

export interface PdfResponseOptions {
  filename?: string
  inline?: boolean
  cacheControl?: string
}
