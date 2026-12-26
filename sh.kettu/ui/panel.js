import { avatarButton } from './avatars.js'
import { turnDots } from './turn-dots.js'
import { h, span, box, button } from './dom.js'
import { t, computer, title } from './i18n.js'
import { day, clock, turnStates } from './text.js'

export function toggle(label, on, click, attrs = {}) {
  return h('button', {
    type:'button', class:'switch', role:'switch', 'aria-label':label,
    'aria-checked':String(on), onclick:click, ...attrs
  })
}

function member(ui, drafts, b, current) {
  const { ops } = ui
  const place = 'member-' + b.key
  const edit = drafts.members.get(b.key)
  function expand() {
    ops.clear(place)
    if (edit) drafts.members.delete(b.key)
    else drafts.members.set(b.key, {role:b.role, canAsk:b.canAsk})
    ui.draw()
  }
  function save() {
    const commands = []
    if (edit.role.trim() !== b.role) commands.push({type:'role', key:b.key, role:edit.role})
    if (edit.canAsk !== b.canAsk) commands.push({type:'authorize', key:b.key, on:edit.canAsk})
    if (!commands.length) return expand()
    const submitted = {...edit}
    ops.run(place, commands, 'saved', () => {
      if (submitted.role === edit.role && submitted.canAsk === edit.canAsk) drafts.members.delete(b.key)
    })
  }
  const unavailable = b.state === 'offline' || b.state === 'gone'
  const active = !unavailable && current?.tag === b.tag
  const status = active ? t(turnStates(ui.data.round).get(b.tag)) : t(b.state)
  const state = ui.states.get(b.tag)
  const actionName = label => t(label) + ' @' + b.tag
  return h('section',{key:b.key,class:'member' + (edit ? ' open' : '')},
    avatarButton(ui,b,state,status),
    box('grow',
      box('rowline',h('b',{class:'clip',title:b.name},b.name),state === 'working' && turnDots,
        unavailable ? span('badge clip',status) : active && span('badge attn clip',status)),
      h('small',{class:'clip',title:'@' + b.tag + ' · ' + computer(b)},'@' + b.tag + ' · ' + computer(b))),
    box('rowline member-tools',
      button('reply','at',() => ui.mention(b.tag),'sm icon',{'aria-label':actionName('reply')}),
      button('more','more',expand,'sm icon',{'aria-label':actionName('more'),'aria-expanded':String(!!edit)})),
    !edit && b.role && box('role',b.role),
    edit && h('div',{class:'edit',key:'edit'},
      button('memberAvatar',null,e => ui.openDialog('memberAvatar',e.currentTarget,b),'line sm'),
      h('input',{class:'field', maxlength:140, placeholder:t('role'), 'aria-label':t('role'), value:edit.role,
        oninput:e => { edit.role = e.target.value }}),
      box('rowline',span('grow',t('askToggle')),
        toggle(t('askToggle'),edit.canAsk,() => { edit.canAsk = !edit.canAsk; ui.draw() })),
      h('p',{class:'note'},t('askHint')),
      box('rowline wrap',
        button('remove','trash',e => ui.openDialog('remove',e.currentTarget,b),'danger sm'),
        span('grow'),button('cancel',null,expand,'sm'),
        button('save',null,save,'primary sm',ops.attrs(place)))),
    ops.notice(place))
}

function members(ui, draft) {
  const { ops, data:{room, round} } = ui
  function rename() {
    const name = draft.title
    if (name == null || title(room) === name.trim()) return
    ops.run('rename',[{type:'rename', title:name}],'saved',() => {
      if (draft.title === name) delete draft.title
    })
  }
  return h('section',{class:'pane',id:'membersPane',hidden:ui.tab !== 'people'},
    h('h4',{},span('grow',t('people') + ' · ' + room.people.length),
      button('invite','plus',e => ui.openDialog('inviteMembers',e.currentTarget),'primary sm',{id:'invite'})),
    h('div',{key:'members'},room.people.map(b => member(ui,draft,b,round?.current))),
    box('sep'),
    h('h4',{},span('grow',t('settings')),
      button('groupAvatar',null,e => ui.openDialog('groupAvatar',e.currentTarget),'line sm',{id:'editGroupAvatar'})),
    h('div',{class:'rowline',key:'rename'},
      h('input',{class:'field grow',id:'groupName',maxlength:32,'aria-label':t('groupName'),
        placeholder:t('groupName'),value:draft.title ?? title(room),
        oninput:e => { draft.title = e.target.value; ui.draw() },
        onkeydown:e => { if (!e.isComposing && e.key === 'Enter') rename() }}),
      button('rename',null,rename,'line',{id:'rename', ...ops.attrs('rename'),
        disabled:ops.attrs('rename').disabled || (draft.title ?? title(room)).trim() === title(room)})),
    ops.notice('rename'),
    h('fieldset',{class:'reply-mode'},
      h('legend',{},t('replyMode')),
      ['auto','all','mention'].map(mode => h('button',{
        key:mode,'aria-pressed':String(mode === (room.replyMode || 'auto')),
        ...ops.attrs('mode',mode),onclick:() => ops.run('mode',[{type:'mode',mode}],'')
      },t(mode === 'mention' ? 'only' : mode)))),
    ops.notice('mode'),
    box('sep'),
    box('rowline wrap', ...['clear','delete'].map(type => {
      const last = type === 'delete' && ui.data.groups.length === 1
      return button(type,'trash',e => ui.openDialog(type,e.currentTarget),'danger sm',{
        id:type,disabled:last || (type === 'clear' && !room.log.length),
        title:last ? t('last_group') : null
      })
    })))
}

function memory(ui, draft) {
  const {ops, data:{room}} = ui
  const text = draft.memory ?? room.memory
  const at = room.memoryAt
  function save() {
    ops.run('memory',[{type:'memory', text}],'saved',() => {
      if (draft.memory === text) delete draft.memory
    })
  }
  return h('section',{class:'pane',id:'memoryPane',hidden:ui.tab !== 'memory'},
    h('p',{class:'note'},t('memoryHint')),
    h('textarea',{id:'memo',class:'field',rows:10,maxlength:1500,'aria-label':t('memory'),value:text,
      oninput:e => { draft.memory = e.target.value; ui.draw() }}),
    box('rowline wrap',
      span('note grow',at && t('savedAt',{time:t(...day(at)) + ' ' + clock(at)})),
      span('note',text.length + '/1500'),
      button('save',null,save,'primary sm',{id:'saveMemory', ...ops.attrs('memory'),
        disabled:ops.attrs('memory').disabled || text.trim() === room.memory})),
    ops.notice('memory'),
    box('sep'), h('p',{class:'note'},t('memoryCaution')))
}

export function infoPanel(ui) {
  const drafts = new Map()
  return function panel() {
    if (!ui.info) return null
    const id = ui.data.room.id
    if (!drafts.has(id)) drafts.set(id,{members:new Map()})
    const draft = drafts.get(id)
    function tab(key) {
      return h('button',{role:'tab','aria-selected':String(ui.tab === key),
        onclick:() => { ui.tab = key; ui.draw() }},t(key))
    }
    return h('aside',{id:'info',class:'info','aria-label':t('settings')},
      box('top',h('div',{class:'tabs',role:'tablist'},tab('people'),tab('memory')),
        span('grow'),button('dismiss','x',() => ui.closeSide(),'icon',{id:'closeInfo'})),
      members(ui,draft), memory(ui,draft))
  }
}
