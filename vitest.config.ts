import { defineConfig } from 'vitest/config'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Load .env before any project's workers fork so process.env mutations
// reach Node and Edge runtimes alike. Real shell exports still win.
const here = dirname(fileURLToPath(import.meta.url))
for (const path of [resolve(here, '../.env'), resolve(here, './.env')]) {
  if (!existsSync(path)) continue
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue
    const idx = trimmed.indexOf('=')
    const key = trimmed.slice(0, idx).trim()
    const value = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '')
    if (process.env[key] === undefined) process.env[key] = value
  }
}

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text-summary', 'lcov'],
    },
    projects: [
      {
        // Why: tests/unit/example-app-demo.test.ts mocks modules the example app's routes import by
        // bare name. The routes resolve them through example-app/node_modules, the test through the
        // root's, so a mock would miss the route's copy. Aliasing both names to one file makes the
        // test and the routes share a module id, with or without `npm ci` in example-app.
        resolve: {
          alias: [
            { find: /^@poli-page\/nextjs$/, replacement: resolve(here, 'src/index.ts') },
            {
              find: /^@poli-page\/sdk\/node$/,
              replacement: resolve(here, 'node_modules/@poli-page/sdk/dist/node.js'),
            },
          ],
        },
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
          setupFiles: ['./tests/setup.ts'],
        },
      },
      {
        test: {
          // The API contract's impl cases, against the built example app (tests/contract).
          name: 'contract',
          include: ['tests/contract/**/*.test.ts'],
          environment: 'node',
          setupFiles: ['./tests/setup.ts'],
        },
      },
      {
        test: {
          name: 'integration-node',
          include: ['tests/integration/**/*.node.test.ts'],
          environment: 'node',
          setupFiles: ['./tests/setup.ts'],
        },
      },
      {
        test: {
          name: 'integration-edge',
          include: ['tests/integration/**/*.edge.test.ts'],
          environment: 'edge-runtime',
        },
      },
    ],
  },
})
