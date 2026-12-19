import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (rel) => readFileSync(join(root, rel), 'utf8')
const pages = [
  { file: 'website/index.html', lang: 'zh-CN', alternate: 'en/' },
  { file: 'website/en/index.html', lang: 'en', alternate: '../' },
]
const paths = []
for (const { file, lang, alternate } of pages) {
  const html = read(file)
  assert.ok(html.includes(`<html lang="${lang}">`), file)
  assert.ok(html.includes(`href="${alternate}"`), file)
  assert.ok(html.includes('npm install @chaeco/htils@0.1.0'), file)
  assert.ok(!/(?:<script|stylesheet)[^>]*(?:src|href)="https?:/i.test(html), file)
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])
  assert.equal(ids.length, new Set(ids).size, `Duplicate id in ${file}`)
  for (const [, target] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (target.startsWith('https://')) continue
    if (target.startsWith('#')) {
      assert.ok(ids.includes(target.slice(1)), `Broken anchor: ${file} ${target}`)
    } else {
      const absolute = resolve(root, dirname(file), target)
      const asset = target.endsWith('/') ? join(absolute, 'index.html') : absolute
      assert.ok(statSync(asset).isFile(), `Missing local file: ${asset}`)
    }
  }
  for (const [, panel] of html.matchAll(/aria-controls="(tab-[^"]+)"/g)) assert.ok(ids.includes(panel), file)
  paths.push(ids)
}
assert.deepEqual(paths[0], paths[1], 'Localized pages must share working anchors and example panels')
const source = read('src/index.ts')
const exportsBody = /export\s*\{([^}]+)\}/.exec(source)?.[1]
assert.ok(exportsBody, 'Public export block missing')
const exports = exportsBody.split(',').map((value) => value.trim().split(' as ').at(-1)).filter(Boolean)
for (const file of ['README.md', 'README.en.md', ...pages.map(({ file }) => file)]) {
  const body = read(file)
  for (const name of exports) {
    assert.ok(body.includes(file.endsWith('.md') ? '`' + name + '`' : '<code>' + name + '</code>'),
      `Public export ${name} is undocumented in ${file}`)
  }
}
console.log('Verified localized routes, anchors, panels and public module coverage')
