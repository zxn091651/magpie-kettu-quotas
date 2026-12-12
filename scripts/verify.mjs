// Verify against the user's original resources without launching Electron or changing any app files.
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import { archive, build, paths } from '../adapter/archive.mjs'
import { snapshot } from '../lib/cards.mjs'

const dir=await mkdtemp(join(tmpdir(),'magpie-verify-'))
try {
  const patched=archive(build(await readFile(process.argv[2])))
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
  for(const path of [paths.plans,'out/renderer/assets/agent-color-Ci77uNpJ.js','out/renderer/assets/rolldown-runtime-BCiCTKAo.js'])
    await writeFile(join(dir,basename(path)),patched.bytes(path))
  const plans=await import(pathToFileURL(join(dir,basename(paths.plans))))
  const src=patched.bytes(paths.usage).toString()
  const section=src.slice(src.indexOf('function sr({used:e})'),src.indexOf('function cr(){'))
  const helpers=src.slice(src.indexOf('function magpieAccountKey('),src.indexOf('const __vite__mapDeps'))
  const existing={key:'original',rings:[],readAt:now}
  const render=(items,hostId,native=[existing])=>{
    const jsx=(tag,props)=>({tag,props})
    const context={E:()=>({t:k=>k}),re:()=>now,_t:()=>[{hostId,agents:[]}],i:()=>new Map(),
      pt:()=>null,bt:()=>new Map(),U:()=>({cards:[...native],unreported:[],limitsOff:[]}),
      Q:{useRef:()=>({}),useState:v=>[Array.isArray(v)?items:typeof v==='function'?v():v===false?true:v,()=>{}],useEffect:()=>{}},
      magpieNativeRings:plans.magpieNativeRings,$t:()=>'left',m:()=>'zh-CN',q:plans.r,xe:plans.n,
      Je:()=>'',sn:'switch',ur:'plan',lr:'resets',Z:'icon',t:'down',$:{jsx,jsxs:jsx}}
    return runInNewContext(helpers+'\n'+section+'\nsr({used:{}})',context).props.children[1].props.children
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
} finally {await rm(dir,{recursive:true,force:true})}
