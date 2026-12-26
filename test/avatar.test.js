import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BOT_FIGURES } from '../sh.kettu/ui/bot-figures.js'
import { botAvatar } from '../sh.kettu/ui/bot-avatar.js'
import { chase } from '../sh.kettu/ui/turn-dots.js'

const css = readFileSync('sh.kettu/ui/bot-avatar.css', 'utf8')
const rabbit = {name:'Ada', avatar:{kind:'preset',preset:'rabbit',palette:'indigo'}}
function classes(tree, found = new Set()) {
  if (!tree?.attrs) return found
  for (const value of (tree.attrs.class || '').split(' ')) found.add(value)
  for (const child of tree.children) classes(child,found)
  return found
}

test('all 12 animals render the layers targeted by the animation sheet in all five states', () => {
  const animals = 'whale fox elephant penguin rabbit bear owl lion turtle snail bat lamb'.split(' ')
  assert.deepEqual(Object.keys(BOT_FIGURES).sort(), animals.sort())
  for (const preset of animals) {
    const bot = {avatar:{...rabbit.avatar,preset}}
    for (const state of ['idle','working','needs','paused','done']) {
      const tree = botAvatar(bot,32,state)
      const names = classes(tree)
      const prefix = ".kbf[data-fig='" + preset + "'][data-state='" + state + "']"
      const lines = css.split('\n').filter(line => line.startsWith(prefix))
      assert.ok(lines.length, prefix)
      for (const line of lines) {
        for (const [,name] of line.matchAll(/\.(kbf[-\w]+)/g)) assert.ok(names.has(name),line)
      }
      for (const name of names) {
        if (name.startsWith('kbf-')) assert.ok(css.includes('.' + name),preset + ' ' + name)
      }
      assert.equal(names.has('kbf-mark'),state !== 'idle')
    }
  }
  for (const [,name] of css.matchAll(/animation:\s*(kbf-[\w-]+)/g)) assert.ok(css.includes('@keyframes '+name))
  assert.match(css, /prefers-reduced-motion:\s*reduce[^}]*animation: none[^}]*transition: none/)
  assert.match(css, /data-page-hidden[^}]*animation-play-state: paused/)
})

test('palette, monogram and unavailable image fallback match the tile contract', () => {
  const palettes = Array.from(css.matchAll(/\[data-palette="(\w+)"\]/g), m => m[1])
  assert.deepEqual(palettes.sort(), 'fox slate sage indigo amber rose cyan plum'.split(' ').sort())
  const tile = botAvatar({avatar:{kind:'monogram',text:'AB',palette:'sage'}})
  assert.equal(tile.attrs['data-palette'],'sage')
  assert.deepEqual(tile.children[0].children,['AB'])
  for (const avatar of [null,undefined,{kind:'pack'},{kind:'image'}]) {
    const fallback = botAvatar({name:' dana', avatar})
    assert.equal(fallback.attrs['data-palette'],'slate')
    assert.deepEqual(fallback.children[0].children,['D'])
  }
})

test('tiles share drawings across redraws and change geometry and motion at size thresholds', () => {
  const figure = size => botAvatar(rabbit,size,'needs').children[0]
  for (const size of [18,24,26,28,30,32]) {
    assert.equal(figure(size).attrs['data-quiet'],size < 32)
    assert.equal(classes(figure(size)).has('kbf-mark--needs'), size >= 28)
  }
  assert.equal(figure(32).children[1],botAvatar(rabbit).children[0].children[1])
  assert.notEqual(figure(24).children[1],figure(26).children[1])
  assert.ok(botAvatar({...rabbit,state:'offline'}).children[0].attrs['data-quiet'])
})

test('chase matches Kettu 0.1.108 sampleDotOpacities snapshots in row-major order', () => {
  assert.deepEqual(chase(0), [1,.22,.22,.76,null,.22,.51,.27,.22])
  assert.deepEqual(chase(60), [.88,.22,.22,.63,null,.22,.39,.22,.22])
  assert.deepEqual(chase(240), [.51,.76,1,.27,null,.22,.22,.22,.22])
  assert.deepEqual(chase(775), [.22,.22,.22,.22,null,.22,.89,.64,.4])
  assert.deepEqual(chase(960),chase(0))
})
