import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const script = readFileSync(resolve(here, '../../example-app/scripts/render-to-file.ts'), 'utf8')

describe('example-app render-to-file script', () => {
  it("imports renderToFile from the SDK's node entry", () => {
    expect(script).toMatch(/import\s*\{[^}]*\brenderToFile\b[^}]*\}\s*from\s*'@poli-page\/sdk\/node'/)
  })

  it('calls renderToFile with output/welcome.pdf', () => {
    expect(script).toMatch(/renderToFile\(/)
    expect(script).toContain("'output/welcome.pdf'")
  })

  it('no longer writes the bytes itself', () => {
    expect(script).not.toContain('writeFileSync')
    expect(script).not.toMatch(/render\.pdf\(/)
  })
})
