// Execute only selected declarations from the fingerprint-checked desktop bundles.
// Remote replies, clocks and account metadata are fixtures. No Electron launch.
import {runInNewContext} from 'node:vm'
import {createHash,webcrypto} from 'node:crypto'
import assert from 'node:assert/strict'
import {quota108,verifyBatch} from './verify-108.mjs'
import {pick} from './verify-083.mjs'

export async function verifyDesktop(patched,paths,now,version) {
  const modern=version==='0.1.108'
  const split=version==='0.1.98'
  const newer=version==='0.1.91'
  const read=name=>patched.bytes('out/renderer/assets/'+name+'.js').toString()
  const host=read(modern?'usage-DCYbkKMr':split?'threads-W7fkgorT':newer?'threads-CgfU3k20':'threads-Dlrh8Hpi'),ui=read(modern?'index-D_Hn4Ykr':split?'index-CXuoVQor':newer?'index-Ci3YpRYi':'index-Dy3LT6W2')
  const panel=patched.bytes(paths.usage).toString(),tray=patched.bytes(paths.plans).toString()
  const remote='1'.repeat(32),model='gpt-6.3-astra'
  const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,32)
  const row=(session,input,local)=>({state:'extra',client:'codex',model,local,input,output:0,
    cacheRead:0,cacheWrite:0,cacheWrite1h:0,requests:1,q:Math.floor(now/900000),
    candidate:hash(now+'|'+hash(session))})
  const local=row('local',30,true),peer=row('peer',70,false),other=row('other',25,false)
  const source={writtenAt:now,androidAll:true,androidUsage:true,androidProjects:true,
    version:2,mode:'smart',db:true,buckets:[local,peer,other],androidRest:[[1,45,0,0,0]]}
  const from=new Date(now).setHours(0,0,0,0),to=new Date(from).setHours(24)
  const query={scope:'computer',from,to,dayStarts:[from,to]}
  const state={hostFilter:null}
  const {C:magpieHostOf}=split?pick(tray)('ol sl w','C:w'):newer?pick(tray)('as os b','C:b'):pick(tray)('es ts C','C')
  let forwarded,batch
  const env={
    L:{getState:()=>state,setState:p=>Object.assign(state,p)},at:{getState:()=>state},
    eh:()=>[null,remote],R:()=>true,se:()=>from,y:()=>to,mg:()=>assert.fail('unexpected fallback'),
    crypto:webcrypto,TextEncoder,magpieHostOf,
    magpieSessionStore:{getState:()=>({byId:{
      a:{acpSessionId:'peer',projectPath:'kettu-host:'+remote+':/example',agentId:'codex'},
      b:{acpSessionId:'local',projectPath:'C:/private/local-demo',agentId:'codex'}
    }})},
    window:{kettu:{magpiePhoneProjects:async data=>{forwarded=data},magpieRemoteUsage:async data=>{batch=data}}},
    x:async (id,op,q)=>{
      assert.equal(op,'usage.summary')
      const base={agentId:'codex',input:id?25:10,output:0,cacheRead:0,cacheWrite:0,reasoning:0,
        requests:1,turns:1,cost:0,unpricedTokens:0,cacheSaved:0}
      return {sources:{codex:'kettu'},agents:['codex'],projects:[],clock:[],first:from,
        models:[{...base,model}],days:[{...base,day:q.dayStarts.length-2}]}
    }
  }
  if(modern) Object.assign(env,pick(host)('le ue de j M Y','M,Y'),{
    N:env.L,s:env.at,R:env.eh,v:env.se,_:env.y,ua:env.mg,B:env.R
  })
  else if(split) Object.assign(env,pick(host)('p_ m_ h_ g_ __ ry','__,ry'),{
    B:env.L,sn:env.at,ev:env.eh,fe:env.se,se:env.y,hy:env.mg,C:env.x,V:env.R
  })
  else if(newer) Object.assign(env,pick(host)('ap op sp cp lp ag','lp,ag'),{
    I:env.L,lt:env.at,nh:env.eh,fe:env.se,ae:env.y,_g:env.mg,b:env.x
  })
  else Object.assign(env,pick(host)('np rp ip ap op ng','op,ng'))
  assert.ok(host.includes(modern?'magpieApply(mg,ta(f,o.scope,v,C,o.model,o.project)':split?'magpieQuery(mg,i,oy(e,a.scope,t,n?v:null,a.model,a.project))':'magpieQuery(mg,i,'+(newer?'cg':'ag')+'(e,a.scope,t,n?h:null,a.model,a.project))'))
  assert.ok(host.includes(modern?'if(U&&B(e)){Z();return}':split?'if(lv&&V(e)){t2();return}':newer?'if(dh&&R(e)){r_();return}':'if(lh&&R(e)){e_();return}'))
  assert.ok(host.includes('JSON.stringify(['+(modern?'s':split?'sn':newer?'lt':'at')+'.getState().hostFilter,e])'))
  const code=host.slice(host.indexOf('const magpiePrices=')).replaceAll('export function ','function ')
  const api=runInNewContext(code+'\n;({magpieContext,magpieQuery,magpieRefreshToday,magpieCollect,magpiePhoneLabels'+(modern?',magpieApply':'')+'})',env)
  if(modern) await verifyBatch(host,tray,env,state,source,remote,api,now)
  for(const [filter,hosts,smart,gateway] of [
    ['this-computer',[null],40,30],[remote,[remote],70,70],[null,[null,remote],135,125],
    ['online-hosts',[null,remote],110,100]
  ]) {
    state.hostFilter=filter
    for(const mode of ['smart','magpie']) {
      const ctx=await api.magpieContext(hosts,query,{...source,mode},filter)
      const replies=await api.magpieQuery(ctx,hosts,query)
      const total=[...replies.values()].flatMap(r=>r.models).reduce((n,r)=>n+r.input,0)
      assert.equal(total,mode==='smart'?smart:gateway,mode+' '+filter)
    }
  }
  // Kettu may also import the same CLI session. Only a reconciled log
  // allows a smart supplement. Magpie-only still includes both calls.
  const request=env.x
  env.x=env.C=env.b=async(...args)=>({...await request(...args),sources:{codex:'log'}})
  for(const [mode,logAgents,total] of [['smart',[],10],['smart',['codex'],40],['magpie',['codex'],50]]) {
    const copy={...source,mode,logAgents,buckets:[local,{...local,input:20,logMatched:true}]}
    const ctx=await api.magpieContext([null],query,copy,'this-computer')
    const replies=await api.magpieQuery(ctx,[null],query)
    assert.equal(replies.get(null).models.reduce((n,m)=>n+m.input,0),total)
  }
  env.x=env.C=env.b=request
  state.hostFilter=null
  await api.magpieRefreshToday(source)
  assert.equal(state.today,135)
  const ctx=await api.magpieContext([null,remote],query,source)
  await api.magpieCollect(ctx,[remote],{from:from-5*86400000,to})
  assert.equal(batch.ranges.length,8)
  assert.ok(batch.ranges.some(r=>r.key==='all'))
  assert.ok(batch.ranges.some(r=>r.key.startsWith('custom:')))
  for(const range of batch.ranges.filter(r=>r.to===to)) {
    assert.deepEqual([...range.devices[0].rows[0]],[model,25,70,70])
    assert.equal(range.devices[0].overlaps.length,1)
  }
  await api.magpiePhoneLabels(ctx)
  assert.deepEqual(Array.from(forwarded.rows,r=>r[1]).sort(),['example','local-demo'])
  assert.doesNotMatch(JSON.stringify(forwarded),/private|kettu-host:/)
  console.log(version+' native merge, computer filters, sidebar, 8 remote ranges and project labels OK')

  const plan=modern?quota108(read,tray):split?pick(read('Coffee01Icon-BEONoaHX'))('mp hp gp _p em tm nm rm im X hm a_ o_ s_ u_ d_ f_ ep tp np rp ip ap op sp cp lp up dp fp',
    'dn:X,cr:f_,_n:hm,b:X,oe:hm,forModel:fp,i:hp,r:mp'):
    newer?pick(read('plan-quota-DCF-slL1'))('T7 E7 t9 n9 r9 i9 a9 o9 $ v9 xw Sw Cw ww eT tT l7 u7 d7 f7 p7 m7 h7 g7 _7 v7 y7 b7 S7',
    'ot:$,it:tT,_e:v9,b:$,oe:v9,forModel:S7,r:E7,i:T7'):
    pick(read('plan-quota-WJhAOr9D'))('vL yL xL SL CL EL $ dR mV hV gV yV bV rL iL aL oL sL cL lL uL dL fL pL mL gL',
    'b:$,pe:bV,oe:dR,forModel:gL,r:yL,i:vL')
  const {e8,c2}=modern?plan:split?pick(tray)('n5 n3','e8:n5,c2:n3',plan):newer?pick(tray)('n8 l2','e8:n8,c2:l2',plan):pick(tray)('e8 c2','e8,c2',plan)
  const pools=limits=>({poolWindows:limits,exhaustedSecondary:[]})
  const {make}=modern?plan:pick(read(split?'model-D02bZ_MO':newer?'model-CQCxHQ-G':'model-Zxoz0vPj'))('m h _','make:_',{
    ...plan,l:c2,u:()=>null,...(split?{o:plan.b,c:pools,s:plan.oe}:newer?{a:pools,c:plan.b,s:plan.oe}:{a:plan.b,c:plan.oe,s:pools})
  })
  assert.ok(panel.includes(modern?'useMagpieQuotas(Q,a,i,magpieNativeRings,A)':split?'useMagpieQuotas(Q,o,a,magpieNativeRings,M)':newer?'useMagpieQuotas(Q,c,o,magpieNativeRings,j)':'useMagpieQuotas(Q,a,i,magpieNativeRings,k)'))
  if(modern) {
    const chat=read('session-view-D_g8iGdi')
    assert.ok(chat.includes('magpieMeter(agent??{account:v},h,_,rows,Date.now(),g,S0,c?{providerId:c}:null)'))
    assert.ok(ui.includes('useMagpiePlans(Q,Z4(),magpieRingCards,i,bee,s,l,magpieKey)'))
  } else if(split) {
    const chat=read('session-view-CHDWazkg')
    assert.ok(chat.includes('magpieMeter(agent??{account:g},p,h,rows,Date.now(),m,st,c?{providerId:c}:null)'))
    assert.ok(chat.includes('return{...u,limits:quota.limits,holding:quota.holding'))
    assert.ok(ui.includes('useMagpiePlans(Q,L5(),magpieRingCards,i,fee,s,l,magpieKey)'))
  } else {
    assert.ok(ui.includes(newer?'uv,g?{providerId:g}:null)':'magpieProvider:An,activeRunning:ht'))
    assert.ok(ui.includes(newer?'useMagpiePlans(Q,ux(),magpieRingCards,i,Hne,s,l,magpieKey)':'useMagpiePlans(Q,k5(),magpieRingCards,i,Kte,s,magpieProvider,magpieKey)'))
    assert.ok(ui.includes('context:b.context,limits:magpieRes.limits'))
  }
  const check=runInNewContext(ui.slice(ui.indexOf('function magpieAccountKey('))+
    '\n;({magpieMeter,useMagpiePlans,magpieCards})')
  function verifyPlans(rows,originals) {
    const agent={id:'claude-code',harnessId:'claude-code',account:{kind:'gateway'}}
    const hosts=[{hostId:null,agents:[agent]}]
    const native=originals.map((card,i)=>({...card,account:{email:card.email},limits:rows[i].limits}))
    const react={useState:()=>[rows,()=>{}],useEffect:()=>{}}
    const cards=check.magpieCards(rows,now,e8,originals)
    assert.equal(cards.length,1)
    assert.equal(cards[0].rings[0].percent,7)
    const focus={hostId:null,agentId:agent.id}
    const ring=check.useMagpiePlans(react,hosts,native,now,make,focus,null,'missing')
    assert.equal(ring.cards.length,4)
    assert.equal(ring.cards[3].key,ring.key)
    assert.equal(ring.cards[3].windows[0].percent,7)
    assert.equal(check.useMagpiePlans(react,[{hostId:remote}],native,now,make).cards.length,3)
    const meter=provider=>check.magpieMeter(agent,[],[],rows,now,{value:'sonnet'},plan.forModel,provider)
    assert.equal(meter(null).holding[0].usedPercent,7)
    assert.equal(meter({providerId:'wrong'}).holding.length,0)
    if(modern||split) {
      // Execute the lazy-loaded composer hook with the real model filter.
      const {Ua}=modern?pick(read('session-view-D_g8iGdi'))(
        'Rs zs magpieSessionRow magpieMeter magpieAccountKey magpieCards useMagpieRows','Ua:Rs',{
          Q:{...react,useMemo:fn=>fn()},Date:{now:()=>now},K:()=>({context:{used:30}}),to:f=>f,
          ro:fn=>fn({}),rt:()=>({byId:{[agent.id]:agent}}),S0:plan.forModel,
          ST:()=>[],bT:()=>null,wi:()=>null
        }):pick(read('session-view-CHDWazkg'))(
        'Ua Wa magpieSessionRow magpieMeter magpieAccountKey magpieCards useMagpieRows','Ua',{
          Q:{...react,useMemo:fn=>fn()},Date:{now:()=>now},Z:()=>({context:{used:30}}),T1:f=>f,
          E1:fn=>fn({}),m0:()=>({byId:{[agent.id]:agent}}),st:plan.forModel,
          uw:()=>[],lw:()=>null,_E:()=>null
        })
      const input={agentId:agent.id,limitAgentId:agent.id,hostId:null,config:[],limitModel:{value:'sonnet'}}
      const local=Ua(input)
      assert.equal(local.holding[0].usedPercent,7)
      assert.equal(local.context.used,30)
      assert.equal(Ua({...input,hostId:remote}).holding.length,0)
      assert.equal(Ua({...input,activeProviderId:'wrong'}).holding.length,0)
    }
    console.log(version+' native quota rings, account priority, popup and composer OK')
  }
  return {plans:{magpieNativeRings:e8},verifyPlans,phoneProjection:{source,forwarded}}
}
