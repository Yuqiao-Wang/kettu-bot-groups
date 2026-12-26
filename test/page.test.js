import { world } from '../testing/world.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { operations } from '../sh.kettu/ui/actions.js'
import { outbox, transcript, cachedTranscript } from '../sh.kettu/ui/chat.js'
import { dialogContent } from '../sh.kettu/ui/dialogs.js'
import { icon } from '../sh.kettu/ui/dom.js'
import { language, t } from '../sh.kettu/ui/i18n.js'
import { infoPanel } from '../sh.kettu/ui/panel.js'

const now = new Date(2026,11,25,9,5).getTime()
const ada = {key:'a',id:'1',name:'Ada',tag:'ada',handle:'ada',role:'database',host:'local',state:'ok',canAsk:false}
const ben = {key:'b',id:'2',name:'Benjamin',tag:'bn',handle:'bn',role:'frontend',host:'peer',label:'Laptop'}

function page(ctx, type) {
  ctx.mock.timers.enable({apis:['Date','setTimeout'],now})
  const sent = []
  globalThis.kettu = {postMessage:m => sent.push(m)}
  language('zh')
  ctx.after(() => {
    delete globalThis.kettu
    language('en')
  })
  const room = {id:'home',title:'Alpha',people:[ada],log:[],pending:[],memory:''}
  const ui = {
    data:{room,groups:[room],hosts:[],bots:[ada],shared:[]}, states:new Map(), tab:'people', info:true, rail:true,
    dialog:type && {type,room:room.id,member:ada,query:'',name:''},
    draw() {}, closeDialog() { ui.dialog = null }, closeSide() { ui.info = false },
    mention:ctx.mock.fn(), openDialog:ctx.mock.fn()
  }
  ui.ops = operations(ui)
  ui.outbox = outbox(ui.draw)
  const ack = done => assert.equal(ui.ops.receive({done}), true)
  return {ui,room,sent,ack,dialog:() => dialogContent(ui),panel:infoPanel(ui),chat:() => transcript(ui)}
}

function all(tree, attr, value) {
  if (Array.isArray(tree)) return tree.flatMap(child => all(child,attr,value))
  if (!tree?.attrs) return []
  const found = tree.attrs[attr] === value ? [tree] : []
  return found.concat(all(tree.children,attr,value))
}

function one(tree, attr, value) {
  const nodes = all(tree,attr,value)
  assert.equal(nodes.length, 1, attr + '=' + value)
  return nodes[0]
}

const id = (tree,name) => one(tree,'id',name)
const key = (tree,name) => one(tree,'key',name)
const button = (tree,label) => one(tree,'aria-label',label)
const click = node => node.attrs.onclick({currentTarget:node})
const input = (node,value) => node.attrs.oninput({target:{value}})
const enter = (node,isComposing) => node.attrs.onkeydown({key:'Enter',isComposing})
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('')
  return node?.children ? text(node.children) : String(node ?? '')
}

for (const [type, label, fields, code] of [
  ['create','新建',{title:'Beta'},'name_required'],
  ['remove','移出群聊',{key:ada.key},'missing_member']
]) {
  test(type + ' dialogs keep errors visible and close only after success', ctx => {
    const {ui,sent,dialog,ack} = page(ctx,type)
    if (type === 'create') {
      const field = id(dialog(),'newName')
      input(field,'Beta')
      enter(field,true)
      assert.deepEqual(sent, [])
      enter(field,false)
    } else {
      assert.match(text(dialog()), /@ada/)
      click(button(dialog(),label))
    }
    const command = {type,room:'home',...fields}
    assert.deepEqual(sent, [command])
    assert.equal(ui.dialog.type, type)
    ui.ops.receive({error:{code}})
    assert.equal(ui.dialog.type, type)
    assert.equal(text(key(dialog(),'result')), t(code))
    click(button(dialog(),label))
    assert.deepEqual(sent, [command,command])
    ack(type)
    assert.equal(ui.dialog, null)
    assert.equal(ui.rail, false)
  })

  test(type + ' dialogs refuse to submit into another group', ctx => {
    const {ui,room,sent,dialog} = page(ctx,type)
    room.id = 'other'
    click(button(dialog(),label))
    assert.deepEqual(sent, [])
    assert.equal(ui.error.code, 'switched')
    assert.equal(text(key(dialog(),'result')), t('switched'))
  })
}

test('a late submission acknowledgement leaves the replacement dialog open', ctx => {
  const {ui,dialog,ack} = page(ctx,'create')
  input(id(dialog(),'newName'),'Beta')
  click(button(dialog(),'新建'))
  click(button(dialog(),'取消'))
  ui.dialog = {type:'inviteMembers',room:'home',query:'ada'}
  ack('create')
  assert.equal(ui.dialog?.type, 'inviteMembers')
  assert.equal(id(dialog(),'search').attrs.value, 'ada')
})

test('invitations search all four fields and report each computer status', ctx => {
  const {ui,dialog,sent,ack} = page(ctx,'inviteMembers')
  ui.data.bots.push(ben)
  ui.data.hosts = [
    {id:'peer',name:'Laptop',online:true,found:1},
    {id:'silent',name:'Desk',online:true}, {id:'off',name:'Office',online:false}
  ]
  assert.match(text(key(dialog(),'peer')), /在线 · 共享了 1 位/)
  assert.match(text(key(dialog(),'silent')), /没有收到名单/)
  assert.match(text(key(dialog(),'off')), /离线/)
  const member = key(dialog(),'a')
  assert.match(text(member), /已在群内/)
  assert.equal(all(member,'type','button').length, 0)
  for (const value of [' benJAMIN ','BN','front','  frontend  ','laptop','none']) {
    input(id(dialog(),'search'),value)
    const tree = dialog()
    assert.deepEqual(all(tree,'class','pick').map(n => n.attrs.key), value === 'none' ? [] : ['b'])
    if (value === 'none') assert.match(text(tree), /没有匹配的成员/)
  }
  input(id(dialog(),'search'),'')
  click(button(dialog(),'加入 Benjamin'))
  assert.deepEqual(sent[0], {type:'invite',key:'b',room:'home'})
  assert.equal(button(dialog(),'加入 Benjamin').attrs['aria-busy'], 'true')
  assert.equal(button(dialog(),'重新查找').attrs['aria-busy'], 'false')
  ack('invite')
  assert.equal(text(key(dialog(),'result')), '已加入群聊')
  click(button(dialog(),'重新查找'))
  assert.deepEqual(sent[1], {type:'scan',room:'home'})
  assert.equal(button(dialog(),'重新查找').attrs['aria-busy'], 'true')
  const warning = {code:'scan_failed'}
  ui.data.warning = warning
  ui.ops.receive({room:ui.data.room,warning})
  assert.equal(text(key(dialog(),'result')), t('scan_failed'))
  ctx.mock.timers.tick(3000)
  ui.data.warning = null
  assert.equal(text(key(dialog(),'result')), t('scan_failed'))
  ui.data.bots = []
  assert.match(text(key(dialog(),'local')), /没有可用的 Bot/)
})

test('sharing distinguishes identical names and toggles the selected computer', ctx => {
  const {ui,sent,dialog,ack} = page(ctx,'sharing')
  assert.match(text(dialog()), /还没有配对的电脑/)
  const host = 'desk-123456'
  ui.data.hosts = [{id:'desk-654321',name:'Mac',online:true},{id:host,name:'Mac',online:true}]
  assert.ok(text(dialog()).includes(t('risk')))
  const hosts = one(dialog(),'class','hosts')
  assert.deepEqual(hosts.children.map(text), ['Mac · 654321','Mac · 123456'])
  click(key(hosts,host))
  assert.equal(key(one(dialog(),'class','hosts'),host).attrs['aria-pressed'], 'true')
  for (const on of [true,false]) {
    const toggle = button(dialog(),'向Mac · 123456共享 Ada')
    assert.equal(toggle.attrs['aria-checked'], String(!on))
    click(toggle)
    assert.deepEqual(sent.at(-1), {room:'home',type:'share',id:'1',host,on})
    ui.data.shared = on ? [{id:'1',host}] : []
    assert.equal(one(dialog(),'role','switch').attrs['aria-busy'], 'true')
    ack('share')
  }
  ui.data.bots = []
  assert.match(text(dialog()), /没有可用的 Bot/)
})

test('unpaired computers and missing Bots still offer revocation', ctx => {
  const {ui,dialog,sent,ack} = page(ctx,'sharing')
  ui.data.bots.push({...ada,id:'3',key:'c',name:'Cy',handle:'cy'})
  ui.data.hosts = [{id:'paired',name:'Mac'}]
  ui.data.shared = [{host:'paired',id:'gone'},{host:'old',id:'1'}]
  assert.match(text(key(dialog(),'gone')), /gone不可用/)
  click(one(key(dialog(),'gone'),'role','switch'))
  ack('share')
  click(key(one(dialog(),'class','hosts'),'old'))
  assert.match(text(dialog()), /已取消配对的电脑/)
  assert.deepEqual(all(dialog(),'class','pick').map(n => n.attrs.key), ['1'])
  assert.doesNotMatch(text(dialog()), /Cy/)
  const toggle = one(dialog(),'role','switch')
  assert.equal(toggle.attrs['aria-checked'], 'true')
  click(toggle)
  assert.deepEqual(sent, [
    {type:'share',host:'paired',id:'gone',on:false,room:'home'},
    {type:'share',host:'old',id:'1',on:false,room:'home'}
  ])
})

test('member edits save role before authorization and collapse unchanged drafts', ctx => {
  const {ui,panel,sent,ack} = page(ctx)
  const member = () => key(panel(),'a')
  const expand = () => click(button(member(),'更多 @ada'))
  const save = () => click(button(member(),'保存'))
  expand()
  input(one(member(),'maxlength',140),' database ')
  save()
  assert.equal(button(member(),'更多 @ada').attrs['aria-expanded'], 'false')
  assert.deepEqual(sent, [])
  expand()
  input(one(member(),'maxlength',140),'lead')
  click(one(member(),'role','switch'))
  assert.equal(one(member(),'role','switch').attrs['aria-checked'], 'true')
  save()
  assert.deepEqual(sent, [{type:'role',key:'a',room:'home',role:'lead'}])
  ack('role')
  assert.deepEqual(sent[1], {type:'authorize',key:'a',room:'home',on:true})
  assert.equal(button(member(),'保存').attrs.disabled, true)
  ack('authorize')
  assert.equal(button(member(),'更多 @ada').attrs['aria-expanded'], 'false')
  assert.match(text(member()), /已保存/)
  ctx.mock.timers.tick(3000)
  assert.doesNotMatch(text(member()), /已保存/)
  click(button(member(),'点名回复 @ada'))
  assert.deepEqual(ui.mention.mock.calls[0].arguments, ['ada'])
  expand()
  const remove = button(member(),'移出群聊')
  click(remove)
  const invite = id(panel(),'invite')
  click(invite)
  assert.deepEqual(ui.openDialog.mock.calls.map(c => c.arguments), [['remove',remove,ada],['inviteMembers',invite]])
})

test('a rejected role blocks authorization and keeps feedback in the original group', ctx => {
  const {ui,room,panel,sent} = page(ctx)
  click(button(panel(),'更多 @ada'))
  input(one(panel(),'maxlength',140),'lead')
  click(one(panel(),'role','switch'))
  click(button(key(panel(),'a'),'保存'))
  ui.ops.receive({error:{code:'storage_write'}})
  assert.deepEqual(sent, [{type:'role',key:'a',role:'lead',room:'home'}])
  assert.ok(text(panel()).includes(t('storage_write')))
  ui.data.room = {...room,id:'other'}
  assert.ok(!text(panel()).includes(t('storage_write')))
  assert.equal(button(panel(),'更多 @ada').attrs['aria-expanded'], 'false')
  ui.data.room = room
  assert.equal(one(panel(),'maxlength',140).attrs.value, 'lead')
  assert.equal(one(panel(),'role','switch').attrs['aria-checked'], 'true')
})

test('edits made during a save survive acknowledgement and group changes', ctx => {
  const {ui,room,panel,ack} = page(ctx)
  click(button(panel(),'更多 @ada'))
  const role = () => one(panel(),'maxlength',140)
  input(role(),'lead')
  click(button(key(panel(),'a'),'保存'))
  input(role(),'reviewer')
  room.people = [{...ada,role:'lead'}]
  ack('role')
  assert.equal(role().attrs.value, 'reviewer')
  click(all(panel(),'role','tab')[1])
  const memo = () => id(panel(),'memo')
  input(memo(),'first')
  click(id(panel(),'saveMemory'))
  input(memo(),'second')
  room.memory = 'first'
  ack('memory')
  assert.equal(memo().attrs.value, 'second')
  ui.data.room = {...room,id:'other',memory:'another group'}
  assert.equal(memo().attrs.value, 'another group')
  input(memo(),'other draft')
  ui.data.room = room
  assert.equal(memo().attrs.value, 'second')
})

test('group settings validate names and show memory length and save time', ctx => {
  const {ui,room,panel,sent,ack} = page(ctx)
  assert.equal(id(panel(),'rename').attrs.disabled, true)
  input(id(panel(),'groupName'),' Alpha ')
  enter(id(panel(),'groupName'),false)
  assert.equal(id(panel(),'rename').attrs.disabled, true)
  input(id(panel(),'groupName'),'Beta')
  enter(id(panel(),'groupName'),true)
  assert.deepEqual(sent, [])
  assert.equal(id(panel(),'rename').attrs.disabled, false)
  enter(id(panel(),'groupName'),false)
  assert.deepEqual(sent[0], {type:'rename',room:'home',title:'Beta'})
  room.title = 'Beta'
  ack('rename')
  assert.equal(id(panel(),'rename').attrs.disabled, true)
  click(all(panel(),'role','tab')[1])
  assert.equal(id(panel(),'memoryPane').attrs.hidden, false)
  assert.equal(id(panel(),'membersPane').attrs.hidden, true)
  assert.equal(id(panel(),'saveMemory').attrs.disabled, true)
  input(id(panel(),'memo'),'note')
  assert.match(text(panel()), /4\/1500/)
  assert.equal(id(panel(),'saveMemory').attrs.disabled, false)
  click(id(panel(),'saveMemory'))
  assert.deepEqual(sent[1], {type:'memory',room:'home',text:'note'})
  room.memoryAt = now
  room.memory = 'note'
  ack('memory')
  assert.match(text(panel()), /保存于 今天 09:05/)
  assert.equal(id(panel(),'saveMemory').attrs.disabled, true)
  room.memory = 'edited elsewhere'
  assert.equal(id(panel(),'memo').attrs.value, 'edited elsewhere')
  click(id(panel(),'closeInfo'))
  assert.equal(ui.info, false)
  assert.equal(panel(), null)
})

test('member badges distinguish working, offline and unavailable Bots', ctx => {
  const {ui,room,panel} = page(ctx)
  room.people.push({...ben,state:'offline'},{...ada,key:'c',tag:'cy',state:'gone'})
  ui.states.set('ada','working')
  ui.data.round = {route:{tags:['ada']},current:{tag:'ada',state:'working'},done:[],failed:[],queue:[]}
  assert.equal(text(one(key(panel(),'a'),'class','badge attn clip')), '正在回复')
  assert.equal(text(one(key(panel(),'b'),'class','badge clip')), '离线')
  assert.equal(text(one(key(panel(),'c'),'class','badge clip')), '不可用')
})

test('system rows use the event icon and offer failed members another mention', ctx => {
  const {ui,room,chat} = page(ctx)
  const icons = {
    joined:'group',removed:'group',picked:'route',no_match:'alert',stopped:'group',
    members_changed:'group',help_disabled:'group',unfinished:'alert',not_forwarded:'group',route_timeout:'group'
  }
  room.log = Object.keys(icons).map(e => ({
    kind:'system',id:e,at:now,e,author:ada.key,a:{tag:'ada',host:'local',mode:'model',tags:['ada'],reason:'failed'}
  }))
  const tree = chat()
  for (const [event,glyph] of Object.entries(icons)) {
    const row = key(tree,'m-' + event)
    assert.deepEqual(row.children[0], icon(glyph,14))
    assert.equal(row.attrs.class.split(' ').includes('bad'), event === 'unfinished')
    assert.equal(all(row,'aria-label','重新点名').length, Number(event === 'unfinished'))
  }
  room.people = []
  const oldFailure = key(chat(),'m-unfinished')
  assert.match(text(oldFailure), /@ada/)
  assert.equal(all(oldFailure,'aria-label','重新点名').length, 0)
  click(button(tree,'重新点名'))
  assert.deepEqual(ui.mention.mock.calls[0].arguments, ['ada'])
})

test('join notices alone stay empty and each chat day gets one divider', ctx => {
  const {ui,room,chat} = page(ctx)
  const yesterday = now - 86400000
  room.log = [1,2].map(id => ({kind:'system',id,at:yesterday,e:'joined',a:{tag:'ada',host:'local'}}))
  assert.equal(transcript(ui,() => 'empty'), 'empty')
  room.log.push({kind:'owner',id:3,at:yesterday,text:'yesterday'},
    {kind:'owner',id:4,at:now,text:'today'}, {kind:'owner',id:5,at:now+1000,text:'later'})
  const rows = id(chat(),'log').children
  assert.deepEqual(rows.map(row => row.attrs.class === 'day' ? text(row) : row.attrs.key),
    ['昨天','m-1','m-2','m-3','今天','m-4','m-5'])
})

test('chat shows both help directions, remote labels and historical names', ctx => {
  const {ui,room,chat} = page(ctx)
  room.people.push(ben)
  const message = {kind:'bot',at:now,text:'answer'}
  room.log = [
    {...message,id:1,tag:'bn',author:ben.key,re:{kind:'ask',tag:'ada'}},
    {...message,id:2,tag:'ada',re:{kind:'back',tag:'bn'}},
    {...message,id:3,tag:'cy',who:'Former member'},
    {...message,id:4,tag:'old'}
  ]
  const tree = chat()
  const remote = key(tree,'m-1')
  assert.match(text(remote), /回答 @ada 的求助/)
  assert.equal(text(one(remote,'class','badge')), 'Laptop')
  click(button(remote,'点名回复'))
  assert.deepEqual(ui.mention.mock.calls[0].arguments, ['bn'])
  assert.match(text(key(tree,'m-2')), /结合 @bn 的回答/)
  assert.match(text(key(tree,'m-3')), /Former member/)
  assert.equal(all(key(tree,'m-3'),'type','button').length, 0)
  assert.match(text(key(tree,'m-4')), /old@old/)
})

test('a throwing send shows a retry with the same client through queue and delivery', ctx => {
  const {ui,room,chat,sent} = page(ctx)
  assert.equal(transcript(ui,() => 'empty'), 'empty')
  ctx.mock.method(kettu,'postMessage', () => { throw Error('offline') }, {times:1})
  ui.outbox.send('home','hello')
  const [entry] = ui.outbox.forRoom('home')
  const row = () => key(chat(),'c-' + entry.client)
  assert.match(text(row()), /未发送：操作失败/)
  click(button(row(),'重试'))
  assert.deepEqual(sent, [{type:'send',room:'home',client:entry.client,text:'hello'}])
  assert.match(text(row()), /发送中…/)
  ui.outbox.receive({room:{log:[{id:2},{client:'another'}]}})
  assert.deepEqual(ui.outbox.forRoom('home'), [entry])
  ui.outbox.receive({accepted:entry.client})
  ui.outbox.receive({error:{client:entry.client,code:'queue_full'}})
  assert.doesNotMatch(text(row()), /未发送|重试|发送中/)
  assert.equal(text(one(row(),'class','state')), '09:05')
  room.pending = [1]
  room.log = [{kind:'owner',id:1,at:now,text:'hello',client:entry.client}]
  ui.outbox.receive({room,accepted:entry.client})
  assert.match(text(row()), /排队中，等上一轮结束/)
  room.pending = []
  assert.equal(text(one(row(),'class','state')), '09:05')
})

test('a throwing settings request unlocks controls and explains the failure', ctx => {
  const {ui,panel,sent} = page(ctx,'sharing')
  ctx.mock.method(kettu,'postMessage', () => { throw Error('offline') }, {times:1})
  input(id(panel(),'groupName'),'Beta')
  click(id(panel(),'rename'))
  assert.equal(id(panel(),'rename').attrs.disabled, false)
  assert.equal(text(ui.ops.notice('rename')), t('unexpected'))
  assert.equal(ui.error.code, 'unexpected')
  click(id(panel(),'rename'))
  assert.deepEqual(sent, [{type:'rename',title:'Beta',room:'home'}])
})

test('refresh and group switches ignore overlapping actions and unrelated replies', ctx => {
  const {ui,sent,room} = page(ctx)
  const {ops} = ui
  ops.run('refresh',[{type:'open'}])
  assert.equal(text(ops.notice('refresh')), t('progress'))
  ops.run('pick',[{type:'pick',id:'other'}])
  assert.equal(sent.length, 1)
  assert.ok(ops.receive({room}))
  ops.run('pick',[{type:'pick',id:'other'}])
  assert.equal(ops.receive({room}), false)
  assert.ok(ops.receive({room:{id:'other'}}))
  assert.equal(ops.attrs('pick').disabled, false)
})

for (const type of ['clear','delete']) {
  test(type + ' confirmation names the group and cancel sends nothing', ctx => {
    const {ui,dialog,sent} = page(ctx,type)
    assert.match(text(dialog()),/Alpha/)
    click(button(dialog(),t('cancel')))
    assert.equal(ui.dialog,null)
    assert.deepEqual(sent,[])
    ui.dialog = {type,room:'home'}
    click(button(dialog(),t(type)))
    assert.deepEqual(sent,[{type,room:'home',confirmed:true}])
  })
}

test('new group suggests selected names until the user edits the title', ctx => {
  const {ui,dialog,sent} = page(ctx,'create')
  ui.data.bots.push(ben)
  ui.data.hosts.push({id:'peer',name:'Laptop',online:true})
  click(button(dialog(),'Ada'))
  assert.equal(id(dialog(),'newName').attrs.value,'Ada')
  input(id(dialog(),'newName'),'My title')
  click(button(dialog(),'Benjamin'))
  assert.equal(id(dialog(),'newName').attrs.value,'My title')
  click(button(dialog(),'新建'))
  assert.deepEqual(sent,[{type:'create',title:'My title',room:'home',keys:['a','b']}])
})

test('a recovered Bot list clears the refresh notice as well as the banner',ctx => {
  const {ui} = page(ctx)
  ui.ops.run('refresh',[{type:'open'}])
  ui.data.warning = {code:'bots_unavailable',a:{}}
  ui.ops.receive(ui.data)
  assert.equal(ui.ops.notice('refresh'),null)
  ui.data.warning = null
  ui.ops.receive({...ui.data,sync:true})
  assert.equal(ui.ops.notice('refresh'),null)
})

test('old replies never borrow a new member’s avatar, source or mention action',ctx => {
  const {room,chat,ui} = page(ctx)
  room.people = [{...ada,key:'replacement',host:'desk',label:'Wrong desk',
    avatar:{kind:'preset',preset:'fox',palette:'fox'}}]
  ui.states.set('ada','working')
  room.log = [ada.key,undefined].map((author,id) => ({
    id,author,kind:'bot',tag:'ada',who:'Old name',text:'Answer',at:now,source:'Original desk'
  }))
  room.log.push({id:3,kind:'system',e:'unfinished',author:ada.key,a:{tag:'ada',reason:'failed'},at:now})
  const tree = chat()
  for (const id of [0,1]) {
    const row = key(tree,'m-'+id)
    assert.equal(all(row,'aria-label','点名回复').length,0)
    assert.equal(all(row,'data-fig','fox').length,0)
    assert.match(text(row),/Old name/)
    assert.match(text(row),/Original desk/)
    assert.doesNotMatch(text(row),/Wrong desk/)
  }
  assert.equal(all(tree,'aria-label','重新点名').length,0)
})

test('clicking the member named all inserts a direct mention, never a broadcast',async ctx => {
  const w = world()
  w.state.bots[0].handle = 'all'
  const data = await w.invite()
  const {ui,panel} = page(ctx)
  ui.data = data
  const bot = data.room.people[0]
  click(button(panel(),'点名回复 @'+bot.tag))
  const [tag] = ui.mention.mock.calls[0].arguments
  const {round} = await w.send('@'+tag+' question')
  assert.deepEqual(round.route,{mode:'mention',tags:[bot.tag]})
  await w.answer('done')
  assert.equal(w.last().round,null)
  assert.deepEqual(w.state.handoffs.map(h=>h.bot),['a'])
})

for (const locale of ['zh-CN','en']) {
  test('empty chat follows all reply modes without switching rooms in '+locale,ctx => {
    const {ui,room,panel,sent,ack} = page(ctx)
    language(locale)
    room.replyMode = 'auto'
    room.log = [{kind:'system',id:1,at:now,e:'joined',a:{tag:'ada',host:'local'}}]
    const draw = cachedTranscript(ui)
    const hint = () => text(id(draw(),'empty').children.find(node => node.tag === 'p'))
    assert.equal(hint(),t('firstMessageHint'))
    for (const [mode,expected] of [['mention','mentionPrompt'],['all','allPrompt'],['auto','firstMessageHint']]) {
      click(key(panel(),mode))
      assert.deepEqual(sent.at(-1),{type:'mode',mode,room:'home'})
      room.replyMode = mode
      ack('mode')
      assert.equal(hint(),t(expected))
    }
  })
}

test('member and group avatar controls open editors and keep roster identity',ctx => {
  const {panel,ui,chat,room} = page(ctx)
  click(id(panel(),'editGroupAvatar'))
  const tile = button(panel(),'编辑成员头像 @ada')
  click(tile)
  room.log = [{kind:'bot',at:now,id:2,text:'hello',tag:'ada',author:'a'}]
  click(button(chat(),'编辑成员头像 @ada'))
  assert.deepEqual(ui.openDialog.mock.calls.map(c=>[c.arguments[0],c.arguments[2]?.key]),
    [['groupAvatar',undefined],['memberAvatar','a'],['memberAvatar','a']])
})

test('group avatar dialog previews the saved animal, edits palette and validates text before saving',ctx => {
  const {ui,dialog,room,sent,ack} = page(ctx,'groupAvatar')
  room.avatar = {kind:'preset',preset:'owl',palette:'plum'}
  assert.equal(one(id(dialog(),'avatarPreview'),'data-fig','owl').attrs['data-state'],'idle')
  click(id(dialog(),'avatar-monogram'))
  input(id(dialog(),'avatarText'),'ABC')
  assert.equal(button(dialog(),t('save')).attrs.disabled,true)
  input(id(dialog(),'avatarText'),'林🌿')
  click(id(dialog(),'palette-sage'))
  assert.match(text(id(dialog(),'avatarPreview')),/林🌿/)
  click(button(dialog(),t('save')))
  assert.deepEqual(sent,[{room:'home',type:'avatar',target:'group',avatar:{kind:'monogram',text:'林🌿',palette:'sage'}}])
  ack('avatar')
  assert.equal(ui.dialog,null)
})

test('member avatar can follow latest Bot, select a preset, cancel or restore following',ctx => {
  const {ui,room,dialog,sent} = page(ctx,'memberAvatar')
  const bot = room.people[0] = {...ada,avatar:{kind:'preset',preset:'fox',palette:'fox'}}
  assert.equal(id(dialog(),'avatar-auto').attrs['aria-pressed'],'true')
  bot.avatar = {kind:'monogram',text:'AK',palette:'cyan'}
  assert.match(text(id(dialog(),'avatarPreview')),/AK/)
  click(id(dialog(),'avatar-preset'))
  click(id(dialog(),'animal-owl'))
  click(id(dialog(),'palette-cyan'))
  assert.ok(one(id(dialog(),'avatarPreview'),'data-fig','owl'))
  click(button(dialog(),t('cancel')))
  assert.deepEqual(sent,[])
  bot.customized = true
  bot.originalAvatar = {kind:'preset',preset:'whale',palette:'sage'}
  ui.dialog = {type:'memberAvatar',member:bot,room:'home'}
  click(id(dialog(),'avatar-auto'))
  assert.ok(one(id(dialog(),'avatarPreview'),'data-fig','whale'))
  click(button(dialog(),t('save')))
  assert.deepEqual(sent,[{room:'home',type:'avatar',target:'member',key:ada.key,avatar:null}])
})

test('photo editor shows the stored thumbnail and rejects an unsupported or oversized selection',async ctx => {
  const {room,dialog,sent} = page(ctx,'groupAvatar')
  const src = 'data:image/webp;base64,UklGRk4AAABXRUJQVlA4IEIAAAAQBACdASpAAEAAPm02mEkkIyKhIggAgA2JaQB2APwAACTYCvELjALiAAD+7kMf//iGej1Ml3//zBK/IN1yAAAAAAA='
  room.avatar = {kind:'photo',src}
  assert.equal(one(id(dialog(),'avatarPreview'),'src',src).tag,'img')
  for (const file of [{type:'image/svg+xml',size:200},{type:'image/png',size:9000000}]) {
    await id(dialog(),'avatarFile').attrs.onchange({target:{files:[file]}})
    assert.match(text(dialog()),/无法读取图片/)
    assert.equal(button(dialog(),t('save')).attrs.disabled,true)
  }
  assert.deepEqual(sent,[])
})

test('delete is enabled for one group, names it, and waits for confirmation',ctx => {
  const {panel,ui,dialog,sent} = page(ctx)
  const control = id(panel(),'delete')
  assert.ok(!control.attrs.disabled)
  click(control)
  assert.equal(ui.openDialog.mock.calls[0].arguments[0],'delete')
  assert.deepEqual(sent,[])
  ui.dialog = {type:'delete',room:'home'}
  assert.match(text(dialog()),/Alpha/)
  click(button(dialog(),t('cancel')))
  assert.deepEqual(sent,[])
})
