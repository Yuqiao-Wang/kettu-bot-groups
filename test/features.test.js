import assert from 'node:assert/strict'
import test from 'node:test'
import { world, restart, pair } from '../testing/world.js'

const view = (w,view,params={group:'home'},locale='en') =>
  w.plugin.hook('view.data',{view,params,locale})

test('clear requires confirmation, retains members and notes and ignores late work', async () => {
  const w = world()
  await w.invite()
  await w.ui('memory',{text:'keep'})
  await w.send('@ada q')
  await w.send('@ben later','two')
  assert.equal((await w.ui('clear')).error.code, 'confirm_required')
  const cleared = await w.ui('clear',{confirmed:true})
  assert.equal(cleared.round, null)
  assert.deepEqual(cleared.room.log, [])
  assert.deepEqual(cleared.room.pending, [])
  assert.equal(cleared.room.memory,'keep')
  assert.equal(cleared.room.people.length,2)
  await w.answer('late')
  await w.send('@ada q')
  assert.deepEqual(w.room().log,[])
  assert.equal(w.state.handoffs.length,1)
})

test('delete requires confirmation and removes only the selected group and its storage', async () => {
  const w = world()
  const confirmed = {confirmed:true}
  assert.equal((await w.ui('delete',confirmed)).error.code,'last_group')
  await w.invite()
  const {room} = await w.ui('create',{title:'Temporary'})
  assert.equal((await w.ui('delete')).error.code,'confirm_required')
  assert.equal((await w.ui('delete',confirmed)).room.id,'home')
  assert.equal(w.plugin.storage.has('groups-v3-' + room.id),false)
  assert.deepEqual(w.plugin.storage.get('groups-v3').rooms,['home'])
  assert.equal((await restart(w).ui('open')).room.people.length,2)
})

test('unread counts include only Bot posts, survive reload and respect visible sequence', async () => {
  const w = world()
  await w.invite()
  const first = await w.send('@all q')
  assert.equal(w.plugin.badges.size,0)
  await w.answer('one')
  const seq = w.room().seq
  await w.wake()
  await w.answer('two')
  assert.equal(w.last().groups[0].unread,2)
  assert.equal(w.plugin.badges.get('room'),2)
  const next = restart(w)
  await next.wake()
  assert.equal(next.plugin.badges.get('room'),2)
  await next.ui('seen',{seq})
  await next.ui('seen',{seq:first.room.seq})
  assert.equal(next.plugin.badges.get('room'),1)
  assert.match((await view(next,'groups')).rows[0].badges[0].text,/1 unread/)
  await view(next,'history')
  assert.equal(next.plugin.badges.size,0)
  assert.equal(next.last().groups[0].unread,0)
})

test('legacy messages start read, opening another group leaves its unread neighbor intact',async () => {
  const w = world()
  await w.invite()
  await w.send('@ada hello')
  await w.answer('ok')
  delete w.room().seen
  const next = restart(w)
  assert.equal((await next.ui('open')).groups[0].unread,0)
  await next.send('@ada hello','again')
  const {room} = await next.ui('create',{title:'Other'})
  await next.answer('reply')
  await view(next,'history',{group:room.id})
  assert.equal(next.plugin.badges.get('room'),1)
  await next.ui('pick',{id:'home'})
  await next.ui('seen',{seq:next.room().seq})
  assert.equal(next.plugin.badges.size,0)
})
