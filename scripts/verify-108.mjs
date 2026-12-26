// Exercise the fingerprinted desktop code with synthetic data, without Electron.
import assert from 'node:assert/strict'
import {pick} from './verify-083.mjs'

export function quota108(read,tray) {
  const trend=pick(read('usage-trend-layout-DBhy5A_c'))(
    'e t n r i a o s c l u d f p m h g _ v y b x S C ee w T E D te O k A ne j M N re P F I ie L ae R z B oe V H U W se ce le G K ue de q et',
    'to:T,no:P,i:T,a:P,s:v,l:_,c:et,forModel:p')
  const amounts=pick(read('Coffee01Icon-2XvAJ_ek'))('K tc I L R na ra z','dr:z,e:tc',{r:trend.i})
  const {e8,d,u}=pick(tray)('t3 n3 e7 n6','e8:e7,d:n6,u:n3',{...trend,...amounts})
  const {make}=pick(read('model-Br_C2d1z'))('h g v','make:v',{...trend,...amounts,d,u})
  return {...trend,e8,make}
}

export async function verifyBatch(host,tray,env,state,source,remote,api,now) {
  const dates=pick(tray)('K hv _v pv G ty oy sy cy ly fy ay f4','_:K,v:hv,ee:ty,ne:oy,re:sy,te:cy,ae:ly,ie:fy,g:ay,T:f4')
  const from=dates.v(now), day=n=>dates._(from,n)
  const calls=[]
  let selected,failed,snapshot
  const vm={
    ...dates,...api,Y:env.Y,M:env.M,N:env.N,B:env.B,L:()=>selected,z:JSON.stringify,
    W:0,K:0,q:0,ai:null,H:new Map(),V:new Map(),m:()=>1,b:n=>n,S:e=>{throw e},
    ri:()=>true,ni:(key,summary)=>({key,summary,today:from}),
    x:async(id,op,q)=>{
      calls.push({id,q})
      if(id && (failed==='offline' || (failed==='hours' && !q.clock))) throw Error('offline')
      const reply=await env.x(id,op,q)
      if(q.to<=from) return {...reply,days:[],models:[]}
      const day=q.dayStarts.findIndex((start,i)=>start<=now && q.dayStarts[i+1]>now)
      assert.ok(day>=0)
      return {...reply,days:[{...reply.days[0],day}]}
    }
  }
  const {X}=pick(host)('X ta di ea','X',vm)
  const total=s=>s.models.reduce((sum,r)=>sum+r.input,0)
  env.window.kettu.magpieUsage=async()=>snapshot
  async function run(mode,filter=null,range={kind:'1'},extra={}) {
    calls.length=0
    selected=filter===remote?[remote]:filter==='this-computer'?[null]:[null,remote]
    snapshot=mode?{...source,mode,...extra}:null
    Object.assign(state,{hostFilter:filter,page:null,generations:{figures:7},
      filters:{range,scope:'computer',model:null,project:null}})
    await X()
    assert.equal(state.error,null)
    assert.equal(state.loading,false)
    assert.equal(state.page.generation,7)
    return state.page
  }
  for(const [mode,filter,expected] of [
    ['smart',null,135],['magpie',null,125],['smart','this-computer',40],
    ['smart',remote,70],['smart','online-hosts',110],[null,null,35]
  ]) {
    const page=await run(mode,filter)
    assert.equal(total(page.summary),expected)
    assert.equal(total(page.hours.summary),expected)
    assert.equal(total(page.sameTime),0)
    assert.equal(calls.length,selected.length*3)
    assert.equal(page.missing.length,0)
  }
  const compared=await run('smart',null,{kind:'1'},{buckets:[
    ...source.buckets,{...source.buckets[0],q:day(-1)/900000,input:19}
  ]})
  assert.equal(total(compared.sameTime),19)
  assert.equal(total(compared.summary),135)
  const extra={buckets:[...source.buckets,{...source.buckets[0],q:day(-430)/900000,input:50}]}
  for(const range of [{kind:'all'},{kind:'custom',from:day(-430),to:from},{kind:'365'}]) {
    const page=await run('smart',null,range,extra)
    assert.equal(total(page.summary),range.kind==='365'?135:185)
    assert.equal(page.range.from,day(range.kind==='365'?-364:-430))
    assert.equal(calls.length,range.kind==='all'?4:2)
  }
  // In all-time mode the detail pass is delayed until 'first' settles.
  // Lose the remote between passes and check both sets of host results.
  failed='hours'
  const partial=await run('smart',null,{kind:'all'})
  assert.deepEqual([...partial.missing],[remote])
  assert.ok(!partial.byHost.summaries.has(remote))
  assert.equal(total(partial.hours.summary),total(partial.summary))
  assert.equal(total(partial.summary),135)
  failed='offline'
  const page=await run('smart')
  assert.deepEqual([...page.missing],[remote])
  assert.equal(total(page.summary),135)
  const before=state.page
  const refresh=X()
  vm.W++
  await refresh
  assert.equal(state.page,before)
  delete env.window.kettu.magpieUsage
  console.log('Native parallel refresh, hourly and comparison queries, range expansion, offline and stale replies OK')
}
