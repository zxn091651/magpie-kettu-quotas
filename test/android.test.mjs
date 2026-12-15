import test from 'node:test'
import assert from 'node:assert/strict'
import { androidProviders, androidQuotaFeed } from '../adapter/android.mjs'
import { androidWithTotals } from '../adapter/android-total.mjs'
import { snapshot, preferences } from '../lib/cards.mjs'

const now=Date.now()
const sample=(provider,user,used=20)=>({provider,user,plan:'Pro',
  windows:[{name:'7 days',used,resetsAt:new Date(now+3600000).toISOString()}]})
const data=[sample('claude','private@example.org'),sample('codex','other@example.org')]
const cards=snapshot(data,{mask:false},now).cards
const agent={id:'codex',name:'Codex',account:{email:data[1].user,label:'ChatGPT Pro'},
  limits:cards[1].limits,providers:[{id:'real',name:'Original'}]}
const original={type:'response',id:1,result:[agent]}

function usageFixture() {
  const session={device:{kind:'android'}}
  const from=1700000000000,to=from+23*3600000
  const range={from,to}
  const query={...range,scope:'computer',dayStarts:[from-86400000,from,to],clock:{}}
  const data={type:'response',id:1,result:{total:42}}
  const state={time:from+1000,snapshot:{mode:'smart',androidAll:true}}
  const project=async (s,d,q)=>q.scope==='computer'?{...d,result:{days:[
    {day:0,agentId:'x',input:99999},
    {day:1,agentId:'a',input:1,output:2,reasoning:3,cacheRead:4,cacheWrite:5,requests:2,turns:1,cost:1.25,cacheSaved:2},
    {day:1,agentId:'b',input:8,requests:1,cost:null,unpricedTokens:8},
    {day:1,agentId:'a',input:1,requests:1,cost:0.5},
  ]}}:d
  const handle=androidWithTotals(project,async()=>state.snapshot,()=>state.time)
  return {session,range,query,state,data,load:(q=query)=>handle(session,data,q),
    total:(s=session,r=range)=>handle(s,data,r,'usage.total')}
}

test('Android total uses one matching calendar day and keeps every token component',async()=>{
  const {session,load,total,data}=usageFixture()
  await load()
  assert.equal(await total({device:{kind:'android'}}),data)
  assert.equal(await total({device:{kind:'desktop'}}),data)
  const {result}=await total(session)
  assert.deepEqual({...result,byAgent:{...result.byAgent}},
    {total:24,byAgent:{a:16,b:8},requests:4,turns:1,cost:1.75,unpricedTokens:8,cacheSaved:2})
  assert.equal(await total(),data)
})

test('Android total falls back on date, scope, expiry, mode or permission changes',async()=>{
  const {session,range,query,state,data,load,total}=usageFixture()
  await load()
  assert.equal(await total(session,{...range,from:range.from-1}),data)
  await load()
  state.time+=31000
  assert.equal(await total(),data)
  await load()
  await load({...query,scope:'kettu'})
  assert.equal(await total(),data)
  await load()
  await load({...query,clock:null,scope:'kettu',dayStarts:[range.from,range.from+3600000]})
  assert.equal(await total(),data)
  for(const next of [{mode:'magpie',androidAll:true},{mode:'smart',androidAll:false},null]) {
    await load()
    state.snapshot=next
    assert.equal(await total(),data)
  }
})

test('quota sharing requires a separate opt-in and only applies to Android sessions',()=>{
  assert.equal(preferences({}).android,false)
  assert.equal(snapshot(data).android,false)
  assert.equal(preferences({androidUsage:true}).android,false)
  assert.equal(preferences({android:false}).android,false)
  assert.equal(preferences({android:'true'}).android,false)
  assert.equal(snapshot(data,{android:true}).android,true)
  for(const kind of ['desktop','web','ios',undefined])
    assert.equal(androidQuotaFeed({device:{kind}}),null)
})

test('Android reuses native readings, masks email and sends no login fields or wallets',()=>{
  const malicious={...cards[0],limits:[{...cards[0].limits[0],unknown:'private detail'}],
    balances:[{amount:5,currency:'USD',label:'balance'}]}
  const result=androidProviders([agent],[malicious,cards[1]],now)
  assert.equal(result.size,1)
  const providers=result.get('codex')
  assert.equal(providers.length,1)
  assert.match(providers[0].name,/Claude/)
  assert.deepEqual(Object.keys(providers[0]),['id','name','usage'])
  assert.doesNotMatch(JSON.stringify(providers),/private|accountKey|USD|unknown/)
  assert.equal(androidProviders([{...agent,disabled:true}],cards,now).size,0)
  assert.equal(androidProviders([agent],cards,now+3600001).size,0)
  assert.equal(androidProviders([agent],snapshot([{provider:'pay',kind:'balance',balance:'$2'}]).cards,now).size,0)
})

test('Android keeps a multi-account summary when native cards cover all members',()=>{
  const pair=[data[0],sample('claude','second@example.org')]
  const agents=pair.map((item,i)=>({id:'claude-code~'+i,limits:cards[0].limits,account:{email:item.user}}))
  const result=androidProviders(agents,snapshot(pair,{mode:'both'}).cards,now)
  const extras=[...result.values()].flat()
  assert.equal(extras.length,1)
  assert.match(extras[0].id,/magpie-pool-/)
})

test('device feed preserves messages, refreshes only changes and clears on opt-out',async t=>{
  let next,reads=0,rows=cards
  const sent=[]
  const session={device:{kind:'android'},state:'open',pendingRequests:new Map([[1,{method:'agents.list'}]]),
    toDevice:message=>sent.push(message.event.status)}
  t.mock.method(globalThis,'setTimeout',(fn,delay)=>{assert.equal(delay,15000);next=fn})
  const feed=androidQuotaFeed(session,async mobile=>{assert.equal(mobile,true);reads++;return rows})
  const unrelated={...original,id:2}
  assert.equal(feed.project(unrelated),unrelated)
  assert.equal(reads,0)
  assert.equal(feed.project(original),original)
  await Promise.resolve()
  assert.equal(sent[0].providers[0].id,'real')
  assert.equal(sent[0].providers.length,2)
  assert.equal(agent.providers.length,1)
  await next()
  assert.equal(sent.length,1)
  const event={type:'event',event:{type:'agent.status',status:{...agent,name:'Changed'}}}
  assert.equal(feed.project(event).event.status.providers.length,2)
  rows=snapshot([sample('claude',data[0].user,41)]).cards
  await next()
  assert.equal(sent.at(-1).providers[1].usage.limits[0].usedPercent,41)
  rows=[]
  await next()
  assert.equal(sent.at(-1).name,'Changed')
  assert.deepEqual(sent.at(-1).providers,agent.providers)
  feed.stop()
  const before=reads
  await next()
  assert.equal(reads,before)
})
