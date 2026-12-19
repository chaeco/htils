import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const npmCli = process.env.npm_execpath
assert.ok(npmCli, 'Run this check with npm run check:package')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
// Keep the fixture under the repo so runtime dependencies resolve from the locked install.
const tmp = mkdtempSync(resolve('.package-check-'))
try {
  const [pack] = JSON.parse(
    execFileSync(process.execPath, [npmCli, 'pack', '--json', '--ignore-scripts', '--pack-destination', tmp], {
      encoding: 'utf8',
    })
  )
  assert.equal(pack.name, pkg.name)
  assert.equal(pack.version, pkg.version)
  const files = new Set(pack.files.map(({ path }) => path))
  for (const file of ['dist/index.js', 'dist/index.d.ts', 'CHANGELOG.md', 'README.md', 'README.en.md']) {
    assert.ok(files.has(file), `Missing from tarball: ${file}`)
  }
  const installed = join(tmp, 'node_modules', ...pkg.name.split('/'))
  mkdirSync(installed, { recursive: true })
  execFileSync('tar', ['-xzf', join(tmp, pack.filename), '--strip-components=1', '-C', installed])
  const consumer = join(tmp, 'consumer.cjs')
  writeFileSync(consumer, `const assert = require('node:assert/strict')
const { request, scformat } = require('@chaeco/htils')
assert.equal(scformat.snakeToCamel('first_name'), 'firstName')
let calls = 0
globalThis.fetch = async () => { calls++; return new Response(null, { status: 503 }) }
;(async () => {
  assert.equal((await request.fetchWithRetry('https://fixture.invalid', { method: 'POST' })).status, 503)
  assert.equal(calls, 1)
  const esm = await import('@chaeco/htils')
  assert.equal(typeof esm.request.fetchWithRetry, 'function')
})().catch((error) => { console.error(error); process.exitCode = 1 })`)
  execFileSync(process.execPath, [consumer], { stdio: 'inherit' })
  console.log(`Packed public entry verified: ${pack.filename}`)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
