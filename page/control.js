const uiToken=document.currentScript.dataset.uiToken
const el = id => document.getElementById(id)
const fields = ['mask','balances','includeNew','keptOnly','android','androidUsage']
let data, modelView = false, busy = false, reload = false
const collapsed = new Set()
// Motion: the page enters once on first load; later 1 s redraws must not replay it.
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let booted = false
document.body?.classList.add('booting')
// Segmented controls: one thumb slides under whichever segment is pressed.
function syncThumbs() {
  for (const tabs of document.querySelectorAll('.tabs')) {
    const on = tabs.querySelector('button[aria-pressed="true"]')
    if (!on) { tabs.removeAttribute('data-thumb'); continue }
    tabs.style.setProperty('--x', on.offsetLeft + 'px')
    tabs.style.setProperty('--w', on.offsetWidth + 'px')
    tabs.setAttribute('data-thumb', '')
  }
}
if (typeof MutationObserver === 'function' && typeof window !== 'undefined' && document.body) {
  new MutationObserver(syncThumbs).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] })
  window.addEventListener('resize', syncThumbs)
}
// Numbers glide from what is on screen to the new value, so a new target interrupts cleanly.
function tween(node, target, format) {
  if (node.frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(node.frame)
  node.frame = 0
  const from = node.shown
  node.shown = target
  if (from === undefined || from === target || reduceMotion || typeof requestAnimationFrame !== 'function') {
    node.textContent = format(target)
    return
  }
  const start = performance.now()
  const step = now => {
    const t = Math.min(1, (now - start) / 600), eased = 1 - Math.pow(1 - t, 3)
    node.shown = from + (target - from) * eased
    node.textContent = format(Math.round(node.shown))
    node.frame = t < 1 ? requestAnimationFrame(step) : 0
  }
  node.frame = requestAnimationFrame(step)
}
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
// The remaining share fills the capsule. Capsules are rebuilt on every redraw, so the
// last share is remembered per window: a changed value starts from its old width and
// glides to the new one instead of jumping.
const lastShare = new Map()
function meter(pill, key, left) {
  if (typeof left !== 'number' || !pill.style) return
  const now = Math.min(100, Math.max(0, left)), before = lastShare.get(key)
  lastShare.set(key, now)
  if (before === undefined || before === now || reduceMotion || typeof requestAnimationFrame !== 'function') {
    pill.style.setProperty('--p', now + '%')
    return
  }
  pill.style.setProperty('--p', before + '%')
  void pill.offsetWidth // commit the old width before the transition target is set
  requestAnimationFrame(() => pill.style.setProperty('--p', now + '%'))
}
function chips(parent, windows, key = '') {
  const list=node(parent,'div','','chips')
  if(!windows.length) node(list,'small','暂无有效读数')
  for (const w of windows) {
    const pill=node(list,'div','','pill')
    meter(pill, key + '|' + w.name + '|' + (w.pool || ''), w.left)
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
  chips(row,a.windows,'a'+a.id)
  const connected=data.adapter.state==='installed'
  const selected=connected?(data.adapter.features?.plans===false?'已选预览':'已选同步'):'待接入'
  node(row,'span',a.failed?'读取失败':a.visible?selected:a.checked?'未输出':'未选',a.visible?'badge':'tag')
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
      chips(line,g.totals,'g'+g.id)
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
    if(g.totals.length) chips(head,g.totals,'o'+g.id)
    for(const a of g.rows) account(box,a,true)
  }
}
let usageDays=1, usageView='smart', usageBreak='model', deviceKey='all', rangeRequest=0
const openFees=new Set()
function feeDetails(tr,model,m,fmt) {
  const cell=tr.lastElementChild
  const amount=cell.textContent
  cell.replaceChildren()
  const toggle=node(cell,'button',amount,'feeToggle')
  toggle.setAttribute('aria-label',model.model+' '+amount+' 费用明细')
  const detail=node(tr.parentNode,'tr')
  const panel=node(detail,'td')
  panel.colSpan=tr.children.length
  const list=node(panel,'div','','feeList')
  for(const [key,label] of [['input','普通输入'],['output','输出'],['read','缓存读取'],['write','普通缓存写入'],['write1h','一小时缓存写入']]) {
    const count=key==='write'?m.write-m.write1h:m[key]
    if(!count) continue
    const rate=model.rates[key]
    const price=(rate*1e6).toLocaleString('zh-CN',{maximumFractionDigits:8})
    const part=node(list,'div')
    node(part,'small',label+' · '+fmt(count)+' Token')
    node(part,'div','每百万 US$'+price+' · 小计 US$'+(count*rate).toFixed(4))
  }
  function show(open) {
    toggle.setAttribute('aria-expanded',open)
    detail.hidden=!open
    if(open) openFees.add(model.model)
    else openFees.delete(model.model)
  }
  toggle.onclick=()=>show(detail.hidden)
  show(openFees.has(model.model))
}
function remoteTTL(){return Math.max(105000,data.prefs.syncSeconds*1000+45000)}
function devicePreview(all) {
  const tabs=el('usageDevices'), devices=all.devices??[]
  tabs.replaceChildren()
  tabs.hidden=!devices.length
  const selected=devices.find(d=>d.key===deviceKey)
  if(!selected) deviceKey='all'
  if(devices.length) {
    for(const d of [{key:'all',name:'全部电脑'},...devices]) {
      const b=node(tabs,'button',d.name)
      b.setAttribute('aria-pressed',d.key===deviceKey)
      b.onclick=()=>{deviceKey=d.key;usageBreak='model';renderUsage()}
    }
  }
  const remote=selected?.remote
  el('scopeTitle').textContent=remote?selected.name+' · 远程用量对照':selected?'这台电脑 · 用量对照':'全部电脑 · 用量对照'
  return selected??all
}

function remoteView(compare,view) {
  const {total,models,at}=compare
  const fmt=n=>n.toLocaleString('zh-CN')
  const smart=view==='smart'
  const gateway=view==='magpie'
  const match=usageBreak==='match'
  const box=el('remoteSummary')
  const sorted=models.filter(r=>r[view]).sort((a,b)=>b[view]-a[view])
  for(const r of sorted) {
    const row=node(box,'div','','remoteModel')
    node(row,'span',r.model)
    const track=node(row,'div','','track')
    for(const [value,cls] of [[gateway?0:r.native,''],[gateway?r.magpie:smart?r.added:0,'extra']]) {
      if(value) node(track,'i','',cls).style.width=(100*value/total[view])+'%'
    }
    node(row,'span',(100*r[view]/total[view]).toFixed(1)+'%')
  }
  const head=el('usageHead'), body=el('usageRows')
  head.replaceChildren()
  body.replaceChildren()
  const columns=match?['模型','Kettu','Magpie','估算重复','合并 Token']:smart?
    ['模型','Kettu 保留','Magpie 补入','合并 Token']:['模型',gateway?'Magpie Token':'Kettu Token']
  const tr=node(head,'tr')
  for(const label of columns) node(tr,'th',label)
  for(const m of match?models:sorted) {
    const row=node(body,'tr')
    node(row,'td',m.model)
    for(const n of match?[m.native,m.magpie,m.overlap,m.smart]:smart?[m.native,m.added,m.smart]:[m[view]]) node(row,'td',fmt(n))
  }
  if(!body.children.length) node(node(body,'tr'),'td','此范围暂无记录').colSpan=columns.length
  el('usageNote').textContent=new Date(at).toLocaleTimeString()+' 更新'
}
function supportsUsage(adapter,feature) {
  if(adapter.features) return adapter.features[feature]===true
  return adapter.experimental || ['0.1.68','0.1.69','0.1.70','0.1.71','0.1.72','0.1.73','0.1.74','0.1.75','0.1.76','0.1.77','0.1.78','0.1.80','0.1.81','0.1.82'].includes(adapter.version)
}
function renderUsage() {
  const all=data.usageStats
  el('usageStatus').textContent=(data.usageStatus||'正在读取')+(all?' · 本机读取 '+new Date(all.writtenAt).toLocaleTimeString():'')
  const target=data.prefs.chartMode
  el('chartMode').value=target
  const adapter=data.adapter
  const live=supportsUsage(adapter,'chart')
  const compatible=live || (!adapter.features && adapter.version==='0.1.67')
  const linked=adapter.state==='installed' && compatible
  el('chartState').textContent=target==='native'?'Kettu 保留原生统计':
    adapter.features?.chart===false?'图表暂用 Kettu 原生统计，等待插件更新':
    !linked?(compatible?'请先重新接入 Kettu':'需 Windows Kettu'):
    !all || (target==='smart'&&!all.db)?'统计暂不可用，保留原生数据':live?'已生成图表数据 · 打开用量页后跟随同步更新':'此版本 Kettu 每 30 秒读取图表'
  el('usageRange').hidden=!all
  el('usageBody').hidden=!all
  if(!all) {
    for(const id of ['usageTrend','usageHead','usageRows','usageAxis','usageNote','usageDevices','remoteSummary','scopeTitle']) el(id).replaceChildren()
    for(const n of el('usageViews').querySelectorAll('strong,small')) n.textContent=''
    return
  }
  const stats=devicePreview(all)
  const currentPeriod=stats.periods[usageDays]??stats.periods[1]
  const {overall:g,points,models,remoteInfo:remote,comparison:compare}=currentPeriod
  const historical=compare && Date.now()-compare.at>remoteTTL()
  const available=stats.db || !!compare
  const view=available?usageView:'magpie'
  const detailMatches=!compare || (compare.total.magpie===g.magpie.tokens &&
    compare.models.every(r=>r.magpie===(models.find(m=>m.model===r.model)?.magpie.tokens??0)))
  // The address-only subset may be far smaller than the last complete
  // session-based comparison. Keep all three cards on the same snapshot.
  const detailed=view==='magpie' && detailMatches
  if(historical) el('usageStatus').textContent+=' · 显示上次远程汇总'
  el('usageBreakdown').hidden=!!stats.remote && !compare
  if(stats.remote && !compare) usageBreak='model'
  const fmt=n=>n.toLocaleString('zh-CN')
  const known=m=>m.tokens-(m.remoteTokens??0)
  const pct=m=>m.input+m.read?(m.read*100/(m.input+m.read)).toFixed(2)+'%':'—'
  const selected=(group,id=view)=>group[id]
  const cost=m=>!known(m)||known(m)===m.unpriced?'—':'US$'+m.cost.toFixed(2)+(m.unpriced?'*':'')
  for(const b of el('usageRange').children) b.setAttribute('aria-pressed',b.dataset.range===String(usageDays))
  for(const b of el('usageBreakdown').children) b.setAttribute('aria-pressed',b.dataset.break===usageBreak)
  for(const b of el('usageViews').children) {
    const id=b.dataset.view
    b.hidden=false
    const m=selected(g,id)
    b.disabled=!available && id!=='magpie'
    b.setAttribute('aria-pressed',view===id)
    const strong=b.querySelector('strong')
    if(b.disabled) {
      if(strong.frame && typeof cancelAnimationFrame==='function') cancelAnimationFrame(strong.frame)
      strong.frame=0
      strong.shown=undefined
      strong.textContent='—'
    } else tween(strong,compare?compare.total[id]:m.tokens,n=>fmt(n)+' Token')
    if(stats.remote) {
      b.querySelector('small').textContent=b.disabled?'等待同一时段的远程数据':
        id==='smart'?'补入 '+fmt(compare.total.added)+' Token · 去重 '+fmt(compare.total.overlap):
        id==='native'?'远程 Kettu 原生统计':detailMatches?
        fmt(m.requests)+' 次 API 调用':'按 Kettu 会话归属'
      continue
    }
    b.querySelector('small').textContent=b.disabled?'缺少 Kettu 记录':id==='magpie' && g.logs?.requests?
      fmt(m.requests)+' 次调用 · 含客户端 '+fmt(g.logs.requests)+' 次':id==='smart' && g.ongoing?.tokens?
      '已含进行中 '+fmt(g.ongoing.tokens)+' Token':remote && id!=='magpie'?
      (id==='smart'?'远程补入 '+fmt(remote.extra)+' · 去重 '+fmt(remote.overlap):'本机 '+fmt(known(m))+' · 远程 '+fmt(remote.native)):
      id==='smart'?
      'Magpie 优先 · 保留 '+fmt(g.direct.requests)+' 条 Kettu 记录':
      fmt(m.requests)+(id==='native'?' 条会话记录':' 次 API 调用')
  }
  const showRemote=!!compare && (!detailed || usageBreak==='match')
  el('remoteSummary').replaceChildren()
  el('remoteSummary').hidden=!showRemote
  el('timeChart').hidden=showRemote
  if(showRemote) return remoteView(compare,view)
  const totals=selected(g)
  const partial=!!totals.remoteTokens
  el('usagePeriod').textContent=(points.length===24 && points[0]?.label==='00:00'?'每小时':'每日')+' Token'+(partial?' · 不含远程补入':'')
  el('keyNative').hidden=view==='magpie'
  el('keyGateway').hidden=view==='native'
  el('keyGateway').textContent='Magpie'
  const bars=points.map(p=>({label:p.label,k:view==='magpie'?0:view==='smart'?p.direct:p.native,m:view==='native'?0:view==='magpie'?p.magpie:p.gateway}))
  const peak=Math.max(1,...bars.map(b=>b.k+b.m))
  const chart=el('usageTrend'),axis=el('usageAxis')
  chart.replaceChildren()
  axis.replaceChildren()
  chart.setAttribute('aria-label',el('usagePeriod').textContent+'，合计 '+fmt(known(totals)))
  for(const {label,k,m} of bars) {
    const bar=node(chart,'div','','bar')
    bar.title=label+' · '+fmt(k+m)+' Token'+(view==='smart'?'（Kettu '+fmt(k)+'，Magpie '+fmt(m)+'）':'')
    for(const [amount,cls] of [[k,'native'],[m,'gateway']]) if(amount) {
      const segment=node(bar,'i','',cls)
      segment.style.height=(100*amount/peak)+'%'
    }
  }
  for(let i=0;i<5;i++) node(axis,'span',bars[Math.round(i*(bars.length-1)/4)].label)
  const head=el('usageHead'),body=el('usageRows')
  head.replaceChildren()
  body.replaceChildren()
  const match=usageBreak==='match'
  const labels=match?['用量分类','调用','Token','缓存命中','估算费用']:
    ['模型',...(view==='magpie'?[]:[partial?'本机 Kettu':view==='smart'?'Kettu Token':'Kettu 记录']),
      ...(partial?[view==='smart'?'远程补入':'远程 Kettu']:[]),...(view==='native'?[]:[view==='smart'?'Magpie Token':'调用']),'Token',partial?'已知缓存命中':'缓存命中',partial?'已知费用':'估算费用']
  const tr=node(head,'tr')
  for(const name of labels) node(tr,'th',name)
  const row=values=>{const tr=node(body,'tr');for(const v of values)node(tr,'td',v);return tr}
  if(match) {
    for(const [key,label] of [['matched','完全匹配'],['linked','按会话采用 Magpie'],['settled','客户端重叠（不重复计入）'],['ongoing','进行中（已计入）'],['unverified','客户端缺少会话（已计入，无法核对）'],['extra','其他用量'],['pending',stats.db?'估算重叠（不计入）':'无法核对']]) {
      const m=g[key]
      if(['ongoing','settled','unverified'].includes(key) && !m?.tokens) continue
      row([label,fmt(m.requests),fmt(m.tokens),pct(m),cost(m)])
    }
    if(remote && stats.db) {
      row(['远程 Kettu 原生','—',fmt(remote.native),'—','—'])
      row(['与网关重叠（扣除）','—',fmt(remote.overlap),'—','—'])
      row(['远程净补入','—',fmt(remote.extra),'—','—'])
    }
  } else {
    for(const model of models.sort((a,b)=>selected(b).tokens-selected(a).tokens)) {
      const m=selected(model)
      if(!m.tokens) continue
      const tr=row([model.model,...(view==='magpie'?[]:[fmt(partial?known(view==='smart'?model.direct:model.native):view==='smart'?model.direct.tokens:model.native.requests)]),
        ...(partial?[fmt(m.remoteTokens??0)]:[]),
        ...(view==='native'?[]:[fmt(view==='smart'?model.gateway.tokens:model.magpie.requests)]),fmt(m.tokens),pct(m),cost(m)])
      if(model.rates && known(m)) feeDetails(tr,model,m,fmt)
    }
    if(!body.children.length) node(node(body,'tr'),'td','此范围暂无记录').colSpan=labels.length
  }
  el('usageNote').textContent=new Date(stats.writtenAt).toLocaleTimeString()+' 更新'
}
el('chartMode').onchange=()=>save({chartMode:el('chartMode').value})
el('usageRange').onclick=e=>{
  const value=e.target.dataset.range
  if(!value) return
  usageDays=value==='all'?'all':Number(value)
  el('rangeHint').textContent=''
  fetch('./usage-range',{method:'POST',headers:{'X-UI-Token':uiToken,'Content-Type':'application/json'},body:JSON.stringify({clear:true}),cache:'no-store'}).catch(()=>{})
  renderUsage()
}
el('rangeApply').onclick=()=>{
  const from=Date.parse(el('rangeFrom').value+'T00:00:00'), to=Date.parse(el('rangeTo').value+'T00:00:00')+86400000
  if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from) {
    el('rangeHint').textContent='请选择有效日期范围'
    return
  }
  if(from>Date.now()) {
    el('rangeHint').textContent='开始日期不能晚于今天'
    return
  }
  usageDays='custom:'+from+':'+to
  el('rangeHint').textContent='正在读取本机与已保存的远程汇总…'
  const ticket=++rangeRequest
  fetch('./usage-range',{method:'POST',headers:{'X-UI-Token':uiToken,'Content-Type':'application/json'},body:JSON.stringify({from,to}),cache:'no-store'}).then(async r=>{
    if(!r.ok) throw Error()
    return fetch('./status?from='+from+'&to='+to,{headers:{'X-UI-Token':uiToken},cache:'no-store'})
  }).then(async r=>{
    if(!r.ok) throw Error()
    const result=await r.json()
    if(ticket!==rangeRequest) return
    draw(result)
    el('rangeHint').textContent='已应用自定义范围'
  }).catch(()=>{if(ticket===rangeRequest)el('rangeHint').textContent='读取失败，请稍后重试'})
}
el('usageViews').onclick=e=>{
  const b=e.target.closest('button')
  if(b&&!b.disabled){usageView=b.dataset.view;usageBreak='model';renderUsage()}
}
el('usageBreakdown').onclick=e=>{if(e.target.dataset.break){usageBreak=e.target.dataset.break;renderUsage()}}

let cacheEditing=false
function cacheControls() {
  const field=el('syncSeconds'), help=el('cacheHelp'), prefs=data.prefs
  if(!cacheEditing) field.value=prefs.syncSeconds
  const seconds=field.valueAsNumber
  const valid=Number.isInteger(seconds) && seconds>=1 && seconds<=86400
  field.setAttribute('aria-invalid',String(!valid))
  el('cacheApply').disabled=!valid || seconds===prefs.syncSeconds
  el('cacheReset').disabled=(prefs.syncSeconds===15 && seconds===15)
  help.className=valid?'':'bad'
  help.textContent=!valid?'请输入 1 到 86400 之间的整数':seconds!==prefs.syncSeconds?'尚未保存 · 默认 15 秒':'1–86400 秒，默认 15 秒'
}
el('syncSeconds').oninput=()=>{if(data){cacheEditing=true;cacheControls()}}
// The Magpie iframe permits scripts but may block native form submission.
el('cacheApply').onclick=()=>{
  if(data && !el('cacheApply').disabled) return save({syncSeconds:el('syncSeconds').valueAsNumber})
}
el('syncSeconds').onkeydown=e=>{
  if(e.key==='Enter' && !e.isComposing) {
    e.preventDefault()
    el('cacheApply').click()
  }
}
el('cacheReset').onclick=()=>{
  if(!data) return
  if(data.prefs.syncSeconds!==15) save({syncSeconds:15})
  else {cacheEditing=false;cacheControls()}
}
function drawSyncStatus(result) {
  const {prefs,adapter,writtenAt,error,retrying,cards,cacheFallback}=result
  const connected=adapter.state==='installed'
  const status=el('status')
  status.className='running'+(retrying?' waiting':error?' bad':!writtenAt?' waiting':'')
  status.textContent=retrying
    ? (writtenAt?'正在重试 · 显示上次额度':'正在连接 Magpie · 自动重试中')
    : error || (cacheFallback ? '已连接 Magpie · 暂用缓存' :
      writtenAt ? '运行中 · '+(connected?(adapter.features?.plans===false?'预览 ':'同步 '):'待接入 ')+(cards?.length || 0)+' 项' : '正在读取 Magpie…')
  el('phoneStatus').textContent=adapter.features?.android===false?'手机额度暂不可用，等待插件更新':
    !prefs.android?'已关闭':!connected?'等待电脑端接入':
    !writtenAt?'等待首次同步':error?'等待更新 · 上次同步 '+new Date(writtenAt).toLocaleTimeString():
    '已启用 · 手机端选择这台电脑或「全部」'
}
const capabilityLabels={
  plans:'套餐卡与重置列表',sessions:'聊天栏与侧栏额度',chart:'用量图表与远程对照',
  today:'侧栏今日用量',android:'Android 额度',androidUsage:'Android 用量与项目名'
}
function connection(link) {
  const connected=link.state==='installed'
  const version='Kettu '+(link.version||'未知版本')
  const features=link.features
  const names=available=>Object.entries(capabilityLabels).filter(([key])=>features?.[key]===available).map(([,name])=>name)
  const available=names(true), missing=names(false)
  const partial=missing.length>0
  const seconds=Math.max(0,Math.ceil((link.deadline-Date.now())/1000))
  const retry=['blocked','declined','timedOut','dialogError'].includes(link.state)
  const links={
    newer:'检测到 '+version+(link.hasBackup?' · 已还原，自动接入已暂停':' · 等待兼容性检查'),
    checking:'正在检查 '+version+' 的可用功能 · 尚未修改文件',
    declined:'已取消接入 '+version+' · 未修改文件',
    timedOut:link.reason || '确认已超时 · 未接入 '+version+'，未修改文件',
    dialogError:'Windows 确认窗口异常 · 未接入 '+version,
    waiting:'等待退出 '+version+' · 尚未接入',
    opening:'正在打开 Windows 确认窗口 · 尚未接入',
    confirming:'等待 Windows 授权 · 尚未接入 '+version+(seconds?' · 剩余 '+seconds+' 秒':''),
    waitingExit:'已获得授权 · 等待 Kettu 退出后接入',
    upgrade:'检测到旧版接入 · 请从原版备份重新接入',
    installing:'已获授权 · 正在备份和接入，请保持 Kettu 关闭',
    blocked:'接入未完成 · '+version,
    ready:'未接入 · 已识别 '+version,
    installed:(partial?'已部分接入 ':'已接入 ')+version+(link.experimental?'（兼容接入）':' · 在「用量 → 套餐限额」查看'),
    missing:'未找到 Kettu，请检查安装目录',multiple:'发现多个 Kettu，请在插件选项指定 kettuDir',
    unsupported:link.reason || '暂不支持此平台，已停止接入',backup:'备份缺失或不匹配，已暂停写入',unreadable:'无法检查 Kettu 安装目录',
  }
  const hints={
    waiting:'Windows 确认窗口已处理，接入还需要 Kettu 完全退出。请从系统托盘退出并保持 Magpie 运行，插件会自动继续。',
    opening:'正在启动「Magpie / Kettu」窗口。窗口会置顶显示，若未能打开，页面会提示重试。',
    confirming:'请在任务栏或用 Alt+Tab 找到「Magpie / Kettu · 接入确认」。看不到窗口时可取消等待，再重新接入。',
    waitingExit:'Windows 确认已通过。请从系统托盘完全退出 Kettu，插件会继续校验并接入。',
    installing:'显示「已接入」或「已部分接入」后再打开 Kettu。',
    declined:'Kettu 仍使用原生数据。如需接入，请完全退出 Kettu 后点击「重新接入」。',
    timedOut:link.reason || '接入等待已结束，未修改文件。请确认 Kettu 已完全退出后重试。',
    dialogError:link.reason||'未修改文件。请检查 PowerShell 是否可用后重试。',
    blocked:link.reason||'请完全退出 Kettu，检查备份及安装目录权限后重新接入。',
  }
  el('connection').textContent=links[link.state] || '暂时无法检测'
  el('connection').className=connected?'green':retry?'bad':''
  const replaced=link.previousVersion?'检测到 Kettu 资源已更换（'+link.previousVersion+' → '+(link.version||'未知版本')+'）。':''
  el('reconnect').textContent=connected?
    (link.experimental?'兼容接入无法保证所有功能正常。':'')+(partial?'其余功能保留原生显示，等待插件更新。':''):
    replaced+(hints[link.state] || (link.previousVersion?'重新接入前，额度和图表暂时使用 Kettu 原生数据。':''))
  el('capabilities').hidden=!features
  const previewOnly=link.state==='unsupported' && !!features
  el('availableLine').hidden=!available.length && !previewOnly
  el('availableTitle').textContent=previewOnly?'插件内可用':connected?'已接入功能':'可接入功能'
  el('availableTitle').className=connected?'green':''
  el('availableList').textContent=previewOnly?'Magpie 本机额度与用量预览':available.join('、')
  el('missingLine').hidden=!partial
  el('missingList').textContent=missing.join('、')
  el('location').textContent=link.file || '未定位到本机资源文件'
  el('install').disabled=!connected && !retry && !['ready','upgrade','newer'].includes(link.state)
  el('install').textContent=connected?'同步到 Kettu':retry||link.state==='upgrade'?'重新接入':
    ({checking:'正在检查',waiting:'等待退出',opening:'打开窗口中',confirming:'等待确认',waitingExit:'等待 Kettu 退出',installing:'正在接入'})[link.state]||'手动接入'
  el('cancelPrompt').hidden=!link.promptId || !['opening','confirming'].includes(link.state)
  el('restore').disabled=!connected && link.state!=='upgrade'
}
function draw(next) {
  data=next
  const prefs=data.prefs, link=data.adapter, connected=link.state==='installed'
  const size=data.cards?.length || 0
  connection(link)
  cacheControls()
  const phoneUsage=connected && supportsUsage(link,'androidUsage')
  const phoneQuota=link.features?.android!==false
  el('syncInfo').textContent='每 '+prefs.syncSeconds+' 秒读取用量和'+(prefs.keptOnly?'已缓存的额度':'最新额度')+'。'+
    (connected && supportsUsage(link,'chart')?'远程汇总随桌面 Kettu 在线更新。':'')+
    (phoneUsage && prefs.androidUsage && prefs.chartMode!=='native'?'手机在请求时读取最新用量。':'')
  drawSyncStatus(data)
  el('count').textContent=(data.accounts??0)+' 个账号 · '+allRows().filter(a=>a.checked).length+' 个订阅已选 · 去重前 '+size+' 张卡片'
  el('settingsInfo').textContent='阈值 '+prefs.threshold+' · 窗口 '+prefs.windowSecs+' 秒 · 端口 '+data.port
  el('endpoint').textContent='Magpie '+data.origin+'　·　控制页端口 '+data.port
  el('autoHint').textContent='≤ '+prefs.threshold+' 个逐个显示，更多合并'
  if(document.activeElement!==el('threshold')) el('threshold').value=prefs.threshold
  el('reset').value=prefs.reset
  el('unit').value=prefs.windowSecs%60===0?'60':'1'
  if(document.activeElement!==el('span')) el('span').value=prefs.windowSecs/Number(el('unit').value)
  for(const key of fields) el(key).checked=prefs[key]
  // A temporarily unavailable integration must still allow revocation.
  el('android').disabled=!prefs.android && !phoneQuota
  const canShare= prefs.chartMode!=='native'
  el('androidUsage').disabled=!prefs.androidUsage && (!canShare || !phoneUsage)
  const phone=data.phoneUsage
  const ready=phoneUsage && prefs.androidUsage && canShare && phone?.mode===prefs.chartMode &&
    phone.all===true && Date.now()-phone.writtenAt<=Math.max(105000,prefs.syncSeconds*1000+45000)
  const phoneStatus=el('phoneUsageStatus')
  phoneStatus.className=ready?'green':''
  phoneStatus.textContent=link.features?.androidUsage===false?'手机用量暂不可用，等待插件更新':
    !canShare?'请选择智能合并或仅 Magpie':
    !phoneUsage?'需接入 Windows Kettu':!prefs.androidUsage?
    (phoneQuota && prefs.android?'当前只同步额度，勾选此项才能同步用量':'用量同步已关闭'):
    !ready?'已勾选，等待有效的本机用量快照':
    '本机提供的网关部分 · 今日 '+phone.tokens.toLocaleString('zh-CN')+' · 1 年 '+(phone.year??phone.ninety).toLocaleString('zh-CN')+' Token · '+new Date(phone.writtenAt).toLocaleTimeString()
  el('phoneHelp').hidden=!ready
  if(ready) el('phoneHelp').textContent=
    (phone.mode==='smart' && phone.devices?'今日已核对 '+phone.checked+'/'+phone.devices+' 台远程电脑的长期重叠量。在线设备会自动更新。未核对的记录可能重复。':'')+
    '手机「全部」会合并各电脑的原生记录，请与下方「全部电脑」对照。单选远程电脑时，手机仅向该电脑取数。'
  renderUsage()
  for(const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',b.dataset.mode===prefs.mode)
  el('foot').textContent=(data.writtenAt?'上次读取 '+new Date(data.writtenAt).toLocaleTimeString()+' · ':'')+'每 '+prefs.syncSeconds+' 秒同步用量与额度。保留 Kettu 原有账号，汇总卡单独计数。'
  if(!booted) {
    booted=true
    syncThumbs()
    if(typeof setTimeout==='function') setTimeout(()=>document.body?.classList.remove('booting'),1800)
  }
  reload=false
  el('refresh').textContent='刷新'
  renderRows()
}
// Toasts leave with a short fade before they hide; a new message cancels the pending hide.
let hideTimer=0
function notify(text) {
  const m=el('message')
  if(typeof clearTimeout==='function') clearTimeout(hideTimer)
  if(text || !m.classList || m.hidden) {
    m.textContent=text
    m.hidden=!text
    m.classList?.remove('leaving')
    return
  }
  m.classList.add('leaving')
  hideTimer=setTimeout(()=>{m.hidden=true;m.textContent='';m.classList.remove('leaving')},reduceMotion?0:240)
}
function renewPage() {
  const url=new URL(location.href), now=Date.now()
  if(Math.abs(now-Number(url.searchParams.get('renew')))<60000) return false
  url.searchParams.set('renew',String(now))
  location.replace(url.href)
  return true
}
let requestId=0, lastFull=0
async function sync(path,patch) {
  // A background status poll must never swallow a user action or later
  // overwrite its response with older preferences.
  if(busy && (busy!=='status' || path==='status')) return
  const ticket=++requestId
  busy=path
  const savingCache=patch?.syncSeconds!==undefined
  if(savingCache) {
    el('cacheHelp').textContent='正在保存…'
    el('cacheApply').disabled=true
  }
  const adapting=path.startsWith('adapter/')
  const headers={'X-UI-Token':uiToken}
  if(adapting) {
    headers['X-Action-Confirm']='local-dialog'
    notify(path==='adapter/restore'?'请在 Windows 窗口确认还原，确认后退出 Kettu。':'正在检查接入条件，请在 Windows 窗口确认后退出 Kettu。')
  } else if(path!=='status') notify('')
  if(path!=='status') el('refresh').disabled=true
  if(path!=='status' && data && !adapting) document.querySelector('main').inert=true
  if(adapting) {
    el('install').disabled=el('restore').disabled=true
    el('cancelPrompt').hidden=true
  }
  try {
    const conditional=path==='status' && !reload && data?.revision!=null && Date.now()-lastFull<15000
    const query=[]
    if(conditional) query.push('revision='+encodeURIComponent(data.revision))
    if(path==='status' && typeof usageDays==='string' && usageDays.startsWith('custom:')) {
      const [,from,to]=usageDays.split(':').map(Number)
      if(Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&to>from) {
        query.push('from='+encodeURIComponent(from),'to='+encodeURIComponent(to))
      }
    }
    const resp=await fetch('./'+path+(query.length?'?'+query.join('&'):''),{method:path==='status'?'GET':'POST',headers,body:patch?JSON.stringify(patch):undefined,cache:'no-store'})
    if(ticket!==requestId) return
    if(resp.status===403 && !savingCache && renewPage()) return
    if(resp.status===204) return
    if(!resp.ok) throw new Error(String(resp.status))
    const result=await resp.json()
    if(ticket!==requestId) return
    lastFull=Date.now()
    if(savingCache && result.prefs.syncSeconds!==patch.syncSeconds) throw Error('cache')
    if(savingCache) cacheEditing=false
    draw(result)
    if(savingCache) el('cacheHelp').textContent='已保存 · 每 '+result.prefs.syncSeconds+' 秒同步'
    if(result.notice) notify(result.notice)
    else if(path==='refresh' && !result.error) notify('已刷新用量与额度。')
  } catch(err) {
    if(ticket!==requestId) return
    if(savingCache) {
      cacheControls()
      el('cacheHelp').className='bad'
      el('cacheHelp').textContent=err.message==='403'?'授权失效，请重新加载后再保存':'未确认保存成功，请重试'
    }
    reload=true
    el('status').className='running bad'
    el('status').textContent=err.message==='403'?'页面授权失效':'插件服务连接失败'
    el('refresh').textContent='重新加载页面'
    if(adapting) notify('操作结果未确认，请重新加载后检查连接状态。')
  } finally {
    if(ticket===requestId) {
      busy=false
      el('refresh').disabled=false
      if(data) document.querySelector('main').inert=false
    }
  }
}
function save(patch){if(data) return sync('settings',patch)}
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
el('cancelPrompt').onclick=async()=>{
  const id=data?.adapter.promptId
  if(!id) return
  try {
    const resp=await fetch('./adapter/cancel?id='+encodeURIComponent(id),{method:'POST',
      headers:{'X-UI-Token':uiToken,'X-Action-Confirm':'local-dialog'}})
    if(!resp.ok && resp.status!==409) throw Error()
    lastFull=0
  } catch { notify('未能取消，请检查 Windows 窗口或等待超时。') }
}
el('install').onclick=()=>sync(data.adapter.state==='installed'?'refresh':'adapter/install')
el('restore').onclick=()=>sync('adapter/restore')
el('refresh').onclick=()=>reload?location.reload():sync('refresh')
sync('status')
function poll(){
  setTimeout(async()=>{
    // Manual installation may keep its POST open until Windows returns.
    // Keep the current prompt visible without replacing the in-flight action.
    if(busy==='adapter/install' || busy==='adapter/restore') {
      const ticket=requestId
      const currentBusy=busy
      try {
        const resp=await fetch('./status',{headers:{'X-UI-Token':uiToken},cache:'no-store'})
        if(resp.ok) {
          const result=await resp.json()
          if(ticket===requestId && busy===currentBusy && data) {
            data.adapter=result.adapter
            connection(result.adapter)
          }
        }
      } catch { /* The adapter response remains authoritative. */ }
    } else {
      if(data?.adapter.deadline && !busy) connection(data.adapter)
      await sync('status')
    }
    poll()
  },reload ? 2500 : 1000)
}
poll()
