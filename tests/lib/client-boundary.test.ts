import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/**
 * A plain function exported from a 'use client' file cannot be called while a page is built on the server: the live
 * Medicine page crashed this way on 11 Dec (formatDay). This test reads every source file and fails if a server file
 * (one without 'use client') imports such a function. Components (Capitalised names) and types are fine.
 */
const root = path.resolve(__dirname, '../../src')
const files: string[] = []
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(name)) files.push(p)
  }
}
walk(root)

const isClient = (src: string) => /^\s*(['"])use client\1/.test(src)
const resolve = (from: string, spec: string): string | null => {
  const base = spec.startsWith('@/') ? path.join(root, spec.slice(2)) : spec.startsWith('.') ? path.resolve(path.dirname(from), spec) : null
  if (!base) return null
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (files.includes(c)) return c
  }
  return null
}

test('server files never call plain functions from client files', () => {
  const problems: string[] = []
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    if (isClient(src)) continue
    for (const m of src.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s+from\s+'([^']+)'/g)) {
      const target = resolve(file, m[2])
      if (!target || !isClient(readFileSync(target, 'utf8'))) continue
      const names = m[1]
        .split(',')
        .map((n) => n.trim())
        .filter((n) => n && !n.startsWith('type '))
        .map((n) => n.split(/\s+as\s+/)[0])
      for (const n of names) if (/^[a-z]/.test(n)) problems.push(`${path.relative(root, file)} imports ${n} from ${m[2]}`)
    }
  }
  expect(problems).toEqual([])
})
