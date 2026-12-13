const uiToken=document.currentScript.dataset.uiToken
const el = id => document.getElementById(id)
const fields = ['mask','balances','includeNew','keptOnly','android']
let data, modelView = false, busy = false, reload = false
const collapsed = new Set()
function node(parent, tag, text, style) {
  const child = document.createElement(tag)
  if (style) child.className = style
  if (text) child.textContent = text
  parent.append(child)
  return child
}
function by(list,key) {
  const map=new Map()
  for (const item of list) {
    const k=key(item)
    if (!map.has(k)) map.set(k,[])
    map.get(k).push(item)
  }
  return map
}
function duration(time) {
  const minutes=Math.max(1,Math.round(Math.abs(time-Date.now())/60000))
  return minutes<60 ? minutes+' 分钟' : minutes<1440 ? +(minutes/60).toFixed(1)+' 小时' : +(minutes/1440).toFixed(1)+' 天'
}
function chips(parent, windows) {
  const list=node(parent,'div','','chips')
  if(!windows.length) node(list,'small','暂无有效读数')
  for (const w of windows) {
    const pill=node(list,'div','','pill')
    node(pill,'span',w.name+'  ')
    node(pill,'strong',w.text || '剩 '+Number(w.left.toFixed(1))+'%',w.left===0?'bad':'')
    if(w.held) node(pill,'span',' · 受长周期限制')
    else if(w.waves?.length) {
      const wave=w.waves[0]
      node(pill,'span',' · '+duration(wave.at)+'后'+(w.waves.length>1?' +'+Number(wave.gain.toFixed(1))+'%':'重置'))
      pill.title=w.waves.map(v=>duration(v.at)+'后 · '+v.count+' 个账号 · +'+Number(v.gain.toFixed(1))+'%').join('\n')
    } else if(w.reset>Date.now()) node(pill,'span',' · '+duration(w.reset)+'后重置')
  }
}
function allRows(){return data.groups.filter(g=>!g.balanceOnly).flatMap(g=>g.rows)}
function setRows(rows,on){
  const exceptions=new Set(data.prefs.exceptions)
  for(const row of rows) {
    if(on===data.prefs.includeNew) exceptions.delete(row.id)
    else exceptions.add(row.id)
  }
  save({exceptions:[...exceptions]})
}
function check(parent,rows,caption) {
  const label=node(parent,'label')
  const box=node(label,'input')
  box.type='checkbox'
  box.checked=rows.every(a=>a.checked)
  box.indeterminate=!box.checked && rows.some(a=>a.checked)
  box.onchange=()=>setRows(rows,box.checked)
  node(label,'b',caption)
  return label
}
function account(parent,a,readonly=false) {
  const row=node(parent,'div','','account')
  const label=readonly ? node(row,'div',a.label,'who') : check(row,[a],a.label)
  const text=readonly ? label : label.lastChild
  node(text,'small',[a.active?'正在使用':'',a.cached?'缓存':'',a.readAt?duration(a.readAt)+'前':''].filter(Boolean).join(' · '))
  chips(row,a.windows)
  const connected=data.adapter.state==='installed'
  node(row,'span',a.failed?'读取失败':a.visible?(connected?'已选同步':'待接入'):a.checked?'未输出':'未选',a.visible?'badge':'tag')
}
function vendorList(groups) {
  const strategy=[]
  for (const [name,plans] of by(groups,g=>g.provider)) {
    const rows=plans.flatMap(g=>g.rows), count=rows.filter(a=>a.checked).length
    const box=node(el('grid'),'div','','vendor')
    const head=node(box,'div','','grouphead')
    check(head,rows,name)
    const mode=plans[0].pool?'合并':({both:'账号与汇总',active:'仅在用'}[data.prefs.mode]||'逐个')
    node(head,'small',count+'/'+rows.length+' 已选 · '+mode)
    strategy.push(name+' '+count+' 号 → '+mode)
    for (const g of plans) {
      const line=node(box,'div','','account plan')
      check(line,g.rows,g.plan+' × '+g.rows.length)
      chips(line,g.totals)
      const btn=node(line,'button',collapsed.has(g.id)?'展开':'收起','collapse')
      btn.onclick=()=>{if(collapsed.has(g.id))collapsed.delete(g.id);else collapsed.add(g.id);renderRows()}
      if(!collapsed.has(g.id)) for(const a of g.rows) account(box,a)
    }
  }
  el('strategy').textContent=strategy.join('　')
}
function renderRows() {
  const groups=data.groups.filter(g=>!g.balanceOnly)
  const grid=el('grid')
  grid.replaceChildren()
  vendorList(groups)
  if(modelView) {
    const models=new Map()
    for(const g of groups) for(const a of g.rows) {
      for(const [pool,windows] of by(a.windows,w=>w.pool || g.provider+' 通用')) {
        if(!models.has(pool)) models.set(pool,[])
        models.get(pool).push({...a,label:g.provider+' · '+a.label,windows})
      }
    }
    grid.replaceChildren()
    for(const [name,rows] of models) {
      const box=node(grid,'div','','vendor')
      check(node(box,'div','','grouphead'),rows,name)
      rows.forEach(a=>account(box,a))
    }
  }
  if(!grid.children.length) node(grid,'p','暂无订阅额度。请确认 Magpie 已登录账号并刷新。')
  el('vendor').setAttribute('aria-pressed',!modelView)
  el('model').setAttribute('aria-pressed',modelView)
  const other=data.groups.filter(g=>g.balanceOnly)
  el('extra').hidden=!other.length
  el('otherCount').textContent=by(other,g=>g.provider).size+' 家 · '+(data.prefs.balances?'已选同步':'仅查看')
  const list=el('otherList')
  list.replaceChildren()
  for (const g of other) {
    const box=node(list,'div','','vendor')
    const head=node(box,'div','','grouphead')
    node(head,'b',g.provider+' · '+g.rows.length+' 个账号')
    if(g.totals.length) chips(head,g.totals)
    for(const a of g.rows) account(box,a,true)
  }
}
function draw(next) {
  data=next
  const prefs=data.prefs, link=data.adapter, connected=link.state==='installed'
  const size=data.cards?.length || 0
  const links={
    waiting:'等待 Kettu 退出 · 从托盘退出后会弹出 Windows 确认窗口',
    confirming:'等待本机确认 · 选择「是」才会修改 Kettu',
    upgrade:'检测到其他版本的接入 · 可从原版备份重新接入 0.5.0',
    installing:'正在备份和接入，请稍候再打开 Kettu',
    blocked:'接入未完成，请检查 Windows 确认窗口和安装目录权限后重试',
    ready:'未接入 · 已识别 Kettu '+link.version,installed:'已接入 Kettu '+link.version+' · 在「用量 → 套餐限额」查看',
    missing:'未找到 Kettu，请检查安装目录',multiple:'发现多个 Kettu，请在插件选项指定 kettuDir',
    unsupported:'无法确认全部模块或文件校验失败，已停止接入',backup:'备份缺失或不匹配，已暂停写入',unreadable:'无法检查 Kettu 安装目录',
  }
  el('connection').textContent=(links[link.state] || '暂时无法检测')+
    (link.structural?' · 结构匹配，未经实机验证':'')
  el('connection').className=connected?'green':''
  el('location').textContent=link.file || '未定位到本机资源文件'
  el('install').disabled=!connected && !['ready','upgrade','blocked'].includes(link.state)
  el('install').textContent=connected?'同步到 Kettu':link.state==='upgrade'?'重新接入':link.state==='waiting'?'等待退出':link.state==='confirming'?'等待确认':link.state==='installing'?'正在接入':'手动接入'
  el('restore').disabled=!connected && link.state!=='upgrade'
  el('syncInfo').textContent=(prefs.keptOnly?'每 30 秒同步 Magpie 缓存':'每 30 秒向 Magpie 请求最新额度')+' · Kettu 用量页打开时每 15 秒读取一次'
  el('status').className='running'+(data.error?' bad':'')
  el('status').textContent=data.error || (data.writtenAt ? '运行中 · '+(connected?'同步 ':'待接入 ')+size+' 项' : '正在读取…')
  el('count').textContent=(data.accounts??0)+' 个账号 · '+allRows().filter(a=>a.checked).length+' 个订阅已选 · 去重前 '+size+' 张卡片'
  el('settingsInfo').textContent='阈值 '+prefs.threshold+' · 窗口 '+prefs.windowSecs+' 秒 · 端口 '+data.port
  el('endpoint').textContent='Magpie '+data.origin+'　·　控制页端口 '+data.port
  el('autoHint').textContent='≤ '+prefs.threshold+' 个逐个显示，更多合并'
  el('threshold').value=prefs.threshold
  el('reset').value=prefs.reset
  el('unit').value=prefs.windowSecs%60===0?'60':'1'
  el('span').value=prefs.windowSecs/Number(el('unit').value)
  for(const key of fields) el(key).checked=prefs[key]
  el('android').disabled=false
  el('phoneStatus').textContent=!prefs.android?'已关闭':!connected?'等待电脑端接入':
    data.error?'等待同步成功':'已启用 · 手机端选择这台电脑或「全部」'
  for(const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',b.dataset.mode===prefs.mode)
  el('foot').textContent=(data.writtenAt?'上次读取 '+new Date(data.writtenAt).toLocaleTimeString()+' · ':'')+'每 30 秒更新一次。保留 Kettu 原有账号，汇总卡单独计数。'
  reload=false
  el('refresh').textContent='刷新'
  renderRows()
}
function notify(text) {
  el('message').textContent=text
  el('message').hidden=!text
}
function renewPage() {
  const url=new URL(location.href), now=Date.now()
  if(Math.abs(now-Number(url.searchParams.get('renew')))<60000) return false
  url.searchParams.set('renew',String(now))
  location.replace(url.href)
  return true
}
async function sync(path,patch) {
  if(busy) return
  busy=true
  const adapting=path.startsWith('adapter/')
  const headers={'X-UI-Token':uiToken}
  if(adapting) {
    headers['X-Action-Confirm']='local-dialog'
    notify('请在本机 Windows 确认窗口中操作。确认前，请从托盘退出 Kettu。')
  } else if(path!=='status') notify('')
  el('refresh').disabled=true
  if(path!=='status' && data) document.querySelector('main').inert=true
  try {
    const resp=await fetch('./'+path,{method:path==='status'?'GET':'POST',headers,body:patch?JSON.stringify(patch):undefined,cache:'no-store'})
    if(resp.status===403 && renewPage()) return
    if(!resp.ok) throw new Error(String(resp.status))
    const result=await resp.json()
    draw(result)
    if(result.notice) notify(result.notice)
    else if(path==='refresh') notify(result.error || '已更新本机额度快照。')
  } catch(err) {
    reload=true
    el('status').className='running bad'
    el('status').textContent=err.message==='403'?'页面授权失效':'插件服务连接失败'
    el('refresh').textContent='重新加载页面'
    if(adapting) notify('操作结果未确认，请重新加载后检查连接状态。')
  } finally {
    busy=false
    el('refresh').disabled=false
    if(data) document.querySelector('main').inert=false
  }
}
function save(patch){if(data) sync('settings',patch)}
for(const id of fields) el(id).onchange=()=>{
  const patch={[id]:el(id).checked}
  if(id==='includeNew') patch.exceptions=allRows().filter(a=>a.checked!==patch.includeNew).map(a=>a.id)
  save(patch)
}
el('modes').onclick=e=>{const b=e.target.closest('[data-mode]');if(b)save({mode:b.dataset.mode})}
el('advanced').onclick=e=>{const v=e.target.dataset.limit;if(v)save({threshold:Number(v)})}
el('threshold').onchange=()=>save({threshold:Number(el('threshold').value)})
el('reset').onchange=()=>save({reset:el('reset').value})
el('span').onchange=el('unit').onchange=()=>save({windowSecs:Math.round(Number(el('span').value)*Number(el('unit').value))})
el('vendor').onclick=()=>{modelView=false;if(data)renderRows()}
el('model').onclick=()=>{modelView=true;if(data)renderRows()}
function tier(p){
  return [/ultra|promax|20x|500/i,/enterprise|max|heavy|pro.?200/i,/pro|team|business/i,/plus|standard|basic/i,/go|mini|starter/i,/free|trial/i].findIndex(r=>r.test(p))+1 || 4
}
el('quick').onclick=e=>{
  const pick=e.target.dataset.pick
  if(!pick || !data) return
  if(pick==='all'||pick==='none') return save({includeNew:pick==='all',exceptions:[]})
  const selected=[]
  for(const plans of by(data.groups.filter(g=>!g.balanceOnly),g=>g.provider).values()){
    const best=Math.min(...plans.map(g=>tier(g.plan)))
    for(const g of plans) for(const a of g.rows)
      if(pick==='active'?a.active:tier(g.plan)===best) selected.push(a.id)
  }
  save({includeNew:false,exceptions:selected})
}
el('install').onclick=()=>sync(data.adapter.state==='installed'?'refresh':'adapter/install')
el('restore').onclick=()=>sync('adapter/restore')
el('refresh').onclick=()=>reload?location.reload():sync('refresh')
sync('status')
function poll(){
  const pending=['waiting','confirming','installing'].includes(data?.adapter.state)
  setTimeout(async()=>{
    const editing=document.activeElement?.matches?.('input[type=number],select')
    if(!editing) await sync('status')
    poll()
  },pending || !data ? 2500 : 15000)
}
poll()
