import { it, expect, vi } from 'vitest'
import { existsSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { getSortedRoutes } from 'next/dist/shared/lib/router/utils/sorted-routes.js'
import { readRepoFile as read, ROOT } from './repo-files.js'

/** The docs pages whose code comes from example-app/. */
const DOCS_PAGES = [
  'concepts/client-access',
  'concepts/configuration',
  'concepts/responses',
  'concepts/route-handlers',
  'getting-started/install',
  'getting-started/quick-start',
  'production/errors',
  'production/observability',
  'production/testing',
  'reference/api',
].map((page) => `docs/src/content/docs/${page}.mdx`)

/** GitHub cannot embed a file in README.md, so it links to them. */
const PAGES = ['README.md', ...DOCS_PAGES]

/** Every page of the docs site, so that a page added later cannot have inline code either. */
const SITE_PAGES = readdirSync(join(ROOT, 'docs/src/content/docs'), {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => /\.mdx?$/.test(entry.name))
  .map((entry) => relative(ROOT, join(entry.parentPath, entry.name)))

/** Fences that are not framework code: shell commands, env files and JSON answers. */
const OTHER_LANGUAGES = ['bash', 'json']

/** The example-app files a page embeds (`?raw` import) or links to. */
function referencedFiles(page: string): string[] {
  const reference =
    /(?:'@example-app\/|\]\((?:https:\/\/github\.com\/poli-page\/nextjs\/blob\/main\/)?example-app\/)([^'?#)]+)/g
  return [...read(page).matchAll(reference)].map((match) =>
    join('example-app', decodeURIComponent(match[1] as string)),
  )
}

it.each(['README.md', ...SITE_PAGES])('%s has no inline framework-language fence', (page) => {
  const fences = read(page).matchAll(/^[ \t]*```(.*)\n[\s\S]*?^[ \t]*```[ \t]*$/gm)
  const languages = [...fences].map((match) => (match[1] as string).trim())
  expect(languages.filter((language) => !OTHER_LANGUAGES.includes(language))).toEqual([])
})

it.each(PAGES)('%s takes its code from files that exist in example-app/', (page) => {
  const files = referencedFiles(page)
  expect(files.length).toBeGreaterThan(0)
  expect(files.filter((file) => !existsSync(join(ROOT, file)))).toEqual([])
})

// The docs site is not built by the pull request's CI, so an unshown import would go unseen.
it.each(DOCS_PAGES)('%s shows every file it imports', (page) => {
  const source = read(page)
  const names = [...source.matchAll(/^import (\w+) from '@example-app\//gm)].map((m) => m[1])
  expect(names.length).toBeGreaterThan(0)
  expect(names.filter((name) => !source.includes(`<Code code={${name}} `))).toEqual([])
})

const SNIPPETS = readdirSync(join(ROOT, 'example-app/snippets'), {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => entry.isFile())
  .map((entry) => relative(ROOT, join(entry.parentPath, entry.name)))

it('every file of example-app/snippets/ is embedded or linked by a page', () => {
  const referenced = new Set(PAGES.flatMap(referencedFiles))

  expect(SNIPPETS.length).toBeGreaterThan(0)
  expect(SNIPPETS.filter((file) => !referenced.has(file))).toEqual([])
})

// These files are not routes of the example app, so its build does not see a clash between them.
it('the routes of example-app/snippets/ can live in one Next.js app', () => {
  const routes = SNIPPETS.filter((file) => file.endsWith('/route.ts')).map((file) =>
    file.slice('example-app/snippets/app'.length, -'/route.ts'.length),
  )

  expect(routes.length).toBeGreaterThan(0)
  expect(() => getSortedRoutes(routes)).not.toThrow()
})

// The snippet resolves the SDK from example-app/node_modules when that is installed, and src/ from
// the root's. The handler knows a PoliPageError by its class, so both must get the same one.
vi.mock('../../example-app/node_modules/@poli-page/sdk/dist/index.js', () =>
  vi.importActual('@poli-page/sdk'),
)

// Runs the Testing page's example: its tests register here. A computed path, so that the root
// typecheck, which runs before the package is built, does not follow it.
await import(
  /* @vite-ignore */ resolve(ROOT, 'example-app/snippets/app/invoices/[number]/route.test.ts')
)
