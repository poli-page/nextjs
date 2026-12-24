import { describe, it, expect } from 'vitest'
import { readRepoFile as read } from './repo-files.js'

// sdk.pin names the commit of poli-page/sdk-node that the package and the example app install.
const pin = (): string => read('sdk.pin').trim()

describe('sdk.pin', () => {
  it('holds one full commit SHA', () => {
    expect(pin()).toMatch(/^[0-9a-f]{40}$/)
  })

  it.each(['package.json', 'example-app/package.json'])('%s requires that commit', (path) => {
    const manifest = JSON.parse(read(path)) as { dependencies: Record<string, string> }
    expect(manifest.dependencies['@poli-page/sdk']).toBe(`github:poli-page/sdk-node#${pin()}`)
  })

  it.each(['package-lock.json', 'example-app/package-lock.json'])('%s locks that commit', (path) => {
    const lock = JSON.parse(read(path)) as { packages: Record<string, { resolved?: string }> }
    expect(lock.packages['node_modules/@poli-page/sdk']?.resolved).toMatch(new RegExp(`#${pin()}$`))
  })
})
