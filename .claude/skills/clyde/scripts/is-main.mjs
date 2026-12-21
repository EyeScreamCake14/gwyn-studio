import { existsSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Node resolves the repository's skill symlink on import but can leave it in argv.
// Older Node 22 releases predate import.meta.main.
export function isMain(meta) {
  if (typeof meta.main === 'boolean') return meta.main
  const script = process.argv[1]
  return !!script && existsSync(script) && realpathSync(script) === fileURLToPath(meta.url)
}
