import assert from 'node:assert/strict'
import test from 'node:test'
import { loadPlugin } from '@kettuai/plugin-api/testing'

const bots = [
  { id: 'a', handle: 'ada', name: 'Ada', description: 'database', mainSessionId: 'ada-chat' },
  { id: 'b', handle: 'ben', name: 'Ben', description: 'frontend' },
  { id: 'c', handle: 'cy', name: 'Cy', description: 'testing' }
]

function world(options = {}) {
  const state = { bots, hosts: [], status: 'running', reply: '', handoffs: [] }
  const plugin = loadPlugin('.', {
    openPages: 1,
    now: new Date(2026, 11, 25, 9, 5).getTime(),
    remoteHosts: () => state.hosts,
    toolsCall({ name, input }) {
      if (name === 'list_bots') return { text: '', data: { bots: state.bots } }
      if (name === 'handoff_to_bot') {
        state.handoffs.push(input)
        if (state.refusal) return { failed: true, text: state.refusal }
        return { text: '', data: { requestId: 'job-' + state.handoffs.length } }
      }
      if (name === 'read_bot_work') {
        const request = { id: input.requestId, botId: input.botId, status: state.status }
        return { text: '', data: { request, reply: state.reply } }
      }
      throw Error('Unexpected tool ' + name)
    },
    ...options
  })
  const last = () => plugin.posted.at(-1).message
  async function ui(type, fields = {}) {
    await plugin.emit('ui.message', {
      view: 'room', frame: 'one', params: {}, locale: 'en',
      message: { type, room: 'home', ...fields }
    })
    return last()
  }
  async function invite(count = 2) {
    const { bots } = await ui('open')
    for (const bot of bots.slice(0, count)) {
      assert.equal((await ui('invite', { key: bot.key })).done, 'invite')
    }
    return last()
  }
  const send = (text, client = 'first') => ui('send', { text, client })
  const wake = () => plugin.emit('background.wake', { name: 'default', missed: 0, due: plugin.clock.now })
  return { plugin, state, last, ui, invite, send, wake }
}

test('opening the default room reads Bots without writing storage', async () => {
  const { ui, plugin } = world()
  const page = await ui('open')
  assert.equal(page.room.id, 'home')
  assert.deepEqual(page.bots.map(b => b.handle), ['ada', 'ben', 'cy'])
  assert.equal(plugin.storage.size, 0)
})

test('mentions retain order, timers and queue progress, including failed turns', async () => {
  const { plugin, state, invite, ui, send, wake, last } = world()
  const initial = await invite(3)
  assert.equal(initial.groups[0].last, null)
  assert.equal(initial.room.people[0].state, 'ok')
  assert.equal(initial.room.people[0].host, 'local')
  assert.equal((await ui('memory', { text: 'project' })).room.memoryAt, plugin.clock.now)
  const { round } = await send('@ben @ada @cy hi')
  assert.ok(round.token)
  assert.deepEqual(round.route, { mode: 'mention', tags: ['ben','ada','cy'] })
  assert.deepEqual(round.current, { tag: 'ben', state: 'working', since: plugin.clock.now })
  assert.ok(plugin.posted.some(p => p.message.round?.current?.state === 'sending'))
  assert.deepEqual(round.queue, ['ada','cy'])
  const queued = await send('@ben again', 'second')
  assert.equal(queued.round.waiting, 1)
  assert.deepEqual(queued.room.pending, [queued.room.log.at(-1).id])
  for (const [status, expected] of [['waiting_user','needs'], ['waiting_host','host'], ['queued','queued']]) {
    state.status = status
    await wake()
    assert.equal(last().round.current.state, expected)
    assert.equal(last().groups[0].current, 'ben')
    assert.equal(last().groups[0].needs, expected === 'needs')
  }
  state.status = 'delivered'
  state.reply = 'ready'
  await wake()
  assert.deepEqual(last().round.done, ['ben'])
  await wake()
  state.status = 'failed'
  await wake()
  assert.deepEqual(last().round.failed, ['ada'])
  assert.deepEqual(last().round.queue, ['cy'])
  assert.deepEqual(last().groups[0].last, { tag:'ben', kind:'bot', text:'ready', at:plugin.clock.now })
  assert.deepEqual(state.handoffs.map(h => h.bot), ['b','a'])
  assert.doesNotMatch(state.handoffs[1].contextSummary, /again|加入群聊/)
})

test('same client is acknowledged even with a full queue and after reload', async () => {
  const { invite, send, plugin, state } = world()
  await invite()
  await send('@所有人 hi')
  for (let i = 0; i < 8; i++) await send('@ada next', 'next' + i)
  assert.equal((await send('more','extra')).error.code, 'queue_full')
  const again = await send('@所有人 hi')
  assert.equal(again.accepted, 'first')
  assert.equal(again.error, undefined)
  assert.deepEqual(again.round.route, { mode:'all', tags:['ada','ben'] })
  assert.equal(again.room.log.filter(x => x.client === 'first').length, 1)
  assert.equal(state.handoffs.length, 1)
  const restart = world({ storage:Object.fromEntries(plugin.storage) })
  assert.equal((await restart.send('@ada next','next2')).accepted, 'next2')
  assert.equal(restart.state.handoffs.length, 0)
})

for (const mode of ['model','keyword','no_match']) {
  test('automatic routing and context: ' + mode, async () => {
    const { invite, send, last, plugin, state } = world({
      modelsAsk() {
        if (mode === 'model') return { text:'{"tags":["ben"]}', json:{tags:['ben']} }
        throw Error('model unavailable')
      }
    })
    await invite()
    const question = mode === 'no_match' ? 'weather' : 'database'
    await send(question)
    const picking = plugin.posted.find(p => p.message.round?.selecting).message.round
    assert.equal(picking.current, null)
    assert.deepEqual(picking.route.tags, [])
    await plugin.advance(100)
    const { room, round } = last()
    assert.equal(plugin.questions.length, 1)
    assert.equal(room.log.at(-1).kind, 'system')
    if (mode === 'no_match') {
      assert.equal(room.log.at(-1).e, 'no_match')
      assert.equal(round, null)
      assert.equal(state.handoffs.length, 0)
      return
    }
    const expected = mode === 'model' ? 'ben' : 'ada'
    assert.deepEqual(round.route, {mode, tags:[expected]})
    assert.equal(round.current.tag, expected)
    assert.equal(room.log.at(-1).e, 'picked')
    assert.deepEqual(room.log.at(-1).a, {mode, tags:[expected]})
    assert.deepEqual(JSON.parse(state.handoffs[0].contextSummary).map(row => row[2]), [question])
    assert.equal(state.handoffs[0].mode, 'read-only')
  })
}

test('the 80-second selection deadline records a timeout and the role match', async () => {
  const w = world({ modelsAsk: () => new Promise(() => {}) })
  await w.invite()
  await w.send('database')
  w.plugin.clock.now += 81000
  await w.wake()
  assert.deepEqual(w.last().room.log.slice(-2).map(m => m.e), ['route_timeout','picked'])
  assert.deepEqual(w.last().round.route, { mode:'keyword', tags:['ada'] })
})

test('answers and follow-ups reference the right member, including declined requests', async () => {
  const w = world()
  await w.invite()
  await w.send('@ada hi')
  w.state.status = 'delivered'
  for (const reply of ['checking\n@ben what color?', 'blue\n@ada are you sure?', 'finished']) {
    if (!w.last().round.current) await w.wake()
    w.state.reply = reply
    await w.wake()
  }
  assert.deepEqual(w.state.handoffs.map(h => h.bot), ['a','b','a'])
  const log = w.last().room.log
  assert.deepEqual(log.filter(m => m.kind === 'bot').map(m => m.re),
    [undefined, {kind:'ask',tag:'ada'}, {kind:'back',tag:'ben'}])
  assert.equal(log.at(-2).e, 'not_forwarded')
  assert.equal(w.last().round, null)
})

test('stop, removal and revoked group_help each log the actual cause', async () => {
  const w = world()
  const [ada, ben] = (await w.invite()).room.people
  const {round} = await w.send('@all hi')
  assert.equal(round.route.mode, 'all')
  assert.equal((await w.ui('stop', {token:round.token})).room.log.at(-1).e, 'stopped')
  await w.ui('authorize', {key:ada.key, on:true})
  const post = () => w.plugin.tool('group_help', {
    op:'post', host:'local', group:'home', to:'ben', text:'help?'
  }, {session:'ada-chat'})
  assert.equal(JSON.parse(await post()).status, 'queued')
  const off = await w.ui('authorize', {key:ada.key, on:false})
  assert.equal(off.room.log.at(-1).e, 'help_disabled')
  await w.send('@ben now', 'second')
  const removed = await w.ui('remove', {key:ben.key})
  assert.deepEqual(removed.room.log.slice(-2).map(m => m.e), ['members_changed','removed'])
  assert.deepEqual(removed.room.log.at(-1).a, {tag:'ben'})
  assert.equal(removed.round, null)
})

test('old storage resumes without re-submitting or rewriting legacy events', async () => {
  const room = {
    id:'home', title:'Alpha', people:[{key:'["local","a"]', host:'local', label:'本机', tag:'ada', id:'a', name:'Ada'}],
    memory:'memo', note:'等待回复', seq:2, pending:[],
    log:[{kind:'system', id:1, text:'老通知', who:'群通知', tag:'', at:1},
      {kind:'owner', id:2, text:'question', who:'我', tag:'', at:2}],
    active:{token:'legacy', seq:2, question:'question', phase:'waiting', since:new Date(2026,11,25,9,4).getTime(),
      route:'智能选择 · @ada', job:{tag:'ada', request:'job-1', depth:0}, sent:1, limit:8, queue:[]}
  }
  const storage = { 'groups-v3':{rooms:['home'], selected:'home', shared:[], jobs:[]}, 'groups-v3-home':room }
  const w = world({storage})
  const page = await w.ui('open')
  assert.equal(page.room.memoryAt, null)
  assert.equal(page.room.memory, 'memo')
  assert.deepEqual(page.round.route, {mode:'model', tags:['ada']})
  assert.equal(page.round.current.state, 'working')
  w.state.status = 'delivered'
  w.state.reply = 'after restart'
  await w.wake()
  assert.equal(w.last().room.log[0].text, '老通知')
  assert.equal(w.last().room.log.at(-1).text, 'after restart')
  assert.equal(w.last().round, null)
  assert.equal(w.state.handoffs.length, 0)
})

test('roster failures are unknown, distinct from a confirmed missing Bot', async () => {
  const w = world()
  await w.invite(1)
  w.state.bots = null
  const failed = await w.ui('open')
  assert.deepEqual(failed.warning, {code:'bots_unavailable', a:{}})
  assert.equal(failed.room.people[0].state, 'unknown')
  w.state.bots = []
  assert.equal((await w.ui('open')).room.people[0].state, 'gone')
})

test('remote state requires a matching list, and wire format stays v3', async () => {
  const w = world()
  w.state.hosts = [{id:'peer', name:'Laptop', platform:'linux', online:true}]
  async function cards(bots) {
    const { channel, payload } = w.plugin.remoteSent.at(-1)
    assert.equal(channel, 'botgroups-v3')
    assert.equal(payload.op, 'list')
    await w.plugin.emit('remote.message', {channel, fromHostId:'peer', payload:{op:'cards', key:payload.key, bots}})
  }
  await w.ui('scan')
  await cards([bots[0]])
  const key = w.last().bots.find(b => b.host === 'peer').key
  assert.equal((await w.ui('invite', {key})).room.people[0].state, 'ok')
  assert.equal((await w.ui('scan')).room.people[0].state, 'unknown')
  await cards([])
  assert.equal(w.last().room.people[0].state, 'gone')
  w.state.hosts[0].online = false
  assert.equal((await w.ui('open')).room.people[0].state, 'offline')
})

test('send rejection identifies the client, and uncoded tool failures keep their text', async () => {
  const w = world()
  assert.deepEqual((await w.send('hi')).error, {code:'no_members', a:{}, client:'first'})
  await w.invite()
  assert.deepEqual((await w.send('@nobody')).error, {code:'unknown_tag', a:{tag:'nobody'}, client:'first'})
  w.state.refusal = 'Settings › Bots › allowAgentHandoff is off'
  const failure = (await w.send('@ada hello')).room.log.at(-1)
  assert.equal(failure.e, 'unfinished')
  assert.deepEqual(failure.a, {tag:'ada', reason:'raw', detail:w.state.refusal})
})
