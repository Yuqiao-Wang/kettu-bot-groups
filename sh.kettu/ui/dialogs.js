import { avatarEditor } from './avatars.js'
import { botAvatar } from './bot-avatar.js'
import { t, reason, title, computer } from './i18n.js'
import { h, span, box, button, icon } from './dom.js'
import { toggle } from './panel.js'

function hostLabel(host, hosts) {
  const name = host.missing ? t('unpaired') : host.name
  const duplicate = hosts.some(h => h.id !== host.id && (h.missing ? t('unpaired') : h.name) === name)
  return duplicate ? name + ' · ' + host.id.slice(-6) : name
}

function invite(ui, run) {
  const {data, dialog, ops} = ui
  const search = dialog.query.trim().toLowerCase()
  const creating = dialog.type === 'create'
  function choose(bot) {
    const selected = dialog.selected
    if (selected.has(bot.key)) selected.delete(bot.key)
    else selected.set(bot.key,bot.name)
    if (!dialog.edited) {
      dialog.name = [...selected.values()].join(' · ').slice(0,32).replace(/[\uD800-\uDBFF]$/, '')
    }
    ui.draw()
  }
  const existing = new Set(data.room.people.map(b => b.key))
  const groups = []
  // A group of another computer invites from what that computer reaches, itself first.
  const far = !creating && data.far
  const bots = far ? far.bots : data.bots
  const hosts = far ? far.hosts : data.hosts
  const here = {id:'local',name:t('local')}
  const sections = !far ? [here,...hosts] :
    [{id:far.host,name:far.name,home:true},...(bots.some(b => b.host === 'local') ? [here] : []),...hosts]
  for (const host of sections) {
    const name = hostLabel(host,hosts)
    const local = host.id === 'local' || host.home
    const candidates = bots.filter(b => b.host === host.id &&
      [name,b.handle,b.name,b.role].join(' ').toLowerCase().includes(search))
    if (search && !candidates.length) continue
    const status = !host.online ? t('offline') : host.found == null ?
      t('noList') : t('online') + ' · ' + t('found',{n:host.found})
    groups.push(h('section',{key:host.id},
      box('hosthead',icon('monitor',14),span('',name),
        !local && span(host.online ? 'dot ok' : 'dot'), !local && span('note',status)),
      local && !candidates.length && box('note',t('noBots')),
      candidates.map(b => h('div',{key:b.key,class:'pick'},
        botAvatar(b,24),
        box('grow',h('b',{class:'clip'},b.name),
          h('small',{},'@' + b.handle + (b.role ? ' · ' + b.role : ''))),
        creating ? h('button',{class:'pick-check',role:'checkbox','aria-label':b.name,
          'aria-checked':String(dialog.selected.has(b.key)),onclick:() => choose(b),
          disabled:ops.attrs('dialog').disabled || (!dialog.selected.has(b.key) && dialog.selected.size >= 32)
        },dialog.selected.has(b.key) && icon('check',15)) :
        existing.has(b.key) ? span('badge',t('inGroup')) :
          button('add','plus',() => run({type:'invite',key:b.key},'added'),'primary sm',
            {...ops.attrs('dialog',b.key),'aria-label':t('add') + ' ' + b.name})))))
  }
  return [
    h('input',{type:'search',key:'search',id:'search',class:'field',placeholder:t('search'),
      'aria-label':t('search'),value:dialog.query,
      oninput:e => { dialog.query = e.target.value; ui.draw() }}),
    h('div',{key:'hosts',class:'candidates'},groups.length ? groups : box('note',t('noMatch'))),
    h('p',{class:'note'},t('scanHint'))
  ]
}

function sharing(ui, run) {
  const {data, dialog, ops} = ui
  // Old grants remain revocable even when the directory no longer knows either side.
  const hosts = new Map(data.hosts.map(h => [h.id,h]))
  for (const grant of data.shared) {
    if (!hosts.has(grant.host)) hosts.set(grant.host,{id:grant.host,missing:true})
  }
  const all = [...hosts.values()]
  const host = hosts.get(dialog.host) || all[0]
  if (!host) return box('note',t('noHosts'))
  dialog.host = host.id
  const label = hostLabel(host,all)
  const grants = new Set(data.shared.filter(g => g.host === host.id).map(g => g.id))
  const closed = (data.closed || []).includes(host.id)
  const bots = new Map(data.bots.filter(b => b.host === 'local' && (!host.missing || grants.has(b.id)))
    .map(b => [b.id,b]))
  for (const id of grants) {
    if (bots.has(id)) continue
    const old = data.room.people.find(b => b.host === 'local' && b.id === id)
    bots.set(id, {
      id, avatar:old?.avatar,
      name:old?.name || id, handle:old?.handle, missing:true
    })
  }
  return [
    h('p',{class:'note'},t('shareHint')),
    box('callout',icon('alert'),span('',t('risk'))),
    box('split',
      box('hosts',all.map(other => h('button',{
        key:other.id,'aria-pressed':String(other.id === host.id),
        onclick:() => { dialog.host = other.id; ops.clear('dialog'); ui.draw() }
      },span(other.online ? 'dot ok' : 'dot'),span('grow',hostLabel(other,all)),
      !other.online && span('note',t('offline'))))),
      h('div',{key:host.id,class:'grants'},
        // Groups are open to a paired computer until they are shut here. Bots are shared one by one.
        (!host.missing || closed) && h('div',{key:'guest',class:'pick guest'},
          span('avatar sm',icon('group')),
          box('grow',h('b',{},t('guestTitle')),h('small',{},t('guestHint',{label}))),
          toggle(t('guestToggle',{label}),!closed,() => run({type:'guest',host:host.id,on:closed}),ops.attrs('dialog','guest'))),
        !bots.size && box('note',t('noBots')),
        [...bots.values()].map(b => {
          const shared = grants.has(b.id)
          const detail = [b.handle && '@' + b.handle, b.missing && t('gone'),
            shared ? t('shared',{label}) : t('notShared')].filter(Boolean).join(' · ')
          return h('div',{key:b.id,class:'pick'},
            botAvatar(b,24),
            box('grow',h('b',{},b.name),h('small',{class:'clip',title:detail},detail)),
            toggle(t('shareToggle',{label,name:b.name}), shared, () =>
              run({type:'share',host:host.id,id:b.id,on:!shared}),ops.attrs('dialog',b.id)))
        })))
  ]
}

// The member who alone takes the messages that mention nobody.
function leadMember(ui, run) {
  const {data:{room}, ops} = ui
  return [
    h('p',{class:'note'},t('leadHint')),
    h('div',{key:'members',class:'candidates'},room.people.map(b => {
      const detail = ['@' + b.tag, computer(b), b.role].filter(Boolean).join(' · ')
      return h('div',{key:b.key,class:'pick'},
        botAvatar(b,24),
        box('grow',h('b',{class:'clip'},b.name),h('small',{class:'clip',title:detail},detail)),
        ['offline','gone'].includes(b.state) && span('badge',t(b.state)),
        b.key === room.lead ? span('badge',t('leadCurrent')) :
          button('leadSet',null,() => run({type:'mode',mode:'lead',key:b.key},'',true),'primary sm',
            {...ops.attrs('dialog',b.key),'aria-label':t('leadSet') + ' @' + b.tag}))
    }))
  ]
}

export function dialogContent(ui) {
  const {dialog, ops, data, closeDialog} = ui
  const {type, member} = dialog
  function run(command, success = 'updated', close = false) {
    if (dialog.room !== data.room.id) {
      ui.error = {code:'switched'}
      ui.draw()
      return
    }
    ops.run('dialog',[command],success,() => {
      if (ui.dialog === dialog && close) {
        if (ui.rail) ui.rail = false
        closeDialog()
      }
    })
  }
  let body
  let footer = [button('done',null,closeDialog,'primary')]
  const cancel = button('cancel',null,closeDialog)
  if (type === 'memberAvatar' || type === 'groupAvatar') {
    const editor = avatarEditor(ui,run)
    body = editor.body
    footer = editor.footer
  } else if (type === 'create') {
    dialog.selected ||= new Map()
    const create = () => run({type:'create',title:dialog.name,
      ...(dialog.selected.size && {keys:[...dialog.selected.keys()]})},'',true)
    body = [
      h('label',{for:'newName'},t('groupName')),
      h('input',{id:'newName',class:'field',maxlength:32,value:dialog.name,placeholder:t('groupName'),
        oninput:e => { dialog.name = e.target.value; dialog.edited = !!dialog.name.trim(); ui.draw() },
        onkeydown:e => { if (e.key === 'Enter' && !e.isComposing && dialog.name.trim()) create() }}),
      h('label',{for:'search'},t('pickMembers')), ...invite(ui,run)
    ]
    footer = [button('scan','reload',() => run({type:'scan'}),'line',ops.attrs('dialog','scan')),
      span('grow'),cancel,button('createButton',null,create,'primary',{
        ...ops.attrs('dialog'),disabled:ops.attrs('dialog').disabled || !dialog.name.trim()
      })]
  } else if (type === 'clear' || type === 'delete') {
    body = h('p',{class:'note'},t(type+'Hint',{name:title(data.room)}) + ' ' + t('late'))
    footer = [cancel,button(type,'trash',() => run({type,confirmed:true},'',true),
      'danger line',ops.attrs('dialog'))]
  } else if (type === 'remove') {
    body = h('p',{class:'note'},t('removeHint',{tag:member.tag}))
    footer = [cancel,button('remove','trash',() => run({type:'remove',key:member.key},'',true),
      'danger line',ops.attrs('dialog'))]
  } else if (type === 'inviteMembers') {
    body = invite(ui,run)
    footer.unshift(button('scan','reload',() => run({type:'scan'}),'line',ops.attrs('dialog','scan')),span('grow'))
  } else if (type === 'leadMember') {
    body = leadMember(ui,run)
  } else body = sharing(ui,run)
  return [
    h('header',{key:'heading'},h('h3',{id:'dialogTitle'},t(type)),button('dismiss','x',closeDialog,'icon')),
    h('div',{key:'body',class:'body'},body),
    h('div',{key:'result','aria-live':'polite'},ops.notice('dialog'),
      ui.error && box('notice bad',reason(ui.error)),
      data.warning && box('notice bad',reason(data.warning))),
    h('div',{key:'footer',class:'foot'},footer)
  ]
}
