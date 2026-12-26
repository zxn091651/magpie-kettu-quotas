import { chartAssets } from '../adapter/usage-build.mjs'
// Verify against the user's original resources without launching Electron or changing any app files.
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext, Script } from 'node:vm'
import assert from 'node:assert/strict'
import {createHash,webcrypto} from 'node:crypto'
import { archive, prepare } from '../adapter/archive.mjs'
import { report, snapshot } from '../lib/cards.mjs'
import { routeHints } from '../lib/routes.mjs'
import { logReader, reconcile, pairedAddresses } from '../lib/usage.mjs'
import { chartBuckets } from '../lib/dashboard.mjs'

const dir=await mkdtemp(join(tmpdir(),'magpie-verify-'))
try {
  const source=await readFile(process.argv[2])
  const {result,paths,target:{version}}=prepare(source)
  const patched=archive(result)
  const sessionMarker='var DeviceSession = class'
  const modern=chartAssets[version]
  const v90=version==='0.1.108'||version==='0.1.98'||version==='0.1.90'||version==='0.1.91'
  const v86=version==='0.1.86'
  const v85=version==='0.1.85'
  const v85like=v90||v86||v85
  const v84=v85like||version==='0.1.84'
  const v83=version==='0.1.83'
  const v82=version==='0.1.82'
  const v81=v82||version==='0.1.81'
  const v80=v84||v83||v81||version==='0.1.80'
  const v78=version==='0.1.78'
  const v77=version==='0.1.77'
  const batched=v78||v77
  const v76=v80||batched||version==='0.1.76'
  const v75=v76||version==='0.1.75'
  const v73=v75||version==='0.1.74'||version==='0.1.73'
  const v71=version==='0.1.71'||version==='0.1.72'
  const recent=v73||v71||version==='0.1.70'
  const newer=recent||version==='0.1.69'
  let phoneProjection
  const next=newer||version==='0.1.68'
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
  let plans,render,verifyPlans
  if(v90) {
    const {verifyDesktop}=await import('./verify-090.mjs')
    ;({plans,phoneProjection,verifyPlans}=await verifyDesktop(patched,paths,now,version))
  } else {
  if (modern) {
    // 0.1.67 moved ring layout into a shared UI bundle. Run just its real
    // sorting, window labels, levels and timeline without launching Electron.
    const shared=patched.bytes(paths.plans).toString()
    const labels=patched.bytes(v86?'out/renderer/assets/plan-quota-DVN7ojGM.js':v85?'out/renderer/assets/Coffee01Icon-BldcCNt6.js':v84?'out/renderer/assets/Coffee01Icon-BNRaZICw.js':v83?'out/renderer/assets/Coffee01Icon-DSZjHZwX.js':v80?'out/renderer/assets/Coffee01Icon-qAaAU1Aj.js':v78?'out/renderer/assets/Coffee01Icon-pwNSV6h9.js':v77?'out/renderer/assets/Coffee01Icon-Brme-eBL.js':v76?'out/renderer/assets/Coffee01Icon-lHx3ob1Q.js':v75?'out/renderer/assets/Coffee01Icon-DjQqAx0a.js':v73?'out/renderer/assets/Coffee01Icon-CAM5LAtP.js':version==='0.1.72'?'out/renderer/assets/Coffee01Icon-BbrXIx-I.js':v71?'out/renderer/assets/Coffee01Icon-UZyvv-BU.js':recent?'out/renderer/assets/Coffee01Icon-D6t1UkmM.js':newer?'out/renderer/assets/Coffee01Icon-CfDYc0KU.js':next?'out/renderer/assets/Coffee01Icon-BwufZIa_.js':'out/renderer/assets/Coffee01Icon-C7r0moaR.js').toString()
    function part(text,start,end) {
      const i=text.indexOf(start), j=text.indexOf(end,i)
      assert.ok(i>=0 && j>i,start)
      return text.slice(i,j)
    }
    // Reproduce the exact Intl.ListFormat failure with the original footer.
    const agents=patched.bytes(v86?'out/renderer/assets/agents-CUoJ2M-j.js':v85?'out/renderer/assets/agents-DQA25l9M.js':v84?'out/renderer/assets/agents-CLE03sTx.js':v83?'out/renderer/assets/agents-DndjKios.js':v82?'out/renderer/assets/agents-naz1lfv2.js':v80?'out/renderer/assets/agents-CFd4Mfly.js':v78?'out/renderer/assets/agents-pKoz3z6m.js':v77?'out/renderer/assets/agents-BW-_IviV.js':v76?'out/renderer/assets/agents-BemLacYg.js':v75?'out/renderer/assets/agents-DGdyANut.js':v73?'out/renderer/assets/agents-CvbBARXb.js':version==='0.1.72'?'out/renderer/assets/agents-ucX07yYw.js':v71?'out/renderer/assets/agents-BCsY3aMu.js':recent?'out/renderer/assets/agents-DVv87tEW.js':newer?'out/renderer/assets/agents-Bq7wEXL4.js':next?'out/renderer/assets/agents-UCNfk4P4.js':'out/renderer/assets/agents-BU4X4I_z.js').toString()
    const lookup=v86?runInNewContext(part(agents,'function Ir(e,t=null)','var Rr=')+part(agents,'var Rr=','function ')+';Ir',{
      hr:()=>({byId:{}}),X:{getState:()=>({})},a:e=>e,g:{getState:()=>({settings:{agents:{},addedAgents:[]}})},n:()=>false}):
      v85?runInNewContext(part(agents,'function Ln(e,t=null)','var $=')+part(agents,'var $=','function ')+';Ln',{
      K:()=>({byId:{}}),W:{getState:()=>({})},i:e=>e,te:{getState:()=>({settings:{agents:{},addedAgents:[]}})},n:()=>false}):
      v84?runInNewContext(part(agents,'function dn(e,t=null)','var $=')+part(agents,'var $=','function ')+';dn',{
      G:()=>({byId:{}}),U:{getState:()=>({})},a:e=>e,te:{getState:()=>({settings:{agents:{},addedAgents:[]}})},n:()=>false}):
      v83?runInNewContext(part(agents,'function sn(e,t=null)','var $=')+part(agents,'var $=','function ')+';sn',{
      K:()=>({byId:{}}),U:{getState:()=>({})},a:e=>e,ee:{getState:()=>({settings:{agents:{},addedAgents:[]}})},n:()=>false}):
      v80?runInNewContext(part(agents,'function oe(e,t=null)','var Z=')+part(agents,'var Z=','function ')+';oe',{
      A:()=>({byId:{}}),w:{getState:()=>({})},a:e=>e,d:{getState:()=>({settings:{agents:{},addedAgents:[]}})},n:()=>false}):
      runInNewContext(part(agents,v75?'function ie(e,n=null)':'function re(e,n=null)','function Q(e,t)')+(v75?';ie':';re'),{
      k:()=>({byId:{}}),S:{getState:()=>({})},t:e=>e,[batched?'l':v75?'u':recent?'ee':newer?'l':'c']:{getState:()=>({settings:{addedAgents:[]}})},r:()=>false})
    function panelHarness(page) {
      const jsx=(tag,props)=>({tag,props})
      const panel=v86?part(page,'function Kn(e)','function Jn(')+
        part(page,'function Pi({page:e})','function Fi(')+
        part(page,'function da({page:e','W(v,`Alert02Icon`')+';({footer:da,filter:Pi})':
        v85?part(page,'function Pn(e)','function Fn(')+
        part(page,'function ri({page:e})','function ii(')+
        part(page,'function Pi({page:e','L(d,`Alert02Icon`')+';({footer:Pi,filter:ri})':
        v84?part(page,'function Pn(e)','function Fn(')+
        part(page,'function ri({page:e})','function ii(')+
        part(page,'function Pi({page:e','R(c,`Alert02Icon`')+';({footer:Pi,filter:ri})':
        v80?part(page,'function kn(e)','function An(')+
        part(page,'function $r({page:e})','function ei(')+
        part(page,'function Ai({page:e','R(c,`Alert02Icon`')+';({footer:Ai,filter:$r})':
        v78?part(page,'function kn(e)','function An(')+
        part(page,'function $r({page:e})','function ei(')+
        part(page,'function Ai({page:e','R(i,`Alert02Icon`')+';({footer:Ai,filter:$r})':
        v77?part(page,'function Tn(e)','function En(')+
        part(page,'function Jr({page:e})','function Yr(')+
        part(page,'function Ti({page:e','P(a,`Alert02Icon`')+';({footer:Ti,filter:Jr})':
        v75?part(page,'function wn(e)','function Tn(')+
        part(page,'function Kr({page:e})','function qr(')+
        part(page,'function fi({page:e','L(a,`Alert02Icon`')+';({footer:fi,filter:Kr})':
        part(page,'function Cn(e)','function wn(')+
        part(page,'function Gr({page:e})','function Kr(')+
        part(page,'function di({page:e',recent?'L(a,`Alert02Icon`':newer?'L(i,`Alert02Icon`':next?'F(i,`Alert02Icon`':'F(a,`Alert02Icon`')+';({footer:di,filter:Gr})'
      const ui=runInNewContext(panel,{
        q:()=>({t:(key,vars)=>vars?.agents??key,i18n:{language:'zh-CN'}}),Yt:()=>0,
        nt:{getState:()=>({})},vt:()=>[],at:lookup,$:{jsx,jsxs:jsx},Z:'icon',_:'icon',E:'icon',Y:fn=>fn({filters:{agent:'all'}}),Ht:'agentMark',
        K:()=>({t:(key,vars)=>vars?.agents??key,i18n:{language:'zh-CN'}}),Xt:()=>0,
        rt:{getState:()=>({})},yt:()=>[],ot:lookup,li:()=>'',ui:()=>'',Q:{jsx,jsxs:jsx},
        X:'icon',d:'i',J:fn=>fn({filters:{agent:'all'}}),Ur:'menu',Ut:'agentMark',x:'filter',
        ...(recent?{J:()=>({t:(key,vars)=>vars?.agents??key,i18n:{language:'zh-CN'}}),tt:{getState:()=>({})},
          _t:()=>[],it:lookup,X:fn=>fn({filters:{agent:'all'}}),C:'icon',m:'i'}:{}),
        ...(v75?{dt:()=>[],ot:lookup,Wr:'menu',di:()=>'',J:fn=>fn({filters:{agent:'all'}})}:{}),
        ...(v77?{Zt:()=>'en-US',Ci:()=>'',wi:()=>'',Kr:'menu',O:'icon',v:'icon'}:{}),
        ...(v78?{ot:{getState:()=>({})},mt:()=>[],ct:()=>({byId:{}}),lt:lookup,tn:()=>'en-US',Oi:()=>'',Ge:()=>'',ki:()=>'',Zr:'menu',N:'icon',qt:'agentMark',C:'icon'}:{}),
        ...(v80?{ot:{getState:()=>({})},Ot:()=>[],ct:()=>({byId:{}}),lt:lookup,C:'icon',N:'icon',
          Zr:'menu',qt:'agentMark',ht:()=>{},Oi:()=>'',Ge:()=>'',ki:()=>'',tn:()=>0}:{}),
        ...(v83?{st:{getState:()=>({})}}:{}),
        ...(v84?{dt:{getState:()=>({})},Nt:()=>[],wt:()=>[],pt:()=>({byId:{}}),mt:lookup,ti:'menu',Qt:'agentMark',M:'icon',A:'icon',bt:()=>{},Dt:()=>{},sn:()=>'en-US',qe:()=>'',He:()=>'',Mi:()=>'',Ni:()=>''}:{}),
        ...(v86?{Mt:{getState:()=>({})},Dt:()=>[],Nt:()=>({byId:{}}),Pt:lookup,r:e=>e.split('~')[0],
          J:fn=>fn({filters:{agent:'all'},accountChip:null}),$e:v=>typeof v==='string',Y:()=>{},
          Mi:'menu',un:'agentMark',ge:'icon',V:'icon',X:'icon',_n:()=>'en-US',Ke:()=>true,la:()=>'',ua:()=>'',B:String}:{})})
      return page=>({foot:ui.footer({page,agent:'all',unpriced:0}).props.children[2].props.children,
        choices:ui.filter({page})?.props.choices})
    }
    const originalPage=archive(source).bytes(paths.usage).toString()
    if(!v80) assert.throws(()=>panelHarness(originalPage)({summary:{sources:{Magpie:'log'}}}),/not a string|undefined|non String/)
    const patchedPage=patched.bytes(paths.usage).toString()
    assert.doesNotMatch(patchedPage,/MagpieUsageBar|magpieMode|magpieTick/)
    const header=page=>v86?part(page,'function Ni(','function Pi('):v84?part(page,'function ti(','function ri('):v80?part(page,'function Xr(','function Zr('):v78?part(page,'function Xr({page:e','function Zr('):v77?part(page,'function Gr({page:e','function Kr('):v75?part(page,'function Ur(','function Wr('):part(page,'function Hr(','function Ur(')
    assert.equal(header(patchedPage),header(originalPage))
    const renderPanel=panelHarness(patchedPage)
    // Execute the patched store's actual day/hour/range refresh with a tiny fake IPC transport.
    const host=patched.bytes('out/renderer/assets/'+modern.host).toString()
    const start=new Date(now).setHours(0,0,0,0)
    const range={from:start,to:start+3600000}
    const bucket={q:start/900000,state:'extra',requests:1,input:100,output:10,
      cacheRead:1000,cacheWrite:0,cacheWrite1h:0,model:'gpt-6.3-astra'}
    const usage={mode:"magpie",writtenAt:now,version:1,db:true,buckets:[bucket,{...bucket,state:'matched'}]}
    const usagePath=join(folder,'chart-data.json')
    const preferences=join(folder,'preferences.json')
    await writeFile(usagePath,JSON.stringify(usage))
    let readUsage
    runInNewContext(part(main,'handle("magpie:usage-chart"','handle("magpie:plan-quotas"'),{
      handle:(_,arity,fn)=>{assert.equal(arity,0);readUsage=fn},
      require:id=>id==='node:os'?{homedir:()=>dir}:process.getBuiltinModule(id),
    })
    assert.equal(await readUsage(),null)
    await writeFile(preferences,'{"usage":true,"chartMode":"magpie"}')
    assert.equal((await readUsage()).buckets.length,2)
    if(v84) {
      await writeFile(usagePath,JSON.stringify({...usage,desktop:[{...bucket,local:true,client:'antigravity'}]}))
      assert.equal((await readUsage()).buckets.length,3)
      await writeFile(usagePath,JSON.stringify({...usage,desktop:[{...bucket,input:-1}]}))
      assert.equal(await readUsage(),null)
      await writeFile(usagePath,JSON.stringify(usage))
    }
    const base={input:50,output:0,cacheRead:0,cacheWrite:0,requests:1,turns:1,reasoning:0,
      unpricedTokens:0,cost:0.01,cacheSaved:0,agentId:'codex'}
    const native={agents:['codex'],sources:{codex:'kettu'},pricesAsOf:'2026-12-12',first:start,
      projects:[],clock:[],days:[{...base,day:0}],models:[{...base,model:'native'}]}
    const state={filters:{range:{kind:'1'},scope:'computer',model:null,project:null},generations:{figures:1}}
    let hosts=[null]
    const bounds=[start,start+3600000]
    const context={crypto:webcrypto,TextEncoder,window:{kettu:{magpieUsage:readUsage}},z:{getState:()=>state,setState:x=>Object.assign(state,x)},
      W:0,K:0,V:()=>hosts,hn:()=>'',H:()=>true,E:()=>start,D:()=>1,v:()=>0,re:()=>range,
      ae:()=>range,ee:()=>({kind:'sameTime',range}),x:()=>bounds,te:()=>true,ie:()=>bounds,
      b:()=>start,T:()=>[{from:start,offset:0}],gn:new Map(),transport:async()=>native,C:(...args)=>context.transport(...args)}
    if(v71) Object.assign(context,{B:context.z,xn:context.hn,se:()=>0,T:context.D,
      C:context.x,S:context.v,x:context.T,Sn:context.gn,D:e=>String(e),O:(...args)=>context.transport(...args)})
    else if(recent) Object.assign(context,{B:context.V,yn:context.hn,V:context.H,H:context.gn,
      v:context.E,C:context.D,E:e=>String(e),D:(...args)=>context.transport(...args),y:context.T,
      ne:context.re,ie:context.ae,re:context.ie,oe:()=>0})
    else if(newer) Object.assign(context,{B:context.z,vn:context.hn,y:context.E,T:context.D,E:context.v,
      ne:context.re,ie:context.ae,S:context.x,re:context.ie,x:context.b,b:()=>[{from:start,offset:0}],yn:context.gn,
      v:(...args)=>context.C(...args)})
    if(version==='0.1.72') Object.assign(context,{ce:()=>0,x:()=>start,T:()=>1,ie:()=>range,
      oe:()=>range,te:()=>({kind:'sameTime',range}),w:()=>bounds,ne:()=>true,ae:()=>bounds,
      C:(date,days)=>date+days*86400000,S:()=>[{from:start-40*86400000,offset:0}]})
    if(v73) Object.assign(context,{W:context.z,q:0,J:0,Y:0,wn:new Map(),Tn:null,
      bn:()=>hosts,Cn:()=>'',G:()=>true,T:()=>1,ne:()=>true,ce:()=>0,M:()=>range,se:()=>0,
      re:()=>({kind:'sameTime',range}),te:()=>bounds,ie:()=>true,oe:()=>bounds,
      E:(date,days)=>date+days*86400000,ee:()=>[{from:start-40*86400000,offset:0}],
      j:(...args)=>context.transport(...args),O:e=>String(e)})
    if(v75) Object.assign(context,{Tn:new Map(),En:null,Dn:null,xn:()=>hosts,wn:()=>'',A:()=>0,N:()=>range,
      oe:()=>range,ne:()=>({kind:'sameTime',range}),re:()=>true,ae:()=>bounds,M:(...args)=>context.transport(...args)})
    if(batched) Object.assign(context,{O:()=>start,A:(at,d)=>new Date(at).setHours(24*d),T:()=>0,re:()=>0,M:()=>range,
      se:()=>range,ee:()=>({kind:'sameTime',range}),oe:()=>bounds,ae:()=>true,ne:()=>bounds,
      te:()=>[{from:start,offset:0}],j:e=>String(e),k:(...args)=>context.transport(...args)})
    if(v80) Object.assign(context,{H:context.z,G:0,K:0,q:0,An:new Map(),jn:null,Mn:null,
      En:()=>hosts,kn:()=>'',U:()=>true,k:()=>start,ee:()=>1,ce:()=>0,ae:()=>range,de:()=>range,
      E:()=>({kind:'sameTime',range}),ue:()=>bounds,le:()=>true,oe:()=>bounds,
      ne:(date,days)=>date+days*86400000,re:()=>[{from:start-40*86400000,offset:0}],
      A:(...args)=>context.transport(...args),j:e=>String(e),Xn:()=>{}})
    if(v83) Object.assign(context,{Mn:new Map(),Nn:null,Pn:null,On:()=>hosts,jn:()=>'',
      fe:()=>range,ue:()=>true,oe:()=>bounds,de:()=>bounds,le:()=>0,Qn:()=>{}})
    if(v86) Object.assign(context,{I:context.z,oa:0,ua:0,da:0,$i:new Map(),ea:new Map(),sa:null,ca:null,
      L:()=>hosts,Qi:()=>'',R:()=>true,ae:()=>start,ue:()=>1,pe:()=>0,oe:()=>range,me:()=>range,
      le:()=>({kind:'sameTime',range}),ne:()=>bounds,ge:()=>true,de:()=>bounds,
      se:(date,days)=>date+days*86400000,ce:()=>[{from:start-40*86400000,offset:0}],
      w:(...args)=>context.transport(...args),x:e=>String(e),Oa:()=>{},ra:()=>false,na:()=>null,ia:()=>{}})
    else if(v84) Object.assign(context,{V:context.z,W:0,G:0,K:0,Fn:new Map(),In:null,Ln:null,
      jn:()=>hosts,Pn:()=>'',H:()=>true,fe:()=>range,ue:()=>true,oe:()=>bounds,de:()=>bounds,le:()=>0,tr:()=>{}})
    const core=v86?'var '+part(host,'gi=[','var bi=3e4')+part(host,'async function ga(e,t)','async function ba(e)'):
      v84?part(host,'var nn=2e3,rn=','var cn=3e4')+part(host,'async function Un(e,t)','async function qn(e)'):
      v83?part(host,'var $t=2e3,en=','var an=3e4')+part(host,'async function Bn(e,t)','async function Wn(e)'):
      v80?part(host,'var Zt=2e3,Qt=','var nn=3e4')+part(host,'async function Rn(e,t)','async function Hn(e)'):
      v75?part(host,'var Kt=2e3,qt=','var Zt=3e4')+part(host,'async function Nn(e,t)','async function Ln(e)'):
      v73?part(host,'var Kt=2e3,qt=','var Zt=3e4')+part(host,'async function Mn(e,t)','async function In(e)'):
      v71?part(host,'var Gt=2e3,Kt=','var Xt=3e4')+part(host,'async function On(e,t)','async function Mn(e)'):
      newer?part(host,recent?'var Ut=2e3,Wt=':'var Ht=2e3,Ut=',recent?'var Jt=3e4':'var qt=3e4')+part(host,'async function Tn(e,t)','async function kn(e)'):
      part(host,'var Bt=2e3,Vt=','var Gt=3e4')+part(host,'async function Sn(e,t)','async function En(e)')
    const refresh=runInNewContext(core+host.slice(host.indexOf('const magpiePrices=')).replaceAll('export function ','function ')+(v86?';_a':v84?';Wn':v83?';Vn':v80?';zn':v75?';Pn':v73?';Nn':v71?';kn':newer?';En':';Cn'),context)
    let nav,navFilter=null,navHosts=[null]
    if(v76) {
      if(v86) {
        context._={getState:()=>({hostFilter:navFilter})}
        context.Xi=()=>navHosts
        context.ae=()=>start
        context.se=(at,d)=>new Date(at).setHours(24*d)
        nav=runInNewContext('var Ea=new Map();'+part(host,'function Aa(e,t,n)','function ja(e=null)')+
          ';({qn:Aa,Un:Ea,refresh:magpieRefreshToday})',context)
      } else if(v80) {
        context.w={getState:()=>({hostFilter:navFilter})}
        if(v85) context.S=context.w
        context.Dn=()=>navHosts
        context.k=()=>start
        context.ne=(at,d)=>new Date(at).setHours(24*d)
        if(v84) {
          context.Mn=()=>navHosts
          nav=runInNewContext('var $n=new Map();'+part(host,'function rr(e,t,n)','function ir(e=null)')+
            ';({qn:rr,Un:$n,refresh:magpieRefreshToday})',context)
        } else if(v83) {
          context.kn=()=>navHosts
          nav=runInNewContext('var Xn=new Map();'+part(host,'function er(e,t,n)','function tr(e=null)')+
            ';({qn:er,Un:Xn,refresh:magpieRefreshToday})',context)
        } else nav=runInNewContext('var Jn=new Map();'+part(host,'function Qn(e,t,n)','function $n(e=null)')+
          ';({qn:Qn,Un:Jn,refresh:magpieRefreshToday})',context)
      } else {
        context.C={getState:()=>({hostFilter:navFilter})}
        context.Sn=()=>navHosts
        if(!batched) {
          context.T=()=>start
          context.E=(at,d)=>new Date(at).setHours(24*d)
        }
        nav=runInNewContext('var Un=new Map();'+part(host,'function qn(e,t,n)','function Jn(e=null)')+
          ';({qn,Un,refresh:magpieRefreshToday})',context)
      }
      nav.Un.set('',{day:start,total:{total:50,cost:0.01}})
      nav.qn([null],[null],start)
    }
    for(const [mode,expected] of [['native',50],['smart',150],['magpie',200]]) {
      await writeFile(preferences,JSON.stringify({usage:true,chartMode:mode}))
      await writeFile(usagePath,JSON.stringify({...usage,mode,version:mode==='smart'?2:1,buckets:mode==='smart'?[bucket]:usage.buckets}))
      await refresh()
      assert.equal(state.error,null)
      if(v76) {
        await nav.refresh()
        const rows=state.page.summary.days
        assert.equal(state.today,rows.reduce((n,r)=>n+r.input+r.output+r.reasoning+r.cacheRead+r.cacheWrite,0))
        assert.ok(Math.abs(state.todayCost-rows.reduce((n,r)=>n+r.cost,0))<1e-9)
      }
      const ui=renderPanel(state.page)
      const fallback=next?'未识别客户端':'Magpie'
      if(mode!=='native') assert.ok(ui.foot.includes(fallback))
      if(mode==='smart') assert.equal(ui.choices.find(c=>c.value===fallback).logo,null)
      for(const result of [state.page.summary,state.page.hours.summary,state.page.sameTime])
        assert.equal(result.days.reduce((sum,r)=>sum+r.input,0),expected)
      if(mode==='smart') {
        assert.equal(state.page.summary.clock[0].cacheRead,1000)
        assert.ok(Math.abs(state.page.summary.models[1].cost-0.0016)<1e-10)
      }
    }
    if(next) {
      await writeFile(preferences,JSON.stringify({usage:true,chartMode:'smart'}))
      await writeFile(usagePath,JSON.stringify({...usage,mode:'smart',version:2,buckets:
        ['codex','claude-code','t3code','claude-desktop','untrusted@example.com'].map(client=>({...bucket,client}))}))
      await refresh()
      assert.equal(state.error,null)
      const grouped=state.page.summary
      assert.equal(grouped.days.find(r=>r.agentId==='codex').input,150)
      assert.equal(grouped.agents.length,5)
      assert.equal(grouped.sources.codex,'kettu')
      assert.equal(grouped.sources['claude-code'],'log')
      const ui=renderPanel(state.page)
      for(const label of ['Claude Code','Codex','Claude Desktop','T3 Code','未识别客户端']) assert.ok(ui.foot.includes(label),label)
      assert.doesNotMatch(JSON.stringify(grouped),/Magpie|untrusted/)
    }
    const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,32)
    const covered={...bucket,state:'covered',agent:digest('codex'),project:digest('test'),model:'native',
      input:50,output:0,reasoning:0,cacheRead:0,turns:1,cost:0.01}
    const v2={...usage,version:2,mode:'smart',buckets:[{...bucket,state:'linked',local:true,projectKey:digest('test')},covered]}
    await writeFile(preferences,JSON.stringify({usage:true,chartMode:'smart'}))
    await writeFile(usagePath,JSON.stringify(v2))
    const clockHour=state.page.summary.clock[0].hour
    native.projects=[{...base,project:'test',scratch:false}]
    native.clock=[{...base,hour:clockHour}]
    await refresh()
    assert.equal(state.error,null)
    for(const key of ['days','models','clock','projects']) {
      assert.equal(state.page.summary[key].reduce((n,r)=>n+r.input,0),100,key)
    }
    assert.equal(native.days[0].input,50)
    if(v76) {
      await nav.refresh()
      assert.equal(state.today,1110)
      assert.equal(state.todayCost,state.page.summary.days[0].cost)
      await nav.refresh({...v2,buckets:[...v2.buckets,{...bucket,q:bucket.q-1,input:9999}]})
      assert.equal(state.today,1110)
    }
    if(next) {
      assert.equal(state.page.summary.projects[0].project,'test')
      await writeFile(usagePath,JSON.stringify({...v2,buckets:[{...v2.buckets[0],projectKey:'/untrusted'}]}))
      assert.equal(await readUsage(),null)
    }
    covered.input=51
    await writeFile(usagePath,JSON.stringify(v2))
    await refresh()
    assert.equal(state.page.summary,native)
    if(v76) {
      await nav.refresh()
      assert.equal(state.today,50)
    }
    await writeFile(usagePath,JSON.stringify({...v2,version:1}))
    assert.equal(await readUsage(),null)
    await writeFile(preferences,JSON.stringify({usage:true,chartMode:'magpie'}))
    await writeFile(usagePath,JSON.stringify(usage))
    hosts=[null,'remote']
    await refresh()
    assert.equal(state.page.summary.days.reduce((sum,r)=>sum+r.input,0),200)
    hosts=['remote']
    state.hostFilter='remote'
    await refresh()
    assert.equal(state.page.summary.models.length,0)
    state.hostFilter=null
    // Use the actual renderer store and query code. Only the host transport
    // and the session cache contents are fixtures.
    const sessions=patched.bytes('out/renderer/assets/'+modern.sessions).toString()
    assert.ok(v86 ? sessions.includes('Y as Q') && sessions.includes('var Y=me()((e,t)=>{let n=()=>{if(vn.size===0)return;') : v85 ? sessions.includes('Y as Q') && sessions.includes('var Y=ue()((e,t)=>{let n=()=>{if(Zt.size===0)return;') : v84 ? sessions.includes('Y as Q') && sessions.includes('var Y=I()((e,t)=>{let n=()=>{if(Ut.size===0)return;') : v83 ? sessions.includes('Y as Q') && sessions.includes('var Y=F()((e,t)=>{let n=()=>{if(Ut.size===0)return;') : v78||v80 ? sessions.includes('Y as Q') && sessions.includes('var Y=le()((e,t)=>{let n=()=>{if(Rt.size===0)return;') : v77 ? sessions.includes('Y as Q') && sessions.includes('var Y=ce()((e,t)=>{let n=()=>{if(Lt.size===0)return;') : v76 ? sessions.includes('Y as Q') && sessions.includes('var Y=L()((e,t)=>({byId:') : version==='0.1.72'||v73 ? sessions.includes('X as Q') && sessions.includes('X=te()((e,t)=>({byId:') : sessions.includes(recent?'Y as Q':'Y as X') && sessions.includes(recent?'var Y=b()((e,t)=>({byId:':'var Y=x()((e,t)=>({byId:'))
    const tray=patched.bytes('out/renderer/assets/'+modern.tray).toString()
    assert.ok(tray.includes(v86?'x as yr':v85?'S as _r':v80?'x as _r':batched?'x as gr':v73?'x as mr':recent?'x as ar':newer?'x as or':'x as rr'))
    context.magpieHostOf=runInNewContext(part(tray,v86?'var yn=`kettu-host:`':v85?'var gn=`kettu-host:`':(v84||v83)?'var _n=`kettu-host:`':v80?'var gn=`kettu-host:`':v78?'var pn=`kettu-host:`':v77?'var dn=`kettu-host:`':v73?'var on=`kettu-host:`':v71?'var rn=`kettu-host:`':recent?'var en=`kettu-host:`':next?'var $t=`kettu-host:`':'var Qt=`kettu-host:`',v86?'function xn(e)':v85?'function vn(e)':(v84||v83)?'function yn(e)':v80?'function vn(e)':v78?'function hn(e)':v77?'function pn(e)':v73?'function cn(e)':v71?'function on(e)':recent?'function nn(e)':next?'function tn(e)':'function en(e)')+(v85?';S':';x'))
    const remote='a'.repeat(32)
    const entries={a:{projectPath:'kettu-host:'+remote+':/example',agentId:'codex',acpSessionId:'remote-session'}}
    context.magpieSessionStore={getState:()=>({byId:entries})}
    const model=bucket.model
    const additional={...bucket,output:0,cacheRead:0,state:'extra',candidate:digest(now+'|'+digest('remote-session'))}
    const other={...additional,candidate:digest(now+'|'+digest('another')),input:25}
    if(newer) {
      let relay,forwarded
      const channel=part(main,'handle("magpie:phone-projects"','handle("magpie:sync-revision"')
      runInNewContext(main.slice(main.lastIndexOf('function magpieSafeLabel('))+'\n'+channel,{
        handle:(_,arity,fn)=>{assert.equal(arity,1);relay=fn},
        magpieForwardNames:value=>{forwarded=value},
      })
      const send=value=>relay({},value)
      context.window.kettu.magpiePhoneProjects=send
      send({writtenAt:now,rows:[[digest('id'),'C:/private/project']]})
      assert.equal(forwarded,undefined)
      entries.local={projectPath:'C:\\private\\local-demo',acpSessionId:'local-session',agentId:'codex'}
      const local={...additional,candidate:digest(now+'|'+digest('local-session')),input:30}
      const source={...usage,androidAll:true,androidUsage:true,androidProjects:true,
        version:2,mode:'smart',buckets:[local,{...additional,local:false},other],androidRest:[[1,45,0,0,0]]}
      const queue=runInNewContext('magpieQueue',context)
      await queue({...source,androidProjects:false},[])
      assert.equal(forwarded,undefined)
      await queue(source,[])
      for(let i=0;i<100 && !forwarded;i++) await new Promise(resolve=>setTimeout(resolve,10))
      assert.deepEqual(Array.from(forwarded.rows,r=>r[1]).sort(),['example','local-demo'])
      assert.doesNotMatch(JSON.stringify(forwarded),/private|kettu-host:|local-session|remote-session/)
      phoneProjection={source,forwarded}
      delete entries.local
    }
    const combined={...usage,mode:'smart',version:2,buckets:[additional,other]}
    await writeFile(preferences,JSON.stringify({usage:true,chartMode:'smart'}))
    await writeFile(usagePath,JSON.stringify(combined))
    let remoteReply
    const reply=(n,name=model)=>({...native,days:[{...base,day:0,input:n}],models:[{...base,model:name,input:n}]})
    context.transport=async h=>{if(h===null)return native;if(!remoteReply)throw Error('offline');return remoteReply}
    async function expectTotal(expected) {
      await refresh()
      assert.equal(state.error,null)
      for(const result of [state.page.summary,state.page.hours.summary,state.page.sameTime])
        for(const field of ['days','models']) assert.equal(result[field].reduce((s,r)=>s+r.input,0),expected,field)
    }
    hosts=[null,remote]
    remoteReply=reply(100)
    await expectTotal(175) // local 50 + remote 100 + distinct gateway 25
    remoteReply=reply(40)
    await expectTotal(175) // retain the unmatched 60
    if(next) {
      assert.equal(state.page.summary.projects.find(r=>r.project==='/example').input,60)
      assert.equal(state.page.summary.projects.find(r=>r.project===null).input,25)
    }
    remoteReply=reply(120)
    await expectTotal(195) // remote-only 20 stays
    remoteReply=reply(100,'other-model')
    await expectTotal(275)
    remoteReply=reply(100)
    entries.b={...entries.a,projectPath:'local'}
    await expectTotal(275) // ambiguous owner
    if(next) assert.equal(state.page.summary.projects.find(r=>r.project===null).input,125)
    delete entries.b
    hosts=[remote]
    state.hostFilter=remote
    await expectTotal(100)
    if(v84) {
      const exact=entries.a.agentId
      entries.a.agentId='codex~secondary'
      await expectTotal(200) // same model on the default account cannot consume the secondary session
      entries.a.agentId=exact
      const peer=digest(now+'|host|'+remote)
      await writeFile(usagePath,JSON.stringify({...combined,buckets:[{...additional,local:false,candidate:undefined,peer,clientAgent:'codex'}]}))
      remoteReply=reply(100)
      remoteReply.models.push({...remoteReply.models[0],agentId:'codex~secondary'})
      remoteReply.days.push({...remoteReply.days[0],agentId:'codex~secondary'})
      await expectTotal(300) // address alone does not select one of two profiles
      await writeFile(usagePath,JSON.stringify(combined))
    }
    remoteReply=reply(40)
    await expectTotal(100)
    if(next) {
      remoteReply.projects=[{...base,input:40,project:'/example',scratch:false}]
      await expectTotal(100)
      assert.equal(state.page.summary.projects.filter(r=>r.project==='/example').reduce((n,r)=>n+r.input,0),100)
    }
    remoteReply=reply(40,'different-model')
    await expectTotal(140)
    state.hostFilter='this-computer'
    hosts=[null]
    await expectTotal(50) // skip remote and unattributed network calls
    const loopback={...other,candidate:undefined,local:true,input:15}
    await writeFile(usagePath,JSON.stringify({...combined,buckets:[additional,other,loopback]}))
    await expectTotal(65)
    const remote2='b'.repeat(32)
    entries.c={projectPath:'kettu-host:'+remote2+':/example',agentId:'codex',acpSessionId:'another'}
    hosts=[remote2]
    state.hostFilter=remote2
    remoteReply=reply(20)
    await expectTotal(25)
    hosts=[null,remote,remote2]
    state.hostFilter=null
    await expectTotal(190) // 50 + 15 + max(100,20) + max(25,20)
    await writeFile(usagePath,JSON.stringify(combined))
    hosts=[null,remote]
    remoteReply=null
    await expectTotal(175) // failed remote must not consume the local gateway copy
    if(v73) {
      const hostList=patched.bytes(v86?'out/renderer/assets/hosts-BVmorHuP.js':v85?'out/renderer/assets/hosts-BBIIz92N.js':v84?'out/renderer/assets/hosts-B9tKeKCD.js':v83?'out/renderer/assets/hosts-DnLS47WS.js':v82?'out/renderer/assets/hosts-CuYOuegK.js':v81?'out/renderer/assets/hosts-hGzez1kb.js':v80?'out/renderer/assets/hosts-C2-N0712.js':v78?'out/renderer/assets/hosts-KI1CSACb.js':v77?'out/renderer/assets/hosts-DJvtxQmO.js':v76?'out/renderer/assets/hosts-5kcLrvsb.js':v75?'out/renderer/assets/hosts-BC4tIiCH.js':'out/renderer/assets/hosts-Dluv0aoS.js').toString()
      const ast=(await import('../adapter/structure.mjs')).syntax(hostList,true)
      const get=name=>{
        const fn=ast.body.find(n=>n.type==='FunctionDeclaration' && n.id.name===name)
        assert.ok(fn,name)
        return hostList.slice(fn.start,fn.end)
      }
      const picker=runInNewContext((v86?['lt','Qr','Xr']:v85?['T','Qe','W']:v80?['w','Ze','W']:v78?['T','Ye','W']:v77?['T','Xe','W']:['W','E','H']).map(get).join('\n')+(v86?';Xr':v80||batched?';W':';H'))
      const peer={id:remote,connection:{state:'offline'}}
      const selectors=v86?runInNewContext(part(host,'function L(){return r(n(','function Xi()')+
        part(host,'function R(e){return e===null||n(','var $i=new Re')+';({L,R})',
        {r:picker,n:x=>x,i:{getState:()=>[peer]},I:context.I}):
        v85?runInNewContext(part(host,'function jn(){return s(o(','function Mn()')+
        part(host,'function H(e){return e===null||o(','var Fn=new Be')+';({jn,H})',
        {s:picker,o:x=>x,a:{getState:()=>[peer]},V:context.V}):
        v84?runInNewContext(part(host,'function jn(){return S(x(','function Mn()')+
        part(host,'function H(e){return e===null||x(','var Fn=new Be')+';({jn,H})',
        {S:picker,x:x=>x,b:{getState:()=>[peer]},V:context.V}):
        v83?runInNewContext(part(host,'function On(){return S(x(','function kn()')+
        part(host,'function U(e){return e===null||x(','var Mn=new ze')+';({On,U})',
        {S:picker,x:x=>x,b:{getState:()=>[peer]},H:context.H}):
        v80?runInNewContext(part(host,'function En(){return S(x(','function Dn()')+
        part(host,'function U(e){return e===null||x(','var An=new Ie')+';({En,U})',
        {S:picker,x:x=>x,b:{getState:()=>[peer]},H:context.H}):
        runInNewContext((v75?part(host,'function xn(){return x(b(','function Sn()'):part(host,'function bn(){return x(b(','function xn()'))+
        part(host,'function G(e){return e===null||b(',batched?'var Tn=new Me':v75?'var Tn=new je':'var wn=new Me')+(v75?';({xn,G})':';({bn,G})'),
        {x:picker,b:x=>x,y:{getState:()=>[peer]},W:context.W})
      Object.assign(context,selectors)
      remoteReply=reply(120)
      await expectTotal(175)
      peer.connection.state='online'
      await expectTotal(195)
      state.hostFilter=remote
      await expectTotal(120)
      state.hostFilter='this-computer'
      await expectTotal(50)
      if(v86 || v84 || v83) {
        // Only online, attributable calls: exclude the 25 unknown tokens,
        // but retain the remaining 60 gateway tokens on a partial match.
        state.hostFilter='online-hosts'
        remoteReply=reply(40)
        await expectTotal(150)
        navFilter=state.hostFilter
        navHosts=[null,remote]
        await nav.refresh()
        assert.equal(state.today,150)
        peer.connection.state='offline'
        await expectTotal(50)
        navFilter=null
        navHosts=[null]
      }
      state.hostFilter=null
      Object.assign(context,v86?{L:()=>hosts,R:()=>true}:v84?{jn:()=>hosts,H:()=>true}:v83?{On:()=>hosts,U:()=>true}:v80?{En:()=>hosts,U:()=>true}:{[v75?'xn':'bn']:()=>hosts,G:()=>true})
      let reloads=0
      const incremental=v86?runInNewContext(part(host,'async function ba(e)','function xa(')+';ba',
        {aa:true,ua:0,sa:null,R:e=>e==='online',Ma:()=>reloads++,I:{getState:()=>({})}}):
        v84?runInNewContext(part(host,'async function qn(e)','function Jn(')+';qn',
        {U:true,G:0,In:null,H:e=>e==='online',q:()=>reloads++,V:{getState:()=>({})}}):
        v83?runInNewContext(part(host,'async function Wn(e)','function Gn(')+';Wn',
        {W:true,K:0,Nn:null,U:e=>e==='online',J:()=>reloads++,H:{getState:()=>({})}}):
        v80?runInNewContext(part(host,'async function Hn(e)','function Un(')+';Hn',
        {W:true,K:0,jn:null,U:e=>e==='online',J:()=>reloads++,H:{getState:()=>({})}}):
        runInNewContext(v75?part(host,'async function Ln(e)','function Rn(')+';Ln':part(host,'async function In(e)','function Ln(')+';In',
        {K:true,J:0,Tn:null,En:null,G:e=>e==='online',X:()=>reloads++,W:{getState:()=>({})}})
      await incremental('online')
      await incremental('offline')
      assert.equal(reloads,1)
      console.log(version,'selector, reconnect and full refresh on incremental invalidation OK')
    } else if(v71) {
      // Exercise the actual selector and online check, including reconnection.
      const hostFile=version==='0.1.72'?'hosts-7RxLx4_w.js':'hosts-DjVBdTqi.js'
      const hostList=patched.bytes('out/renderer/assets/'+hostFile).toString()
      assert.ok(host.includes('import{F as p,P as m,_ as h,d as g,m as _,s as v}from"./'+hostFile+'"'))
      assert.ok(hostList.includes('M as _') && hostList.includes('V as d') && hostList.includes('G as m'))
      const picker=runInNewContext(part(hostList,'function G(e,t,n=[]','function $e(')+
        part(hostList,'function et(e,t)','function tt()')+';G')
      const peer={id:remote,connection:{state:'offline'}}
      const selectors=runInNewContext(part(host,'function V(){return _(g(','function yn(')+
        part(host,'function H(e){return e===null||g(','var Sn=new Me')+';({V,H})',
        {_:picker,g:x=>x,h:{getState:()=>[peer]},B:context.B})
      Object.assign(context,selectors)
      remoteReply=reply(120)
      await expectTotal(175)
      peer.connection.state='online'
      await expectTotal(195)
      state.hostFilter=remote
      await expectTotal(120)
      state.hostFilter='this-computer'
      await expectTotal(50)
      state.hostFilter=null
      Object.assign(context,{V:()=>hosts,H:()=>true})
    }
    console.log('Remote smart merge OK: shared, partial, independent, ambiguous, remote only and offline')
    // Drive the whole pipeline from independent provider responses to the
    // patched Kettu store. Each pair shares a model, session and response ID.
    const log=join(dir,'suppliers.jsonl')
    const lines=[]
    for(const [session,left,right] of [['local',4,6],['remote-session',40,60],['another',10,15]]) {
      for(const [provider,input] of [['first',left],['second',right]]) {
        const line=JSON.stringify({provider,in:input,t:new Date(start).toISOString(),status:200,model,
          client_ip:session==='local'?'127.0.0.1':'192.0.2.8',native_session:session,response_id:'test-'+session})
        lines.push(line,line)
      }
    }
    await writeFile(log,lines.join('\n')+'\n')
    const feed=reconcile((await logReader(log)()).rows,[],now)
    assert.equal(feed.repeats,6)
    context.transport=async h=>h===null?native:reply(h===remote?40:10)
    for(const mode of ['smart','magpie']) {
      const buckets=chartBuckets(feed,mode)
      assert.equal(buckets.length,3)
      assert.ok(buckets.every(b=>b.requests===2))
      await writeFile(preferences,JSON.stringify({usage:true,chartMode:mode}))
      await writeFile(usagePath,JSON.stringify({...combined,mode,buckets,version:mode==='smart'?2:1}))
      for(const [filter,selected,total] of [
        ['this-computer',[null],mode==='smart'?60:10],
        [remote,[remote],100],[remote2,[remote2],25],
        [null,[null,remote,remote2],mode==='smart'?185:135]
      ]) {
        state.hostFilter=filter
        hosts=selected
        await expectTotal(total)
      }
    }
    console.log('Provider scopes OK: local 60, remote 100 and 25, all 185, gateway only 135')
    // Two concurrent requests from one paired address, neither session loaded.
    const ip='192.168.241.188'
    const config=join(dir,'hosts.json')
    await writeFile(config,JSON.stringify({hosts:[{id:remote,addresses:[{host:ip}],addedAt:start-1}]}))
    const otherModel='claude-haiku-5-5'
    await writeFile(log,[
      {model,in:17728,out:14,cache_read:3840},
      {model:otherModel,in:2,out:121,cache_write:18025,cache_write_1h:18025}
    ].map((v,i)=>JSON.stringify({...v,t:new Date(start+i*12).toISOString(),agent:'codex',
      client_ip:ip,via:'proxy',native_session:'background-'+i,status:200})).join('\n')+'\n')
    const pair=reconcile((await logReader(log)()).rows,[],now,0,{},await pairedAddresses(config))
    if(next) {
      let commit
      runInNewContext(part(main,'handle("magpie:device-usage"','handle("magpie:usage-chart"'),{
        handle:(_,arity,fn)=>{assert.equal(arity,1);commit=fn},
        require:id=>id==='node:os'?{homedir:()=>dir}:process.getBuiltinModule(id),
      })
      let payload
      context.window.kettu.magpieRemoteUsage=async data=>{payload=data}
      context.getPreview=()=>payload
      context.commitPreview=commit
    }
    const original={...base,input:17728,output:14,cacheRead:3840}
    remoteReply={...native,days:[{...original,day:0}],models:[{...original,model}],sources:{codex:'log'}}
    context.transport=async h=>h===null?native:remoteReply
    const modelTotals=async()=>{
      await refresh()
      assert.equal(state.error,null)
      const totals={}
      for(const r of state.page.summary.models)
        totals[r.model]=(totals[r.model]??0)+r.input+r.output+r.cacheRead+r.cacheWrite
      return totals
    }
    for(const mode of ['smart','magpie']) {
      await writeFile(preferences,JSON.stringify({usage:true,chartMode:mode}))
      await writeFile(usagePath,JSON.stringify({...combined,mode,androidUsage:true,androidAll:true,buckets:chartBuckets(pair,mode),version:mode==='smart'?2:1}))
      hosts=[remote]
      state.hostFilter=remote
      assert.deepEqual(await modelTotals(),{[model]:21582,[otherModel]:18148})
      if(next) {
        const value=context.getPreview()
        const rows=value.devices[0].rows
        assert.equal(value.devices[0].overlaps.length,mode==='smart'?1:0)
        assert.equal(rows.reduce((n,r)=>n+r[3],0),39730)
        assert.equal(rows.reduce((n,r)=>n+r[1],0),21582)
        assert.equal(JSON.stringify(value).includes(remote),false)
        await context.commitPreview({}, {...value,from:start,to:new Date(start).setHours(24)})
        const saved=JSON.parse(await readFile(join(folder,'remote-usage.json'),'utf8'))
        assert.equal(JSON.stringify(saved.devices),JSON.stringify(value.devices))
        if(v84 && mode==='smart') {
          const old=JSON.parse(await readFile(usagePath,'utf8'))
          await writeFile(usagePath,JSON.stringify({...old,desktop:old.buckets,buckets:[]}))
          assert.deepEqual(await modelTotals(),{[model]:21582,[otherModel]:18148})
          const desktop=context.getPreview()
          assert.equal(desktop.devices[0].desktopOverlap,21582)
          assert.equal(desktop.devices[0].overlaps.length,0)
          await context.commitPreview({}, {...desktop,from:start,to:new Date(start).setHours(24)})
          const clean=JSON.parse(await readFile(join(folder,'remote-usage.json'),'utf8'))
          assert.equal(clean.devices[0].desktopOverlap,21582)
          assert.equal(clean.devices[0].overlaps.length,0)
          const gateway=old.buckets.find(b=>b.model===model)
          const rest=old.buckets.filter(b=>b!==gateway)
          await writeFile(usagePath,JSON.stringify({...old,
            buckets:[{...gateway,input:1000,output:0,cacheRead:0},...rest],
            desktop:[{...gateway,input:gateway.input-1000}]}))
          assert.deepEqual(await modelTotals(),{[model]:21582,[otherModel]:18148})
          const mixed=context.getPreview().devices[0]
          assert.equal(mixed.desktopOverlap,20582)
          assert.equal(mixed.overlaps.length,1)
          assert.equal(mixed.overlaps[0][3],1000)
          assert.equal(mixed.overlaps[0][8],0)
          await writeFile(usagePath,JSON.stringify(old))
        }
      }
      if(mode==='smart') {
        for(const r of [remoteReply.models[0],remoteReply.days[0]]) r.input+=100
        assert.deepEqual(await modelTotals(),{[model]:21682,[otherModel]:18148})
        for(const r of [remoteReply.models[0],remoteReply.days[0]]) r.input-=100
      }
      hosts=[null,remote]
      state.hostFilter=null
      assert.deepEqual(await modelTotals(),{[model]:21582,[otherModel]:18148,...(mode==='smart'?{native:50}:{})})
      hosts=[null]
      state.hostFilter='this-computer'
      assert.deepEqual(await modelTotals(),mode==='smart'?{native:50}:{})
      if(v76) {
        // Keep the page local while navigating with a different global selector.
        navHosts=[null,remote]
        navFilter=null
        await nav.refresh()
        assert.equal(state.today,mode==='smart'?39780:39730)
        navHosts=[remote]
        navFilter=remote
        await nav.refresh()
        assert.equal(state.today,39730)
        navHosts=[null]
        navFilter='this-computer'
        await nav.refresh()
        assert.equal(state.today,mode==='smart'?50:0)
        navFilter=null
      }
    }
    if(v86 || v84 || v83) {
      // 21,582 shared + 35,150 remote-only + 18,148 gateway-only.
      const distinct={...base,input:35150,model:'remote-only'}
      remoteReply={...remoteReply,models:[...remoteReply.models,distinct],
        days:[{...original,day:0,input:original.input+distinct.input}]}
      hosts=navHosts=[remote]
      state.hostFilter=navFilter=remote
      nav.Un.set(remote,{day:start,total:{total:56732,cost:0.02}})
      for(const [mode,total] of [['native',56732],['smart',74880],['magpie',39730]]) {
        await writeFile(preferences,JSON.stringify({usage:true,chartMode:mode}))
        await writeFile(usagePath,JSON.stringify({...combined,mode,previewOnly:mode==='native',
          buckets:chartBuckets(pair,mode),version:mode==='smart'?2:1}))
        nav.qn(navHosts,navHosts,start)
        const totals=await modelTotals()
        assert.equal(Object.values(totals).reduce((n,v)=>n+v,0),total,mode)
        await nav.refresh()
        assert.equal(state.today,total,mode+' navigation')
        assert.equal(remoteReply.models[0].input,17728)
      }
      hosts=navHosts=[null]
      navFilter=null
      state.hostFilter='this-computer'
      nav.qn(navHosts,navHosts,start)
      remoteReply={...native,days:[{...original,day:0}],models:[{...original,model}],sources:{codex:'log'}}
      console.log('Remote model totals and sidebar: 56732 + 39730 - 21582 = 74880')
    }
    if(v76) {
      let resolve
      const request=context.transport
      const slow=new Promise(r=>{resolve=r})
      context.transport=()=>slow
      const delayed=nav.refresh(usage)
      await new Promise(r=>setTimeout(r,10))
      await nav.refresh(null)
      resolve(native)
      await delayed
      assert.equal(state.today,50)
      assert.equal(state.todayCost,0.01)
      context.transport=request
      console.log('Sidebar OK: native, smart, gateway, independent host filters, overlap, cost and stale refresh')
    }
    console.log('Paired IP fallback OK: two distinct background sessions, 39730 gateway tokens, native surplus retained')
    if(next) {
      // Leave the UI closed and filtered to the local machine.
      // The scheduled check must populate every period without changing the UI.
      const count=v85like?7:v76?5:4
      let stamp='1',reads=0,draws=0
      const nativeMerge=v86?context.F:v84?context.B:v80?context.V:context.U
      Object.assign(context,{p:{getState:()=>[null,remote]},h:x=>x,m:x=>x,U:false,G:null,
        Event,Y:()=>draws++,transport:async(h,op,query)=>{
          if(v76 && h===null) return native
          assert.equal(h,remote)
          assert.equal(op,'usage.summary')
          reads++
          if(query.to<=now) {
            assert.equal(query.to,new Date(now).setHours(0,0,0,0))
            assert.equal(query.from,new Date(now).setHours(-24,0,0,0))
            assert.deepEqual([...query.dayStarts],[query.from,query.to])
          }
          return {...remoteReply,days:[{...original,day:query.dayStarts.length-2}]}
        }})
      if(v71) Object.assign(context,{h:context.p,g:x=>x,_:x=>x})
      if(v86) Object.assign(context,{F:nativeMerge,i:context.p,n:x=>x,r:x=>x,R:()=>true,aa:false,ca:null,Ma:()=>draws++})
      else if(v85) Object.assign(context,{B:nativeMerge,a:context.p,o:x=>x,s:x=>x,H:()=>true,U:false,Ln:null,q:()=>draws++})
      else if(v84) Object.assign(context,{B:nativeMerge,b:context.p,x:x=>x,S:x=>x,H:()=>true,U:false,Ln:null,q:()=>draws++})
      else if(v80) Object.assign(context,{V:nativeMerge,b:context.p,x:x=>x,S:x=>x,U:()=>true,W:false,[v83?'Pn':'Mn']:null,J:()=>draws++})
      else if(v73) Object.assign(context,{U:nativeMerge,y:context.p,b:x=>x,x:x=>x,G:()=>true,K:false,En:null,X:()=>draws++})
      if(v76) {
        navHosts=[null,remote]
        nav.qn(navHosts,navHosts,start)
      }
      let cardEvents=0
      context.window.dispatchEvent=event=>{assert.equal(event.type,'magpie:cards');cardEvents++}
      context.window.kettu.magpieRevision=async()=>[stamp,'1']
      const tick=runInNewContext('magpieTick',context)
      await tick()
      for(let i=0;i<100 && !context.getPreview()?.ranges;i++) await new Promise(resolve=>setTimeout(resolve,10))
      const batch=context.getPreview()
      assert.ok(reads>=count && reads<=count+1)
      assert.equal(draws,0)
      assert.equal(state.hostFilter,'this-computer')
      assert.ok(batch.ranges.length>=count && batch.ranges.length<=count+1)
      if(v76) {
        for(let i=0;i<100 && state.today!==39730;i++) await new Promise(r=>setTimeout(r,10))
        assert.equal(state.today,39730)
      }
      await context.commitPreview({},batch)
      const ranges=JSON.parse(await readFile(join(folder,'remote-usage.json'),'utf8')).ranges
      const lengths=ranges.map(r=>Math.round((r.to-r.from)/86400000))
      assert.ok(lengths.every(n=>[1,7,30,90,365].includes(n)||n>=36500))
      if(v85like) assert.ok(lengths.includes(365))
      for(const range of ranges) {
        const days=Math.round((range.to-range.from)/86400000)
        // Long-range/all uses the aggregate day budget and must deduplicate
        // the same 21,582-token overlap as the shorter ranges.
        const expected=days>=36500?39730:range.to<=now?21582:39730
        assert.equal(range.devices[0].rows.reduce((n,r)=>n+r[3],0),expected)
        if(days>=36500 && usage.androidUsage && usage.androidAll) assert.ok(range.devices[0].overlaps.length>0)
      }
      if(v86) context.aa=true
      else if(v84) context.U=true
      else if(v80) context.W=true
      else if(v73) context.K=true
      else context.U=true
      await tick()
      assert.equal(draws,1)
      stamp='2'
      await tick()
      assert.ok(reads>=count && reads<=count+1)
      assert.equal(draws,1)
      await writeFile(usagePath,JSON.stringify({...usage,writtenAt:now+1,mode:'magpie',version:1}))
      stamp='3'
      await tick()
      assert.equal(draws,2)
      assert.equal(cardEvents,1)
      context.window.kettu.magpieRevision=async()=>[stamp,'2']
      await tick()
      assert.equal(cardEvents,2)
      assert.equal(draws,2)
      context.transport=async h=>h===null?native:remoteReply
      console.log('Desktop cycle OK: local redraw,',count,'remote ranges, no feedback loop')
    }
    hosts=[null]
    await writeFile(usagePath,JSON.stringify({...usage,writtenAt:now-120000}))
    assert.equal(await readUsage(),null)
    await refresh()
    assert.equal(state.error,null)
    assert.equal(state.page.summary,native)
    console.log('Usage preview OK: native, smart, gateway, prices, time bins, remote and expiry')
    if(v86) {
      assert.ok(shared.includes('export { sl as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var Fw=` · `','function Vw(')+
        part(labels,'function Xw(','function Zw(')+
        'var wE=6e4,TE=36e5,EE=864e5;'+part(labels,'function kE(','function jE(')+';({se:$,v:AE,ue:Xw})')
      plans=runInNewContext(part(shared,'function ks(','var As=')+
        part(shared,'function sl(','var $=')+';({magpieNativeRings:sl})',scope)
    } else if(v85) {
      assert.ok(shared.includes('export { tl as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var vw=` · `','function Nw(')+
        part(labels,'function Nw(','function Pw(')+';({ie:$,de:Nw})')
      plans=runInNewContext(part(shared,'function Vc(','var Hc=')+
        part(shared,'var Zc=6e4','var $=')+part(shared,'function ol(','function sl(')+
        part(shared,'var fl=7*Q','export{')+';({magpieNativeRings:tl,n:ol,r:ml})',scope)
    } else if(v84 || v83) {
      assert.ok(shared.includes('export { tl as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var mw=` · `','function bw(')+
        part(labels,'function kw(','function Aw(')+';({ae:$,fe:kw})')
      plans=runInNewContext(part(shared,'function Vc(','var Hc=')+
        part(shared,'var Zc=6e4','var $=')+part(shared,'function ol(','function sl(')+
        part(shared,'var fl=7*Q','export{')+';({magpieNativeRings:tl,n:ol,r:ml})',scope)
    } else if(v80) {
      assert.ok(shared.includes('export { el as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var lw=` · `','function hw(')+
        part(labels,'function ww(','function Tw(')+';({ie:$,de:ww})')
      plans=runInNewContext(part(shared,'function Bc(','var Vc=')+
        part(shared,'var Xc=6e4','var $=')+part(shared,'function al(','function ol(')+
        part(shared,'var dl=7*Q','export{')+';({magpieNativeRings:el,n:al,r:pl})',scope)
    } else if(v78) {
      assert.ok(shared.includes('export { Jc as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var QC=` · `','function iw(')+
        part(labels,'function pw(','function mw(')+';({ie:$,pe:pw})')
      plans=runInNewContext(part(shared,'function Pc(','var Fc=')+
        part(shared,'var Wc=6e4','var $=')+part(shared,'function $c(','function el(')+
        part(shared,'var al=7*Q','export{')+';({magpieNativeRings:Jc,n:$c,r:sl})',scope)
    } else if(v77) {
      assert.ok(shared.includes('export { Kc as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var QC=` · `','function iw(')+
        part(labels,'function pw(','function mw(')+';({ee:$,l:pw})')
      plans=runInNewContext(part(shared,'function Mc(','var Nc=')+
        part(shared,'var Hc=6e4','var $=')+part(shared,'function Zc(','function Qc(')+
        part(shared,'var rl=7*Q','export{')+';({magpieNativeRings:Kc,n:Zc,r:al})',scope)
    } else if(v73) {
      assert.ok(shared.includes('export { Bc as magpieNativeRings }'))
      const scope=runInNewContext(v76?part(labels,'var CC=` · `','function kC(')+
        part(labels,'function RC(','function zC(')+';({u:$,_:RC})':
        part(labels,'var gC=` · `','function SC(')+
        part(labels,'function jC(','function MC(')+';({u:$,_:jC})')
      plans=runInNewContext(part(shared,'function Ec(','var Dc=')+
        part(shared,'var Ic=6e4','var $=')+part(shared,'function Gc(','function Kc(')+
        part(shared,'var Zc=7*Q','export{')+';({magpieNativeRings:Bc,n:Gc,r:$c})',scope)
    } else if(v71) {
      assert.ok(shared.includes('export { yc as magpieNativeRings }'))
      const scope=runInNewContext((version==='0.1.72'?part(labels,'var IS=','function HS(')+part(labels,'var US=','function KS('):part(labels,'var jS=','function LS('))+
        (version==='0.1.72'?part(labels,'function ZS(','function QS('):part(labels,'function KS(','function qS('))+(version==='0.1.72'?';({fe:$,re:ZS})':';({fe:$,re:KS})'))
      plans=runInNewContext(part(shared,'function ac(','var oc=')+
        part(shared,'var hc=6e4','var $=')+part(shared,'function wc(','function Tc(')+
        part(shared,'var Ac=7*Q','export{')+';({magpieNativeRings:yc,n:wc,r:Mc})',scope)
    } else if(recent) {
      assert.ok(shared.includes('export { gc as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var CS=','function kS(')+
        part(labels,'function RS(','function zS(')+';({me:$,_:RS})')
      plans=runInNewContext(part(shared,'function nc(','var rc=')+
        part(shared,'var fc=6e4','var $=')+part(shared,'function xc(','function Sc(')+
        part(shared,'var Dc=7*Q','export{')+';({magpieNativeRings:gc,n:xc,r:kc})',scope)
    } else if(newer) {
      assert.ok(shared.includes('export { dc as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,'var fS=','function vS(')+
        part(labels,'function DS(','function OS(')+';({de:$,ee:DS})')
      plans=runInNewContext(part(shared,'function Zs(','var Qs=')+
        part(shared,'var sc=6e4','var $=')+part(shared,'function gc(','function _c(')+
        part(shared,'var Sc=7*Q','export{')+';({magpieNativeRings:dc,n:gc,r:wc})',scope)
    } else {
      assert.ok(shared.includes('export { ac as magpieNativeRings }'))
      const scope=runInNewContext(part(labels,next?'var oS=':'var nS=',next?'function fS(':'function cS(')+
        part(labels,'function _S(','function vS(')+(next?part(labels,'function xS(','function SS(')+';({pe:$,_:xS})':';({pe:$,te:_S})'))
      plans=runInNewContext(part(shared,'function Gs(','var Ks=')+
        part(shared,'var tc=6e4','var $=')+part(shared,'function uc(','function dc(')+
        part(shared,'var gc=7*Q','export{')+';({magpieNativeRings:ac,n:uc,r:vc})',scope)
    }
  } else {
    for(const path of [paths.plans,'out/renderer/assets/agent-color-Ci77uNpJ.js','out/renderer/assets/rolldown-runtime-BCiCTKAo.js'])
      await writeFile(join(dir,basename(path)),patched.bytes(path))
    plans=await import(pathToFileURL(join(dir,basename(paths.plans))))
  }
  const src=patched.bytes(paths.usage).toString()
  const component=v86?'ei':v84?'br':(v78||v80)?'hr':v77?'ur':v75?'lr':modern?'cr':'sr'
  const section=v86?src.slice(src.indexOf('function ei(e,t)'),src.indexOf('var ti=9')):src.slice(src.indexOf('function '+component+'({used:e})'),src.indexOf(v84?'function xr(){':(v78||v80)?'function gr(){':v77?'function dr(){':v75?'function ur(){':modern?'function lr(){':'function cr(){'))
  const helpers=src.slice(src.indexOf('function magpieAccountKey('),src.indexOf('const __vite__mapDeps'))
  const existing={key:'original',rings:[],readAt:now}
  render=(items,hostId,native=[existing])=>{
    if(v86) {
      const ctx={Et:()=>({kind:'all',hostId:null}),xe:()=>now,Ot:()=>[{hostId,agents:[]}],jt:()=>new Map(),
        vt:()=>null,On:fn=>fn({sort:'risk',order:[]}),o:()=>'',a:()=>[],u:{entries:[]},Qr:{},Zr:new Map(),
        c:()=>new Map(),d:x=>x,St:()=>new Map(),kt:async()=>{},Te:String,$r:()=>false,
        b:x=>({reached:x.reached,isOverage:false,status:{kind:'reset',resetsAt:x.limit.resetsAt}}),
        h:list=>[{key:'all',kind:'all',name:null,items:list}],D:()=>null,f:()=>false,g:list=>list,
        _:list=>({kind:'ok',resets:list.flatMap(c=>c.windows.filter(w=>w.resetsAt>now&&w.resetsAt<=now+7*86400000).map(w=>({card:c.card,resetsAt:w.resetsAt})))}),
        et:()=>({cards:[...native],unreported:[],limitsOff:[]}),
        Q:{useRef:v=>({current:v}),useState:v=>[Array.isArray(v)?items:typeof v==='function'?v():v,()=>{}],
          useEffect:()=>{},useCallback:fn=>fn,useMemo:fn=>fn()},
        magpieNativeRings:plans.magpieNativeRings}
      const res=runInNewContext(helpers+'\n'+section+'\nei({},"quota")',ctx)
      return [res.cards.map(m=>({props:{card:m.card}})),{props:{resets:res.summary.resets}}]
    }
    const jsx=(tag,props)=>({tag,props})
    const context={E:()=>({t:k=>k}),re:()=>now,_t:()=>[{hostId,agents:[]}],i:()=>new Map(),
      pt:()=>null,bt:()=>new Map(),U:()=>({cards:[...native],unreported:[],limitsOff:[]}),
      Q:{useRef:()=>({}),useState:v=>[Array.isArray(v)?items:typeof v==='function'?v():v===false?true:v,()=>{}],useEffect:()=>{}},
      magpieNativeRings:plans.magpieNativeRings,$t:()=>'left',m:()=>'zh-CN',q:plans.r,xe:plans.n,
      Je:()=>'',sn:'switch',ur:'plan',lr:'resets',Z:'icon',t:'down',$:{jsx,jsxs:jsx}}
    if(recent) Object.assign(context,{
      J:context.E,N:context.re,ft:context._t,et:context.i,ct:context.pt,ht:context.bt,ae:context.U,
      K:context.m,ve:plans.r,G:plans.n,Xe:context.Je,[v71?'an':'on']:'switch',dr:'plan',ur:'resets',S:'down',
    })
    if(version==='0.1.72'||v73) Object.assign(context,{q:context.E,K:context.E,ne:context.re,pt:context._t,tt:context.i,le:context.U,
      lt:context.pt,ce:context.U,gt:()=>new Map(),Ee:context.m,De:context.m,Se:plans.r,ge:plans.n,ve:()=>null,Ze:context.Je,ln:'switch',_:'icon',T:'down'})
    else if(newer) Object.assign(context,{
      q:context.E,N:context.re,pt:context._t,tt:context.i,lt:context.pt,gt:context.bt,oe:context.U,
      W:context.m,ye:plans.r,pe:plans.n,Ze:context.Je,on:'switch',dr:'plan',ur:'resets',g:'down',
    })
    else if (modern) Object.assign(context,{
      K:context.E,U:context.re,mt:context._t,nt:context.i,ut:context.pt,_t:context.bt,R:context.U,
      Z:context.Q,Q:context.$,en:context.$t,E:context.m,Se:plans.r,_e:plans.n,
      Qe:context.Je,dr:'plan',ur:'resets',X:'icon',g:'down',
    })
    if(v80) Object.assign(context,{B:context.re,pt:context._t,at:context.i,xt:()=>null,f:()=>'',m:()=>[],
      u:{entries:[]},fr:new Map(),r:a=>a,dt:()=>new Map(),_t:async()=>{},V:String,ue:context.U,
      cn:context.$t,G:context.m,Te:plans.r,be:plans.n,Se:()=>null,tt:context.Je,
      mn:'switch',vr:'plan',_r:'resets',gr:'key',X:'icon',M:'down',C:'icon'})
    if(v83) context.ot=context.i
    if(v85) Object.assign(context,{oe:context.re,Tt:()=>[{hostId,agents:[]}],ut:context.i,yt:()=>null,s:()=>new Map(),_t:()=>new Map(),
      _r:new Map(),p:{entries:[]},r:()=>'',a:()=>[],fe:context.U,pn:context.$t,U:()=>'zh-CN',W:plans.r,Se:plans.n,
      we:()=>null,Ye:context.Je,bn:'switch',Cr:'plan',Sr:'resets',xr:'key',D:'down'})
    else if(v84) Object.assign(context,{ae:context.re,vt:()=>[{hostId,agents:[]}],ut:context.i,Et:()=>null,gt:()=>new Map(),
      _r:new Map(),St:async()=>{},de:context.U,pn:context.$t,W:()=>'zh-CN',G:plans.r,xe:plans.n,
      Ce:()=>null,ot:context.Je,bn:'switch',Cr:'plan',Sr:'resets',xr:'key',j:'down'})
    else if(v75 && !v80) Object.assign(context,{lt:context._t,nt:context.i,ut:()=>null,en:context.$t,Oe:context.m,
      Ce:plans.r,_e:plans.n,ye:()=>null,Qe:context.Je,un:'switch',fr:'plan',dr:'resets'})
    if(v77) Object.assign(context,{R:context.re,nn:context.$t,V:context.m,Se:plans.r,_e:plans.n,ye:()=>null,
      Qe:context.Je,dr:'key',X:'icon',v:'icon',ln:'switch',pr:'plan',fr:'resets',D:'down'})
    if(v78) Object.assign(context,{B:context.re,ft:context._t,at:context.i,pt:()=>null,f:()=>'',u:{entries:[]},fr:new Map(),
      a:()=>new Map(),ue:context.U,sn:context.$t,W:context.m,Te:plans.r,be:plans.n,Se:()=>null,tt:context.Je,
      gr:'key',X:'icon',C:'icon',pn:'switch',vr:'plan',_r:'resets',M:'down'})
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
  }
  const providers=['codex','agy-cli','agy-cli','claude']
  const origin='http://127.0.0.1:3425'
  const stateDir=join(dir,'Kettu','state')
  await mkdir(stateDir,{recursive:true})
  await mkdir(join(dir,'.claude'))
  await writeFile(join(stateDir,'agent-providers.json'),JSON.stringify({version:1,agents:{'claude-code':{bindings:[]}}}))
  await writeFile(join(dir,'.claude','settings.json'),JSON.stringify({env:{ANTHROPIC_BASE_URL:origin}}))
  const sampleRows=report(providers.map((provider,i)=>({
    provider,user:'account'+i+'@example.org',plan:i===0?'prolite':'pro',
    windows:[{name:'7 days',used:4+i,resetsAt:new Date(now+86400000).toISOString()}],
  })),{mode:'auto'},now,await routeHints(origin,{home:dir,appData:dir})).snapshot.cards
  const originals=sampleRows.slice(0,3).map((row,i)=>({
    key:'native-'+i, harnessId:i===0?'codex':'antigravity',email:i?'account'+i+'@example.org':null,
    name:i?'Account':'Codex',tier:i?'AI Pro':'Pro 100',state:'ready',readAt:now,
    rings:plans.magpieNativeRings(row.limits,now),
  }))
  if(v90) verifyPlans(sampleRows,originals)
  else {
  const [unique,timeline]=render(sampleRows,null,originals)
  assert.equal(unique.length,4)
  originals.forEach((card,i)=>assert.equal(unique[i].props.card,card))
  assert.equal(unique[3].props.card.harnessId,'claude-code')
  assert.equal(timeline.props.resets.length,4)
  assert.equal(timeline.props.resets.filter(item=>item.card.key.startsWith('magpie:')).length,1)
  if(v75) {
    // Exercise the injected renderer helpers and the original sidebar model
    // together without starting Electron or using real accounts.
    const base='out/renderer/assets/'
    const ui=patched.bytes(base+(v86?'index-DFyrhDRb.js':v85?'index-eO2yMQui.js':v84?'index-hYyOEdFi.js':v83?'index-CBjsiv1b.js':v82?'index-C9Z-XKfI.js':v81?'index-BOEX_mLX.js':v80?'index-DqxSqZc8.js':v78?'index-DzUMK2WT.js':v77?'index-DXl38wsN.js':v76?'index-B7uerCJd.js':'index-BMpUpAl8.js')).toString()
    assert.ok(ui.includes(v86?'...magpieMeter(magpieAgent??{account:s},y,b,magpieRows,magpieNow,h,Rt,magpieProvider)':v85?'...magpieMeter(magpieAgent??{account:s},y,b,magpieRows,magpieNow,h,ae,magpieProvider)':v84?'...magpieMeter(magpieAgent??{account:s},b,x,magpieRows,magpieNow,h,v,magpieProvider)':v83?'...magpieMeter(magpieAgent??{account:s},b,x,magpieRows,magpieNow,h,y,magpieProvider)':v82?'...magpieMeter(magpieAgent,y,x,magpieRows,magpieNow,h,b,magpieProvider)':(v78||v80)?'...magpieMeter(magpieAgent,y,b,magpieRows,magpieNow,h,x,magpieProvider)':v77?'...magpieMeter(magpieAgent??{account:s},y,b,magpieRows,magpieNow,h,z,magpieRoute)':v76?'...magpieMeter(ae,se,Sn,magpieRows,xn,bn,b,gn)':'...magpieMeter(oe,ce,Sn,magpieRows,xn,bn,y,gn)'))
    // The injected hook needs the list of hosts with their agents. Its minified
    // neighbours return a selection object, so pin the export, not just a name.
    const hostsHook=ui.match(/=useMagpiePlans\(Q,([\w$]+)\(\)/g).map(s=>s.slice(18,-2))
    assert.equal(hostsHook.length,2)
    assert.equal(hostsHook[0],hostsHook[1])
    const [,names,hostModule]=ui.match(/import\{([^}]*)\}from"\.\/(window-host-(?!away)[\w-]+\.js)"/)
    const imported=names.split(',').map(s=>s.split(' as ')).find(([,local])=>local===hostsHook[0])?.[0]
    const windowHost=patched.bytes(base+hostModule).toString()
    const listed=windowHost.match(/export\{([^}]*)\}/)[1].split(',').map(s=>s.split(' as ')).find(([,name])=>name===imported)[0]
    assert.match(windowHost.slice(windowHost.indexOf('function '+listed+'()')).split('}function ')[0],
      v86?/\.map\(\(e,r\)=>\(\{hostId:e,agents:b\(y\(t\[r\]\),n,e\)/:(v84||v83)?/\.map\(\(e,r\)=>\(\{hostId:e,agents:_\(b\(t\[r\]\),n,e\)/:/\.map\(\(e,n\)=>\(\{hostId:e,agents:/)
    const model=patched.bytes(base+(v86?'model-CL_cL_2h.js':v85?'model-Bv-j7ais.js':v84?'model-BUQvzOYM.js':v83?'model-E8ircl0U.js':v82?'model-DITYFMcz.js':v80?'model-CV-ME6Fo.js':v78?'model-CJ-Uivkz.js':v77?'model-CXaYNtdn.js':v76?'model-CJSJtPdN.js':'model-DjTibvPU.js')).toString()
    const {plan,select}=v86 ? runInNewContext(model.slice(model.indexOf('var l=['),model.indexOf('export{'))+
      ';({plan:m,select:T})',{i:()=>'ok',a:items=>items.map(e=>e.item),r:()=>({scope:null}),n:()=>({poolWindows:[],exhaustedSecondary:[]}),t:(a,b)=>b,e:()=>null,o:()=>null,s:x=>x}) :
      v78||v80 ? runInNewContext(model.slice(model.indexOf('var l=['),model.indexOf('export{'))+
      ';({plan:m,select:T})',{i:()=>'ok',a:items=>items.map(e=>e.item),r:()=>({scope:null}),e:()=>({poolWindows:[],exhaustedSecondary:[]}),t:(a,b)=>b,n:()=>null,o:()=>null,s:x=>x}) :
      v77 ? runInNewContext(model.slice(model.indexOf('var l=['),model.indexOf('export{'))+
      ';({plan:m,select:T})',{t:()=>'ok',a:items=>items.map(e=>e.item),r:()=>({scope:null}),n:()=>({poolWindows:[],exhaustedSecondary:[]}),e:(a,b)=>b,o:()=>null,s:x=>x}) :
      runInNewContext(model.slice(model.indexOf('var c=['),model.indexOf('export{'))+
      ';({plan:p,select:w})',{n:()=>'ok',i:items=>items.map(e=>e.item),a:()=>null,r:()=>({poolWindows:[],exhaustedSecondary:[]})})
    const {useMagpiePlans,magpieMeter}=runInNewContext(ui.slice(ui.indexOf('function magpieAccountKey('))+
      ';({useMagpiePlans,magpieMeter})')
    assert.equal(sampleRows[3].chatAgent,'claude-code')
    const React={useState:()=>[sampleRows,()=>{}],useEffect:()=>{}}
    const native=originals.map((card,i)=>({...card,agentId:card.harnessId,hostIds:[null],hostId:null,
      account:{email:card.email},limits:sampleRows[i].limits,balances:[],windows:[{id:'weekly'}]}))
    const agent={id:'claude-code',limits:[],account:{kind:'gateway'}}
    const focus={hostId:null,agentId:agent.id}
    const hosts=[{hostId:null,agents:[agent]}]
    const compact=useMagpiePlans(React,hosts,native,now,plan,focus,null,'no-native-key')
    const popup=useMagpiePlans(React,hosts,native,now,plan)
    assert.equal(popup.cards.length,4)
    assert.equal(popup.cards[3].key,compact.key)
    assert.equal(select(compact.cards,compact.key,null,true).card.windows[0].percent,7)
    assert.equal(useMagpiePlans(React,[{hostId:'other',agents:[]}],native,now,plan).cards.length,3)
    assert.equal(magpieMeter(agent,[],[],sampleRows,now,null,x=>x,null).holding[0].usedPercent,7)
    console.log('Desktop: popup 3 + 1, compact ring, local meter, remote isolation OK')
  }
  console.log('Deduplication OK: 7 -> 4 cards, 4 upcoming resets, original readings retained')
  }
  // Run the built remote host's projection code with a mock Android session.
  // This tests the bundled code, including its on-disk opt-in and expiry.
  const remote=patched.bytes(paths.remote).toString()
  new Script(remote)
  const mobile=remote.slice(remote.indexOf('async function readMagpieSnapshot('),remote.indexOf(sessionMarker))
  if(next) {
    const totals=v71||v73
    assert.ok(remote.includes(totals?'(method==="usage.summary" || method==="usage.total") ? {magpieQuery:reqParams}':
      'method==="usage.summary" ? {magpieQuery:reqParams}'))
    if(totals) assert.ok(remote.includes('magpieAndroidReply(this,data,magpieQuery,this.pendingRequests.get(data.id).method)'))
    const phoneContext={require:id=>id==='node:os'?{homedir:()=>dir}:process.getBuiltinModule(id),TextEncoder,setTimeout,clearTimeout}
    const phone=runInNewContext(mobile+'\n({project:magpieAndroidReply,receive:message=>magpieNames.receive(message)})',phoneContext)
    const project=phone.project
    const start=new Date(now).setHours(0,0,0,0),end=new Date(start).setHours(24)
    const query={scope:'computer',from:start,to:end,dayStarts:[start,end],clock:{from:start,to:end,zones:[{from:start,offset:0}]}}
    const row={state:'extra',local:true,client:'codex',model:'gpt-6.3-astra',q:Math.floor(now/900000),requests:1,
      input:55,output:2,cacheRead:100,cacheWrite:0,cacheWrite1h:0}
    const native={first:start,agents:['codex'],sources:{codex:'kettu'},days:[],models:[],projects:[],clock:[]}
    const message={type:'response',id:42,result:native}
    const android={device:{kind:'android'}}
    const chart={writtenAt:now,androidUsage:true,version:2,db:true,mode:'smart',
      buckets:[row,{...row,local:false,input:999},{...row,local:false,peer:'a'.repeat(32),clientAgent:'codex'}]}
    const share=async prefs=>writeFile(join(folder,'preferences.json'),JSON.stringify({usage:true,chartMode:'smart',...prefs}))
    const store=async snapshot=>writeFile(join(folder,'chart-data.json'),JSON.stringify(snapshot))
    if(newer) {
      const {source,forwarded}=phoneProjection
      const consent={androidUsage:true,androidAll:true,chartMode:'smart'}
      const q={...query,from:source.buckets[0].q*900000,dayStarts:[source.buckets[0].q*900000,end]}
      await store({...source,androidProjects:false})
      await share(consent)
      const before=await project(android,message,q)
      assert.equal(before.result.projects[0].project,null)
      assert.equal(before.result.projects[0].input,100)
      await store(source)
      const receive=phone.receive
      receive(forwarded)
      const after=await project(android,message,q)
      for(const field of ['days','clock','agents','models']) assert.deepEqual(after.result[field],before.result[field])
      assert.deepEqual(Object.fromEntries(after.result.projects.map(p=>[p.project,p.input])),
        {'local-demo':30,example:45,null:25})
      assert.doesNotMatch(JSON.stringify(after),/private|candidate|session:|kettu-host:|projectKey/)
      await store({...source,androidProjects:false})
      assert.deepEqual((await project(android,message,q)).result.projects,before.result.projects)
      await store(source)
      receive({...forwarded,writtenAt:now+1})
      assert.deepEqual((await project(android,message,q)).result.projects,before.result.projects)
      console.log('Android project names OK: explicit consent, local + remote residual, unknown, stale snapshot, unchanged totals')
    }
    await store(chart)
    await share({android:true})
    assert.equal(await project(android,message,query),message)
    await share({androidUsage:true})
    assert.equal(await project({device:{kind:'ios'}},message,query),message)
    assert.equal(await project(android,message,{...query,scope:'kettu'}),message)
    const combined=await project(android,message,query)
    assert.equal(combined.id,42)
    for(const field of ['days','clock','models','projects']) {
      assert.equal(combined.result[field].length,1)
      assert.equal(combined.result[field][0].input,55)
      assert.equal(combined.result[field][0].cacheRead,100)
      assert.ok(combined.result[field][0].cost>0)
    }
    assert.equal(native.models.length,0)
    const long={...query,from:start-89*86400000,dayStarts:Array.from({length:91},(_,i)=>start+(i-89)*86400000)}
    const old={...row,local:false,q:row.q-80*96,input:12345}
    const all={...chart,androidAll:true,androidRest:[[2,0,0,0,0]],buckets:[...chart.buckets,old]}
    const input=async q=>(await project(android,message,q)).result.models[0].input
    await store(all)
    assert.equal(await input(long),55)
    await share({androidUsage:true,androidAll:true})
    assert.equal(await input(long),55+999+12345)
    assert.equal(await input(query),55+999)
    await store({...all,androidRest:[[2,10,0,0,0]]})
    assert.equal(await input(long),55+999+12345+10)
    await store(chart)
    assert.equal(await input(long),55)
    await share({androidUsage:true})
    const hash=x=>createHash('sha256').update(x).digest('hex').slice(0,32)
    const covered={...row,state:'covered',agent:hash('codex'),project:'',turns:0,reasoning:0,cost:null}
    await store({...chart,buckets:[{...row,state:'matched'},covered]})
    const overlap={...native}
    for(const field of ['days','clock','models','projects'])
      overlap[field]=combined.result[field].map(r=>({...r,agentId:'codex'}))
    const merged=await project(android,{...message,result:overlap},query)
    assert.equal(merged.result.models.length,1)
    assert.equal(merged.result.models[0].agentId,'codex')
    const knownProject={...overlap,projects:[{...overlap.projects[0],project:'work',scratch:true}]}
    await store({...chart,buckets:[{...row,state:'matched',projectKey:hash('work')},{...covered,project:hash('work')}]})
    const inherited=await project(android,{...message,result:knownProject},query)
    assert.notEqual(inherited.result,knownProject)
    assert.equal(inherited.result.projects[0].project,'work')
    assert.equal(inherited.result.projects[0].scratch,true)
    await store({...chart,buckets:[{...row,projectKey:hash('desktop-only')}]})
    const privateResult=await project(android,message,query)
    assert.equal(privateResult.result.projects[0].project,null)
    assert.doesNotMatch(JSON.stringify(privateResult),/desktop-only|projectKey/)
    await store({...chart,buckets:[row,{...row,client:'claude-code'},{...row,client:'unknown-private'}]})
    const split=(await project(android,{...message,result:overlap},query)).result
    assert.equal(split.sources.codex,'kettu')
    assert.equal(split.sources['claude-code'],'log')
    assert.doesNotMatch(JSON.stringify(split),/Magpie|unknown-private/)
    for(const key of ['days','models','clock','projects']) {
      assert.equal(split[key].length,3)
      assert.equal(split[key].find(r=>r.agentId==='codex').input,110)
      assert.equal(split[key].find(r=>r.agentId==='claude-code').input,55)
      assert.equal(split[key].find(r=>r.agentId==='未识别客户端').input,55)
      assert.equal(overlap[key][0].input,55)
    }
    console.log('Agent attribution OK: native + gateway, desktop and Android, safe fallback')
    for(const change of [{androidUsage:false},{writtenAt:now-120000}]) {
      await store({...chart,...change})
      assert.equal(await project(android,message,query),message)
    }
    await share({androidUsage:true,chartMode:'magpie'})
    await store({...chart,mode:'magpie',version:1})
    assert.equal((await project(android,message,query)).result.models[0].input,55)
    if(totals) {
      // Replay the Android screen's calendar -> hourly -> headline request order.
      const range={from:start,to:end}
      const headline={type:'response',id:45,result:{total:35700000,byAgent:{codex:35700000},requests:350}}
      // Exercise the actual DeviceSession response branch and its method lookup.
      const begin=remote.indexOf('const magpieQuery=data?.type==="response"')
      const stop=remote.indexOf('this.toDevice(this.magpieFeed?.project(data) ?? data)',begin)
      assert.ok(begin>0 && stop>begin)
      assert.match(remote.slice(remote.indexOf('this.pendingRequests.set(id, {'),remote.indexOf('this.pendingRequests.set(id, {')+600),
        /method:\s*typeof method === "string" \? method : "unknown"/)
      const deliver=runInNewContext('(function(data){'+remote.slice(begin,stop)+'})',{magpieAndroidReply:project})
      const device={...android,state:'open',pendingRequests:new Map()}
      const dispatch=(data,magpieQuery,method='usage.summary')=>new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('Missing Android reply for '+method)),3000)
        device.pendingRequests.set(data.id,{method,magpieQuery})
        device.toDevice=reply=>{
          clearTimeout(timer)
          device.pendingRequests.delete(reply.id)
          resolve(reply)
        }
        deliver.call(device,data)
      })
      const getTotal=()=>dispatch(headline,range,'usage.total')
      const calendar={...query,dayStarts:[start-86400000,start,end]}
      const hourly={...query,clock:null,dayStarts:Array.from({length:(end-start)/3600000+1},(_,i)=>start+i*3600000)}
      const gateway={...row,input:1000000,output:100000,cacheRead:500000,requests:1}
      const yesterday={...row,q:row.q-96,input:9876543}
      const today={...native,days:[{...combined.result.days[0],day:1,agentId:'codex',input:100000,
        cacheRead:35600000,output:0,requests:350,turns:4}]}
      const daily={...message,result:today}
      await store({...chart,buckets:[gateway,yesterday]})
      await share({androidUsage:true})
      assert.equal(await getTotal(),headline)
      const body=await dispatch(daily,calendar)
      assert.equal(body.result.days.filter(r=>r.day===1).reduce((n,r)=>n+r.input+r.output+r.cacheRead,0),37300000)
      await store({...chart,buckets:[{...row,input:5555}]})
      await dispatch(message,hourly)
      const aligned=await getTotal()
      assert.equal(aligned.id,45)
      assert.equal(aligned.result.total,37300000)
      assert.equal(Object.values(aligned.result.byAgent).reduce((n,t)=>n+t,0),37300000)
      assert.equal(aligned.result.turns,4)
      assert.equal(aligned.result.requests,351)
      assert.equal(await getTotal(),headline)
      await dispatch(daily,calendar)
      await share({androidUsage:false})
      assert.equal(await getTotal(),headline)
      await share({androidUsage:true,androidAll:true})
      await store(all)
      await dispatch(message,long)
      assert.equal((await getTotal()).result.total,157+1101)
      await share({androidUsage:true,chartMode:'magpie'})
      await store({...chart,mode:'magpie',version:1,buckets:[gateway,yesterday]})
      await dispatch(daily,calendar)
      assert.equal((await getTotal()).result.total,1600000)
      console.log('Android headline OK: 35.7M + 1.6M = 37.3M, hourly refresh, grant revocation, remote and gateway only')
    }
    console.log('Android usage OK: separate consent, native fallback, local and full 90-day totals, remote deductions, expiry')
  }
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
  if(v75) {
    const claude={id:'claude-code',harnessId:'claude-code',limits:[],account:{kind:'gateway'}}
    const event={type:'event',event:{type:'agent.status',status:claude}}
    assert.equal(feed.project(event),event)
    await saveRows(now)
    await tick()
    const projected=messages.at(-1).event.status
    assert.equal(projected.id,claude.id)
    assert.equal(projected.limits[0].usedPercent,7)
    assert.equal(projected.providers,undefined)
    assert.equal(projected.account,claude.account)
    assert.doesNotMatch(JSON.stringify(projected),/account3|accountKey|chatAgent/)
    assert.equal(claude.limits.length,0)
    const active={...claude,limits:sampleRows[0].limits}
    const nativeStatus=feed.project({...event,event:{...event.event,status:active}}).event.status
    assert.equal(nativeStatus.limits,active.limits)
    assert.equal(feed.project(event).event.status.limits[0].usedPercent,7)
    await writeFile(prefs,JSON.stringify({android:false}))
    await tick()
    assert.equal(messages.at(-1).event.status,claude)
    console.log('Android meter: one projection, native priority, permission revocation OK')
  }
  feed.stop()
  console.log('Android projection OK: preference gate, 3 native + 1 Magpie, expiry')
  if(v90) {
    const {verifyDevice}=await import('./verify-083.mjs')
    await verifyDevice(patched,paths,dir,now)
    console.log('Android opt-in, revocation and resumable delivery OK')
  } else if(v84 || v83) {
    const {verifyQuotas,verifyScope,verifyDevice}=await import('./verify-083.mjs')
    await verifyQuotas(patched,paths,dir,now,version)
    const checks=await Promise.allSettled([verifyScope(patched,paths,now,version),verifyDevice(patched,paths,dir,now)])
    const failures=checks.filter(c=>c.status==='rejected').map(c=>c.reason)
    if(failures.length) throw new AggregateError(failures,version+' navigation / device lifecycle')
    console.log('Online filter subscription, Android opt-in matrix, revocation and resumable delivery OK')
  }
} finally {await rm(dir,{recursive:true,force:true})}
