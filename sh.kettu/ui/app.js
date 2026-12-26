const $=id=>document.getElementById(id)
const input=$('input'), drafts=new Map()
let state,r,panel='',posting='',logKey='',peer='',query='',matchIndex=0,lastRoster='',menuStart=-1
function el(tag,text='',cls=''){
  const x=document.createElement(tag);x.textContent=text;x.className=cls;return x
}
function button(label,fn,cls=''){
  const x=el('button',label,cls);x.onclick=fn;return x
}
function avatar(name,key=''){
  const n=[...key].reduce((a,c)=>a+c.codePointAt(0),0)
  return el('span',Array.from(name)[0]?.toUpperCase()||'群','avatar g'+n%5)
}
function post(type,extra={}){kettu.postMessage({type,room:r?.id,...extra})}
function field(value,placeholder,max=140){
  const x=el('input');x.value=value;x.placeholder=placeholder;x.maxLength=max;x.setAttribute('aria-label',placeholder);return x
}
function row(...items){const div=el('div','','row');div.append(...items);return div}
function confirmButton(label,fn){
  let t
  const b=button(label,()=>{
    if(t){clearTimeout(t);t=null;fn();return}
    b.textContent='确认'+label+'？'
    t=setTimeout(()=>{b.textContent=label;t=null},3000)
  },'danger')
  return b
}
function closePanel(){
  panel='';$('drawer').hidden=true;$('shade').hidden=true;$('sidebar').classList.remove('show')
}
function openPanel(kind){
  if(!state)return
  closePanel();panel=kind;query=''
  $('drawer').hidden=false;$('shade').hidden=false
  $('notice').textContent=''
  drawPanel()
}
function drawPanel(){
  if(!panel)return
  const p=$('panel'),top=p.scrollTop
  p.replaceChildren()
  $('panelTitle').textContent={create:'新建群聊',add:'邀请成员',members:'群成员与职责',memory:'群记忆',sharing:'跨机共享'}[panel]
  if(panel==='create'){
    const title=field('','群聊名称',32)
    const create=()=>post('create',{title:title.value})
    title.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')create()}
    p.append(row(title,button('创建',create,'primary')));title.focus()
  }
  if(panel==='memory'){
    const text=el('textarea');text.value=r.memory;text.rows=12;text.maxLength=1500
    text.placeholder='写下需要每位成员记住的决定、项目背景和分工…'
    p.append(el('p','共享笔记会随每次发言提供给成员。系统还会自动附上最近的对话和与问题相关的旧消息节选。'),text,
      row(button('保存笔记',()=>post('memory',{text:text.value}),'primary')),
      el('small','每个群独立保存。新成员也可能看到入群前的讨论。请勿在这里存放密钥或私聊内容。'))
  }
  if(panel==='members'){
    const name=field(r.title,'群聊名称',32)
    p.append(row(name,button('改名',()=>post('rename',{title:name.value}))),row(button('＋ 邀请成员',()=>openPanel('add'),'primary'),button('跨机共享',()=>openPanel('sharing'))),
      el('p','编辑群内职责可提高自动匹配准确度。群内可直接互相 @。额外开启主动求助后，该 Bot 的个人会话可查看群分工和笔记节选、在群里公开提问并取回答复。移出会停止本群当前轮次和排队消息。'))
    for(const b of r.people){
      const box=el('div','','box'),data=el('div','','grow'),role=field(b.role,'群内职责，如后端、数据库、接口设计')
      data.append(el('b',b.name),el('small','@'+b.tag+' · '+b.label))
      box.append(row(avatar(b.name,b.tag),data,button('@',()=>{closePanel();mention(b.tag)}),
        confirmButton('移出',()=>post('remove',{key:b.key}))),
        row(role,button('保存',()=>post('role',{key:b.key,role:role.value}))))
      const auth=()=>post('authorize',{key:b.key,on:!b.canAsk})
      box.append(row(el('small','从个人会话主动求助','grow'),b.canAsk?button('已开启 · 关闭',auth):confirmButton('开启',auth)))
      p.append(box)
    }
  }
  if(panel==='add'){
    const find=field(query,'搜索名字、职责或电脑')
    const list=el('div')
    const show=()=>{
      list.replaceChildren()
      const free=state.bots.filter(b=>!r.people.some(m=>m.key===b.key)&&[b.name,b.role,b.handle,b.label].join(' ').toLowerCase().includes(query.toLowerCase()))
      if(!free.length)list.append(el('p','暂无可邀请成员。可刷新列表或到另一台电脑开启共享。'))
      for(const b of free){
        const box=el('div','','box'),info=el('div','','grow')
        info.append(el('b',b.name),el('small','@'+b.handle+' · '+b.label))
        box.append(row(avatar(b.name,b.handle),info,button('加入',()=>post('invite',{key:b.key}),'primary')),
          el('small',b.role||'加入后可在成员页填写职责'))
        list.append(box)
      }
    }
    find.oninput=()=>{query=find.value;show()}
    p.append(row(button('查找配对电脑',()=>{post('scan');$('notice').textContent='正在查询已配对电脑…'}),button('共享设置',()=>openPanel('sharing'))),
      el('p','新成员可接收本群的共享笔记和过往发言节选。远端电脑需安装同版插件并向本机共享成员。'))
    for(const h of state.hosts)p.append(el('small',h.name+' · '+(!h.online?'离线':h.found===undefined?'在线，未收到清单':'已共享 '+h.found+' 位')))
    p.append(find,list);show()
  }
  if(panel==='sharing'){
    p.append(el('p','在 Bot 所在的电脑设置。选择一台受信任的配对电脑，逐个授权它查看成员简介、发起只读群聊任务并收取这些任务的回答。默认不共享。'))
    const select=el('div')
    const targets=state.hosts.slice()
    for(const x of state.shared)if(!targets.some(h=>h.id===x.host))targets.push({id:x.host,name:x.host,online:false})
    p.append(row(el('b','接收共享的电脑','grow'),button('刷新',()=>post('open'))))
    for(const h of targets){
      const hostButton=button(h.name+' · '+(h.online?'在线':'离线')+' · '+h.id.slice(-6),()=>{peer=h.id;drawPanel()},peer===h.id?'primary':'')
      hostButton.setAttribute('aria-pressed',String(peer===h.id))
      select.append(row(hostButton))
    }
    p.append(select)
    if(!targets.length)p.append(el('small','未找到已配对电脑，请先在 Kettu 完成双向配对。'))
    if(peer){
      const bots=state.bots.filter(b=>b.host==='local')
      for(const x of state.shared.filter(x=>x.host===peer))if(!bots.some(b=>b.id===x.id))bots.push({id:x.id,name:'不可用成员',handle:x.id})
      for(const b of bots){
        const on=state.shared.some(x=>x.id===b.id&&x.host===peer)
        const info=el('div','','grow')
        info.append(el('b',b.name),el('small','@'+b.handle))
        const change=()=>post('share',{host:peer,id:b.id,on:!on})
        p.append(row(info,on?button('取消共享 @'+b.handle,change,'danger'):confirmButton('共享 @'+b.handle,change)))
      }
    }
  }
  p.scrollTop=top
}
function drawLog(){
  const key=[r.id,r.seq,r.people.length].join('/')
  if(logKey===key)return
  const log=$('log'),follow=log.scrollHeight-log.clientHeight-log.scrollTop<90||!logKey.startsWith(r.id+'/')
  logKey=key;log.replaceChildren()
  for(const m of r.log){
    if(m.kind==='system'){log.append(el('div',m.text,'event'));continue}
    const mine=m.kind==='owner',line=el('article','',mine?'msg me':'msg')
    const body=el('div','','body'),head=el('div','','meta')
    const d=new Date(m.at)
    head.append(el('span',m.who))
    if(m.tag)head.append(r.people.some(b=>b.tag===m.tag)?button('@'+m.tag,()=>mention(m.tag)):el('span','@'+m.tag))
    head.append(el('time',d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})))
    body.append(head,el('p',m.text));line.append(avatar(m.who,m.tag),body);log.append(line)
  }
  if(!r.people.length){
    const start=el('div','','intro')
    start.append(avatar('群'),el('h2','邀请第一位群成员'),el('p','从本机或已配对电脑添加 Bot。写好各自的职责，发消息时就能自动找到合适的人。'),
      button('＋ 邀请成员',()=>openPanel('add'),'primary'))
    log.append(start)
  }
  if(follow||r.log.at(-1)?.kind==='owner')log.scrollTop=log.scrollHeight
}
function enable(){
  $('send').disabled=!!posting||!input.value.trim()||!r?.people.length
  $('hint').textContent=/[@＠]/.test(input.value)?'优先点名 · Shift + Enter 换行':'按职责匹配 · Enter 发送'
}
function mention(tag,start=input.selectionStart){
  const suffix=input.value.slice(input.selectionEnd)
  const left=input.value.slice(0,start)
  const before=left+(/[^\s]$/.test(left)?' ':'')+'@'+tag+' '
  input.value=before+suffix;input.focus();input.setSelectionRange(before.length,before.length)
  $('suggest').hidden=true;enable()
}
function suggest(){
  const box=$('suggest'),prev=input.value.slice(0,input.selectionStart)
  const m=prev.match(/[@＠]([\w-]*)$/)
  box.replaceChildren();box.hidden=true
  if(!m||!r?.people.length)return
  menuStart=prev.length-m[0].length
  const choices=r.people.map(b=>[b.tag,b.name+' · '+(b.role||b.label)]).concat([['所有人','全员依次发言']]).filter(x=>x.join(' ').toLowerCase().includes(m[1].toLowerCase()))
  if(!choices.length)return
  box.hidden=false;matchIndex=0
  for(const [tag,name] of choices){
    const item=button('@'+tag+'　'+name,()=>mention(tag,menuStart))
    item.onmousedown=e=>e.preventDefault()
    box.append(item)
  }
  box.firstChild.className='focus'
}
function send(){
  if($('send').disabled)return
  posting=Date.now().toString(36)+Math.random().toString(36).slice(2)
  post('send',{client:posting,text:input.value});input.readOnly=true;enable()
}
input.oninput=()=>{enable();suggest()}
input.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return
  const menu=$('suggest')
  if(!menu.hidden){
    if(e.key==='Escape'){menu.hidden=true;return}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();const items=menu.children;items[matchIndex].className=''
      matchIndex=(matchIndex+items.length+(e.key==='ArrowDown'?1:-1))%items.length
      items[matchIndex].className='focus';items[matchIndex].scrollIntoView({block:'nearest'});return
    }
    if(e.key==='Tab'||(e.key==='Enter'&&!e.shiftKey)){e.preventDefault();menu.children[matchIndex].click();return}
  }
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}
}
$('at').onclick=()=>{input.focus();input.setRangeText('@',input.selectionStart,input.selectionEnd,'end');suggest()}
$('send').onclick=send
$('stop').onclick=()=>post('stop',{token:r.live})
$('new').onclick=()=>openPanel('create')
$('manage').onclick=()=>openPanel('members')
$('sharing').onclick=()=>openPanel('sharing')
$('pin').onclick=()=>openPanel('memory')
$('add').onclick=()=>openPanel('add')
$('close').onclick=$('shade').onclick=closePanel
$('switch').onclick=()=>{$('sidebar').classList.add('show');$('shade').hidden=false}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePanel()})
document.addEventListener('click',e=>{if(![input,$('at')].includes(e.target))$('suggest').hidden=true})
kettu.onMessage(s=>{
  const switched=r?.id!==s.room.id
  if(posting&&(s.accepted===posting||s.error||switched)){
    if(s.accepted===posting)input.value=''
    posting='';input.readOnly=false
  }
  if(switched){
    if(r)drafts.set(r.id,input.value)
    input.value=drafts.get(s.room.id)||'';closePanel();$('suggest').hidden=true
  }
  state=s;r=s.room
  $('groups').replaceChildren()
  for(const g of s.groups){
    const t=button('',()=>{closePanel();post('pick',{id:g.id})},'thread'+(g.id===r.id?' selected':''))
    const text=el('div','','grow')
    text.append(el('b',g.title),el('small',g.live?'正在讨论…':g.last||g.n+' 位成员'))
    t.append(avatar(g.title),text);$('groups').append(t)
  }
  $('title').textContent=r.title;$('count').textContent=r.people.length+' 位 Bot'+(r.waiting?' · '+r.waiting+' 条排队':'')
  $('stop').hidden=!r.live&&!r.waiting
  $('feedback').textContent=s.error||r.note||s.warning||''
  $('feedback').className=s.error?'error':''
  drawLog();enable()
  const rosterKey=JSON.stringify([s.bots,s.shared,s.hosts,r.people])
  if(panel){
    if(s.done==='memory')closePanel()
    else if(rosterKey!==lastRoster||s.done==='role'||s.done==='rename')drawPanel()
    $('notice').textContent=s.error||s.warning||({role:'职责已保存',share:'已更新共享权限',invite:'已加入群聊',rename:'群名已更新'}[s.done])||''
    $('notice').className=s.error?'error':''
  }
  lastRoster=rosterKey
})
post('open')
