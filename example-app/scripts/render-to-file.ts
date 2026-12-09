import { createPoliPageClient } from '@poli-page/nextjs'
import { renderToFile } from '@poli-page/sdk/node'

const client = createPoliPageClient()
const outPath = 'output/welcome.pdf'

await renderToFile(
  client,
  {
    project: 'getting-started',
    template: 'welcome',
    data: { name: 'renderToFile demo' },
  },
  outPath,
)
console.log(`Wrote ${outPath}`)
