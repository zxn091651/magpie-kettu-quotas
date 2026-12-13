import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { runInNewContext } from 'node:vm'
import { snapshot, report } from '../lib/cards.mjs'
import { start, gateway } from '../lib/service.mjs'
import { magpieCards, useMagpieQuotas } from '../adapter/native.mjs'
import { build } from '../adapter/archive.mjs'

const now = Date.now()
const later = new Date(now + 3600000).toISOString()
const a = {provider:'codex',plan:'pro',user:'alpha@example.org',last:true,
  windows:[{name:'5 hours',used:10,resetsAt:later},{name:'7 days',remaining:40,resetsAt:later}]}
const b = {...a,user:'beta@example.org',last:false,windows:[{name:'5 hours',used:50,resetsAt:later}]}

test('Magpie entry has no model hooks or Kettu plugin dependency', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json',import.meta.url)))
  const plugin = (await import('../index.mjs')).default
  assert.equal(plugin.id, pkg.name)
  assert.equal(typeof plugin.server,'function')
  assert.equal(pkg.magpie.page.service.port,43827)
})

test('both modes, masking, grouping and partial coverage', () => {
  const data=[a,b,{...a,plan:'plus'}]
  const {cards}=snapshot(data,{},now)
  assert.equal(cards.length,4)
  assert.equal(cards[0].limits[0].usedPercent,30)
  assert.equal(cards[0].limits[1].usedPercent,60)
  assert.equal(cards[0].limits[0].window,'five_hour')
  assert.doesNotMatch(JSON.stringify(cards), /alpha|beta/)
  assert.equal(snapshot(data,{mode:'pooled'}).cards.length,2)
  assert.equal(snapshot(data,{mode:'accounts'}).cards.length,3)
  assert.equal(snapshot([a,b],{mode:'active'}).cards.length,1)
  assert.match(snapshot([a],{mask:false}).cards[0].name,/alpha/)
})

test('exhausted longer windows only constrain the corresponding model pool', () => {
  const windows = [
    {name:'Gemini · 7 days',used:100,resetsAt:later},
    {name:'Gemini · 5 hours',remaining:90},
    {name:'Claude · 5 hours',remaining:90},
    {name:'7 days',remaining:0,resetsAt:'2000-01-01T00:00:00Z'},
    {name:'daily',used:null},
  ]
  const limits = snapshot([{...a, windows}],{},now).cards[0].limits
  assert.deepEqual(limits.map(w=>w.usedPercent),[100,100,10])
  assert.equal(limits[1].state,'reached')
  assert.equal(limits[1].label,'five_hour · Gemini')
})

test('shared wallets count once per source, units stay separate', () => {
  const item = {provider:'example',kind:'balance',balance:'$2.30',user:'one'}
  const data = [item,{...item,user:'two',sharedBalance:'one'},{...item,from:'remote'},{...item,balance:'¥9'}]
  const card = snapshot(data,{mode:'pooled'}).cards[0]
  assert.deepEqual(card.balances.map(w=>[w.currency,w.amount]),[['USD',4.6],['CNY',9]])
  assert.equal(snapshot(data,{balances:false}).cards.length,0)
})

test('unequal capacities use totals and differing resets do not imply a full refill', () => {
  const data = [a,b].map((item,i)=>({...item,windows:[{name:'daily',limit:i?300:100,amount:50,resetsAt:i?null:later}]}))
  const limit = snapshot(data).cards[0].limits[0]
  assert.equal(limit.usedPercent,25)
  assert.equal(limit.resetsAt,null)
})

test('only local hosts read snapshots, expired and malformed windows disappear', () => {
  const {cards} = snapshot([a],{},now)
  const fakeReact = {useState:()=>[cards,()=>{}],useEffect:()=>{}}
  assert.deepEqual(useMagpieQuotas(fakeReact,[{hostId:'remote'}],now,x=>x),[])
  assert.equal(useMagpieQuotas(fakeReact,[{hostId:null}],now,x=>x).length,1)
  assert.equal(magpieCards(cards, now+7200000, x=>x).length,0)
  assert.deepEqual(magpieCards([null,{bad:true}],now,x=>x),[])
})

test('refuses invalid archives and non-loopback gateways', () => {
  assert.throws(()=>build(Buffer.from('other Kettu version')))
  assert.equal(gateway('[::]:3425'),'http://127.0.0.1:3425')
  assert.throws(()=>gateway('https://example.org'))
  assert.throws(()=>gateway('http://abc@localhost'))
})

test('native readings win even with masks, aliases or different percentages, while summaries remain',()=>{
  const users=['same1@example.org','some1@example.org']
  const data=users.map((user,i)=>({...a,provider:'agy-cli',user,alias:i?'other':'primary'}))
  const {cards}=snapshot(data,{mode:'both'},now)
  assert.doesNotMatch(JSON.stringify(cards),/same1|some1/)
  const native={harnessId:'antigravity',email:' SAME1@EXAMPLE.ORG ',state:'ready',
    rings:[{limit:{usedPercent:99,resetsAt:now+60000}}]}
  const result=patch=>magpieCards(cards,now,x=>x,[{...native,...patch}])
  assert.deepEqual(result({}).map(c=>c.key),[cards[0],cards[2]].map(c=>'magpie:'+c.id))
  assert.equal(result({email:null,name:users[0]}).length,2)
  for(const patch of [{harnessId:'codex'},{state:'failed'},{rings:[]},
    {rings:[{limit:{usedPercent:0,resetsAt:now-1}}]}]) assert.equal(result(patch).length,3)
})

test('anonymous Codex matching requires an unambiguous plan, window, reading and reset',()=>{
  const item={...a,plan:'prolite'}
  const rows=snapshot([item],{},now).cards
  const native={harnessId:'codex',state:'ready',tier:'Pro 100',name:'Codex',
    rings:[{limit:{...rows[0].limits[0],resetsAt:Date.parse(later)+1000}}]}
  const show=(patch,list=rows)=>magpieCards(list,now,x=>x,[{...native,...patch}])
  assert.equal(show({}).length,0)
  assert.equal(show({email:'different@example.org'}).length,1)
  assert.equal(show({tier:'Pro 200'}).length,1)
  for(const change of [{window:'weekly'},{usedPercent:61},{resetsAt:now+5000}]){
    assert.equal(show({rings:[{limit:{...native.rings[0].limit,...change}}]}).length,1)
  }
  assert.equal(show({},snapshot([item,{...item,user:b.user}],{mode:'accounts'},now).cards).length,2)
  assert.equal(magpieCards(rows,now,x=>x,[native,{...native}]).length,1)
})

test('smart pooling is per vendor, grouped by plan with persistent inclusion rules', () => {
  const list=[a,b,{...a,plan:'lite',user:'third'},{...a,provider:'claude'}]
  const options={mode:'auto',threshold:2,balances:false}
  const {groups,snapshot:result}=report(list,options)
  assert.equal(result.cards.length,3)
  assert.equal(result.cards[0].pooled,true)
  assert.equal(result.cards[2].pooled,false)
  assert.doesNotMatch(JSON.stringify(groups),/alpha@|beta@/)
  const only={...options,includeNew:false,exceptions:[groups[0].rows[1].id]}
  assert.equal(snapshot([...list,{...b,user:'new'}],only).cards.length,1)
  assert.equal(snapshot(list,{...only,includeNew:true}).cards.length,3)
  assert.equal(snapshot(list,{...only,exceptions:[]}).cards.length,0)
})

test('reset strategy and wave grouping affect the corresponding windows',()=>{
  const data=[a,b].map((item,i)=>({...item, windows:[{...item.windows[0],resetsAt:new Date(now+3600000+i*120000).toISOString()}]}))
  for (const [reset,offset] of [['latest',3720000],['earliest',3600000],['average',3660000],['aligned',null]]) {
    const {groups,snapshot:result}=report(data,{mode:'pooled',reset,windowSecs:300},now)
    assert.equal(result.cards[0].limits[0].resetsAt,offset===null?null:now+offset)
    assert.equal(groups[0].totals[0].waves.length,1)
    assert.equal(groups[0].totals[0].waves[0].gain,30)
  }
  assert.equal(report(data,{windowSecs:0},now).groups[0].totals[0].waves.length,2)
})

test('expired page authorization reloads once and never loops or resubmits settings', async () => {
  const script = await readFile(new URL('../page/control.js', import.meta.url),'utf8')
  const paths = [], replacements = []
  const elements = {}
  const context = {
    document: { currentScript:{dataset:{uiToken:'expired'}}, getElementById(id) { return elements[id] ??= {} } },
    location: { href: 'http://127.0.0.1:43827/', replace(url) { replacements.push(url); this.href = url } },
    URL, setTimeout() {},
    async fetch(path) { paths.push(path); return { status:403, ok:false } },
  }
  runInNewContext(script,context)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(replacements.length,1)
  assert.match(replacements[0],/\?renew=\d+$/)
  await context.sync('status')
  assert.equal(replacements.length,1)
  assert.equal(elements.refresh.textContent,'重新加载页面')
  assert.deepEqual(paths,['./status','./status'])
})

test('automatic sync switches from cached to fresh requests and writes the new reading', async t => {
  const dir=await mkdtemp(join(tmpdir(),'magpie-sync-'))
  const calls=[]
  const upstream=createServer((req,res)=>{
    calls.push(req.url)
    res.end(JSON.stringify([{...a,windows:[{name:'7 days',used:calls.length}]}]))
  })
  await new Promise(resolve=>upstream.listen(0,'127.0.0.1',resolve))
  let tick
  t.mock.method(globalThis,'setInterval',(fn,ms)=>{
    assert.equal(ms,30000)
    tick=fn
    return undefined
  })
  const app=await start({dir,port:0,magpieUrl:'127.0.0.1:'+upstream.address().port},{
    status:async()=>({state:'installed'}),
  })
  t.after(async()=>{await app.close();upstream.close();await rm(dir,{recursive:true,force:true})})
  await app.ready
  await tick()
  const url='http://127.0.0.1:'+app.port
  const html=await (await fetch(url)).text()
  const headers={'X-UI-Token':html.match(/data-ui-token="([a-z0-9]+)"/)[1]}
  const response=await fetch(url+'/settings',{headers,method:'POST',body:JSON.stringify({keptOnly:false})})
  assert.equal(response.status,200)
  await tick()
  const path='/v1/magpie/quotas'
  assert.deepEqual(calls,[path+'?kept=1',path+'?kept=1',path,path])
  assert.equal(JSON.parse(await readFile(app.file,'utf8')).cards[0].limits[0].usedPercent,4)
})

test('Kettu rereads every 15 seconds while mounted and stops on leaving Usage', async t=>{
  let tick,cleanup,updates=0
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{
    assert.equal(ms,15000)
    tick=fn
  })
  const React={
    useState:()=>[[],()=>updates++],
    useEffect:fn=>{cleanup=fn()},
  }
  globalThis.window={kettu:{magpieQuotas:async()=>[]}}
  t.after(()=>{delete globalThis.window})
  useMagpieQuotas(React,[{hostId:null}],now,x=>x,[])
  await Promise.resolve()
  assert.equal(updates,1)
  await tick()
  assert.equal(updates,2)
  cleanup()
  await tick()
  assert.equal(updates,2)
})

test('gateway, UI authorization, refresh, saved preferences and snapshot file', async t => {
  const dir = await mkdtemp(join(tmpdir(),'magpie-kettu-test-'))
  const calls=[]
  const upstream=createServer((req,res)=>{
    calls.push(req.url)
    assert.equal(req.headers.authorization,'Bearer test-only')
    res.end(JSON.stringify({data:[a,b]}))
  })
  await new Promise(resolve=>upstream.listen(0,'127.0.0.1',resolve))
  const opts={dir,port:0,magpieUrl:'http://127.0.0.1:'+upstream.address().port,magpieApiKey:'test-only'}
  const actions=[]
  const app=await start({...opts,autoConnect:true},{
    status:async()=>({state:'ready'}), firstRun:async()=>{actions.push('first');return true},
    change:async action=>{actions.push(action);return 'tested'},
  })
  t.after(async()=>{await app.close();upstream.close();await rm(dir,{recursive:true,force:true})})
  await app.ready
  const url='http://127.0.0.1:'+app.port
  assert.equal((await fetch(url+'/status')).status,403)
  const html=await (await fetch(url)).text()
  const headers={'X-UI-Token':html.match(/data-ui-token="([a-z0-9]+)"/)[1]}
  assert.notEqual(headers['X-UI-Token'],html.match(/nonce="([a-z0-9]+)"/)[1])
  const script=await fetch(url+'/control.js')
  assert.match(script.headers.get('content-type'),/javascript/)
  assert.ok(script.headers.get('content-security-policy').includes("connect-src 'self' "+url))
  assert.ok(!(await script.text()).includes(headers['X-UI-Token']))
  const frame = { Origin:'null' }
  assert.equal((await fetch(url+'/',{headers:frame})).headers.has('access-control-allow-origin'),false)
  for (const [path,method] of [['/status','GET'],['/settings','POST'],['/refresh','POST']]) {
    const preflight = await fetch(url+path,{method:'OPTIONS',headers:{...frame,
      'Access-Control-Request-Method':method,'Access-Control-Request-Headers':'x-ui-token'}})
    assert.equal(preflight.status,204)
    assert.equal(preflight.headers.get('access-control-allow-origin'),'null')
    assert.match(preflight.headers.get('access-control-allow-headers'),/x-ui-token/i)
    assert.equal((await fetch(url+path,{method,headers:frame})).status,403)
  }
  assert.equal((await fetch(url+'/status',{headers:{...headers,Origin:'https://other.invalid'}})).status,403)
  headers.Origin = 'null'
  const status=await (await fetch(url+'/status',{headers})).json()
  assert.equal(status.cards.length,3)
  assert.equal(status.cards.filter(card=>card.pooled).length,1)
  assert.equal(status.prefs.mode,'both')
  assert.equal((await fetch(url+'/adapter/install',{method:'POST',headers})).status,403)
  assert.deepEqual(actions,['first'])
  await fetch(url+'/settings',{headers,method:'POST',body:JSON.stringify({mode:'pooled'})})
  await fetch(url+'/refresh',{headers,method:'POST'})
  const contents=await readFile(app.file,'utf8')
  assert.equal(JSON.parse(contents).cards.length,1)
  assert.doesNotMatch(contents,/test-only|alpha/)
  assert.deepEqual(calls,['/v1/magpie/quotas?kept=1','/v1/magpie/quotas?kept=1','/v1/magpie/quotas'])
  const confirmed={...headers,'X-Action-Confirm':'local-dialog'}
  assert.equal((await fetch(url+'/adapter/restore',{method:'POST',headers:confirmed})).status,200)
  // Every successful gateway sync checks for a replaced Kettu build.
  assert.deepEqual(actions,['first','first','first','restore','first'])
})
