import { botAvatar } from './bot-avatar.js'
import { avatarButton } from './avatars.js'
import { watchRoster } from './roster-sync.js'
import { applyAvatarPalette } from './avatar-palette.js'
import { turnDots } from './turn-dots.js'
import { avatarStates, observeMotion } from './avatar-state.js'
import { language, t, title, reason } from './i18n.js'
import { clock, day } from './text.js'
import { byId, h, span, box, icon, avatar, button, render } from './dom.js'
import { outbox, cachedTranscript, rememberScroll } from './chat.js'
import { composer } from './compose.js'
import { infoPanel } from './panel.js'
import { dialogContent } from './dialogs.js'
import { operations } from './actions.js'

const wide = matchMedia('(min-width: 1041px)')
const narrow = matchMedia('(max-width: 720px)')
const app = byId('app')
const modal = byId('dialog')
const ui = {
  data:null, error:null, rail:false, info:wide.matches, tab:'people', more:false,
  draw, closeSide, showInfo, openDialog, closeDialog
}
const motion = observeMotion()
const avatars = avatarStates(draw)
ui.states = avatars.states
ui.outbox = outbox(draw)
const dock = composer(ui)
const panel = infoPanel(ui)
const ops = ui.ops = operations(ui)
let connectionTimer, sideOpener, dialogOpener
let messages = cachedTranscript(ui)

function connect() {
  clearTimeout(connectionTimer)
  ui.error = null
  draw()
  connectionTimer = setTimeout(() => {
    ui.error = {code:'no_response'}
    draw()
  }, 8000)
  try { kettu.postMessage({type:'open'}) }
  catch {
    clearTimeout(connectionTimer)
    ui.error = {code:'unexpected'}
    draw()
  }
}

function receive(msg) {
  if (msg.room || msg.error) clearTimeout(connectionTimer)
  if (msg.room) {
    avatars.update(msg)
    if (!msg.groups.length) {
      ui.info = ui.more = ui.rail = false
      ui.tab = 'people'
      messages = cachedTranscript(ui)
    } else if (ui.data && !ui.data.groups.length) ui.info = wide.matches
    ui.data = msg
    if (ui.error?.code === 'no_response' || !app.querySelector('#chat')) ui.error = null
  }
  ui.outbox.receive(msg)
  const handled = ops.receive(msg)
  if (msg.error && !handled && (!ui.data || msg.error.client == null)) {
    ui.error = msg.error
  }
  draw()
}

function closeSide(restore = true) {
  if (ui.rail) ui.rail = false
  else ui.info = false
  draw()
  if (restore) (sideOpener || byId(ui.tab))?.focus()
}
function showInfo(tab, opener) {
  ui.info = true
  ui.tab = tab
  ui.rail = false
  if (opener) sideOpener = opener
  draw()
  if (!wide.matches) byId('closeInfo')?.focus()
}
function openDialog(type, opener, member) {
  dialogOpener = opener
  ui.error = null
  ui.more = false
  ui.dialog = {type, member, room:ui.data.room.id, query:'', name:''}
  ops.clear('dialog')
  draw()
  modal.showModal()
  modal.querySelector('.avatar-modes [aria-pressed=true],input:not([hidden])')?.focus()
}
function closeDialog() {
  modal.close()
  ui.dialog = null
  draw()
  if (dialogOpener?.isConnected && dialogOpener.getClientRects().length) dialogOpener.focus()
  else (byId('more') || byId('new'))?.focus()
}
modal.oncancel = e => {
  e.preventDefault()
  closeDialog()
}

function connection() {
  const skeleton = () => box('msg', span('avatar'), box('grow', box('skel'), box('skel longer')))
  return [
    h('aside', {class:'rail'}, box('top', h('h2', {}, t('groups'))), !ui.error && [1,2,3].map(skeleton)),
    h('section', {class:'chat'}, box('top', h('h1', {}, t(ui.error ? 'title' : 'connecting'))),
      ui.error ? box('state-box', box('mark bad', icon('alert',24)),
        h('h3', {}, t('disconnected')), h('p', {}, reason(ui.error)),
        button('retry','reload',connect,'primary',{id:'retry'}))
        : h('div', {class:'log', 'aria-busy':'true'}, [1,2,3].map(skeleton)))
  ]
}

function groupRow(g) {
  const {room} = ui.data
  const name = title(g)
  const last = g.last
  const when = last && day(last.at)
  const who = last?.kind === 'owner' ? t('me') : last?.tag
  const round = room.id === g.id ? ui.data.round : null
  const waiting = ['host','queued'].includes(round?.current?.state)
  let line = t(g.n ? 'no_messages' : 'no_people')
  if (g.n && last) line = t('last_line', {who, text:last.text.replace(/\s+/g,' ')})
  if (g.live) {
    const tag = g.current
    if (g.needs) line = t('approval',{tag})
    else if (round?.selecting) line = t('picking') + '…'
    else if (!tag) line = t('inProgress')
    else if (round?.current?.state === 'host') line = tag + ' ' + t('waitingHost')
    else if (round?.current?.state === 'queued') line = tag + ' ' + t('inQueue')
    else line = t('working',{tag}) + '…'
  }
  return h('button', {
    key:g.id, class:g.unread ? 'group unread' : 'group', title:name, ...ops.attrs('pick',g.id), 'aria-current':String(g.id === room.id),
    onclick:() => {
      if (g.id !== room.id) ops.run('pick', [{type:'pick', id:g.id}], '', () => { ui.rail = false })
      else if (ui.rail) closeSide()
    }
  }, g.avatar ? botAvatar({name,avatar:g.avatar}) : avatar(name), span('grow',
    span('rowline', h('b', {class:'grow clip'}, name),
      last && h('time', {}, when[0] === 'today' ? clock(last.at) : t(...when))),
    span('line2', span(g.needs ? 'badge attn clip' : 'clip', line))),
    g.unread > 0 && h('span',{key:'unread',class:'badge unread','aria-label':t('unread',{n:g.unread})},g.unread),
    g.live && !g.needs && !waiting && turnDots)
}

function rail() {
  const n = ui.data.hosts.filter(host => host.online).length
  return h('aside', {id:'rail', inert:ui.info && !wide.matches, class:'rail' + (ui.rail ? ' show' : '')},
    box('top', h('h2', {class:'grow'}, t('groups')),
      button('create','plus',e => openDialog('create',e.currentTarget),'icon',{id:'new'})),
    h('nav', {id:'groups',class:'groups'}, ui.data.groups.map(groupRow)),
    ops.notice('pick'),
    box('rail-foot', h('button', {class:'btn', id:'sharing', onclick:e => openDialog('sharing',e.currentTarget)},
      icon('share'), span('clip',t('sharing')), h('small', {}, t(n === 1 ? 'computer' : 'computers',{n})))))
}

function summary(people) {
  if (!people.length) return t('no_people')
  const text = t(people.length === 1 ? 'one_member' : 'members', {n:people.length})
  const remote = people.filter(b => b.host !== 'local')
  if (!remote.length) return text
  const same = remote.every(b => b.host === remote[0].host)
  return text + ' · ' + t(same ? 'remoteCount' : 'otherHosts', {n:remote.length,label:remote[0].label})
}
function header(room) {
  const tab = (key, glyph) => button(key,glyph,e => {
    if (ui.info && ui.tab === key) closeSide()
    else showInfo(key, e.currentTarget)
  }, '', {id:key, 'aria-pressed':String(ui.info && ui.tab === key)})
  return h('header', {class:'top',key:'header'},
    button('groups','menu',e => {
      sideOpener = e.currentTarget
      ui.rail = true
      ui.info = false
      draw()
      byId('new').focus()
    },'icon only-narrow',{id:'switch'}),
    avatarButton(ui),
    box('grow', h('h1',{class:'clip',title:title(room)},title(room)),
      h('small',{class:'clip'},summary(room.people))),
    tab('people','users'), tab('memory','note'),
    button('more','more',() => { ui.more = !ui.more; draw() },'icon',
      {id:'more','aria-expanded':String(ui.more)}),
    ui.more && h('div',{class:'menu options',id:'options'},
      button('sharing','share',() => openDialog('sharing',byId('more'))),
      button('refresh','reload',() => {
        ui.more = false
        ops.run('refresh',[{type:'open'}])
      },'',ops.attrs('refresh')),
      button('delete','trash',e => openDialog('delete',e.currentTarget),'danger',{id:'deleteCurrent'})))
}

function alertBox(error, warning = false) {
  if (!error) return null
  return h('div',{key:warning ? 'warning' : 'error',class:warning ? 'banner' : 'banner bad',role:'alert'},
    icon('alert'), span('grow', reason(error)),
    warning ? button('retry','reload',() => ops.run('refresh',[{type:'open'}]),'sm',ops.attrs('refresh'))
      : button('dismiss','x',() => { ui.error = null; draw() },'sm icon'))
}

function noGroups(warning) {
  return h('section',{id:'chat',class:'chat no-groups'},
    h('header',{class:'top'},h('h1',{class:'grow'},t('title')),
      button('sharing','share',e => openDialog('sharing',e.currentTarget),'',{id:'sharing'})),
    alertBox(warning,true),alertBox(ui.error),ops.notice('refresh'),
    h('div',{id:'noGroups',class:'state-box'},
      box('mark',icon('group',24)),h('h3',{},t('no_groups')),h('p',{},t('create_hint')),
      button('create','plus',e => openDialog('create',e.currentTarget),'primary',{id:'new'})))
}

function draw() {
  if (document.title !== t('title')) document.title = t('title')
  if (!ui.data) return render(app, connection())
  const {room, warning} = ui.data
  const restore = rememberScroll()
  const overlay = ui.rail || (ui.info && !wide.matches)
  const layout = ui.info ? 'open' : 'closed'
  if (app.dataset.info !== layout) app.dataset.info = layout
  render(app, !ui.data.groups.length ? [noGroups(warning)] : [
    rail(),
    h('section',{id:'chat',class:'chat',inert:overlay},
      header(room), alertBox(warning,true), alertBox(ui.error), ops.notice('refresh'),
      messages(), dock()),
    panel(),
    overlay && h('div',{key:'scrim',class:'scrim',onclick:() => closeSide()})
  ])
  motion()
  ui.observeInput()
  if (ui.dialog) render(modal, dialogContent(ui))
  else if (modal.childNodes.length) render(modal, [])
  restore()
  if (!overlay && !ui.dialog) acknowledgeVisible()
}

let acknowledged
function acknowledgeVisible() {
  const room = ui.data?.room
  if (!room || document.hidden || ui.dialog || ui.rail || (ui.info && !wide.matches)) return
  if (!ui.data.groups.find(g => g.id === room.id)?.unread) return
  const id = room.id + '/' + room.seq
  if (id === acknowledged) return
  try {
    kettu.postMessage({type:'seen',room:room.id,seq:room.seq})
    acknowledged = id
  } catch { /* Try again on the next render. */ }
}
document.addEventListener('visibilitychange',acknowledgeVisible)

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modal.open && !e.isComposing) {
    e.preventDefault()
    closeDialog()
    return
  }
  if (e.key !== 'Escape' || e.isComposing || modal.open || e.defaultPrevented) return
  if (ui.more) {
    ui.more = false
    draw()
    byId('more').focus()
  } else if (ui.rail || ui.info) closeSide()
})
document.addEventListener('pointerdown', e => {
  if (ui.more && !e.target.closest('#options,#more')) {
    ui.more = false
    draw()
  }
})
wide.onchange = () => { ui.info = wide.matches; draw() }
narrow.onchange = () => { ui.rail = false; draw() }
applyAvatarPalette(kettu.theme)
kettu.onTheme(theme => applyAvatarPalette(theme))
language(kettu.locale)
kettu.onLocale(locale => {
  language(locale)
  messages = cachedTranscript(ui)
  draw()
})
kettu.onMessage(receive)
connect()
watchRoster(document, window, () => kettu.postMessage({type:'sync'}))
