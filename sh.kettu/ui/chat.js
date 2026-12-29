import { avatarButton } from './avatars.js'
import { botAvatar } from './bot-avatar.js'
import { t, eventText, reason } from './i18n.js'
import { day, clock, markdown, highlights } from './text.js'
import { h, span, box, icon, button, byId } from './dom.js'

// Client IDs remain stable across retries and room changes.
export function outbox(draw) {
  const entries = new Map()
  let seq = 0
  function fail(entry, error) {
    clearTimeout(entry.timer)
    entry.error = error
    draw()
  }
  function submit(entry) {
    const {client, room, text} = entry
    entry.error = null
    entry.timer = setTimeout(() => fail(entry, {code:'noAck'}), 10000)
    draw()
    try { kettu.postMessage({type:'send', client, room, text}) }
    catch { fail(entry, {code:'unexpected'}) }
  }
  function send(room, text) {
    const client = [Date.now(), ++seq, Math.random().toString(36).slice(2)].join('-')
    const entry = {client, room, text, at:Date.now(), kind:'owner', local:true}
    entries.set(client, entry)
    submit(entry)
  }
  function receive(msg) {
    const entry = entries.get(msg.accepted || msg.error?.client)
    if (entry && !entry.accepted) {
      clearTimeout(entry.timer)
      entry.accepted = !!msg.accepted
      entry.error = msg.error
    }
    for (const m of msg.room?.log || []) {
      if (!m.client || !entries.has(m.client)) continue
      clearTimeout(entries.get(m.client).timer)
      entries.delete(m.client)
    }
  }
  return {send, receive, retry:submit, forRoom:id => [...entries.values()].filter(m => m.room === id)}
}

export function prose(tokens) {
  return tokens.map(part => {
    if (typeof part === 'string') return part
    const attrs = {}
    if (part.type === 'mark') attrs.class = 'at'
    if (part.type === 'ol') attrs.start = part.start
    return h(part.type, attrs, prose(part.children))
  })
}

function system(ui, m, person, key) {
  const failed = m.e === 'unfinished'
  // Nobody received the message, so this one must stand out as well.
  const undelivered = m.e === 'lead_unavailable'
  const glyph = failed || undelivered || m.e === 'no_match' ? 'alert' : m.e === 'picked' ? 'route' : 'group'
  return h('div', {key, class:failed || undelivered ? 'event bad' : 'event'}, icon(glyph,14),
    span('', eventText(m)), failed && person &&
      button('again','at',() => ui.mention(person.tag),'sm line'))
}

function mine(ui, m, tags, key) {
  let status = clock(m.at)
  if (m.error) status = t('notSent', {reason:reason(m.error)})
  else if (m.local && !m.accepted) status = t('sending')
  else if (ui.data.room.pending.includes(m.id)) status = t('pending')
  return h('article', {key, class:'me','data-client':m.client},
    box('bubble', prose(highlights(m.text, tags))),
    box('state' + (m.error ? ' bad' : ''), span('',status),
      m.error && button('retry','reload',() => ui.outbox.retry(m),'line sm')))
}

function reply(ui, m, person, tags, key, state) {
  const name = m.who || person?.name || m.tag
  const source = m.source ?? (person?.host !== 'local' && person?.label)
  const remote = source && source !== 'local'
  return h('article', {key,class:'msg'},
    person ? avatarButton(ui,person,state) : botAvatar({name},32,state),
    box('grow',
      m.re && box('thread',icon('reply',13),span('',prose(highlights(t(m.re.kind, m.re),tags)))),
      box('who',h('b',{},name),span('','@' + m.tag),
        remote && span('badge',icon('monitor',12),span('clip',source)),
        m.cut && span('badge',t('cut')),
        h('time',{},clock(m.at))),
      box('prose',prose(markdown(m.text,tags))),
      (person || m.sid) && box('tools',
        person && button('reply','at',() => ui.mention(person.tag),'sm'),
        m.sid && button('viewWork','open',() => kettu.postMessage({
          type:'focus',room:ui.data.room.id,id:m.id
        }),'sm'),
        remote && !m.sid && span('note',t('otherDevice')))))
}

function empty(ui, room) {
  const none = !room.people.length
  const lead = room.people.find(b => b.key === room.lead)
  const hint = room.replyMode === 'mention' ? 'mentionPrompt' :
    room.replyMode === 'all' ? 'allPrompt' : 'firstMessageHint'
  return h('div', {class:'state-box',id:'empty'},
    box('mark', icon(none ? 'users' : 'group',24)),
    h('h3', {}, t(none ? 'firstMember' : 'firstMessage')),
    h('p', {}, lead ? t('leadPrompt',{tag:lead.tag}) : t(none ? 'firstMemberHint' : hint)),
    none ? button('inviteMembers','plus',e => ui.openDialog('inviteMembers',e.currentTarget),'primary')
      : box('ideas',room.people.map(b => h('button',{key:b.key,onclick:() => ui.mention(b.tag)},
        botAvatar(b,24), '@' + b.tag))),
    none && box('steps',t('steps')))
}

// Settings drafts, clocks and unrelated group updates do not change the transcript.
export function cachedTranscript(ui) {
  let logTree, logSignature
  return () => {
    const {room} = ui.data
    const local = ui.outbox.forRoom(room.id).map(({client,error,accepted}) => [client,error,accepted])
    const signature = JSON.stringify([room.id, room.away, room.seq, room.replyMode, room.lead, room.log, room.people, room.pending, local, [...ui.states]])
    if (logSignature !== signature) {
      logTree = transcript(ui, room => empty(ui, room))
      logSignature = signature
    }
    return logTree
  }
}

function bottom(log) {
  return log.scrollHeight - log.clientHeight - log.scrollTop < 35
}

// A group of another computer that has not arrived, and why.
const awayText = {
  offline:['awayOffline','awayOfflineHint'], silent:['awaySilent','far_silent'],
  denied:['awayDenied','far_denied'], unpaired:['awayUnpaired','awayPick']
}
function away(ui, room) {
  const [heading, hint] = awayText[room.away] || ['farLoading']
  const name = room.hostName
  return h('div',{class:'state-box',id:'away'},
    box(hint ? 'mark bad' : 'mark',icon(hint ? 'alert' : 'monitor',24)),
    h('h3',{},t(heading,{name})),hint && h('p',{},t(hint,{name})),
    hint && room.away !== 'unpaired' &&
      button('retry','reload',() => ui.ops.run('refresh',[{type:'open'}]),'primary',{id:'retryAway',...ui.ops.attrs('refresh')}))
}

export function transcript(ui, empty) {
  const {room} = ui.data
  if (room.away) return away(ui,room)
  const messages = room.log.concat(ui.outbox.forRoom(room.id))
  if (!messages.length || messages.every(m => m.e === 'joined')) return empty(room)
  const people = new Map(room.people.map(b => [b.key,b]))
  const tags = new Set(room.people.map(b => b.tag))
  const latest = new Map()
  for (const m of room.log) if (m.kind === 'bot') latest.set(m.author,m)
  const rows = []
  let previous
  for (const m of messages) {
    const date = new Date(m.at).toDateString()
    if (date !== previous) {
      rows.push(h('div', {class:'day',key:'day-' + date + '-' + (m.client || m.id)}, t(...day(m.at))))
      previous = date
    }
    const key = m.client ? 'c-' + m.client : 'm-' + m.id
    const person = m.author ? people.get(m.author) : null
    if (m.kind === 'system') rows.push(system(ui,m,person,key))
    else if (m.kind === 'owner') rows.push(mine(ui,m,tags,key))
    else {
      const live = person && ui.states.get(person.tag)
      const state = person && latest.get(m.author) === m && live !== 'paused' ? live : 'idle'
      rows.push(reply(ui,m,person,tags,key,state))
    }
  }
  const scroll = e => {
    following = bottom(e.currentTarget)
    if (following) byId('newMessages').hidden = true
  }
  return h('div', {class:'stream',key:'stream'},
    h('div',{id:'log',key:room.id,class:'log',role:'log','aria-label':t('transcript'),onscroll:scroll},rows),
    button('newMessages','down',() => {
      const log = byId('log')
      log.scrollTop = log.scrollHeight
      byId('newMessages').hidden = true
    },'line',{id:'newMessages',hidden:true}))
}

let following = true
let observer
function observe(log) {
  observer?.disconnect()
  observer = new ResizeObserver(() => {
    if (following) log.scrollTop = log.scrollHeight
  })
  observer.observe(log)
}

// Capture before the layout changes, including changes to the height of the composer.
export function rememberScroll() {
  const old = byId('log')
  const follow = !old || bottom(old)
  const last = old?.lastElementChild?.renderKey
  return () => {
    const log = byId('log')
    if (!log) {
      observer?.disconnect()
      return
    }
    if (log !== old) observe(log)
    following = log !== old || follow
    if (following) {
      log.scrollTop = log.scrollHeight
      byId('newMessages').hidden = true
    } else if (last !== log.lastElementChild?.renderKey) byId('newMessages').hidden = false
  }
}
