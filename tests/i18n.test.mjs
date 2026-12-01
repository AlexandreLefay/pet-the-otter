import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseSync } from 'vite'
import { game } from './load.mjs'

const src = fileURLToPath(new URL('../src', import.meta.url))
// les outils de l'administrateur restent en français ; le bouton de langue dit l'autre langue
const FRENCH_ONLY = /AdminPanel|DebugMenu|game[\\/]admin\.ts|LangToggle|i18n/

/** Tous les textes du code : ceux passés à tr(), et ceux qui ont l'air français sans y passer. */
const keys = new Map(), stray = []
for (const name of fs.readdirSync(src, { recursive: true }).map(String)) {
  if (!/\.tsx?$/.test(name) || FRENCH_ONLY.test(name)) continue
  const text = fs.readFileSync(path.join(src, name), 'utf8')
  const visit = (node, parent) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(n => visit(n, parent)); return }
    if (node.type === 'ImportDeclaration') return
    if (node.type === 'CallExpression' && node.callee?.name === 'tr') {
      const [first, ...rest] = node.arguments
      assert.equal(typeof first?.value, 'string', `${name} : tr() veut un texte écrit en toutes lettres`)
      keys.set(first.value, name)
      rest.forEach(n => visit(n, node))
      return
    }
    const isCall = parent?.type === 'MemberExpression' || text.slice(parent?.callee?.start ?? 0, parent?.callee?.end ?? 0).startsWith('console')
    const value = node.type === 'Literal' && typeof node.value === 'string' ? node.value
      : node.type === 'JSXText' ? node.value
      : node.type === 'TemplateLiteral' ? node.quasis.map(q => q.value.cooked).join(' ') : null
    if (value !== null && value.trim() !== '»' && !isCall && !/void |float |vec[234]/.test(value) && (/[À-ÖØ-öø-ÿœ’«»]/.test(value) || (node.type === 'JSXText' && /[a-z]{3}/.test(value)))) stray.push(`${name} : ${value.trim().slice(0, 60)}`)
    for (const k of Object.keys(node)) if (k !== 'type' && k !== 'start' && k !== 'end') visit(node[k], node)
  }
  visit(parseSync(path.join(src, name), text).program, null)
}

let g, EN
before(async () => {
  g = await game();
  ({ EN } = await g.load('/src/i18n/en.ts'))
})
after(() => g.close())

test('aucun texte n’a échappé à la traduction', () => assert.deepEqual(stray, []))
test('chaque texte a sa version anglaise', () => {
  assert.ok(keys.size > 900, `${keys.size} textes trouvés`)
  assert.deepEqual([...keys].filter(([k]) => !EN[k]).map(([k, f]) => `${f} : ${k}`), [])
})
test('aucune traduction orpheline', () => assert.deepEqual(Object.keys(EN).filter(k => !keys.has(k)), []))
test('les valeurs {0}, {1}… existent dans le texte français', () => {
  for (const [fr, en] of Object.entries(EN)) {
    const known = new Set(fr.match(/\{\d\}/g))
    for (const v of en.match(/\{\d\}/g) ?? []) assert.ok(known.has(v), `${fr} → ${en}`)
  }
})
test('plus un mot de français dans l’anglais', () => {
  for (const en of Object.values(EN)) assert.ok(!/[«»çœêèàùî]/.test(en), en)
})
