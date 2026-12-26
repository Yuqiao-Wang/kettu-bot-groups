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
