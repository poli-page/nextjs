'use server'

import { createPoliPageClient } from '@poli-page/nextjs'

export async function storeInvoice(invoiceNumber: string) {
  const client = createPoliPageClient()
  const doc = await client.render.document({
    project: 'billing',
    template: 'invoice',
    data: { invoiceNumber },
  })
  return doc.documentId
}
