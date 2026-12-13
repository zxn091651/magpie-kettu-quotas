// Verify against the user's original resources without launching Electron or changing any app files.
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext, Script } from 'node:vm'
import assert from 'node:assert/strict'
import { archive, prepare } from '../adapter/archive.mjs'
import { snapshot } from '../lib/cards.mjs'

const dir=await mkdtemp(join(tmpdir(),'magpie-verify-'))
try {
  const source=await readFile(process.argv[2])
  const {result,paths,target:{version}}=prepare(source)
  const patched=archive(result)
  const sessionMarker='var DeviceSession = class'
  const modern=version==='0.1.67'
  console.log('Kettu',version)
  const now=Date.now()
  const sample=process.argv[3] ? JSON.parse(await readFile(process.argv[3])) :
    snapshot(['a','b'].map((user,i)=>({provider:'codex',plan:'Pro',user,
      windows:[{name:'7 days',used:40*i,resetsAt:new Date(now+86400000).toISOString()}]})))
  const folder=join(dir,'.config','magpie-kettu-quotas')
  await mkdir(folder,{recursive:true})
  const file=join(folder,'cards.json')
  await writeFile(file,JSON.stringify(sample))
  const main=patched.bytes(paths.main).toString()
  const handler=main.slice(main.indexOf('handle("magpie:plan-quotas"')).split('\n});')[0]+'\n});'
  let listener
  runInNewContext(handler,{
    handle:(name,arity,fn)=>{assert.equal(arity,0);listener=fn},
    require:id=>id==='node:os'?{homedir:()=>dir}:process.getBuiltinModule(id),
  })
  const rows=await listener()
  assert.equal(rows.length,sample.cards.length)
  await writeFile(file,JSON.stringify({...sample,writtenAt:now-120000}))
  assert.equal((await listener()).length,0)
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  let plans
  if (modern) {
    // 0.1.67 moved ring layout into a shared UI bundle. Run just its real
    // sorting, window labels, levels and timeline without launching Electron.
    const shared=patched.bytes(paths.plans).toString()
    const labels=patched.bytes('out/renderer/assets/Coffee01Icon-C7r0moaR.js').toString()
    function part(text,start,end) {
      const i=text.indexOf(start), j=text.indexOf(end,i)
      assert.ok(i>=0 && j>i,start)
      return text.slice(i,j)
    }
    assert.ok(shared.includes('export { ac as magpieNativeRings }'))
    const scope=runInNewContext(part(labels,'var nS=','function cS(')+
      part(labels,'function _S(','function vS(')+';({pe:$,te:_S})')
    plans=runInNewContext(part(shared,'function Gs(','var Ks=')+
      part(shared,'var tc=6e4','var $=')+part(shared,'function uc(','function dc(')+
      part(shared,'var gc=7*Q','export{')+';({magpieNativeRings:ac,n:uc,r:vc})',scope)
  } else {
    for(const path of [paths.plans,'out/renderer/assets/agent-color-Ci77uNpJ.js','out/renderer/assets/rolldown-runtime-BCiCTKAo.js'])
      await writeFile(join(dir,basename(path)),patched.bytes(path))
    plans=await import(pathToFileURL(join(dir,basename(paths.plans))))
  }
  const src=patched.bytes(paths.usage).toString()
  const component=modern?'cr':'sr'
  const section=src.slice(src.indexOf('function '+component+'({used:e})'),src.indexOf(modern?'function lr(){':'function cr(){'))
  const helpers=src.slice(src.indexOf('function magpieAccountKey('),src.indexOf('const __vite__mapDeps'))
  const existing={key:'original',rings:[],readAt:now}
  const render=(items,hostId,native=[existing])=>{
    const jsx=(tag,props)=>({tag,props})
    const context={E:()=>({t:k=>k}),re:()=>now,_t:()=>[{hostId,agents:[]}],i:()=>new Map(),
      pt:()=>null,bt:()=>new Map(),U:()=>({cards:[...native],unreported:[],limitsOff:[]}),
      Q:{useRef:()=>({}),useState:v=>[Array.isArray(v)?items:typeof v==='function'?v():v===false?true:v,()=>{}],useEffect:()=>{}},
      magpieNativeRings:plans.magpieNativeRings,$t:()=>'left',m:()=>'zh-CN',q:plans.r,xe:plans.n,
      Je:()=>'',sn:'switch',ur:'plan',lr:'resets',Z:'icon',t:'down',$:{jsx,jsxs:jsx}}
    if (modern) Object.assign(context,{
      K:context.E,U:context.re,mt:context._t,nt:context.i,ut:context.pt,_t:context.bt,R:context.U,
      Z:context.Q,Q:context.$,en:context.$t,E:context.m,Se:plans.r,_e:plans.n,
      Qe:context.Je,dr:'plan',ur:'resets',X:'icon',g:'down',
    })
    return runInNewContext(helpers+'\n'+section+'\n'+component+'({used:{}})',context).props.children[1].props.children
  }
  const [cards,resets]=render(rows,null)
  assert.equal(cards.length,1+rows.length)
  assert.equal(cards[0].props.card.key,'original')
  assert.equal(render([],null)[0].length,1)
  assert.equal(render(rows,'remote')[0].length,1)
  const rings=cards.flatMap(row=>row.props.card.rings)
  if(rings.some(r=>r.limit.resetsAt>now && r.limit.resetsAt<=now+7*86400000)) assert.ok(resets.props.resets.length)
  console.log('Usage component OK:',cards.length-1,'Magpie cards,',rings.length,'rings,',resets?.props?.resets.length||0,'upcoming resets')
  const providers=['codex','agy-cli','agy-cli','claude']
  const sampleRows=snapshot(providers.map((provider,i)=>({
    provider,user:'account'+i+'@example.org',plan:i===0?'prolite':'pro',
    windows:[{name:'7 days',used:4+i,resetsAt:new Date(now+86400000).toISOString()}],
  })),{mode:'auto'},now).cards
  const originals=sampleRows.slice(0,3).map((row,i)=>({
    key:'native-'+i, harnessId:i===0?'codex':'antigravity',email:i?'account'+i+'@example.org':null,
    name:i?'Account':'Codex',tier:i?'AI Pro':'Pro 100',state:'ready',readAt:now,
    rings:plans.magpieNativeRings(row.limits,now),
  }))
  const [unique,timeline]=render(sampleRows,null,originals)
  assert.equal(unique.length,4)
  originals.forEach((card,i)=>assert.equal(unique[i].props.card,card))
  assert.equal(unique[3].props.card.harnessId,'claude-code')
  assert.equal(timeline.props.resets.length,4)
  assert.equal(timeline.props.resets.filter(item=>item.card.key.startsWith('magpie:')).length,1)
  console.log('Deduplication OK: 7 -> 4 cards, 4 upcoming resets, original readings retained')
  // Run the built remote host's projection code with a mock Android session.
  // This tests the bundled code, including its on-disk opt-in and expiry.
  const remote=patched.bytes(paths.remote).toString()
  new Script(remote)
  const mobile=remote.slice(remote.indexOf('async function readMagpieSnapshot('),remote.indexOf(sessionMarker))
  assert.ok(remote.includes('this.magpieFeed = androidQuotaFeed(this);'))
  assert.ok(remote.includes('this.magpieFeed?.stop();'))
  assert.ok(remote.includes('this.toDevice(this.magpieFeed?.project(data) ?? data)'))
  const attach=runInNewContext(mobile+'\nandroidQuotaFeed',{
    require:id=>id==='node:os'?{homedir:()=>dir}:process.getBuiltinModule(id),
    setTimeout:fn=>{tick=fn},clearTimeout:()=>{},
  })
  let tick
  const messages=[]
  const session={device:{kind:'android'},state:'open',
    pendingRequests:new Map([[1,{method:'agents.list'}]]),toDevice:data=>messages.push(data)}
  const list={type:'response',id:1,result:originals.map((card,i)=>({
    id:'native-'+i, harnessId:card.harnessId, name:card.name,
    account:{email:card.email,label:card.tier},limits:sampleRows[i].limits,
  }))}
  const feed=attach(session)
  const prefs=join(folder,'preferences.json')
  const saveRows=writtenAt=>writeFile(file,JSON.stringify({version:1,android:true,writtenAt,cards:sampleRows}))
  await saveRows(now)
  await writeFile(prefs,JSON.stringify({android:false}))
  assert.equal(feed.project(list),list)
  for(let i=0;!tick && i<100;i++) await new Promise(resolve=>setTimeout(resolve,10))
  assert.equal(messages.length,0)
  await writeFile(prefs,JSON.stringify({android:true}))
  await tick()
  assert.equal(messages.length,1)
  assert.equal(messages[0].event.type,'agent.status')
  const added=messages[0].event.status.providers
  assert.equal(added.length,1)
  assert.match(added[0].name,/Claude/)
  assert.equal(added[0].usage.state,'ready')
  assert.equal(added[0].usage.limits[0].usedPercent,7)
  await saveRows(now-120000)
  await tick()
  assert.equal(messages.length,2)
  assert.equal(messages[1].event.status.providers,undefined)
  feed.stop()
  console.log('Android projection OK: opt-in, 3 native + 1 Magpie, expiry')
} finally {await rm(dir,{recursive:true,force:true})}
