// Keep the script's ASCII handle boundaries, including the email exclusions.
const mentions = /(?:^|[^a-z0-9_.+%-])[@＠]([a-z0-9][a-z0-9_-]*)/gi

export function recipients(value, people) {
  const text = value.trim().slice(0, 1800)
  const tags = [...new Set(Array.from(text.matchAll(mentions), m => m[1].toLowerCase()))]
  if (tags.includes('all') || /[@＠]所有人/.test(text)) {
    return {mode:'all', tags:people.map(b => b.tag)}
  }
  const unknown = tags.find(tag => !people.some(b => b.tag === tag))
  if (unknown) return {error:{code:'unknown_tag', a:{tag:unknown}}}
  if (!tags.length && /(?:^|\s)[@＠]/.test(text)) return {error:{code:'invalid_mention', a:{}}}
  return {mode:tags.length ? 'mention' : 'auto', tags}
}

export function atCursor(text, end) {
  const match = text.slice(0, end).match(/(?:^|[^a-z0-9_.+%-])([@＠])([\w-]*|所|所有|所有人)$/i)
  if (!match) return null
  return { start:end - match[2].length - 1, end, query:match[2].toLowerCase() }
}

const pad = n => String(n).padStart(2, '0')
export function elapsed(since, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  return Math.floor(seconds / 60) + ':' + pad(seconds % 60)
}
export function clock(at) {
  const date = new Date(at)
  return pad(date.getHours()) + ':' + pad(date.getMinutes())
}
export function day(at, now = Date.now()) {
  const date = new Date(at)
  const today = new Date(now)
  if (today.toDateString() === date.toDateString()) return ['today']
  today.setDate(today.getDate() - 1)
  if (today.toDateString() === date.toDateString()) return ['yesterday']
  return ['date', {month:date.getMonth() + 1, day:date.getDate()}]
}

// Output contains plain strings and an allowlist of element types, never HTML.
export function highlights(text, tags) {
  const parts = []
  let from = 0
  for (const match of text.matchAll(mentions)) {
    const tag = match[1]
    if (!tags.has(tag.toLowerCase())) continue
    const end = match.index + match[0].length
    const start = end - tag.length - 1
    if (start > from) parts.push(text.slice(from, start))
    parts.push({type:'mark', children:[text.slice(start, end)]})
    from = end
  }
  if (from < text.length) parts.push(text.slice(from))
  return parts
}

function inline(text, tags, depth = 0) {
  if (depth > 4) return highlights(text, tags)
  const token = /`([^`\n]+)`|\[([^\]]+)\]\(([^)\n]+)\)|https?:\/\/[^\s]+|(\*\*|__|\*|_)(?=\S)([^\n]+?)\4/g
  let from = 0
  const parts = []
  for (const match of text.matchAll(token)) {
    const [whole, code, label, url, marker, body] = match
    if (marker?.startsWith('_') && /\w/.test(text[match.index - 1] || '')) continue
    parts.push(...highlights(text.slice(from, match.index), tags))
    if (code) parts.push({type:'code', children:[code]})
    else if (label) parts.push(label + ' (' + url + ')')
    else if (marker) parts.push({
      type:marker.length === 2 ? 'strong' : 'em',
      children:inline(body, tags, depth + 1)
    })
    else parts.push(whole)
    from = match.index + whole.length
  }
  return parts.concat(highlights(text.slice(from), tags))
}

const fence = /^\s*(```|~~~)/
const bullet = /^(\s*)([-+*]|\d+[.)])\s+(.+)$/
const quote = /^\s*>\s?/
const heading = /^#{1,6}\s+/

export function markdown(text, tags = new Set()) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let i = 0

  function list(first, nested) {
    const type = /^\d/.test(first[2]) ? 'ol' : 'ul'
    const children = []
    while (i < lines.length) {
      const item = lines[i].match(bullet)
      if (!item || item[1].length < first[1].length) break
      if (item[1].length > first[1].length && !nested) {
        children.at(-1).children.push(list(item, true))
        continue
      }
      if (/^\d/.test(item[2]) !== (type === 'ol')) break
      children.push({type:'li', children:inline(item[3], tags)})
      i++
    }
    return {type, children}
  }

  while (i < lines.length) {
    const line = lines[i]
    const start = line.match(fence)
    const item = line.match(bullet)
    if (start) {
      const code = []
      i++
      while (i < lines.length && lines[i].trim() !== start[1]) code.push(lines[i++])
      i++
      blocks.push({type:'pre', children:[{type:'code', children:[code.join('\n')]}]})
    } else if (item) {
      blocks.push(list(item, false))
    } else if (heading.test(line)) {
      blocks.push({type:'p', children:[{type:'strong', children:inline(line.replace(heading,''), tags)}]})
      i++
    } else if (!line.trim()) {
      i++
    } else {
      const quoted = quote.test(line)
      const body = [line.replace(quote,'')]
      i++
      while (i < lines.length && lines[i].trim() && quote.test(lines[i]) === quoted &&
             ![heading, bullet, fence].some(re => re.test(lines[i]))) {
        body.push(lines[i++].replace(quote,''))
      }
      blocks.push({type:quoted ? 'blockquote' : 'p', children:inline(body.join('\n'), tags)})
    }
  }
  return blocks
}

export function turnStates(round) {
  const states = new Map()
  if (!round) return states
  for (const tag of round.route.tags) states.set(tag, 'inQueue')
  for (const tag of round.done) states.set(tag, 'answered')
  for (const tag of round.failed) states.set(tag, 'unfinishedState')
  for (const tag of round.queue) states.set(tag, 'inQueue')
  if (round.current) {
    const {tag, state} = round.current
    const labels = {working:'replying', host:'waitingHost', queued:'inQueue'}
    states.set(tag, labels[state] || state)
  }
  return states
}
