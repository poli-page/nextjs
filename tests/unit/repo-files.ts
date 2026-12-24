import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** The text of a file, by its path from the repo root. */
export function readRepoFile(path: string): string {
  return readFileSync(resolve(ROOT, path), 'utf8')
}
