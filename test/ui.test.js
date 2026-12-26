import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { loadPluginFromSource } from '@kettuai/plugin-api/testing'
import { language, messages, t, eventText, title } from '../sh.kettu/ui/i18n.js'
import { markdown, highlights, recipients, atCursor, clock, day, elapsed, turnStates } from '../sh.kettu/ui/text.js'

const source = readFileSync('sh.kettu/main.js', 'utf8')
const manifest = JSON.parse(readFileSync('plugin.json', 'utf8'))
function inspect(expression) {
  const plugin = loadPluginFromSource({manifest, source:source +
    '\nexports.group_help = input => JSON.stringify(' + expression + ')'})
  return async input => JSON.parse(await plugin.tool('group_help', input))
}

test('page translations match placeholders and cover all script codes', async () => {
  const fields = str => (str.match(/\{\w+\}/g) || []).sort()
  for (const [key, pair] of Object.entries(messages)) {
    assert.equal(pair.length, 2, key)
    assert.ok(pair.every(v => v.trim()), key)
    assert.deepEqual(fields(pair[0]), fields(pair[1]), key)
    assert.doesNotMatch(pair[1], /\p{Script=Han}/u, key)
  }
  const keys = await inspect('Object.keys(messages)')({})
  const nativeOnly = new Set(['quota','sent','no_groups','create_hint','read','write','switch_group',
    'invite_hint','first_hint','next','queued','host','live','incomplete'])
  for (const key of keys) if (!nativeOnly.has(key)) assert.ok(messages[key], key)
  const group = {id:'home', title:'我的群聊'}
  language('zh-TW')
  assert.equal(title(group), '我的群聊')
  assert.equal(eventText({e:'picked',a:{mode:'keyword',tags:['ada','ben']}}), '按职责匹配：@ada、@ben')
  language('fr')
  assert.equal(title(group), 'My group')
  assert.equal(eventText({e:'joined',a:{tag:'ada',host:'local',label:'本机'}}), '@ada joined · This computer')
  assert.equal(eventText({e:'unfinished',a:{tag:'ben',reason:'raw',detail:'exact $&'}}), '@ben did not finish: exact $&')
  assert.equal(eventText({text:'老通知'}), '老通知')
  assert.equal(t('me'), 'You')
})

test('recipient decisions match the real script validator, including mention boundaries', async () => {
  const people = [{tag:'ada'}, {tag:'ben'}]
  const validate = inspect('(() => { try { return messageInput({people:input.people,pending:[]},input.text).tags } catch (e) { return e.problem } })()')
  for (const text of ['x@y.com','a+q@ada','foo.@ben','a-@ada','@','＠','@ADA','＠BeN @ada @BEN',
    '试试@ada','@unknown','@no @ALL','＠所有人','@all @ben','@?','hello @','@ada @','x@所有人','@ada_2']) {
    const result = recipients(text, people)
    assert.deepEqual(result.error || result.tags, await validate({text, people}), text)
  }
  assert.equal(atCursor('abc@ada', 7), null)
  assert.deepEqual(atCursor('hi ＠Ad', 6), {start:3,end:6,query:'ad'})
  assert.deepEqual(recipients('@ALL',people), {mode:'all',tags:['ada','ben']})
})

test('Markdown produces safe data for headings, quotes, inline formatting, links, lists and fences', () => {
  const tags = new Set(['ada'])
  const blocks = markdown('# Heading\n\n> one\n> two\n\n**hi** *x* \x60@ada\x60 @ADA\n\n1. first\n   - sub\n2. next\n\n[report](https://ex.test/a) https://ex.test/b\n\x60\x60\x60js\n<img onerror=bad>',tags)
  assert.deepEqual(blocks.map(b => b.type), ['p','blockquote','p','ol','p','pre'])
  assert.equal(blocks[0].children[0].type, 'strong')
  assert.equal(blocks[1].children[0], 'one\ntwo')
  assert.deepEqual(blocks[2].children.filter(v => v.type).map(v => v.type), ['strong','em','code','mark'])
  assert.equal(blocks[3].children[0].children[1].type, 'ul')
  assert.equal(blocks[3].children.length, 2)
  assert.equal(blocks[4].children.join(''), 'report (https://ex.test/a) https://ex.test/b')
  assert.deepEqual(blocks[5].children[0].children, ['<img onerror=bad>'])
  assert.deepEqual(highlights('a@ada, @unknown',tags), ['a@ada, @unknown'])
  assert.deepEqual(markdown('~~~\na\n~~~\nb').map(b => b.type), ['pre','p'])
})

test('local calendar and elapsed time handle midnight and clock skew', () => {
  const now = new Date(2026,0,1,0,3).getTime()
  assert.equal(clock(now),'00:03')
  assert.deepEqual(day(now,now),['today'])
  assert.deepEqual(day(now-300000,now),['yesterday'])
  assert.deepEqual(day(new Date(2025,11,26),now),['date',{month:12,day:26}])
  assert.equal(elapsed(1000,63000),'1:02')
  assert.equal(elapsed(2000,1000),'0:00')
})

test('round members appear once, with current work overriding past and future turns', () => {
  const states = turnStates({route:{tags:['ada','ben']}, done:['ada','ben'], queue:['ada','ben'],
    current:{tag:'ada',state:'working'}, failed:['cy']})
  assert.deepEqual([...states], [['ada','replying'],['ben','inQueue'],['cy','unfinishedState']])
})
