import { t } from './i18n.js'

const ICONS = {
    plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', menu: 'M4 7h16M4 12h16M4 17h16',
    search: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-3.6-3.6', more: 'M5 12h.01M12 12h.01M19 12h.01',
    users: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M2.5 20c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6M15.5 4.8a3.2 3.2 0 0 1 0 6.4M17.5 14.6c2.4.6 4 2.6 4 5.4',
    note: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', up: 'M12 19V5M5.5 11.5L12 5l6.5 6.5', stop: 'M8 8h8v8H8z',
    alert: 'M12 4l9 16H3zM12 10v4.5M12 17.5h.01', monitor: 'M4 5h16v11H4zM8 20h8M12 16v4', panel: 'M4 5h16v14H4zM15 5v14',
    trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13', at: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M16 8v5a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.5 7.1',
    share: 'M3.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8',
    open: 'M14 5h5v5M19 5l-8 8M12 7H6v11h11v-6', route: 'M4 7h4l8 10h4M16 7h4M4 17h4', reply: 'M6 5v6a4 4 0 0 0 4 4h8M14 11l4 4-4 4',
    clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2', group: 'M4 5h12v9H9l-4 3.5V14H4zM18 9h2v9h-1v3l-3.5-3H12',
    reload: 'M19 12a7 7 0 1 1-2.1-5M19 4v4h-4', down: 'M6 9l6 6 6-6',
}

export const byId = id => document.getElementById(id)
export function h(tag, attrs, ...content) {
  const children = content.flat(Infinity).filter(x => x != null && x !== false)
  return {tag, attrs, children}
}
export const box = (cls, ...children) => h('div', {class:cls}, children)
export const span = (cls, ...children) => h('span', {class:cls}, children)

export function icon(name, size = 16) {
  return h('svg', {
    viewBox:'0 0 24 24', width:size, height:size, fill:'none', stroke:'currentColor',
    'stroke-width':name === 'more' ? 3 : 1.8, 'stroke-linecap':'round',
    'stroke-linejoin':'round', 'aria-hidden':'true'
  }, h('path', {d:ICONS[name]}))
}

export function button(label, glyph, onclick, cls = '', attrs = {}) {
  const text = t(label)
  const iconOnly = cls.split(' ').includes('icon')
  return h('button', {
    type:'button', class:'btn ' + cls, onclick, 'aria-label':text,
    title:iconOnly ? text : null, ...attrs
  }, glyph && icon(glyph), !iconOnly && span('label', text))
}

function avatarColor(key) {
  if (!key) return ''
  let hash = 0
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash, 31) + key.charCodeAt(i)
  }
  const slot = (hash ^ (hash >>> 16)) & 3
  return ' c' + (slot + 1)
}

export function avatar(name, key, size = '', state = '') {
  const color = avatarColor(key)
  const initial = Array.from(name || '?')[0].toUpperCase()
  return span('avatar ' + size + color, initial, state && span('dot ' + state))
}

// Reconcile siblings by stable IDs. Never reset an unchanged input, text node or selection.
function setProps(node, previous, next) {
  for (const key of new Set([...Object.keys(previous), ...Object.keys(next)])) {
    if (key === 'key' || previous[key] === next[key]) continue
    const value = next[key]
    if (key.startsWith('on')) {
      const type = key.slice(2)
      if (previous[key]) node.removeEventListener(type, previous[key])
      if (value) node.addEventListener(type, value)
    } else if (key === 'value') {
      if (node.value !== value && !node.composing) node.value = value ?? ''
    } else if (value == null || value === false) node.removeAttribute(key)
    else node.setAttribute(key, value === true ? '' : String(value))
  }
}

export function render(parent, children) {
  const old = new Map(Array.from(parent.childNodes, node => [node.renderKey, node]))
  const wanted = children.filter(child => child != null && child !== false)
  const keys = wanted.map((item, i) => item.attrs?.key ?? item.attrs?.id ?? i)
  const keep = new Set(keys)
  for (const [key, node] of old) if (!keep.has(key)) node.remove()

  let cursor = parent.firstChild
  wanted.forEach((item, i) => {
    const key = keys[i]
    let node = old.get(key)
    if (node && (node.localName || undefined) !== item.tag) {
      if (cursor === node) cursor = node.nextSibling
      node.remove()
      node = null
    }
    if (!node) {
      if (!item.tag) node = document.createTextNode(String(item))
      else if (item.tag === 'svg' || parent.namespaceURI === 'http://www.w3.org/2000/svg') {
        node = document.createElementNS('http://www.w3.org/2000/svg', item.tag)
      } else node = document.createElement(item.tag)
      node.renderKey = key
    }
    if (item.tag && node.renderTree !== item) {
      node.renderTree = item
      setProps(node, node.renderProps || {}, item.attrs)
      node.renderProps = item.attrs
      render(node, item.children)
    } else if (!item.tag && node.data !== String(item)) node.data = String(item)
    if (node !== cursor) parent.insertBefore(node, cursor)
    cursor = node.nextSibling
  })
}
