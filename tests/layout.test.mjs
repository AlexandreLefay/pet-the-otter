import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { game } from './load.mjs'

let g, layout
before(async () => {
  g = await game()
  layout = await g.load('/src/scene/layout.ts')
})
after(() => g.close())

test('rien ne se chevauche sur le plateau (constructions, mare, rivière, ruisseau, rochers)', () => {
  assert.deepEqual(layout.layoutProblems(), [])
})
