import { createPoliPageClient, previewResponse } from '@poli-page/nextjs'

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await ctx.params
  const client = createPoliPageClient()
  const result = await client.documents.preview(id)
  return previewResponse(result.html)
}
