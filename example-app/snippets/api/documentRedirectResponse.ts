export declare function documentRedirectResponse(
  presignedUrl: string,
  options?: DocumentRedirectOptions,
): Response

export interface DocumentRedirectOptions {
  permanent?: boolean
}
