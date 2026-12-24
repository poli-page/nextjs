export type RouteHandlerResult =
  | Uint8Array
  | ArrayBuffer
  | ReadableStream<Uint8Array>
  | { kind: 'pdf'; bytes: Uint8Array | ArrayBuffer; filename?: string; inline?: boolean }
  | { kind: 'stream'; stream: ReadableStream<Uint8Array>; filename?: string; inline?: boolean }
  | { kind: 'preview'; html: string }
  | { kind: 'redirect'; url: string; permanent?: boolean }
  | Response
