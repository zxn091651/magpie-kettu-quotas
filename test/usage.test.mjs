import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {mkdtemp,mkdir,writeFile,appendFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {logReader,reconcile,reconcileWithLogs,usageReader,pairedAddresses} from '../lib/usage.mjs'
import {clientRows,clientCache,usageId,normalizedHost} from '../lib/client-usage.mjs'
import {usageOverview,chartBuckets,remoteTotals,androidAdjustments} from '../lib/dashboard.mjs'
import {preferences,report} from '../lib/cards.mjs'
import {magpieSummary} from '../adapter/usage.mjs'
import {magpieAgentKeys} from '../adapter/agents.mjs'
import {magpieProjectKeys} from '../adapter/projects.mjs'
import {magpieSafeLabel,magpieLabelCache} from '../adapter/phone-projects.mjs'
import {routeHints} from '../lib/routes.mjs'
import {magpieMeter, useMagpiePlans} from '../adapter/session-quota.mjs'

const start=Date.UTC(2026,11,13)
const now=start+7200000
const q=start/900000

test('usage dashboard exposes year, all and custom date ranges',()=>{
  const writtenAt=start+400*86400000
  const bucket={q:Math.floor((writtenAt-370*86400000)/900000),model:'demo',state:'extra',local:true,
    requests:1,input:4,output:6,cacheRead:0,cacheWrite:0,cacheWrite1h:0}
  const snapshot={writtenAt,records:[],buckets:[bucket],devices:[]}
  const custom='custom:'+(writtenAt-400*86400000)+':'+writtenAt
  const stats=usageOverview(snapshot,{models:{}},custom)
  assert.deepEqual(Object.keys(stats.periods).sort(),['-1','1','30','365','7','90','all',custom].sort())
  assert.equal(stats.periods[365].overall.smart.tokens,0)
  assert.equal(stats.periods.all.overall.smart.tokens,10)
  assert.equal(stats.periods[custom].overall.smart.tokens,10)
})

test('phone project labels exclude paths, host identifiers and misleading names',()=>{
  for(const name of ['XrayLSOVODDG','项目 A','lib.js']) assert.equal(magpieSafeLabel(name),true)
  for(const name of ['','..','.',null,' C','D:\\root','/tmp/private','kettu-host:abc:thing',
    'a\nb','a\u202eb','x'.repeat(181)]) assert.equal(magpieSafeLabel(name),false)
})

test('phone labels follow usage consent and the exact snapshot, and native projects win',async()=>{
  const cache=magpieLabelCache(), key='session:'+'1'.repeat(32)
  const snapshot={androidUsage:true,androidProjects:true,writtenAt:now,projectKeys:new Map()}
  const push=()=>cache.receive({writtenAt:now,rows:[[key,'remote'],['2'.repeat(32),'local']]})
  const waiting=cache.apply(snapshot)
  push()
  await waiting
  assert.equal(snapshot.projectKeys.get(key).project,'remote')
  assert.equal(snapshot.projectKeys.get('2'.repeat(32)).project,'local')
  for(const patch of [{androidUsage:false},{androidProjects:false},{previewOnly:true},{writtenAt:now-1}]) {
    const projectKeys=new Map()
    await cache.apply({...snapshot,projectKeys,...patch})
    assert.equal(projectKeys.size,0)
  }
  snapshot.projectKeys.set(key,{project:'native',scratch:true})
  await cache.apply(snapshot)
  assert.deepEqual(snapshot.projectKeys.get(key),{project:'native',scratch:true})
})
const raw={t:new Date(start).toISOString(),status:200,model:'demo',agent:'t3code',native_session:'private-id',
  response_id:'private-response',in:3,out:5,reasoning:2,cache_read:7,cache_write:4,cache_write_1h:1}
const line=row=>JSON.stringify({...raw,...row})+'\n'

test('paired devices keep local, remote, removed and unassigned traffic separate across suppliers',async t=>{
  const first='192.168.242.121', second='192.168.242.122'
  const host=(n,ip)=>({id:String(n).repeat(32),name:'Remote '+n,addedAt:start-1,addresses:[{host:ip}]})
  const hosts=await file(t,JSON.stringify({hosts:[host(1,first),host(2,second),{...host(3,second),removed:true}]}))
  const log=await file(t,[first,first,'127.0.0.1','203.0.113.2'].map((client_ip,i)=>
    line({client_ip,provider:'private-provider-'+i})).join(''))
  const read=usageReader(log,join(tmpdir(),'unavailable-test.db'),undefined,hosts)
  const raw=await read(now)
  const remote={writtenAt:now,from:new Date(now).setHours(0,0,0,0),to:new Date(now).setHours(24,0,0,0),
    devices:[{peer:raw.devices[0].peer,rows:[['demo',30,38,38]]}]}
  const stats=usageOverview(await read(now+30000,remote))
  assert.equal(stats.periods[1].overall.magpie.tokens,76)
  assert.deepEqual(stats.devices.map(d=>d.periods[1].overall.magpie.tokens),[19,38,0])
  const d=stats.devices[1]
  assert.equal(d.periods[1].models.length,1)
  assert.equal(d.periods[1].overall.magpie.requests,2)
  assert.equal(d.periods[1].comparison.total.smart,38)
  assert.equal(d.periods[1].comparison.total.native,30)
  assert.equal(d.periods[7].comparison,undefined)
  assert.equal(stats.devices[2].periods[1].comparison,undefined)
  const ranges=[1,7,30,90].map(days=>({...remote,from:new Date(remote.to).setDate(new Date(remote.to).getDate()-days)}))
  ranges.push({...remote,from:new Date(remote.from).setDate(new Date(remote.from).getDate()-1),to:remote.from,
    devices:[{peer:remote.devices[0].peer,rows:[['prior',51,0,51]]}]})
  const dated=usageOverview(await read(now+1000,{writtenAt:now,ranges}))
  for(const n of [1,7,30,90]) assert.equal(dated.devices[1].periods[n].comparison.total.native,30)
  assert.equal(dated.devices[1].periods[-1].comparison.total.smart,51)
  assert.equal(dated.periods[-1].overall.native.tokens,51)
  assert.equal(dated.devices[0].periods[-1].overall.smart.tokens,0)
  assert.equal((await read(now+1000,{writtenAt:now,ranges})).devices[0].comparison.period,90)
  const late=usageOverview(await read(now+110000,remote))
  assert.equal(late.devices[1].key,d.key)
  assert.equal(late.devices[1].periods[1].comparison,undefined)
  assert.doesNotMatch(JSON.stringify(stats),/192\.168|private-provider|private-id|11111111111111111111111111111111/)
  assert.doesNotMatch(JSON.stringify(chartBuckets(raw,'magpie')),/Remote 1|192\.168/)
})
test('all computers add remote native surplus once and agree with Android combined hosts',()=>{
  const count=(model,input)=>({model,q,input,output:0,cacheRead:0,cacheWrite:0,cacheWrite1h:0,requests:1})
  const remote={key:'ubuntu',peer:'remote',comparisons:[1,7,30,90].map(period=>({period,at:now,
    rows:[['astra',579932,253286,579932],['haiku',0,36447,36447]]}))}
  const data={db:true,writtenAt:now,devices:[remote],records:[
    {...count('astra',213932460),state:'native',replaced:true},
    {...count('neon',68237),state:'native'}],buckets:[
    {...count('astra',233084810),state:'linked',local:true},
    {...count('astra',253286),state:'extra',local:false,peer:'remote'},
    {...count('haiku',36447),state:'extra',local:false,peer:'remote'}]}
  const all=usageOverview(data)
  assert.equal(all.periods[-1].overall.smart.tokens,0)
  for(const period of remote.comparisons.map(c=>all.periods[c.period])) {
    const {overall:g,models,remoteInfo}=period
    assert.equal(g.magpie.tokens,233374543)
    assert.equal(g.native.tokens,214580629)
    assert.equal(remoteInfo.extra,326646)
    assert.equal(g.smart.tokens,233769426)
    assert.equal(g.smart.tokens,233121257+68237+579932)
    assert.equal(models.find(m=>m.model==='astra').smart.tokens,233084810+579932)
    assert.equal(models.find(m=>m.model==='haiku').smart.tokens,36447)
    for(const mode of ['native','smart','magpie'])
      assert.equal(models.reduce((n,m)=>n+m[mode].tokens,0),g[mode].tokens)
  }
  assert.equal(all.devices[0].periods[1].overall.native.tokens,214000697)
  assert.equal(all.devices[1].periods[1].comparison.total.smart,616379)
  data.devices.push({key:'second',peer:'two',comparison:{period:1,at:now,rows:[['other',19,0,19],['astra',3,0,3]]}})
  const multi=usageOverview(data)
  assert.equal(multi.periods[1].overall.smart.tokens,233769448)
  assert.equal(multi.periods[1].models.find(m=>m.model==='other').smart.tokens,19)
  assert.equal(multi.periods[7].overall.smart.tokens,233769426)
  assert.equal(multi.periods[7].remoteInfo.received,1)
  data.devices.push({...remote,key:'duplicate',peer:'unrelated'})
  assert.equal(usageOverview(data).periods[1].overall.smart.tokens,233769448)
})

test('remote views retain a native-only model, a gateway-only model and partial overlap',()=>{
  const r=remoteTotals([['shared',70,40,80],['SHARED',0,10,10],['native',30,0,30],['gateway',0,15,15]])
  assert.deepEqual(r.total,{native:100,magpie:65,smart:135,overlap:30,added:35})
  assert.equal(r.models.length,3)
  assert.deepEqual(r.models[0],{model:'shared',native:70,magpie:50,smart:90,overlap:30,added:20})
  assert.equal(remoteTotals([['bad',1,3,2]]),null)
  assert.equal(remoteTotals([['bad',1,3,5]]),null)
  assert.equal(remoteTotals([]).total.native,0)
})
test('Android usage needs explicit consent independent of quotas and covers the whole gateway',()=>{
  assert.equal(preferences({android:true,usage:true}).androidUsage,false)
  assert.equal(preferences({androidAll:true}).androidUsage,false)
  assert.equal(preferences({androidUsage:'true',usage:true}).androidUsage,false)
  assert.equal(preferences({androidUsage:true,usage:true}).androidUsage,true)
  assert.equal(preferences({androidUsage:true,usage:true,chartMode:'native'}).androidUsage,false)
  assert.equal(preferences({androidUsage:true,usage:false}).usage,true)
  const full={androidUsage:true,androidAll:true,usage:true}
  assert.equal(preferences(full).androidAll,true)
  assert.equal(preferences().androidAll,false)
  assert.equal(preferences({...full,androidAll:false}).androidAll,true)
  for(const patch of [{androidUsage:false},{chartMode:'native'}])
    assert.equal(preferences({...full,...patch}).androidAll,false)
})
async function file(t,body) {
  const dir=await mkdtemp(join(tmpdir(),'magpie-usage-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'test.jsonl')
  await writeFile(path,body)
  return path
}
test('desktop usage is enabled by default, incremental and survives partial lines, invalid rows and truncation',async t=>{
  assert.equal(preferences().usage,true)
  assert.equal(preferences({usage:false}).usage,true)
  const path=await file(t,line({})+'bad\n'+line({status:499})+line({response_id:'b'}).trim())
  const read=logReader(path)
  assert.equal((await read()).rows.length,1)
  await appendFile(path,'\n')
  assert.equal((await read()).rows.length,2)
  assert.equal((await read()).skipped,1)
  await writeFile(path,line({in:8}))
  const result=await read()
  assert.deepEqual(result.rows.map(x=>x.input),[8])
  assert.ok(!JSON.stringify(result).includes('private-'))
  const offline=await usageReader(path,path+'.db')(now)
  assert.equal(offline.db,false)
  assert.equal(offline.buckets[0].state,'pending')
})

test('many calls per turn, retries, overlap, uncertain events and independent sessions',async t=>{
  const path=await file(t,line({})+line({})+line({response_id:'b'})+
    line({response_id:'c',t:new Date(start+4000).toISOString()})+
    line({response_id:'d',kind:'guardian'})+
    line({response_id:'e',native_session:'other',t:new Date(start+3600000).toISOString()})+
    line({response_id:'f',native_session:null})+line({response_id:'g',native_session:'other'})+
    line({response_id:'h',native_session:'external',t:new Date(now-100).toISOString()})+
    line({response_id:'i',agent:'codex',native_session:'new',t:new Date(start+3600000).toISOString()}))
  const {rows}=await logReader(path)()
  const native={session_id:'private-id',at:start+3000,model:'demo',input:6,output:10,cache_read:14,cache_write:8,cache_write_1h:2}
  const result=reconcile(rows,[native,{...native,at:start+5000}],now)
  assert.equal(result.repeats,1)
  const count=kind=>result.buckets.filter(b=>b.state===kind).reduce((a,b)=>a+b.requests,0)
  assert.deepEqual(['matched','linked','pending','extra'].map(count),[2,1,0,6])
  assert.ok(!JSON.stringify(result).includes('private'))
})

const turn=(session_id,model,input,at=start+5000)=>({
  session_id,at,model,input,output:0,cache_read:0,cache_write:0,cache_write_1h:0
})
const tokens=b=>b.input+b.output+b.cacheRead+b.cacheWrite

const logCall=(model,session,agent,input,at=start+1000)=>({
  model,session:usageId(session),agent,input,at,output:0,cacheRead:0,cacheWrite:0,cacheWrite1h:0
})

test('client exports handle CSV boundaries, reject gateway/errors and keep secrets out',async()=>{
  const csv='\uFEFFtime,agent,model,source,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens,session,status,provider_account,handed_on,rejected,reasoning_tokens,cache_write_1h_tokens\r\n'
  const row=new Date(start).toISOString()+',agy,gemini-4-neon,log,10,8,40,4,secret-session,0,"sensitive,\r\n""label""",false,false,2,1\r\n'
  const body=csv+row+row.replace(',log,',',,')+row.replace(',0,"',',500,"')+
    row.replace('false,false','true,false')+row.replace('false,false','false,true')+row.replace(',10,',',-10,')
  const result=await clientRows([...body])
  assert.equal(result.length,1)
  assert.equal(result[0].agent,'antigravity')
  assert.equal(tokens(result[0]),62)
  assert.doesNotMatch(JSON.stringify(result),/secret|sensitive|label/)
  const tagged=await clientRows([csv+['agy-cli/gemini-4-neon','openai/gpt-6.3-astra',
    'claude/claude-sonnet-5-5','custom/gemini-4-neon','agy-cli/gemini-4-neon-search']
    .map(name=>row.replace('gemini-4-neon',name)).join('')])
  assert.deepEqual(tagged.map(r=>r.model),['gemini-4-neon','gpt-6.3-astra','claude-sonnet-5-5',
    'custom/gemini-4-neon','gemini-4-neon-search'])
  await assert.rejects(clientRows(['unrelated,error\n']))
  await assert.rejects(clientRows([csv+row.slice(0,row.indexOf('label'))]))
})

test('Neon replay keeps the second account and removes provisional calls when a differently sized turn settles',()=>{
  const model='gemini-4-neon'
  const native=[{...turn('a',model,29422389),agent_id:'antigravity'},
    {...turn('b',model,24730996),agent_id:'antigravity~second'},
    {...turn('a',model,6746328,start+12000),agent_id:'antigravity'}]
  const calls=Array.from({length:92},(_,i)=>logCall(model,'a','antigravity',
    i===0?29422389-76:i===77?7407217-14:1,start+(i<77?1000:8000)))
  const read=at=>reconcile([],native,at,0,{},new Map(),new Map(),calls)
  const snap=read(start+10000)
  const g=usageOverview(snap).periods[1].overall
  assert.deepEqual([g.native.tokens,g.magpie.tokens,g.magpie.requests,g.smart.tokens,g.settled.tokens,g.ongoing.tokens],
    [54153385,36829606,92,61560602,29422389,7407217])
  assert.equal(chartBuckets(snap,'smart').reduce((n,b)=>n+tokens(b),0),7407217)
  assert.equal(chartBuckets(snap,'magpie').reduce((n,b)=>n+tokens(b),0),36829606)
  const settled=read(now)
  assert.equal(chartBuckets(settled,'smart').length,0)
  assert.equal(usageOverview(settled).periods[1].overall.smart.tokens,60899713)
  assert.doesNotMatch(JSON.stringify(settled),/antigravity~second/)
})

test('client reasoning suffixes match the base model within the same account',()=>{
  const native=[{...turn('neon-session','gemini-4-neon',50),agent_id:'antigravity'}]
  const calls=[logCall('gemini-4-neon-high','neon-session','antigravity',50)]
  const snap=reconcile([],native,now,0,{},new Map(),new Map(),calls)
  assert.equal(snap.buckets.filter(b=>b.state==='extra').length,0)
  assert.equal(usageOverview(snap).periods[1].overall.smart.tokens,50)
})

for(const [agent,model] of [['codex','gpt-6.3-astra'],['claude-code','claude-sonnet-5-5'],['antigravity','gemini-4-neon'],['opencode','example']]) {
  test(agent+' isolates accounts, harnesses, models and devices, including midnight',()=>{
    const midnight=new Date(now).setHours(0,0,0,0)
    const native=[{...turn('a',model,60,midnight+3000),agent_id:agent+'~two'},
      {...turn('b',model,40,midnight+5000),agent_id:agent}]
    const local=[logCall(model,'a',agent,55,midnight-1000),logCall(model,'b',agent,40,midnight+1000),
      logCall('another','a',agent,7,midnight+1000),logCall(model,'c',agent,5,midnight+1000),
      logCall(model,'b','pi',3,midnight+1000)]
    const host='a'.repeat(32),address=usageId('192.168.1.2'),peer=usageId(now+'|host|'+host)
    const remote={...logCall(model,'a',agent,13,midnight+1000),host:address}
    const snap=reconcile([],native,now,0,{},new Map([[address,{host,since:1}]]),new Map(),[...local,remote])
    snap.devices=[{key:'remote',peer,comparison:{period:1,at:now,rows:[[model,18,13,18]]}}]
    const all=usageOverview(snap),[here,there]=all.devices
    assert.equal(here.periods[-1].overall.magpie.tokens,55)
    assert.equal(here.periods[-1].overall.smart.tokens,0)
    assert.equal(here.periods[1].overall.magpie.tokens,55)
    assert.equal(here.periods[1].overall.smart.tokens,115)
    assert.equal(there.periods[1].overall.magpie.tokens,13)
    assert.equal(there.periods[1].comparison.total.smart,18)
    assert.equal(all.periods[1].overall.smart.tokens,133)
    assert.equal(all.periods[1].overall.magpie.tokens,68)
    assert.equal(all.periods[7].overall.smart.tokens,128)
    assert(snap.buckets.some(b=>b.profile===usageId(agent+'~two')))
    assert(!snap.buckets.some(b=>b.peer && (b.local || b.profile || b.candidate)))
  })
}

test('only matching gateway calls consume client rows, no identity guesses across models',()=>{
  const call=logCall('demo','one','codex',5)
  const gateway={...call,usageClient:'codex',loopback:true}
  const clients=[call,call,{...call,input:8},{...call,session:''},{...call,model:'unknown'}]
  const native=['demo','two'].map(model=>({...turn('one',model,5),agent_id:'codex'}))
  const snap=reconcile([gateway],native,now,0,{},new Map(),new Map(),clients)
  const period=usageOverview(snap).periods[1]
  assert.equal(period.overall.magpie.requests,5)
  assert.equal(period.overall.settled.tokens,5) // only the exact run, not the adjacent 8
  assert.equal(period.models.find(m=>m.model==='unknown').magpie.tokens,5)
})

test('long responses, independent client calls and dated aliases are reconciled once',()=>{
  const gateway={...logCall('demo','one','codex',100),duration:30000,usageClient:'codex'}
  const later={...gateway,at:gateway.at+30000}
  const inspect=(events,native,calls)=>usageOverview(reconcile(events,native,now,0,{},new Map(),new Map(),calls)).periods[1].overall
  assert.equal(inspect([gateway],[],[later]).smart.tokens,100)
  assert.equal(inspect([gateway],[],[{...later,at:later.at+30000}]).smart.tokens,200)
  const native=[{...turn('one','demo',100),agent_id:'codex'}]
  const independent={...gateway,input:500}
  assert.equal(inspect([],native,[independent]).smart.tokens,600)
  const aliases=[independent,{...gateway,model:'demo-20261219'}]
  const g=inspect([],native,aliases)
  assert.deepEqual([g.smart.tokens,g.magpie.tokens,g.settled.tokens],[600,600,100])
})

test('client coverage uses the retained gateway budget, with late and partial turn accounting',()=>{
  const call=logCall('demo','one','codex',100)
  const native={...turn('one','demo',100),agent_id:'codex'}
  const read=(input,gate=0,at=call.at,turns=[native])=>{
    const snap=reconcile(gate?[{...call,input:gate,usageClient:'codex'}]:[],turns,now,0,{},new Map(),new Map(),[{...call,at,input}])
    return usageOverview(snap).periods[1].overall
  }
  assert.equal(read(90,10).smart.tokens,100)
  assert.equal(read(100,100).smart.tokens,100)
  assert.equal(read(100,10).smart.tokens,100)
  assert.equal(read(75).smart.tokens,100)
  assert.equal(read(130).smart.tokens,130)
  assert.equal(read(130).magpie.tokens,130)
  assert.equal(read(95,0,call.at,[{...native,at:call.at+180000}]).smart.tokens,100)
  assert.equal(read(100,0,native.at+1000).smart.tokens,100)
  assert.equal(read(100,0,native.at+1000,[native,{...native,at:native.at+10000,input:50}]).smart.tokens,150)
  for(const tail of [[40],[15,25]]) for(const next of [0,50]) {
    const turns=next?[native,{...native,at:native.at+10000,input:next}]:[native]
    const calls=[{...call,input:60},...tail.map((input,i)=>({...call,input,at:native.at+1000+i*500}))]
    const snap=reconcile([],turns,now,0,{},new Map(),new Map(),calls.reverse())
    const g=usageOverview(snap).periods[1].overall
    assert.deepEqual([g.magpie.tokens,g.smart.tokens,g.settled.tokens],[100,100+next,100])
  }
})

test('paired IPv6 addresses normalize, unpaired or earlier hosts stay in all only',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'usage-ipv6-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const hosts=join(dir,'hosts.json'),host='f'.repeat(32)
  await writeFile(hosts,JSON.stringify({hosts:[{id:host,addedAt:start+500,addresses:[{host:'[fd00::7]'}]}]}))
  const addresses=await pairedAddresses(hosts)
  const item={...logCall('demo','one','codex',30),host:usageId(normalizedHost('fd00:0:0:0:0:0:0:7'))}
  const snap=reconcile([],[],now,0,{},addresses,new Map(),[item,{...item,at:start},{...item,host:usageId('unpaired')}])
  snap.devices=[{key:'remote',peer:usageId(now+'|host|'+host)}]
  const all=usageOverview(snap)
  assert.deepEqual([all,...all.devices].map(x=>x.periods[1].overall.magpie.tokens),[90,0,30])
})

test('large client history keeps gateway buckets and the most recent client data',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'usage-size-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=join(dir,'usage.jsonl')
  await writeFile(file,line({model:'gateway'}))
  const rows=Array.from({length:40001},(_,i)=>logCall('model-'+i,'','codex',1,now-i*900000))
  const data=await usageReader(file,join(dir,'missing.db'),undefined,null,{read:()=>({rows})})(now)
  assert.equal(data.logStatus,'partial')
  assert.equal(data.buckets.length,40000)
  assert(data.buckets.some(b=>b.model==='gateway'))
  assert(data.buckets.some(b=>b.model==='model-0'))
})

test('client cache immediately reloads previous day after midnight',async()=>{
  const midnight=new Date(now).setHours(0,0,0,0)
  let history=0
  const cache=clientCache(null,async long=>long?(++history,[{at:midnight-500}]):[])
  cache.read(midnight-3000)
  await new Promise(resolve=>setTimeout(resolve,0))
  cache.read(midnight+2000)
  await new Promise(resolve=>setTimeout(resolve,0))
  assert.equal(history,2)
  assert.equal(cache.read(midnight+2000).rows.length,1)
  cache.close()
})

test('client cache refreshes outside the gateway loop, replaces days, and tolerates missing CLI',async()=>{
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0))
  let n=0
  const cache=clientCache(()=>{},async history=>history?[{at:now-86400000},{at:now}]:[{at:now,input:++n}])
  assert.equal(cache.read(now).status,'loading')
  cache.read(now)
  await pause()
  assert.equal(cache.read(now).rows.length,2)
  assert.equal(n,1)
  cache.read(now+31000)
  await pause()
  assert.equal(cache.read(now+31000).rows.length,2)
  assert.equal(n,2)
  cache.close()
  const failure=clientCache(null,async()=>{throw Error('missing')})
  failure.read(now)
  await pause()
  assert.deepEqual(failure.read(now),{status:'unavailable',rows:[]})
  failure.close()
})
test('midnight matches only the unused tail of the same session and keeps request dates',async t=>{
  const midnight=new Date(now).setHours(0,0,0,0)
  const path=await file(t,[-2,-1,1].map((n,i)=>line({response_id:'r'+i,t:new Date(midnight+n*1000).toISOString()})).join(''))
  const {rows}=await logReader(path)()
  const record=(n,at)=>({...turn('private-id','demo',3*n,at),output:5*n,cache_read:7*n,cache_write:4*n,cache_write_1h:n})
  const prior=record(1,midnight-1500),after=record(2,midnight+2000)
  const snap=reconcile(rows,[prior,after],midnight+3000)
  const {periods:p}=usageOverview(snap)
  assert.deepEqual(snap.records.map(r=>r.route),['exact','exact'])
  assert.deepEqual(['native','magpie','smart'].map(k=>p[1].overall[k].tokens),[38,19,19])
  assert.equal(p[7].overall.smart.tokens,57)
  assert.deepEqual(['native','magpie','smart'].map(k=>p[-1].overall[k].tokens),[19,38,38])
  assert.equal(p[-1].points.length,24)
  assert.equal(p[-1].points[23].gateway,38)
  assert.equal(p[-1].models[0].smart.tokens,38)
  assert.equal(p[7].overall.matched.requests,3)
  assert.equal(snap.covered.length,2)
  const single=(calls,r=record(1,after.at))=>reconcile(calls,[r],midnight+3000)
  const early=rows.slice(0,1)
  assert.equal(usageOverview(single(early)).periods[1].overall.smart.tokens,0)
  assert.equal(single(rows).buckets.find(b=>b.q<midnight/900000).state,'extra')
  for(const change of [{session:'other'},{model:'other'},{at:midnight-48*3600000},{cacheWrite1h:0}])
    assert.equal(single([{...early[0],...change}]).covered.length,0)
  assert.equal(reconcile(rows,[prior,record(3,after.at)],midnight+3000).records[1].route,'session')
})

test('active local calls are counted once and settle without leaking live session data',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'magpie-active-'))
  t.after(()=>rm(folder,{force:true,recursive:true}))
  const log=join(folder,'usage.jsonl'),db=join(folder,'usage.db')
  const Driver=globalThis.Bun?(await import('bun:sqlite')).Database:(await import('node:sqlite')).DatabaseSync
  const d=new Driver(db)
  d.exec('CREATE TABLE usage (source,session_id,model,at,input,output,reasoning,cache_read,cache_write,cache_write_1h,cost,agent_id,project,turn)')
  d.close()
  await writeFile(log,line({agent:'codex',client_ip:'127.0.0.1'})+line({agent:'codex',response_id:'aux',kind:'review'}))
  const read=usageReader(log,db)
  const active=async()=>usageOverview(await read(now)).periods[1].overall.ongoing.tokens
  assert.equal(await active(),0)
  await writeFile(join(folder,'sessions.json'),JSON.stringify({sessions:[{id:'local-secret',agentId:'codex',acpSessionId:'private-id'}]}))
  const mark=(patch={},closed=false)=>writeFile(join(folder,'running-sessions.json'),JSON.stringify({
    gracefulShutdown:closed,sessions:[{sessionId:'local-secret',startedAt:start-10,...patch}]}))
  for(const patch of [{waitingForUser:true},{startedAt:now+1},{startedAt:start-3*86400000},{sessionId:'other'}]){
    await mark(patch)
    assert.equal(await active(),0)
  }
  await mark({},true)
  assert.equal(await active(),0)
  await mark()
  const snap=await read(now)
  assert.doesNotMatch(JSON.stringify(snap),/local-secret|private-id/)
  assert.equal(await active(),19)
  assert.equal(usageOverview(snap).periods[1].overall.smart.tokens,38)
  for(const mode of ['smart','magpie'])assert(chartBuckets(snap,mode).every(b=>b.state==='extra'))
  const w=new Driver(db)
  w.exec("INSERT INTO usage VALUES('kettu','private-id','demo',"+(start+5000)+",3,5,NULL,7,4,1,NULL,'codex',NULL,1)")
  w.close()
  const g=usageOverview(await read(now)).periods[1].overall
  assert.equal(g.ongoing.tokens,0)
  assert.equal(g.matched.tokens,19)
  assert.equal(g.smart.tokens,38)
})
test('same model and quarter retain separate projects without exposing paths in snapshots',async t=>{
  const sessions=['first-session','second-session']
  const projects=['D:/private/a','D:/private/b']
  const native={sources:{},projects:projects.map((project,i)=>({project,scratch:!!i}))}
  const records=sessions.map((s,i)=>({...turn(s,'demo',3),agent_id:'codex',project:projects[i],
    output:5,cache_read:7,cache_write:4,cache_write_1h:1}))
  const log=await file(t,sessions.map((s,i)=>line({agent:'codex',provider:'p'+i,native_session:s})).join('')+
    line({native_session:'other',session:sessions[0],agent:'codex',model:'aux',kind:'guardian'})+
    line({native_session:null,agent:'codex',response_id:'independent',model:'aux'}))
  const {rows}=await logReader(log)()
  const snap=reconcile(rows,records,now)
  assert.equal(snap.buckets.filter(b=>b.state==='matched').length,2)
  assert.doesNotMatch(JSON.stringify(snap),/private|first-session|second-session/)
  const projectKeys=await magpieProjectKeys(native)
  const query={from:start,to:now,dayStarts:[start,now]}
  const prices={demo:{input:1,output:2,cacheRead:3,cacheWrite:4}}
  for(const mode of ['smart','magpie']) {
    const data={...snap,projectKeys,buckets:chartBuckets(snap,mode)}
    const {summary}=magpieSummary(data,query,mode,native,prices)
    assert.equal(summary.models.length,2)
    assert.equal(summary.models.find(b=>b.model==='demo').requests,2)
    const byProject=new Map(summary.projects.map(r=>[r.project,r]))
    assert.equal(byProject.size,3)
    assert.equal(tokens(byProject.get(projects[0])),38)
    assert.equal(tokens(byProject.get(projects[1])),19)
    assert.equal(byProject.get(projects[1]).scratch,true)
    assert.equal(tokens(byProject.get(null)),19)
    for(const field of ['cost','input','output','cacheRead','cacheWrite','requests','unpricedTokens']) {
      const sum=rows=>rows.reduce((n,r)=>n+r[field],0)
      assert.equal(sum(summary.projects),sum(summary.models))
    }
  }
  const conflict=reconcile(rows,[...records,{...records[0],model:'unrelated',project:projects[1]}],now)
  assert.equal(conflict.buckets.filter(b=>b.state==='matched'&&b.projectKey).length,2)
  assert.ok(conflict.buckets.filter(b=>b.model==='aux').every(b=>!b.projectKey))
})

test('same model and time bucket preserve client identity, not provider labels or arbitrary names',async t=>{
  const agents=['codex','claude','claude-code','t3code','claude-desktop','magpie','private-client@example.com']
  const path=await file(t,agents.map((agent,i)=>line({agent,provider:'p'+i,response_id:'r'+i,
    native_session:null,model:'same'})).join(''))
  const snap=reconcile((await logReader(path)()).rows,[],now)
  const query={from:start,to:now,dayStarts:[start,now],clock:{from:start,to:now,zones:[{from:start,offset:0}]}}
  assert.doesNotMatch(JSON.stringify(snap),/private-client|example\.com/)
  assert.equal(usageOverview(snap).periods[1].models.length,1)
  for(const mode of ['smart','magpie']) {
    const {summary}=magpieSummary(snap,query,mode,{sources:{}},{})
    assert.deepEqual(summary.agents,['codex','claude-code','T3 Code','Claude Desktop','未识别客户端'])
    for(const key of ['days','models','projects','clock']) {
      assert.equal(summary[key].length,5)
      assert.equal(summary[key].reduce((n,b)=>n+tokens(b),0),agents.length*19)
      assert.equal(summary[key].find(b=>b.agentId==='claude-code').requests,2)
    }
  }
})

test('a matched native profile is resolved only from the queried host and never stored in plaintext',async t=>{
  const profile='antigravity~private-profile'
  const path=await file(t,line({agent:'magpie',model:'shared',in:100,out:0,cache_read:0,cache_write:0,cache_write_1h:0}))
  const snap=reconcile((await logReader(path)()).rows,[{...turn('private-id','shared',100),agent_id:profile}],now)
  assert.doesNotMatch(JSON.stringify(snap),/private-profile/)
  assert.equal(snap.buckets[0].client,'antigravity')
  const query={from:start,to:now,dayStarts:[start,now]}
  for(const agents of [[profile],['antigravity~other']]) {
    const native={agents,sources:{}}
    const agentKeys=await magpieAgentKeys(native)
    const {summary}=magpieSummary({...snap,agentKeys},query,'smart',native,{})
    assert.equal(summary.models[0].agentId,agents.includes(profile)?profile:'antigravity')
  }
})

test('private client addresses require a unique paired host at the time of the call',async t=>{
  const ip='192.168.241.188', host={id:'a'.repeat(32),addresses:[{host:ip}],addedAt:start-1}
  const log=await file(t,line({native_session:'other',client_ip:'::ffff:'+ip,via:'proxy'}))
  const config=await file(t,'')
  const {rows}=await logReader(log)()
  const mapped=async hosts=>{
    await writeFile(config,JSON.stringify({hosts}))
    return reconcile(rows,[],now,0,{},await pairedAddresses(config)).buckets[0]
  }
  const paired=await mapped([host])
  assert.match(paired.peer,/^[a-f0-9]{32}$/)
  assert.equal(paired.clientAgent,'t3code')
  assert.doesNotMatch(JSON.stringify(paired),/192\.168|aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|proxy|other/)
  assert.equal((await mapped([host,{...host,id:'b'.repeat(32)}])).peer,undefined)
  assert.equal((await mapped([{...host,removed:true}])).peer,undefined)
  assert.equal((await mapped([{...host,addedAt:now}])).peer,undefined)
  assert.equal((await mapped([{...host,addresses:[{host:'127.0.0.1'}]}])).peer,undefined)
  assert.equal((await mapped([host])).peer,paired.peer)
  const matched=reconcile(rows,[turn('other','demo',3)],now,0,{},await pairedAddresses(config))
  assert.ok(matched.buckets.every(b=>b.local && !b.peer))
})
test('same model and response ID on separate providers both count in one model row',async t=>{
  const path=await file(t,line({provider:'Alpha'})+line({provider:'Alpha'})+line({provider:'Beta'}))
  const {rows}=await logReader(path)()
  const snap=reconcile(rows,[{...turn('private-id','demo',3),output:5,cache_read:7,cache_write:4,cache_write_1h:1}],now)
  const day=usageOverview(snap).periods[1]
  assert.equal(snap.repeats,1)
  assert.equal(day.overall.smart.tokens,38)
  assert.equal(day.overall.magpie.tokens,38)
  assert.equal(day.models[0].smart.tokens,38)
  assert.equal(day.models[0].magpie.requests,2)
  assert.doesNotMatch(JSON.stringify(day),/Alpha|Beta|providers/)
  assert.equal(day.models.length,1)
  const projected=chartBuckets(snap,'smart')
  assert.equal(projected.filter(b=>b.state!=='covered').length,2)
  assert.doesNotMatch(JSON.stringify(projected),/Alpha|Beta|private-id/)
})

test('scope metadata never exports caller, address or raw session and does not conflate suppliers',async t=>{
  const path=await file(t,line({provider:'A',client_ip:'127.0.0.1',native_session:'here'})+
    line({provider:'B',client_ip:'192.0.2.8',native_session:'away',callerKeyId:'private-key'})+
    line({provider:'A',native_session:'away',response_id:'second'})+
    line({provider:'C',client_ip:'127.0.0.1',via:'proxy',native_session:undefined}))
  const {rows}=await logReader(path)()
  for(const mode of ['smart','magpie']) {
    const snap=reconcile(rows,[turn('','demo',50)],now)
    const projected=chartBuckets(snap,mode)
    assert.equal(projected.length,3)
    assert.equal(projected.filter(b=>b.local).length,1)
    assert.equal(projected[1].requests,2)
    assert.equal(tokens(projected[1]),38)
    assert.match(projected[1].candidate,/^[a-f0-9]{32}$/)
    assert.notEqual(projected[1].candidate,chartBuckets(reconcile(rows,[],now+1),mode)[1].candidate)
    assert.doesNotMatch(JSON.stringify(projected),/private|192\.0|127\.0|here|away|proxy|provider/)
  }
})
test('default endpoints are local hints, never URLs or secrets in output',async t=>{
  const home=await mkdtemp(join(tmpdir(),'quota-route-'))
  t.after(()=>rm(home,{recursive:true,force:true}))
  const dir=join(home,'Kettu','state'),origin='http://127.0.0.1:3425'
  const check=()=>routeHints(origin,{home,appData:home})
  assert.deepEqual(await check(),{})
  for(const path of [dir,join(home,'.codex'),join(home,'.claude')]) await mkdir(path,{recursive:true})
  const official={kind:'official'}
  // 0.1.83 parseAgentProvidersConfig discards a record with no bindings array.
  const config=selection=>({bindings:selection.kind==='provider'?[{providerId:selection.providerId}]:[],defaultSelection:selection})
  const choice=(codex,claude)=>writeFile(join(dir,'agent-providers.json'),JSON.stringify({version:1,
    agents:{codex:config(codex),'claude-code':config(claude)}}))
  await choice(official,official)
  const cfg=join(home,'.codex','config.toml')
  await writeFile(cfg,'openai_base_url = "http://localhost:3425/v1"\n[model_providers.inactive]\nbase_url="https://other.invalid"')
  await writeFile(join(home,'.claude','settings.json'),JSON.stringify({env:{ANTHROPIC_BASE_URL:'http://127.0.0.1:4425',dummy:'hidden'}}))
  const hints=await check()
  assert.equal(hints.codex.kind,'magpie')
  assert.equal(hints['claude-code'].kind,'other')
  // A file timestamp can contain the port digits by coincidence.
  for(const hint of Object.values(hints)) {
    assert.deepEqual(Object.keys(hint).sort(),['kind','modified'])
    assert.ok(Number.isFinite(hint.modified))
  }
  await writeFile(cfg,'profile="work"\nopenai_base_url="http://localhost:3425"\n[profiles.work]\nmodel_provider="local"\n[model_providers.local]\nbase_url="http://localhost:8333"')
  assert.equal((await check()).codex.kind,'other')
  await choice({kind:'provider',providerId:'bridge'},{kind:'provider',providerId:'bridge'})
  await writeFile(join(dir,'providers.json'),JSON.stringify({providers:[{id:'bridge',endpoints:{
    responses:'https://localhost:3425/v1',anthropic:'http://[::1]:3425/v1'}}]}))
  const bound=await check()
  assert.equal(bound.codex.kind,'other')
  assert.equal(bound['claude-code'].kind,'magpie')
})

test('a stale provider selection without bindings must not attach a gateway account',async t=>{
  const home=await mkdtemp(join(tmpdir(),'quota-orphan-'))
  t.after(()=>rm(home,{recursive:true,force:true}))
  const dir=join(home,'Kettu','state'),origin='http://localhost:3425'
  for(const path of [dir,join(home,'.codex'),join(home,'.claude')]) await mkdir(path,{recursive:true})
  await writeFile(join(home,'.codex','config.toml'),'openai_base_url="https://other.invalid/v1"')
  await writeFile(join(home,'.claude','settings.json'),JSON.stringify({env:{ANTHROPIC_BASE_URL:'https://other.invalid'}}))
  const orphan={defaultSelection:{kind:'provider',providerId:'removed'}}
  await writeFile(join(dir,'agent-providers.json'),JSON.stringify({version:1,agents:{codex:orphan,'claude-code':orphan}}))
  await writeFile(join(dir,'providers.json'),JSON.stringify({version:1,providers:[{id:'removed',endpoints:{responses:origin,anthropic:origin}}]}))
  const hints=await routeHints(origin,{home,appData:home})
  const raw=['codex','claude'].map(provider=>({provider,user:'reader@example.org',windows:[{name:'5 hours',used:16}]}))
  const rows=report(raw,{},now,hints).snapshot.cards
  assert.equal(rows.length,2)
  assert.deepEqual(rows.map(r=>r.chatAgent),[undefined,undefined])
  for(const id of ['codex','claude-code']) assert.notEqual(hints[id]?.kind,'magpie')
  // Main sessions accept an explicit default provider without a matching
  // binding only if its default selection also supplies a nonblank model.
  const explicit={...orphan.defaultSelection,model:'test-model'}
  for(const [cfg,expected] of [
    [{bindings:null,defaultSelection:explicit},false],
    [{bindings:[],defaultSelection:orphan.defaultSelection},false],
    [{bindings:[{providerId:'other'}],defaultSelection:{...explicit,model:'  '}},false],
    [{bindings:[],defaultSelection:explicit},true],
  ]) {
    await writeFile(join(dir,'agent-providers.json'),JSON.stringify({version:1,agents:{codex:cfg,'claude-code':cfg}}))
    const selected=await routeHints(origin,{home,appData:home})
    for(const id of ['codex','claude-code']) assert.equal(selected[id]?.kind==='magpie',expected)
  }
})

test('unbound Claude Code uses its CLI gateway for the chat meter and sidebar',async t=>{
  const home=await mkdtemp(join(tmpdir(),'magpie-unbound-'))
  t.after(()=>rm(home,{recursive:true,force:true}))
  const state=join(home,'Kettu','state'),cli=join(home,'.claude')
  for(const dir of [state,cli]) await mkdir(dir,{recursive:true})
  const origin='http://127.0.0.1:3425'
  const agent={id:'claude-code',harnessId:'claude-code',limits:[],account:{kind:'gateway'}}
  const data=[{provider:'claude',plan:'Pro',user:'test@example.org',windows:[
    {name:'5 hours',used:2,resetsAt:new Date(now+3600000).toISOString()},
    {name:'7 days',used:33,resetsAt:new Date(now+86400000).toISOString()}]}]
  async function read(settings,url=origin) {
    await writeFile(join(state,'agent-providers.json'),JSON.stringify({version:1,agents:{[agent.id]:settings}}))
    await writeFile(join(cli,'settings.json'),JSON.stringify({env:{ANTHROPIC_BASE_URL:url}}))
    const hints=await routeHints(origin,{home,appData:home})
    return report(data,{},now,hints).snapshot.cards
  }
  for(const settings of [{bindings:[]},{bindings:[],defaultSelection:null}]) {
    const rows=await read(settings)
    assert.equal(rows[0].chatAgent,agent.id)
    const meter=magpieMeter(agent,[],[],rows,now,'sonnet',limits=>limits,null)
    assert.deepEqual(meter.holding.map(l=>l.usedPercent).sort((a,b)=>a-b),[2,33])
    const react={useState:()=>[rows,()=>{}],useEffect:()=>{}}
    const {cards,key}=useMagpiePlans(react,[{hostId:null,agents:[agent]}],[],now,
      list=>list.map(c=>({...c,windows:c.limits})),{hostId:null,agentId:agent.id},null,null)
    assert.equal(cards.length,1)
    assert.equal(key,'magpie:'+rows[0].id)
    assert.equal(magpieMeter(agent,[],[],rows,now,'sonnet',x=>x,{providerId:'other'}).limits.length,0)
  }
  for(const settings of [{},{bindings:[{providerId:'other'}]},{bindings:[],officialDisabled:true},
    {bindings:[],defaultSelection:{kind:'provider',providerId:'missing'}},{bindings:[],defaultSelection:{kind:'invalid'}}])
    assert.equal((await read(settings))[0].chatAgent,undefined)
  assert.equal((await read({bindings:[]},'http://localhost:4425'))[0].chatAgent,undefined)
  await mkdir(join(home,'.codex'))
  await writeFile(join(home,'.codex','config.toml'),'openai_base_url="http://localhost:3425/v1"')
  await writeFile(join(state,'agent-providers.json'),JSON.stringify({version:1,agents:{codex:{bindings:[]}}}))
  const hints=await routeHints(origin,{home,appData:home})
  assert.equal(hints.codex.kind,'magpie')
  assert.equal(hints['claude-code'],undefined)
})

test('a route hint cannot replace an independent turn or rewrite an earlier route',async t=>{
  const {rows}=await logReader(await file(t,line({agent:'codex'})))()
  const row={...turn('private-id','demo',30),agent_id:'codex'}
  const check=(kind,modified=start,events=rows)=>reconcile(events,[row],now,0,{codex:{kind,modified}})
  const local=check('magpie')
  assert.equal(local.records[0].route,'address')
  assert.equal(usageOverview(local).periods[1].routes.address,1)
  assert.equal(check('magpie',start,[]).records[0].replaced,false)
  assert.equal(check('other').records[0].replaced,false)
  assert.equal(check('other').records[0].route,'conflict')
  assert.equal(check('other',now).records[0].route,'session')
  assert.equal(check('magpie',start,[{...rows[0],agent:'claude-code'}]).records[0].replaced,false)
  assert.equal(check('magpie',start,[{...rows[0],session:'different'}]).records[0].replaced,false)
  assert.equal(check('magpie',start,[{...rows[0],auxiliary:true}]).records[0].replaced,false)
})
test('union retains all five models, native-only Neon, auxiliary traffic and opposing session deltas',async t=>{
  const gpt='gpt-6.3-astra'
  const native=[turn('a',gpt,1000000),turn('a',gpt,78951761,start+60000),
    turn('b',gpt,1835069),turn('c',gpt,4839210),turn('d','gemini-4-neon',19825)]
  const lines=[]
  for(const [session,model,input,count,kind,delay=0] of [
    ['a',gpt,1000000,1],['a',gpt,77888765,494,'',10000],['a',gpt,483019,2,'compact'],
    ['b',gpt,1835069,53],['c',gpt,8054050,119],['a','codex-auto-review',9041884,196,'guardian'],
    ['','claude-haiku-5-5',73389,7],['','gpt-image-2',11989,14]
  ]) for(let i=0;i<count;i++) {
    lines.push(JSON.stringify({t:new Date(start+delay+i).toISOString(),model,native_session:session,
      status:200,kind,in:Math.floor(input/count)+(i<input%count?1:0),response_id:'r'+lines.length}))
  }
  const {rows}=await logReader(await file(t,lines.join('\n')+'\n'))()
  const snapshot=reconcile(rows,native,now)
  const {overall:g,models,points}=usageOverview(snapshot).periods[1]
  assert.equal(g.native.tokens,86645865)
  assert.equal(g.magpie.tokens,98388165)
  assert.equal(g.magpie.requests,886)
  assert.equal(g.smart.tokens,98407990)
  assert.equal(points.reduce((n,p)=>n+p.direct+p.gateway,0),98407990)
  assert.deepEqual(Object.fromEntries(models.map(m=>[m.model,m.smart.tokens])),{
    [gpt]:89260903,'gemini-4-neon':19825,'codex-auto-review':9041884,'claude-haiku-5-5':73389,'gpt-image-2':11989
  })
  const query={from:start,to:now,dayStarts:[start,now],clock:{from:start,to:now,zones:[{from:start,offset:0}]}}
  for(const mode of ['smart','magpie']) {
    const buckets=snapshot.buckets.filter(b=>mode==='magpie'||b.state!=='pending')
    const {summary}=magpieSummary({...snapshot,buckets},query,mode,{sources:{codex:'kettu'}},{})
    for(const key of ['days','clock','projects','models'])
      assert.equal(summary[key].reduce((n,b)=>n+tokens(b),0),98388165)
  }
})

test('partial token differences preserve all counters, session aliases, dates and cutoff',async t=>{
  const path=await file(t,line({session:'alias'})+line({native_session:null,response_id:'z',model:'other'}))
  const {rows}=await logReader(path)()
  const native=[turn('alias','demo',15),turn('a','other',4),turn('b','other',30,now+1)]
  assert.deepEqual(reconcile(rows,native,now).records.map(r=>r.replaced),[true,false])
  const {buckets}=reconcile(rows,native,now,Infinity)
  for(const model of ['demo','other']) {
    const parts=buckets.filter(b=>b.model===model)
    assert.equal(parts.find(b=>b.state==='extra').requests,0)
    // Only the three input tokens can match, even with an anonymous session.
    assert.equal(parts.find(b=>b.state==='pending').input,3)
    assert.equal(parts.find(b=>b.state==='extra').input,0)
    assert.equal(parts.filter(b=>b.state==='extra').reduce((n,b)=>n+tokens(b),0),16)
    assert.equal(parts.reduce((n,b)=>n+b.requests,0),1)
    for(const key of ['input','output','cacheRead','cacheWrite','cacheWrite1h'])
      assert.equal(parts.reduce((n,b)=>n+b[key],0),rows[0][key])
    assert.ok(parts.every(b=>b.cacheWrite>=b.cacheWrite1h))
  }
  const next=reconcile(rows,[turn('alias','demo',100,start-86400000)],now)
  assert.ok(next.buckets.every(b=>b.state==='extra'))
})

test('each of the five billing categories can offset only itself',async t=>{
  const base={in:0,out:0,cache_read:0,cache_write:0,cache_write_1h:0}
  const fields=[{in:1},{out:1},{cache_read:1},{cache_write:1},{cache_write:1,cache_write_1h:1}]
  const {rows}=await logReader(await file(t,fields.map((f,i)=>line({...base,...f,response_id:'id'+i})).join('')))()
  for(const [i,f] of fields.entries()) for(const [j,event] of rows.entries()) {
    const native={...turn('private-id','demo',f.in??0),output:f.out??0,cache_read:f.cache_read??0,
      cache_write:f.cache_write??0,cache_write_1h:f.cache_write_1h??0}
    const {buckets}=reconcile([event],[native],now,Infinity)
    assert.equal(buckets.length,1)
    assert.equal(buckets[0].state,i===j?'matched':'extra',i+' vs '+j)
    assert.equal(tokens(buckets[0]),1)
  }
})

test('Astra gateway usage replaces the native surplus only for the linked turn',async t=>{
  const model='gpt-6.3-astra'
  const prices={models:{[model]:{input:8e-6,output:40e-6,cacheRead:0.4e-6,cacheWrite:10e-6}}}
  const common={model,cache_write:0,cache_write_1h:0}
  const {rows}=await logReader(await file(t,line({...common,in:997353,out:195902,cache_read:88073984})+
    line({...common,in:768801,out:37887,cache_read:8410880,native_session:'another',response_id:'another'})))()
  const native={...turn('private-id',model,997353),output:195902,cache_read:89202944}
  const s=reconcile(rows,[{...native,cost:17}],now)
  const {native:k,magpie:m,smart}=usageOverview(s,prices).periods[1].overall
  assert.equal(usageOverview(s).periods[1].overall.native.cost,17)
  assert.deepEqual([k.cost,m.cost,smart.cost].map(n=>n.toFixed(2)),['51.50','62.07','62.07'])
  assert.deepEqual([smart.input,smart.output,smart.read,smart.tokens],[1766154,233789,96484864,98484807])
  const query={from:start,to:now,dayStarts:[start,now]}
  const {summary}=magpieSummary(s,query,'smart',{sources:{codex:'kettu'}},prices.models)
  assert.equal(tokens(summary.models[0]),98484807)
  assert.equal(summary.models[0].cost.toFixed(2),'62.07')
})

test('direct turns, independent sessions and auxiliary-only intervals survive on the same model',async t=>{
  const {rows}=await logReader(await file(t,line({})+line({kind:'compact',response_id:'aux',
    t:new Date(start+15000).toISOString()})))()
  const rec=[turn('private-id','demo',100),turn('private-id','demo',20,start+10000),
    turn('private-id','demo',30,start+20000),turn('independent','demo',40)]
  const s=reconcile(rows,rec.map(r=>({...r,agent_id:'local-account',project:'hidden-path'})),now)
  assert.deepEqual(s.records.map(r=>r.replaced),[true,false,false,false])
  assert.doesNotMatch(JSON.stringify(s),/private-id|local-account|hidden-path/)
  assert.equal(usageOverview(s).periods[1].overall.direct.tokens,90)
  assert.equal(s.covered.length,1)
  assert.equal(s.covered[0].input,100)
})

const bucket={state:'extra',q,model:'demo',input:3,output:5,cacheRead:7,cacheWrite:4,cacheWrite1h:1,requests:1}
const sample={db:true,writtenAt:now,records:[{...bucket,state:'native'}],buckets:[bucket,
  {...bucket,state:'matched'},{...bucket,q:q-96,model:'other'},{...bucket,state:'pending'}]}
test('remote overlap matches an unchanged nonlocal gateway bucket once and only once',()=>{
  const row={q:123,model:'gpt',input:100,output:2,cacheRead:0,cacheWrite:10,cacheWrite1h:1,requests:2,state:'extra',local:false}
  const pair=[123,'gpt',2,100,2,0,10,1,45,0,0,1]
  const rows=[{...row,local:true},row,{...row,state:'linked'},{...row,input:101}]
  assert.deepEqual(androidAdjustments(rows,[{overlaps:[pair,pair]}]),[[1,45,0,0,1]])
  assert.deepEqual(androidAdjustments(rows,[{overlaps:[[...pair.slice(0,8),101,0,0,0],null]}]),[])
})

test('plugin dashboard separates native rows, gateway calls, matches and additions',()=>{
  const prices={models:{demo:{input:2,output:3,cacheRead:1,cacheWrite:4,cacheWrite1h:6}}}
  const {periods}=usageOverview(sample,prices)
  const day=periods[1], week=periods[7]
  assert.equal(day.points.length,24)
  assert.equal(week.points.length,7)
  assert.equal(day.overall.native.cost,46)
  assert.equal(day.overall.magpie.tokens,57)
  assert.equal(day.overall.extra.tokens,19)
  assert.equal(day.overall.matched.requests,1)
  assert.equal(day.overall.pending.requests,1)
  assert.equal(week.overall.extra.unpriced,19)
  assert.equal(week.overall.native.tokens+week.overall.extra.tokens,57)
  assert.equal(week.models.length,2)
  assert.equal(week.points.reduce((a,b)=>a+b.gateway+b.direct,0),week.overall.smart.tokens)
  assert.equal(usageOverview(sample).periods[1].overall.native.unpriced,19)
})

test('logReader reads rotated usage-archive (.jsonl and .jsonl.gz), caches across active appends, and restores Activity days',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'magpie-archive-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const archDir=join(dir,'usage-archive')
  await mkdir(archDir)
  const dayStart=new Date(now).setHours(0,0,0,0)
  const tenDaysAgo=new Date(dayStart).setDate(new Date(dayStart).getDate()-10)
  const earlyToday=dayStart+2*3600000
  const laterToday=dayStart+8*3600000
  const r1=line({t:new Date(tenDaysAgo+3600000).toISOString(),response_id:'arch-1',in:100,out:0,cache_read:0,cache_write:0,cache_write_1h:0})
  const r2=line({t:new Date(earlyToday).toISOString(),response_id:'arch-2',in:200,out:0,cache_read:0,cache_write:0,cache_write_1h:0})
  const r3=line({t:new Date(laterToday).toISOString(),response_id:'active-1',in:300,out:0,cache_read:0,cache_write:0,cache_write_1h:0})
  const r4=line({t:new Date(laterToday+60000).toISOString(),response_id:'active-2',in:400,out:0,cache_read:0,cache_write:0,cache_write_1h:0})
  await writeFile(join(archDir,'usage-000001.jsonl.gz'),gzipSync(r1))
  // Plain .jsonl archive without trailing newline on final line + ignored unrelated file
  await writeFile(join(archDir,'usage-000002.jsonl'),r2.trimEnd())
  await writeFile(join(archDir,'unrelated.jsonl.gz'),gzipSync(r1))
  const log=join(dir,'usage.jsonl')
  await writeFile(log,r3)

  const read=logReader(log)
  const first=await read()
  assert.equal(first.skipped,0)
  assert.equal(first.truncated,false)
  assert.deepEqual(first.rows.map(r=>r.input),[100,200,300])

  // Verify Activity heatmap dayStarts spans historical archive + today pre/post rotation
  const snap=reconcile(first.rows,[],laterToday+120000)
  const dayStarts=[]
  for(let i=-14;i<=1;i++) dayStarts.push(new Date(dayStart).setDate(new Date(dayStart).getDate()+i))
  const {summary}=magpieSummary({...snap,buckets:chartBuckets(snap,'smart'),target:null},
    {from:dayStart,to:dayStarts.at(-1),dayStarts},'smart',{sources:{},pricesAsOf:'2026-12-20'},{})
  assert.equal(summary.days.length,2)
  assert.equal(summary.days.find(d=>d.day===4).input,100)
  assert.equal(summary.days.find(d=>d.day===14).input,500)

  // Appending to active log must keep intact archive cache and return all rows
  await appendFile(log,r4)
  const second=await read()
  assert.equal(second.truncated,false)
  assert.deepEqual(second.rows.map(r=>r.input),[100,200,300,400])

  // Brief ENOENT on active file during rotation still returns archive rows
  await rm(log)
  const duringRotation=await read()
  assert.deepEqual(duringRotation.rows.map(r=>r.input),[100,200])

  // New archive + fresh active file after rotation, and deleted archive cleanup
  await writeFile(join(archDir,'usage-000003.jsonl.gz'),gzipSync(r3))
  await writeFile(log,r4)
  const rotated=await read()
  assert.deepEqual(rotated.rows.map(r=>r.input),[100,200,300,400])
  await rm(join(archDir,'usage-000001.jsonl.gz'))
  const pruned=await read()
  assert.deepEqual(pruned.rows.map(r=>r.input),[200,300,400])
})

test('logReader isolates corrupt archives and enforces exact vs exceeded byte budgets on gzip streams',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'magpie-archive-limits-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const archDir=join(dir,'usage-archive')
  await mkdir(archDir)
  const row=line({t:new Date(start).toISOString(),response_id:'ok-1',in:11,out:0,cache_read:0,cache_write:0,cache_write_1h:0})
  const activeRow=line({t:new Date(start+60000).toISOString(),response_id:'act-1',in:22,out:0,cache_read:0,cache_write:0,cache_write_1h:0})
  const gzBytes=Buffer.byteLength(row)
  await writeFile(join(archDir,'usage-000001.jsonl.gz'),gzipSync(row))
  await writeFile(join(archDir,'usage-000002.jsonl.gz'),Buffer.from('not-valid-gzip-bytes'))
  const log=join(dir,'usage.jsonl')
  await writeFile(log,activeRow)

  // Exact byte budget (active + gzip uncompressed) must NOT mark truncated; corrupt archive isolated to skipped
  const exactBudget=Buffer.byteLength(activeRow)+gzBytes
  const exact=await logReader(log,exactBudget)()
  assert.equal(exact.truncated,false)
  assert.equal(exact.skipped,1)
  assert.deepEqual(exact.rows.map(r=>r.input),[11,22])

  // Exceeded gzip bomb/large archive stops cleanly at remaining budget and marks truncated
  await rm(join(archDir,'usage-000002.jsonl.gz'))
  await writeFile(join(archDir,'usage-000001.jsonl.gz'),gzipSync(row.repeat(200)))
  const capped=await logReader(log,Buffer.byteLength(activeRow)+gzBytes*3)()
  assert.equal(capped.truncated,true)
  assert.equal(capped.rows.filter(r=>r.input===11).length,3)
  assert.equal(capped.rows.filter(r=>r.input===22).length,1)
})

test('reconcileWithLogs deduplicates local source=log calls 1-to-1 and skips client log duplicates',()=>{
  const at=start+60000
  const gateway=[
    // Exact local match to Kettu source='log' codex row (2s drift)
    {at,model:'gpt-6.3-astra',session:'s1',alias:'s1',client:'127.0.0.1',loopback:true,duration:0,
      input:100,output:20,cacheRead:500,cacheWrite:0,cacheWrite1h:0},
    // Genuine extra local call absent from Kettu source='log'
    {at:at+5000,model:'gpt-6.2-sol',session:'',alias:'',client:'127.0.0.1',loopback:true,duration:0,
      input:30,output:10,cacheRead:0,cacheWrite:0,cacheWrite1h:0},
    // Remote peer call with identical counters must NOT consume local source='log' row
    {at:at+1000,model:'gpt-6.3-astra',session:'s1',alias:'s1',client:'10.0.0.9',loopback:false,duration:0,
      input:100,output:20,cacheRead:500,cacheWrite:0,cacheWrite1h:0},
    // Local call for a non-log agent (claude-code) stays on source='kettu' path
    {at:at+10000,model:'claude-sonnet-5-5',session:usageId('op1'),alias:usageId('op1'),client:'127.0.0.1',loopback:true,duration:0,usageClient:'claude-code',
      input:50,output:5,cacheRead:0,cacheWrite:0,cacheWrite1h:0},
  ]
  const nativeKettu=[
    // Should be ignored because codex is in logAgents
    {agent_id:'codex',project:'E:\\proj',turn:1,session_id:'s1',model:'gpt-6.3-astra',at:at+3000,
      input:999,output:999,reasoning:0,cache_read:0,cache_write:0,cache_write_1h:0,cost:null},
    // Non-log agent claude-code stays in nativeKettu
    {agent_id:'claude-code',project:'E:\\proj',turn:1,session_id:'op1',model:'claude-sonnet-5-5',at:at+11000,
      input:50,output:5,reasoning:0,cache_read:0,cache_write:0,cache_write_1h:0,cost:null},
  ]
  const nativeLogs=[
    {agent_id:'codex',project:'E:\\proj',turn:0,session_id:'s1',model:'gpt-6.3-astra',at:at+2000,
      input:100,output:20,reasoning:0,cache_read:500,cache_write:0,cache_write_1h:0,cost:null},
  ]
  const clients=[
    // Duplicate CLI log for codex (already in logAgents) must be skipped
    {key:'c1',agent:'codex',session:'s1',model:'gpt-6.3-astra',at:at+2000,duration:0,
      input:100,output:20,cacheRead:500,cacheWrite:0,cacheWrite1h:0},
    // Independent non-Kettu client row must survive
    {key:'t1',agent:'t3code',session:'t1',model:'gpt-6.2-sol',at:at+8000,duration:0,
      input:7,output:3,cacheRead:0,cacheWrite:0,cacheWrite1h:0},
  ]
  const addresses=new Map([['10.0.0.9',{host:'peer-a',since:1}]])
  const hints={'claude-code':{kind:'magpie',modified:0}}
  const res=reconcileWithLogs(gateway,nativeKettu,nativeLogs,now,0,hints,addresses,new Map(),clients)
  assert.deepEqual(res.logAgents,['codex'])
  assert.equal(res.buckets.filter(b=>b.logMatched && b.state==='matched').length,1)
  assert.equal(res.buckets.filter(b=>b.logMatched && b.state==='matched')[0].input,100)
  // Remote call stayed extra and did not consume the local log row
  assert.ok(res.buckets.some(b=>b.state==='extra' && b.local===false && /^[a-f0-9]{32}$/.test(b.peer) && b.input===100))
  // Local extra call stayed extra
  assert.ok(res.buckets.some(b=>b.state==='extra' && b.model==='gpt-6.2-sol' && b.input===30))
  // t3code client row survived while duplicate codex client row was dropped
  assert.ok(res.buckets.some(b=>b.fromLog && b.input===7))
  assert.ok(!res.buckets.some(b=>b.fromLog && b.input===100))
  // codex produced NO covered deduction (only claude-code did)
  assert.equal(res.covered.length,1)
  assert.equal(res.covered[0].model,'claude-sonnet-5-5')
  // usageOverview: native = codex log (620) + claude-code kettu (55) = 675;
  // smart = codex log (620) + matched claude-code (55) + extra (40 + 620 + 10) = 1345 (no double-count of logMatched 620!)
  const stats=usageOverview(res,{})
  assert.equal(stats.periods[1].overall.native.tokens,675)
  assert.equal(stats.periods[1].overall.smart.tokens,1345)
})
