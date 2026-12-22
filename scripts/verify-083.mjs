// Only invoked by verify.mjs after prepare() has checked both exact hashes.
// Run the 0.1.83 consumers, not Electron, an entire bundle or real accounts.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {createHash,webcrypto} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {syntax} from '../adapter/structure.mjs'
import {routeHints} from '../lib/routes.mjs'
import {report} from '../lib/cards.mjs'

function part(text,start,end) {
  const i=text.indexOf(start), j=text.indexOf(end,i+start.length)
  assert.ok(i>=0 && j>i,start)
  return text.slice(i,j)
}

// Restrict each VM to the actual declarations called by this screen. Keep
// minified names local to their own module, including React.memo components.
export function pick(text) {
  const defs=new Map()
  for(const node of syntax(text,true).body) {
    if(node.type==='FunctionDeclaration') defs.set(node.id.name,text.slice(node.start,node.end))
    if(node.type==='VariableDeclaration') for(const d of node.declarations)
      if(d.id.name) defs.set(d.id.name,'var '+text.slice(d.start,d.end)+';')
  }
  return (names,exports,env={})=>runInNewContext(names.split(' ').map(name=>{
    assert.ok(defs.has(name),'missing declaration '+name)
    return defs.get(name)
  }).join('\n')+'\n;({'+exports+'})',env)
}

function bridge(patched,paths,home) {
  const main=patched.bytes(paths.main).toString(),preload=patched.bytes(paths.preload).toString()
  const handlers=new Map(),api={}
  const electron={ipcMain:{handle:(ch,handler)=>handlers.set(ch,handler)},
    ipcRenderer:{invoke:(ch,...args)=>handlers.get(ch)({sender:{},senderFrame:{}},...args)},
    BrowserWindow:{fromWebContents:()=>null}}
  const source=part(main,'function handle(channel, arity, handler)','function on(channel, handler)')+
    part(main,'handle("magpie:plan-quotas"','\n});')+'\n});'
  runInNewContext(source,{electron,whenSettled:(_,cb)=>cb(true),mayUse:()=>true,log$15:{debug(){}},
    require:id=>id==='node:os'?{homedir:()=>home}:process.getBuiltinModule(id)})
  runInNewContext(part(preload,'async function invoke(channel,','function send(channel,')+
    part(preload,'api.magpieUsage =','electron.contextBridge.exposeInMainWorld'),{electron,api})
  return api
}

// One small hook runner per mounted consumer: the first render has no rows.
// A real IPC read and the renderer's own event subscription must populate it.
function hooks(api) {
  const window=new EventTarget(),requests=[]
  window.kettu={magpieQuotas(){const p=api.magpieQuotas();requests.push(p);return p}}
  let slots,index
  const react={memo:f=>f,useMemo:f=>f(),useCallback:f=>f,useId:()=>'test',useRef:current=>({current}),
    useState(init){
      const own=slots,i=index++
      if(!(i in own)) own[i]=typeof init==='function'?init():init
      return [own[i],next=>{own[i]=typeof next==='function'?next(own[i]):next}]
    },
    useEffect(effect,deps){
      const i=index++,old=slots[i]
      if(old && deps && deps.every((v,j)=>Object.is(v,old.deps?.[j]))) return
      old?.cleanup?.()
      slots[i]={deps,cleanup:effect()}
    }}
  const screens=new Map()
  const render=(fn,...args)=>{
    if(!screens.has(fn)) screens.set(fn,[])
    slots=screens.get(fn);index=0
    return fn(...args)
  }
  return {react,window,render,async refresh(){
    window.dispatchEvent(new Event('magpie:cards'))
    await Promise.all(requests.splice(0))
  }}
}

function consumers(patched,paths,home,now,version='0.1.83') {
  const v86=version==='0.1.86',v85=version==='0.1.85',v84=version==='0.1.84'
  const read=name=>patched.bytes('out/renderer/assets/'+name).toString()
  const ui=read(v86?'index-DFyrhDRb.js':v85?'index-eO2yMQui.js':v84?'index-hYyOEdFi.js':'index-CBjsiv1b.js'),pickUi=pick(ui),tray=patched.bytes(paths.plans).toString()
  const getTray=pick(tray),getAgents=pick(read(v86?'agents-CUoJ2M-j.js':v85?'agents-DQA25l9M.js':v84?'agents-CLE03sTx.js':'agents-DndjKios.js'))
  const labels=read(v86?'plan-quota-DVN7ojGM.js':v85?'Coffee01Icon-BldcCNt6.js':v84?'Coffee01Icon-BNRaZICw.js':'Coffee01Icon-DSZjHZwX.js')
  const {react:Q,window,render,refresh}=hooks(bridge(patched,paths,home))
  const fmt=v86
    ? runInNewContext(part(labels,'var yw=new Set([`low`,','var VT=[')+
        'var '+part(labels,'wE=6e4,','function VE(')+
        ';({$,fw:Yw,pw:Pw,Yw:gT,kw:Xw,Ow:AE,aT:BT,uT:ET,dT:DT,hT:jT,gT:MT,fT:kT,NE,PE,zE,BE,FE,bT})')
    : v85
    ? runInNewContext(part(labels,'var nw=new Set([`low`,','function eT(')+
        part(labels,'function lT(e,t)','function _T(')+
        ';({$,fw:Mw,pw:_w,Yw:$w,kw:Nw,Ow:Lw,aT:lT,uT:mT,dT:hT,hT:yT,gT:bT,fT:gT})',{yT:(e,t)=>`${e??''}/${t}`,bT:e=>`account:${e}`})
    : runInNewContext(part(labels,'var QC=new Set([`low`,','function Xw(')+
        part(labels,'function aT(e,t)','function _T(e)')+';({$,fw,pw,Yw,kw,Ow,aT,uT,dT,hT,gT,fT})')
  const native=v86
    ? getTray('ms K hs gs _s vs ys bs xs Ss As js Ms Ns ks sl $ cl ll ul dl',
        'B:K,so:hs,lo:gs,uo:_s,mo:xs,ho:Ss,oo:ms,Vc:ks,Gc:Ns,Lc:fmt.fw,tl:sl,al:dl,ol:fmt.NE,ml:fmt.PE',{
          m:fmt.uT,c:fmt.hT,p:fmt.gT,se:fmt.$,ue:fmt.kw,v:fmt.Ow,o:fmt.dT,d:fmt.aT,l:name=>name,fmt})
    : v85
    ? getTray('B oo so co lo uo fo po mo ho Vc Wc Hc Uc Gc Lc Zc Qc Q $c el tl $ nl rl il al ol fl pl ml',
        'B,so,lo,uo,mo,ho,oo,Vc,Gc,Lc,tl,al,ol,ml',{
          a:fmt.uT,se:fmt.hT,ce:fmt.gT,ie:fmt.$,de:fmt.kw,f:fmt.Ow,g:fmt.fw,s:fmt.dT,c:fmt.aT,m:fmt.fT})
    : v84
    ? getTray('V oo so co lo uo fo po mo ao Vc Wc Hc Uc Gc Lc Zc Qc Q $c el tl $ nl rl il al ol fl pl ml',
        'B:V,so:oo,lo:co,uo:lo,mo:po,ho:mo,oo:ao,Vc,Gc,Lc,tl,al,ol,ml',{
          a:fmt.uT,ce:fmt.hT,le:fmt.gT,ae:fmt.$,fe:fmt.kw,h:fmt.Ow,s:fmt.dT,c:fmt.aT,p:fmt.fT})
    : getTray('B so co lo uo fo po mo ho oo Vc Wc Hc Uc Gc Lc Zc Qc Q $c el tl $ nl rl il al ol fl pl ml',
        'B,so,lo,uo,mo,ho,oo,Vc,Gc,Lc,tl,al,ol,ml',{
          a:fmt.uT,ce:fmt.hT,le:fmt.gT,ae:fmt.$,fe:fmt.kw,h:fmt.Ow,s:fmt.dT,c:fmt.aT,p:fmt.fT})
  const model=read(v86?'model-CL_cL_2h.js':v85?'model-Bv-j7ais.js':v84?'model-BUQvzOYM.js':'model-E8ircl0U.js')
  const plans=v86
    ? runInNewContext(part(model,'var l=[','export{')+';({lx:m,ox:T,Pae:f,rx:E,Mae:k})',
        {e:fmt.bT,t:fmt.aT,n:fmt.Yw,r:fmt.$,i:fmt.kw,a:native.Vc,o:native.Gc})
    : runInNewContext(part(model,'var l=[','export{')+';({'+(v85?'NA:m,MA:T,ese:f,Yoe:E,Qoe:k':v84?'jA:m,AA:T,Toe:f,boe:E,Coe:k':'VA:m,BA:T,toe:f,Xae:E,$ae:k')+'})',
        {e:fmt.Yw,t:fmt.aT,r:fmt.$,i:fmt.kw,a:native.Vc,o:native.Gc})
  const {hostOf}=v86
    ? runInNewContext(part(tray,'var yn=`kettu-host:`','var Sn=e({')+';({hostOf:x})')
    : v85
    ? runInNewContext(part(tray,'var gn=`kettu-host:`','function vn(e)')+';({hostOf:S})')
    : runInNewContext(part(tray,'var _n=`kettu-host:`','function yn(e)')+';({hostOf:x})')
  const {Im}=v86
    ? pick(read('sessions-Cq5g40_y.js'))('X','Im:X',{F:hostOf})
    : v85
    ? pick(read('sessions-dx8_H8iC.js'))('X','Im:X',{F:hostOf})
    : pick(read(v84?'sessions-d7Nj9Ry2.js':'sessions-DFB139_t.js'))('X','Im:X',{N:hostOf,P:hostOf})
  assert.ok(ui.includes(v86?'userTools:Nbe':v85?'userTools:uye':v84?'userTools:K_e':'userTools:o_e') && ui.includes(v86?'(0,$.jsx)(kbe,{})':v85?'(0,$.jsx)(oye,{})':v84?'(0,$.jsx)(H_e,{})':'(0,$.jsx)(n_e,{})'))
  assert.ok(ui.includes(v86?'D=av(e=>e.pending[h]??null),O=vh(e)':v85?'O=I_(e=>e.pending[g]??null),k=Rm(e)':'O=a_(e=>e.pending[g]??null),k=Im(e)'))
  const agents=v86
    ? getAgents('hr dr On ur W','K:hr,Bt:dr,P:On,xt:On',{I:()=>true,Cn:'__local__'})
    : v85
    ? getAgents('K gn Gt Wt G z','K,Bt:gn,P:Gt,xt:Wt',{A:()=>true})
    : v84
    ? getAgents('G Wt yt bt W R','K:G,Bt:Wt,P:bt,xt:yt',{O:()=>true})
    : getAgents('K Bt P N xt','K,Bt,P,xt',{w:()=>true})
  const readLimits=v86
    ? pick(read('agent-model-picker-DpyKnpWB.js'))('Wn Gn','W:Gn',{
        t:id=>id.split('~')[0],Me:()=>true,Ce:fn=>fn(routes),Ee:fn=>fn(store),
        ke:(r,h,a)=>{const c=r[h??'__local__']?.configs?.[a.id];return c?.officialDisabled===true},
        Le:(s,h)=>agents.K(s,h),re:native.B,pe:native.oo}).W
    : v85
    ? pick(read('agent-model-picker-CaeC9OYp.js'))('In Ln','W:Ln',{
        t:id=>id.split('~')[0],Le:()=>true,ke:fn=>fn(routes),we:fn=>fn(store),
        Pe:(s,h)=>agents.K(s,h),Ce:(...args)=>agents.xt(...args),oe:native.B,b:native.oo}).W
    : v84
    ? pick(read('agent-model-picker-BQJvz7ab.js'))('Rn Ln','W:Rn',{
        t:id=>id.split('~')[0],Be:()=>true,Ae:fn=>fn(routes),Te:fn=>fn(store),
        Ie:(s,h)=>agents.K(s,h),we:(...args)=>agents.xt(...args),oe:native.B,y:native.oo}).W
    : pick(read('agent-model-picker-DE29C4Yp.js'))('W jn','W',{
        t:id=>id.split('~')[0],ze:()=>true,Te:fn=>fn(routes),w:fn=>fn(store),
        Fe:(s,h)=>agents.K(s,h),He:(...args)=>agents.xt(...args),oe:native.B,b:native.oo}).W
  const {B:shownHosts}=v86
    ? pick(read('window-host-DJ-NOykO.js'))('B','B',{
        P:()=>[host],_:fn=>fn(store),h:x=>x,v:agents.K,g:fn=>fn(routes),b:agents.P,y:agents.Bt,C:Q})
    : pick(read(v85?'window-host-B_8qlhmN.js':v84?'window-host-CXX2USIG.js':'window-host-BL95xsTg.js'))('B','B',{
        P:()=>[host],g:fn=>fn(store),h:x=>x,y:agents.K,v:fn=>fn(routes),_:agents.P,b:agents.Bt,C:Q})
  let store,host,session,mode,pending,routes,indicators
  const jsx=(tag,props)=>({tag,props}),js={jsx,jsxs:jsx,Fragment:'fragment'}
  const tags=names=>Object.fromEntries(names.split(' ').map(k=>[k,k]))
  const translate=()=>({t:key=>key})
  const {Fn}=pick(read('context-bar-D0YbMlai.js'))('e','Fn:e')
  const {Rn}=pick(read(v86?'plan-usage-CPuHkJPU.js':v85?'plan-usage-BVYPGVwM.js':v84?'plan-usage-NWo4eP2V.js':'plan-usage-CFogRwlk.js'))('i','Rn:i')
  const meter=v86
    ? pick(read('agent-menu-hdhgif0z.js'))('ni ri ii ai fi pi','di:pi',{
        K:translate,bn:()=>mode,Yt:()=>null,_e:f=>f({settings:{usage:{indicators}}}),oe:()=>now,
        X:Q,Z:js,Ce:f=>f({context:{}}),S:f=>f({main:{kind:'session'}}),g:()=>false,Ln:Fn,Bn:Rn,
        ge:(e,t)=>e.usedPercent===null?null:fmt.fw(Math.round(e.usedPercent),t),
        O:String,h:e=>e.window,x:e=>e.window,m:()=>'',Vn:()=>'',bi:()=>null,q(){},xe:8,er:()=>false,
        ...tags('xi oi Dn Tn En Di ki _i W Xt c Hi kn')}).di
    : v85
    ? pick(read('agent-menu-O_onBOkI.js'))('ri ii ai fi','di:fi',{
        G:translate,yn:()=>mode,Jt:()=>null,le:f=>f({settings:{usage:{indicators}}}),ne:()=>now,
        Z:Q,Q:js,Fe:f=>f({context:{}}),g:f=>f({main:{kind:'session'}}),m:()=>false,In:Fn,zn:Rn,se:native.Lc,
        K:String,ye:e=>e.window,be:e=>e.window,ge:e=>e.window,me:()=>'',pe:String,Jn:()=>false,Bn:()=>'',ie:8,di:{low:'low',medium:'medium',high:'high',critical:'critical'},
        ...tags('En wn yi bi Tn Ei Oi gi Vi On V B Yt l re')}).di
    : v84
    ? pick(read('agent-menu-BYDT8f7r.js'))('ri ii ai fi','di:fi',{
        G:translate,yn:()=>mode,Jt:()=>null,ce:f=>f({settings:{usage:{indicators}}}),te:()=>now,
        Z:Q,Q:js,Ie:f=>f({context:{}}),_:f=>f({main:{kind:'session'}}),h:()=>false,In:Fn,zn:Rn,oe:native.Lc,
        K:String,ye:e=>e.window,be:e=>e.window,ge:e=>e.window,me:()=>'',pe:String,Jn:()=>false,Bn:()=>'',ie:8,di:{low:'low',medium:'medium',high:'high',critical:'critical'},
        ...tags('En wn yi bi Tn Ei Oi gi Vi On V B Yt l re')}).di
    : pick(read('agent-menu-CC8JWVy8.js'))('ni ri ui di','di',{
        W:translate,vn:()=>mode,qt:()=>null,se:f=>f({settings:{usage:{indicators}}}),z:()=>now,
        Z:Q,Q:js,Fe:f=>f({context:{}}),g:f=>f({main:{kind:'session'}}),m:()=>false,Fn,Rn,ae:native.Lc,
        K:String,ye:e=>e.window,be:e=>e.window,zn:()=>'',pe:String,qn:()=>false,
        ...tags('Tn Cn yi wn re Ti Di hi Bi')}).di
  // The composer chooses the pending agent, effective provider and limit model
  // before passing them through the two memoized tray components.
  const composer=v86
    ? '(function(e,O,D,Ce,xe){let n=false,j=null,Dme=[],_n=null,'+
      part(ui,'ee=D?.agentId??(n?null:e.agentId),te=ag(', 'ne=_?z.steering')+
      part(ui,'Re=J1({optimistic:Ce,','ze=tme(')+part(ui,'cn=j??(n?Dme:e.config),','hn=ev(e=>fn?')+
      part(ui,'vn=(0,Q.useMemo)(()=>un??','yn=X(')+
      'h=e.id,t=e.agentId,at=null,g=false,a=null,x=null,wr=null,z={account:te},Je=false,Ke=false,We="open",_=false,S=null,Sr=null;return '+
      part(ui,'(0,$.jsx)(Fme,{sessionId:h,','),[h,e.projectPath,at,')+')})'
    : v85
    ? '(function(e,k,O,Oe,Ee){let n=false,M=null,mpe=[],vn=null,'+
      part(ui,'B=O?.agentId??(n?null:e.agentId),ne=jh(', 'ie=v?z.steering')+
      part(ui,'He=_0({optimistic:Oe,','Ue=Hfe(')+part(ui,'cn=M??(n?mpe:e.config),','gn=Xv(e=>fn?')+
      part(ui,'yn=(0,Q.useMemo)(()=>un??','bn=X(')+
      'g=e.id,t=e.agentId,lt=null,_=false,a=null,S=null,Sr=null,z={account:ne},$e=false,Ze=false,Je="open",v=false,x=null,br=null;return '+
      part(ui,'(0,$.jsx)(Spe,{sessionId:g,','),[g,e.projectPath,lt,')+')})'
    : v84
    ? '(function(e,k,O,De,Te){let r=false,M=null,Yde=[],_n=null,'+
      part(ui,'R=O?.agentId??(r?null:e.agentId),ie=wh(', 'oe=v?re.steering')+
      part(ui,'He=D0({optimistic:De,','Ue=Cde(')+part(ui,'cn=M??(r?Yde:e.config),','hn=qv(e=>fn?')+
      part(ui,'vn=(0,Q.useMemo)(()=>un??','yn=X(')+
      'g=e.id,t=e.agentId,lt=null,_=false,i=null,S=null,wr=null,re={account:ie},Qe=false,Xe=false,Je="open",v=false,x=null,Sr=null;return '+
      part(ui,'(0,$.jsx)(rfe,{sessionId:g,','),[g,e.projectPath,lt,')+')})'
    : '(function(e,k,O,ke,Ee){let r=false,M=null,pde=[],gn=null,'+
      part(ui,'B=O?.agentId??(r?null:e.agentId),ne=wh(', 'V=v?z.steering')+
      part(ui,'Ue=F0({optimistic:ke,','We=Hue(')+part(ui,'cn=M??(r?pde:e.config),','mn=Qv(e=>fn?')+
      part(ui,'_n=(0,Q.useMemo)(()=>un??','vn=X(')+
      'g=e.id,t=e.agentId,lt=null,_=false,i=null,S=null,xr=null,z={account:ne},Qe=false,Xe=false,H="open",v=false,x=null,yr=null;return '+
      part(ui,'(0,$.jsx)(bde,{sessionId:g,','),[g,e.projectPath,lt,')+')})'
  const injected=ui.slice(ui.indexOf('function magpieAccountKey('))
  const helpers=runInNewContext(injected+'\n;({useMagpieRows,useMagpiePlans,magpieMeter})',
    {window,setInterval:()=>1,clearInterval(){}})
  const env=v86
    ? {...plans,...helpers,Q,$:js,J:translate,Td:()=>now,ub:shownHosts,rg:()=>native.so(shownHosts()),lb:()=>host,
        Sf:native.mo,Ud:native.ho,ag:f=>f(store),Cg:agents.K,Pg:agents.xt,zd:native.B,qd:native.uo,Ld:fmt.gT,
        dg:(r,h,a)=>r[h??'__local__']?.configs?.[a.id]?.officialDisabled===true,$O:()=>null,
        U:f=>f({main:{kind:'session',sessionId:session.id},projectPath:session.projectPath}),Op:f=>f({}),
        X:f=>f({byId:{[session.id]:session}}),Am:f=>f({replicas:{[session.id]:{state:{session}}}}),
        av:f=>f({pending:{[session.id]:pending}}),ng:f=>f(routes),ev:()=>undefined,JE:()=>undefined,
        Xf:hostOf,U_:e=>e.type==='select'&&e.choices.length>0,Vt:fmt.fw,Rt:fmt.pw,Ow:fmt.Ow,gt:()=>undefined,
        sb:()=>({kind:'all'}),db:()=>String,Mk:()=>mode,vp(){},n3:()=>false,i3:()=>'',Nae:()=>null,Vo:()=>'',Ga:String,nn:()=>'',wbe:()=>false,ebe(){},K:String,Cbe(){},
        Z4:()=>[],fb:()=>[host],wne(){},Yr(){},$4(){},tg:f=>f,bk:readLimits,vme:()=>null,GC:{Provider:'provider'},BE:meter,
        pbe:()=>({}),mbe:e=>e.kind==='session'?e.sessionId:null,a3:'button',Abe:[],xC:'sensor',
        ...tags('mw pw fw kC e3 Ff ybe q4 vC pC Cme GE Fme Pme hB ume m$ rK PC MC NC q eK DC Et yt')}
    : v85
    ? {...plans,...helpers,Q,$:js,J:translate,Pu:()=>now,Uy:shownHosts,Ah:()=>native.so(shownHosts()),Hy:()=>host,
        zu:native.mo,Fu:native.ho,jh:f=>f(store),Hh:agents.K,Oh:agents.xt,pte:native.B,yte:native.lo,mte:native.uo,
        U:f=>f({main:{kind:'session',sessionId:session.id},projectPath:session.projectPath}),Nf:f=>f({}),
        X:f=>f({byId:{[session.id]:session}}),dp:f=>f({replicas:{[session.id]:{state:{session}}}}),
        I_:f=>f({pending:{[session.id]:pending}}),Rh:f=>f(routes),Xv:()=>undefined,NO:()=>undefined,
        Gu:hostOf,ty:e=>e.type==='select'&&e.choices.length>0,_e:fmt.fw,ae:fmt.pw,Ow:fmt.Ow,ke:()=>undefined,
        By:()=>({kind:'all'}),Wy:()=>String,fk:()=>mode,ff(){},y3:()=>false,Fp:()=>'',Op:()=>null,Bp:()=>'',Hp:()=>'',W:String,$oe:()=>null,kp:()=>'',
        $ve:()=>[],Zie:()=>[host],eye(){},Pve(){},nye:()=>null,Dh:f=>f,ek:readLimits,OD:()=>null,xC:{Provider:'provider'},bD:meter,
        Kve:()=>({}),qve:e=>e.kind==='session'?e.sessionId:null,S3:'button',sye:[],ape:()=>null,
        ...tags('WC UC HC aC g3 _d Yve m3 JS rC CB Zfe lK R$ uC cC lC q upe TD xpe Spe wd Ie Re oK')}
    : v84
    ? {...plans,...helpers,Q,$:js,J:translate,Hu:()=>now,By:shownHosts,Ch:()=>native.so(shownHosts()),zy:()=>host,
        $u:native.mo,Gu:native.ho,wh:f=>f(store),Fh:agents.K,xh:agents.xt,wu:native.B,Vu:native.lo,Du:native.uo,
        U:f=>f({main:{kind:'session',sessionId:session.id},projectPath:session.projectPath}),Sf:f=>f({}),
        X:f=>f({byId:{[session.id]:session}}),ap:f=>f({replicas:{[session.id]:{state:{session}}}}),
        a_:f=>f({pending:{[session.id]:pending}}),jh:f=>f(routes),qv:()=>undefined,_k:()=>undefined,
        sd:hostOf,Qv:e=>e.type==='select'&&e.choices.length>0,ae:fmt.fw,v:fmt.pw,k:fmt.Ow,
        Ly:()=>({kind:'all'}),Vy:()=>String,Ik:()=>mode,yf(){},k3:()=>false,Fp:()=>null,Bp:()=>'',Hp:()=>'',W:String,
        F_e:()=>[],Lie:()=>[host],I_e(){},woe:()=>null,bh:f=>f,Ak:readLimits,FO:()=>null,_w:{Provider:'provider'},DO:meter,
        O_e:()=>({}),k_e:e=>e.kind==='session'?e.sessionId:null,Ste:()=>null,Ed:()=>null,Bde:()=>null,
        ...tags('Vw Bw zw KC E3 Pd j3 j_e M3 U_e N_e IC w3 EC UC le H Xz Mde IG u$ ew ZC QC Gde MO')}
    : {...plans,...helpers,Q,$:js,J:translate,ku:()=>now,Ky:shownHosts,Ch:()=>native.so(shownHosts()),Gy:()=>host,
        Pu:native.mo,Au:native.ho,BA:plans.BA,wh:f=>f(store),Ih:agents.K,Kh:agents.xt,ite:native.B,ute:native.lo,ate:native.uo,
        U:f=>f({main:{kind:'session',sessionId:session.id},projectPath:session.projectPath}),ff:f=>f({}),
        X:f=>f({byId:{[session.id]:session}}),fp:f=>f({replicas:{[session.id]:{state:{session}}}}),
        a_:f=>f({pending:{[session.id]:pending}}),Th:f=>f(routes),Qv:()=>undefined,DO:()=>undefined,
        Bu:hostOf,ry:e=>e.type==='select'&&e.choices.length>0,ie:fmt.fw,y:fmt.pw,A:fmt.Ow,
        Uy:()=>({kind:'all'}),qy:()=>String,ok:()=>mode,of(){},Zge:()=>false,Ip:()=>null,Ep:()=>'',W:String,
        Yge:()=>[],Cie:()=>[host],Xge(){},ade:()=>null,bh:f=>f,JO:readLimits,CD:()=>null,AC:{Provider:'provider'},hD:meter,
        ...tags('QC ZC XC mC D3 dd T3 rC r_e Gge fC ue de N3 eB Zue l$ lde bD')}
  const components=v86
    ? pickUi('J4 hbe Ebe J1 r3 Tbe Dbe Obe kbe jbe Fme Pme','compact:kbe,popup:jbe,tray:Fme,child:Pme,resolve:J1',env)
    : v85
    ? pickUi('h3 Jve rye _0 b3 iye aye oye cye Spe xpe','compact:oye,popup:cye,tray:Spe,child:xpe,resolve:_0',env)
    : v84
    ? pickUi('T3 A_e z_e D0 A3 B_e V_e R_e H_e W_e rfe nfe','compact:H_e,popup:W_e,tray:rfe,child:nfe,resolve:D0',env)
    : pickUi('Hge Uge E3 Wge $ge F0 j3 t_e Qge A3 e_e n_e i_e bde yde','compact:n_e,popup:i_e,tray:bde,child:yde,resolve:F0',env)
  const call=runInNewContext(composer,{...env,...components,Fme:components.tray,Spe:components.tray,rfe:components.tray,bde:components.tray,J1:components.resolve,_0:components.resolve,D0:components.resolve,F0:components.resolve})
  const page=v86
    ? pick(patched.bytes(paths.usage).toString())('$r ei','hr:ei',{
        Et:()=>({kind:'all'}),xe:()=>now,Ot:shownHosts,jt:env.rg,vt:()=>null,On:f=>f({sort:'risk',order:[]}),
        o:()=>'',a:()=>[],u:{entries:[]},Qr:{},Zr:new Map(),c:()=>new Map(),d:x=>x,St:()=>new Map(),kt:async()=>{},Te:String,
        et:native.al,Q,magpieNativeRings:native.tl,b:fmt.NE,h:fmt.PE,D:e=>e.window,f:fmt.FE,g:fmt.zE,_:fmt.BE,
        useMagpieQuotas:runInNewContext(part(patched.bytes(paths.usage).toString(),'function magpieAccountKey(','const __vite__mapDeps')+';useMagpieQuotas',
          {window,setTimeout:()=>1,clearTimeout(){}})}).hr
    : v85
    ? pick(patched.bytes(paths.usage).toString())('br','hr:br',{
        K:translate,oe:()=>now,Tt:shownHosts,ut:env.Ah,yt:()=>null,r:()=>'',a:()=>[],p:{entries:[]},_r:new Map(),s:()=>new Map(),_t:()=>new Map(),
        fe:native.al,Q,$:js,magpieNativeRings:native.tl,pn:()=>mode,U:()=>'en-US',W:native.ml,Se:native.ol,we:()=>null,Ye:()=>'',
        useMagpieQuotas:runInNewContext(part(patched.bytes(paths.usage).toString(),'function magpieAccountKey(','const __vite__mapDeps')+';useMagpieQuotas',
          {window,setTimeout:()=>1,clearTimeout(){}}),...tags('bn Cr Sr xr X x D')}).hr
    : v84
    ? pick(patched.bytes(paths.usage).toString())('br','hr:br',{
        K:translate,ae:()=>now,vt:shownHosts,ut:env.Ch,Et:()=>null,f:()=>'',m:()=>[],u:{entries:[]},i:()=>new Map(),gt:()=>new Map(),
        de:native.al,Q,$:js,magpieNativeRings:native.tl,pn:()=>mode,W:()=>'en-US',G:native.ml,xe:native.ol,Ce:()=>null,ot:()=>'',
        useMagpieQuotas:runInNewContext(part(patched.bytes(paths.usage).toString(),'function magpieAccountKey(','const __vite__mapDeps')+';useMagpieQuotas',
          {window,setTimeout:()=>1,clearTimeout(){}}),...tags('bn Cr Sr xr X j C')}).hr
    : pick(patched.bytes(paths.usage).toString())('hr','hr',{
        q:translate,B:()=>now,pt:shownHosts,ot:env.Ch,xt:()=>null,f:()=>'',u:{entries:[]},i:()=>new Map(),dt:()=>new Map(),
        ue:native.al,Q,$:js,magpieNativeRings:native.tl,cn:()=>mode,G:()=>'en-US',Te:native.ml,be:native.ol,Se:()=>null,tt:()=>'',
        useMagpieQuotas:runInNewContext(part(patched.bytes(paths.usage).toString(),'function magpieAccountKey(','const __vite__mapDeps')+';useMagpieQuotas',
          {window,setTimeout:()=>1,clearTimeout(){}}),...tags('mn vr _r gr X M C')}).hr
  function find(node,tag) {
    if(Array.isArray(node)) return node.flatMap(n=>find(n,tag))
    if(!node?.props) return []
    return [...(node.tag===tag||node.props.className===tag?[node.props]:[]),...find(node.props.children,tag)]
  }
  const ringCard=v86?'e3':v85?'g3':v84?'E3':'D3', ringTag=v86?'Ff':v85?'_d':v84?'Pd':'dd', popCard=v86?'ybe':v85?'Yve':v84?'j_e':'Gge', planCard=v85||v84?'Cr':'vr', resetTag=v85||v84?'Sr':'_r'
  const run=async ({agent,peer=null,provider,pendingProvider,change,model='model-a',view='used',context=30,
    enabled=['context','quota'],disabled=false,missingAgent=false})=>{
    const group=missingAgent?{byId:{},order:[]}:{byId:{[agent.id]:agent},order:[agent.id]}
    host=peer;mode=view;pending=change;indicators=enabled
    routes={byHost:{[host??'__local__']:{configs:{[agent.id]:{officialDisabled:disabled}}}}}
    store=host===null?{...group,hosts:{}}:{byId:{},order:[],hosts:{[host]:group}}
    session={id:'s',agentId:agent.id,projectPath:host===null?'C:/demo':`kettu-host:${host}:/demo`,
      provider,pendingProvider,config:[{category:'model',type:'select',value:model,choices:[{value:model,name:model}]}],
      usage:{used:context,size:100}}
    const draw=()=>{
      const compact=render(components.compact),card=find(compact,ringCard)[0]?.card
      const popup=render(components.popup,{currentKey:card?.key,close(){}})
      const parent=call(session,Im(session),pending)
      const tray=render(parent.tag,parent.props)
      const childProps=find(tray,components.child)[0]
      if(missingAgent) childProps.limitAgentAccount=agent.account
      const child=render(components.child,childProps)
      const props=find(child,meter)[0],chat=render(meter,props)
      const panel=v86?render(page,{},'quota'):render(page,{used:{}})
      return {key:card?.key,rings:find(compact,ringTag)[0]?.rings, popup:find(popup,popCard).map(p=>p.card),
        holding:props.holding,account:props.account,quota:find(chat,'tabular kettu-tray-quota__percent')[0]?.children[0],
        context:find(chat,'tabular kettu-tray-meter__percent')[0]?.children,
        cards:v86?Array.from(panel.cards,m=>m.card):find(panel,planCard).map(p=>p.card),
        resets:v86?Array.from(panel.cards).flatMap(m=>Array.from(m.windows).filter(w=>w.resetsAt!==null).map(w=>({at:w.resetsAt}))).sort((a,b)=>a.at-b.at):find(panel,resetTag)[0]?.resets??[]}
    }
    draw()
    await refresh()
    return draw()
  }
  return run
}

export async function verifyQuotas(patched,paths,home,now,version='0.1.83') {
  const v86=version==='0.1.86',v85=version==='0.1.85',v84=v86||v85||version==='0.1.84'
  const state=join(home,'Kettu','state'),choices=join(state,'agent-providers.json')
  const file=join(home,'.config','magpie-kettu-quotas','cards.json'),origin='http://127.0.0.1:3425'
  const draw=consumers(patched,paths,home,now,version)
  const server=patched.bytes(v86?'out/main/chunks/index-2a1a9f4b.cjs':v85?'out/main/chunks/index-4930b382.cjs':v84?'out/main/chunks/index-5e678cc4.cjs':'out/main/chunks/index-44381581.cjs').toString()
  const removeLast=v86
    ? runInNewContext('({'+part(server,'async applySetSelectedProviders(agentId, selections) {',
        '/** Updates a single provider binding')+'}).applySetSelectedProviders')
    : runInNewContext('({'+part(server,'async setSelectedProviders(agentId, selections) {',
        '/** Updates a single provider binding')+'}).setSelectedProviders')
  const isRec=x=>x!==null&&typeof x==='object'
  const parse=runInNewContext(part(server,'var AGENT_PROVIDERS_VERSION =','function agentProvidersFile(')+';parseAgentProvidersFile',{
    isRecord$72:isRec,isRecord$74:isRec,isString:x=>typeof x==='string',isAgentId:()=>true})
  const readAt=now-60000,asOf=new Date(readAt).toISOString(),user='reader@example.org'
  const reset=ms=>new Date(now+ms).toISOString()
  const windows=[{name:'5 hours',used:13,resetsAt:reset(3600000)},{name:'7 days',remaining:58,resetsAt:reset(86400000)}]
  const remote='e'.repeat(32),local={kind:'gateway',label:'Gateway',email:null}
  await mkdir(join(home,'.codex'),{recursive:true})
  for(const [id,provider] of [['claude-code','claude'],['codex','codex']]) {
    const agent={id,harnessId:id,name:id,account:local,registered:true,limits:[],capabilities:{reports:true},state:'ready'}
    const raw={provider,plan:'Pro',user,asOf,windows}
    const codex=id==='codex',cli=codex?join(home,'.codex','config.toml'):join(home,'.claude','settings.json')
    const writeCli=url=>writeFile(cli,codex?'openai_base_url = "'+url+'/v1"':JSON.stringify({env:{ANTHROPIC_BASE_URL:url}}))
    const select=cfg=>writeFile(choices,JSON.stringify({version:1,agents:{[id]:cfg}}))
    const route={providerId:'test-bridge',protocol:codex?'responses':'anthropic'}
    const configured={bindings:[{providerId:route.providerId}],defaultSelection:{kind:'provider',providerId:route.providerId}}
    await writeFile(join(state,'providers.json'),JSON.stringify({version:1,providers:[{id:route.providerId,endpoints:{[route.protocol]:origin}}]}))
    async function load(data=[raw],prefs={},kind='magpie') {
      const hints=await routeHints(origin,{home,appData:home})
      assert.equal(hints[id]?.kind,kind||undefined,id+' route')
      const {snapshot}=report(data,prefs,now,hints)
      assert.doesNotMatch(JSON.stringify(snapshot),/127\.0\.0\.1|test-bridge|reader@example/)
      await writeFile(file,JSON.stringify(snapshot))
      return snapshot.cards
    }
    const absent=async input=>{
      const screen=await draw({agent,...input})
      assert.equal(screen.key,undefined,id+' unexpected compact match')
      assert.equal(screen.quota,undefined,id+' unexpected chat quota')
      assert.equal(screen.context,'30%')
    }
    // Remove the last provider, as setSelectedProviders does: no defaultSelection.
    await writeCli('https://other.invalid')
    await select(configured)
    await load()
    assert.equal((await draw({agent,provider:route})).quota,42)
    if(v84) {
      // 0.1.84 keeps the current provider on a same-agent switch that omits provider,
      // clears it on explicit null, and drops it when switching to another agent.
      const kept=await draw({agent,provider:route,change:{agentId:id,values:{}}})
      assert.equal(kept.quota,42)
      assert.ok(kept.key?.startsWith('magpie:'))
      await absent({provider:route,change:{agentId:id,values:{},provider:null}})
      await absent({provider:route,change:{agentId:codex?'claude-code':'codex',values:{}}})
    }
    await absent({provider:{...route,providerId:'another'}})
    await absent({provider:route,pendingProvider:{provider:null}})
    const orphan={defaultSelection:configured.defaultSelection}
    assert.equal(parse({version:1,agents:{[id]:orphan}}).agents[id],undefined)
    const cleared=await removeLast.call({terminalContext:()=>({}),getConfig:()=>configured,
      disableTerminalForBinding:async()=>{},saveConfig:(_,cfg)=>select(cfg)},id,[])
    assert.deepEqual(JSON.parse(JSON.stringify(cleared)),{bindings:[]})
    await writeCli(origin)
    const rows=await load()
    assert.equal(rows.length,1)
    assert.equal(rows[0].chatAgent,id)
    assert.equal(rows[0].limits.length,2)
    assert.equal(rows[0].readAt,readAt)
    const key='magpie:'+rows[0].id
    for(const view of ['used','left']) {
      const shown=await draw({agent,view,context:76})
      assert.equal(shown.key,key)
      assert.deepEqual(shown.popup.map(c=>c.key),[key])
      assert.deepEqual(shown.cards.map(c=>c.key),[key])
      assert.deepEqual(Array.from(shown.rings,r=>r.percent).sort((a,b)=>a-b),view==='used'?[13,42]:[58,87])
      assert.deepEqual(Array.from(shown.resets,r=>r.at),[now+3600000,now+86400000])
      assert.deepEqual(Array.from(shown.holding,w=>w.usedPercent).sort((a,b)=>a-b),[13,42])
      assert.equal(shown.quota,view==='used'?42:58)
      assert.equal(shown.context,'76%')
    }
    await absent({provider:route})
    await absent({pendingProvider:{provider:route}})
    await absent({change:{agentId:id,values:{},provider:route}})
    await absent({peer:remote})
    await absent({agent:{...agent,id:id+'~work'}})
    const onlyContext=await draw({agent,enabled:['context']})
    assert.equal(onlyContext.context,'30%')
    assert.equal(onlyContext.quota,undefined)
    // 0.1.83 matches sets of words: all tokens of "gpt-5.5" also occur
    // in "gpt-5.4". Use distinct model pools for the one-window test.
    if(codex) {
      await load([{...raw,windows:['gpt-5.4','gpt-5.5'].map((pool,i)=>({...windows[0],pool,used:i?64:23}))}])
      const ambiguous=await draw({agent,model:'gpt-5.4'})
      assert.deepEqual(Array.from(ambiguous.holding,w=>w.usedPercent),[23,64])
      assert.equal(ambiguous.quota,64)
      assert.equal((await draw({agent,model:'gpt-5.5'})).holding.length,1)
    }
    const models=codex?['gpt-6.3-astra','gpt-6.2-neon']:['claude-sonnet','claude-opus']
    await load([{...raw,windows:models.map((pool,i)=>({...windows[0],pool,used:i?64:23}))}])
    for(const [i,model] of models.entries()) {
      const screen=await draw({agent,model})
      assert.equal(screen.holding.length,1,model)
      assert.equal(screen.quota,i?64:23,model)
      assert.deepEqual(Array.from(screen.rings,r=>r.percent),[i?64:23],model)
    }
    const other={...raw,user:'else@example.org',windows:[{...windows[0],used:91}]}
    await load([{...raw,alias:'same'},{...other,alias:'same'}])
    await absent({})
    await load([other,{...raw,last:true}])
    assert.equal((await draw({agent})).quota,42)
    for(const options of [{mode:'pooled'},{includeNew:false}]) {
      await load([{...raw,last:true},other],options)
      await absent({})
    }
    await load()
    const account={kind:'account',email:user,label:'Test Pro',tier:'Pro'}
    const limits=[{window:'five_hour',usedPercent:17,state:'ok',label:'5 hours',observedAt:now,resetsAt:now+1800000}]
    const native=await draw({agent:{...agent,account,limits}})
    assert.equal(native.quota,17)
    assert.equal(native.cards.length,1)
    assert.equal(native.resets.length,1)
    assert.equal(native.popup.length,1)
    assert.notEqual(native.key,key)
    const stale=await draw({agent:{...agent,account,limits:[{...limits[0],resetsAt:now-1000}]}})
    assert.equal(stale.key,key)
    assert.equal(stale.quota,42)
    const separate=await draw({agent:{...agent,account:{...account,email:'different@example.org'},limits}})
    assert.equal(separate.cards.length,2)
    assert.equal(separate.popup.length,2)
    assert.equal(separate.quota,17)
    if(v84) {
      const fallback=await draw({agent:{...agent,account},missingAgent:true})
      assert.deepEqual(fallback.account,account)
    }
    for(const url of ['http://localhost:4425','https://other.invalid']) {
      await writeCli(url);await load([raw],{},'other');await absent({})
    }
    await writeCli(origin)
    await select({bindings:[],defaultSelection:{kind:'official'}})
    await load()
    assert.equal((await draw({agent})).quota,42)
    for(const cfg of [{},{bindings:configured.bindings},{bindings:[],officialDisabled:true}]) {
      await select(cfg);await load([raw],{},null);await absent({disabled:!!cfg.officialDisabled})
    }
    await select({bindings:[]})
    await writeFile(cli,'{ invalid');await load([raw],{},null);await absent({})
    await rm(cli);await load([raw],{},null);await absent({})
    console.log(id,'config → route → raw quota → snapshot → IPC → usage/popup/rings/chat OK: 13/42 used, 87/58 left, context 76%, switches and mismatch isolation')
  }
}

function store(data) {
  const subscriptions=new Set()
  return {
    getState:()=>data,
    setState:update=>{
      const before=data
      data={...data,...update}
      for(const fn of subscriptions) fn(data,before)
    },
    subscribe:fn=>{subscriptions.add(fn);return ()=>subscriptions.delete(fn)},
  }
}

async function until(check,message) {
  for(let i=0;i<100&&!check();i++) await delay(10)
  assert.ok(check(),message)
}

// A direct call to magpieRefreshToday after every switch masks a missing
// subscription: "All" and "Online" can have exactly the same list of IDs.
export async function verifyScope(patched,paths,now,version='0.1.83') {
  const v86=version==='0.1.86',v85=version==='0.1.85',v84=v86||v85||version==='0.1.84'
  const host=patched.bytes('out/renderer/assets/'+(v86?'threads-Bp4gCoG1.js':v85?'host-scope-Bs8dJd3n.js':v84?'host-scope-BcxogxhW.js':'host-scope-BoYVNcUm.js')).toString()
  const {S}=v86
    ? pick(patched.bytes('out/renderer/assets/hosts-BVmorHuP.js').toString())('Xr Qr lt','S:Xr')
    : v85
    ? pick(patched.bytes('out/renderer/assets/hosts-BBIIz92N.js').toString())('W Qe T','S:W')
    : pick(patched.bytes('out/renderer/assets/'+(v84?'hosts-B9tKeKCD.js':'hosts-DnLS47WS.js')).toString())('W Ze w','S:W')
  const {k,ne}=v86
    ? pick(patched.bytes(paths.plans).toString())('vo G','k:vo,ne:G')
    : v85
    ? pick(patched.bytes(paths.plans).toString())('So U','k:So,ne:U')
    : v84
    ? pick(patched.bytes(paths.plans).toString())('xo W','k:xo,ne:W')
    : pick(patched.bytes(paths.plans).toString())('So U','k:So,ne:U')
  const w=store({hostFilter:null}),storeObj=store({hostFilter:null,today:null})
  const b=store([{id:'a'.repeat(32),connection:{state:'online'}}])
  const row={q:Math.floor(now/900000),state:'extra',model:'fixture',requests:1,output:0,cacheWrite:0,cacheWrite1h:0,cacheRead:0}
  const chart={mode:'smart',writtenAt:now,syncSeconds:30,db:true,
    buckets:[{...row,local:true,input:10},{...row,input:7,local:false}]}
  const native={days:[],models:[],clock:[],projects:[],sources:{},agents:[],first:null}
  const api={magpieUsage:async()=>chart,magpieRevision:async()=>['same','same'],magpieRemoteUsage:async()=>{}}
  const code=v86
    ? 'var '+part(host,'gi=[','var bi=3e4')+part(host,'function ya(e,t,n,r,i,a)','async function ba(e)')+
      part(host,'function L(){','var $i=new Re')+part(host,'async function ga(','async function _a(')+
      part(host,'var Ea=new Map,Da=','function ja(e=null)')+part(host,'var Na=null,Pa=','function za(e)')+
      host.slice(host.indexOf('const magpiePrices=')).replaceAll('export function ','function ')
    : v84
    ? part(host,'var nn=2e3,rn=','var cn=3e4')+part(host,'function Kn(e,t,n,r,i,a)','async function qn(e)')+
      part(host,'function jn(){','var Fn=new Be')+part(host,'async function Un(','async function Wn(')+
      part(host,'var $n=new Map,er=','function ir(e=null)')+part(host,'var ar=null,or=','function dr(e)')+
      host.slice(host.indexOf('const magpiePrices=')).replaceAll('export function ','function ')
    : part(host,'var $t=2e3,en=','var an=3e4')+part(host,'function Sn(e,t)','function Cn(e,t)')+
      part(host,'function On(){','var Mn=new ze')+part(host,'async function Bn(','async function Vn(')+
      part(host,'var Xn=new Map,Zn=','function tr(e=null)')+part(host,'var nr=null,rr=','function cr(e)')+
      host.slice(host.indexOf('const magpiePrices=')).replaceAll('export function ','function ')
  const {subscribe,load,tick}=runInNewContext(code+';({subscribe:'+(v86?'Ra,load:Oa':v84?'ur,load:tr':'sr,load:Qn')+',tick:magpieTick})',{
    ...(v86?{ae:k,se:ne}:{k,ne}),crypto:webcrypto,TextEncoder,Event,window:{kettu:api,dispatchEvent(){}},
    magpieSessionStore:{getState:()=>({byId:{}})},
    ...(v86?{I:storeObj,aa:false,ca:null,Wi:(e,t)=>t,$i:new Map(),ea:new Map(),oa:0,ta:0,ua:0,da:0,Ma(){},_:w,i:b,n:x=>x,r:S,w:async(_,method)=>method==='usage.total'?{total:0,cost:null}:native}
      :{...(v84?{V:storeObj,U:false,Ln:null,Tn:(e,t)=>t,Fn:new Map(),W:0,G:0,K:0,q(){}}:{H:storeObj,W:false,Pn:null}),
        ...(v85?{S:w,a:b,o:x=>x,s:S}:{w,b,x:x=>x,S}),A:async(_,method)=>method==='usage.total'?{total:0,cost:null}:native})})
  const stop=subscribe()
  try {
    await load();await tick()
    await until(()=>storeObj.getState().today===17,'initial all-computer total')
    for(const [filter,total] of [['online-hosts',10],[null,17]]) {
      w.setState({hostFilter:filter})
      await tick()
      await until(()=>storeObj.getState().today===total,'sidebar '+filter+': expected '+total+', previous '+storeObj.getState().today)
      assert.equal(storeObj.getState().hostFilter,null)
    }
  } finally {stop()}
}

// Exercise DeviceSession's request table, port listener, send/trace cleanup
// and resumable outbox. Only network, binary streams and unrelated RPC families
// are stubbed. No Android hardware or authentication is involved.
export async function verifyDevice(patched,paths,home,now) {
  now=new Date(now).setHours(12,0,0,0) // keep the cache-expiry tests on the same local day
  const remote=patched.bytes(paths.remote).toString(),noop=()=>{},none=()=>false
  const device=remote.slice(remote.indexOf('var DeviceSession = class'))
  const lib=part(remote,'async function readMagpieSnapshot(','function liveEventSessionId(')
  const listener=part(device,'port.onMessage((data) => {','port.onClose(')
  // Observe the real project-label wait so a permission change or disconnect
  // lands after the chart read but before its asynchronous reply is sent.
  let labelWaits=0,clock=now,holdChart
  class DeviceClock extends Date {static now(){return clock}}
  const files={...process.getBuiltinModule('node:fs/promises'),async readFile(path,...args){
    const data=await readFile(path,...args)
    if(holdChart && path.endsWith('chart-data.json')) {
      const wait=holdChart
      holdChart=undefined
      await wait
    }
    return data
  }}
  const {DeviceSession,bind,labels}=runInNewContext(lib+'\n;({DeviceSession,labels:magpieNames,bind:function(port){this.magpieFeed=androidQuotaFeed(this);'+listener+'}})',{
    require:id=>id==='node:os'?{homedir:()=>home}:id==='node:fs/promises'?files:process.getBuiltinModule(id),TextEncoder,Buffer,
    isP2pMessage:none,forbiddenToDevices:none,REMOTE_HOST_ONLY:new Set(),isHostAdminMethod:none,
    isTerminalMethod:none,isDeviceMethod:none,isRemoteDesktopRpcMethod:none,findPlaces:()=>[],
    isUploadRef:none,isBinary:none,liveEventSessionId:noop,NOTED:{},clearTimeout,Date:DeviceClock,
    setTimeout(fn,ms){if(ms===1400) labelWaits++;return setTimeout(fn,ms)}})
  function session(kind) {
    const out=[],sent=[],port={onMessage:fn=>{port.deliver=fn},send:req=>sent.push(req)}
    const d=Object.assign(Object.create(DeviceSession.prototype),{device:{kind},port,
      outbox:{canResume:()=>true,push:async({value})=>out.push(value),detach:noop,attach:noop},
      lastRequest:0,state:'open',resumable:true,moved:{in:0,out:0},
      connection:{takeBytes:()=>({in:0,out:0})},uploads:{dropUnfinished:noop},
      forwards:{observe:noop,dropConnections:noop},server:{options:{changed:noop}},titles:{request:noop,received:noop},
      noted:new Map(),pendingRequests:new Map(),now:Date.now,paceMs:2000,welcome:noop,welcomed:noop})
    bind.call(d,port)
    const request=(method,params,result,detach=false)=>{
      const id=d.lastRequest+1
      d.fromDevice({type:'request',id,method,params})
      assert.equal(sent.at(-1).id,id)
      assert.equal(sent.at(-1).method,method)
      assert.equal(d.pendingRequests.get(id).method,method)
      if(detach) d.detached(d.connection)
      port.deliver({type:'response',id,result})
      return id
    }
    return {d,out,request,port,stop(){d.state='closed';clearTimeout(d.awayTimer);d.magpieFeed?.stop()}}
  }
  const from=new Date(now).setHours(0,0,0,0),to=new Date(now).setHours(24,0,0,0)
  const query={scope:'computer',from,to,dayStarts:[from,to]}
  const native={days:[],models:[],projects:[],clock:[],first:null,sources:{},agents:[],pricesAsOf:'2026-12-01'}
  const agent={id:'claude-code',harnessId:'claude-code',account:{kind:'gateway'},limits:[]}
  const dir=join(home,'.config','magpie-kettu-quotas')
  // Mirror the service's atomic replacement, including same-size updates.
  async function save(name,data) {
    const path=join(dir,name+'.json')
    await writeFile(path+'.tmp',JSON.stringify(data),{flag:'wx'})
    // On Windows the previous poll can still have the target open.
    for(let attempt=0;;attempt++) {
      try {return await rename(path+'.tmp',path)}
      catch(error) {
        if(attempt>=5 || !['EPERM','EBUSY','EACCES'].includes(error.code)) throw error
        await delay(25)
      }
    }
  }
  const grant=(android,androidUsage)=>save('preferences',{android,androidUsage,androidAll:androidUsage,usage:true,chartMode:'smart'})
  const {snapshot}=report([{provider:'claude',plan:'Pro',user:'private@example.org',balance:'$12',
    windows:[{name:'5 hours',used:12,resetsAt:new Date(now+7200000).toISOString()}]}],{android:true,mask:false},now)
  await save('cards',snapshot)
  const chart={version:2,db:true,mode:'smart',androidUsage:true,androidAll:true,writtenAt:now,
    buckets:[{q:Math.floor(now/900000),model:'fixture',input:502,output:0,cacheRead:0,cacheWrite:0,cacheWrite1h:0,requests:1,state:'extra',local:true}]}
  chart.desktop=[{...chart.buckets[0],model:'desktop-only',input:123456}]
  await save('chart-data',chart)
  const failures=[]
  for(const [quotas,usage] of [[false,false],[false,true],[true,false],[true,true]]) {
    await grant(quotas,usage)
    const {out,request,d,port,stop}=session('android')
    try {
      request('agents.list',undefined,[agent])
      const day=request('usage.summary',query,native)
      await until(()=>out.some(e=>e.id===day),'daily reply')
      const total=request('usage.total',{from,to},{total:0})
      await until(()=>out.some(e=>e.id===total),'headline reply')
      assert.equal(out.find(e=>e.id===day).result.days[0]?.input??0,usage?502:0)
      assert.equal(out.find(e=>e.id===total).result.total,usage?502:0)
      const added=()=>out.some(e=>e.event?.status?.providers?.length || e.result?.[0]?.providers?.length)
      if(quotas) await until(added,'quota projection')
      assert.equal(added(),quotas)
      assert.doesNotMatch(JSON.stringify(out),/private@|accountKey|chatAgent|chatProvider|USD/)
      assert.equal(d.pendingRequests.size,0)
      if(!quotas) continue
      await grant(false,usage)
      const index=out.length,id=request('agents.list',undefined,[agent])
      port.deliver({type:'event',event:{type:'agent.status',status:agent}})
      await until(()=>out.some(e=>e.id===id),'revoked list reply')
      const after=out.slice(index)
      if(after.some(e=>e.result?.[0]?.providers?.length || e.event?.status?.providers?.length))
        failures.push('revoked quota still sent on agents.list/agent.status (usage='+usage+')')
    } finally {stop()}
  }
  await grant(true,false)
  const a=session('android'),b=session('android')
  try {
    for(const client of [a,b]) client.request('agents.list',undefined,[agent])
    const percentages=client=>client.out.flatMap(e=>e.event?.status?.providers?.[0]?.usage?.limits?.[0]?.usedPercent??[])
    await until(()=>[a,b].every(c=>percentages(c).includes(12)),'two quota readers')
    const changed=structuredClone(snapshot)
    changed.cards[0].limits[0].usedPercent=89
    await save('cards',changed)
    const status={type:'event',event:{type:'agent.status',status:agent}}
    for(const client of [a,b]) {
      client.port.deliver(status)
      assert.equal(client.out.at(-1).event.status,agent,'old quota replayed after same-size replacement')
    }
    a.stop()
    b.request('agents.list',undefined,[agent])
    await until(()=>percentages(b).includes(89),'second device refresh independent of disconnected peer')
    assert.deepEqual(percentages(a),[12])
  } finally {a.stop();b.stop()}
  await grant(false,false)
  for(const kind of ['desktop','android']) {
    const {out,request,d,stop}=session(kind)
    try {
      const id=request('usage.summary',query,native,true)
      assert.equal(d.state,'away')
      // Wait for the host reply while the resumable transport is detached.
      for(let i=0;i<100&&d.pendingRequests.has(id);i++) await delay(10)
      assert.equal(d.resume({},0),true)
      if(d.pendingRequests.has(id)||out.length!==1||out[0].result!==native)
        failures.push(kind+' resume with sharing off: '+out.length+' replies, '+d.pendingRequests.size+' pending')
    } finally {stop()}
  }
  const projectKey=createHash('sha256').update('C:/private/demo83').digest('hex').slice(0,32)
  let writtenAt=now
  for(const action of ['normal','revoke','unshared','expire','mode','detach','reconnect','closed','replaced']) {
    await grant(false,true)
    writtenAt+=2
    clock=writtenAt
    await save('chart-data',{...chart,writtenAt,androidProjects:true,
      buckets:[{...chart.buckets[0],projectKey}]})
    const {d,out,request,stop}=session('android')
    try {
      const before=labelWaits,id=request('usage.summary',query,native)
      await until(()=>labelWaits>before,'expected pending project labels: '+action)
      assert.equal(out.length,0)
      if(action==='revoke') await grant(false,false)
      if(action==='unshared') await save('chart-data',{...chart,writtenAt:writtenAt+1,androidUsage:false,androidAll:false,androidProjects:false})
      if(action==='expire') clock+=105001
      if(action==='mode') await save('preferences',{usage:true,androidUsage:true,androidAll:true,chartMode:'magpie'})
      if(action==='detach'||action==='reconnect') d.detached(d.connection)
      if(action==='reconnect') assert.equal(d.resume({},0),true)
      if(action==='closed') d.state='closed'
      if(action==='replaced') d.pendingRequests.set(id,{...d.pendingRequests.get(id)})
      labels.receive({writtenAt,rows:[[projectKey,'demo83']]})
      if(action==='closed'||action==='replaced') {
        await delay(30)
        assert.equal(out.length,0,action+' request must not deliver')
        continue
      }
      await until(()=>out.some(r=>r.id===id),action+' summary missing')
      assert.equal(out.length,1)
      const reply=out[0].result
      assert.doesNotMatch(JSON.stringify(reply),/private|projectKey/)
      if(action==='normal') {
        assert.equal(reply.projects[0].project,'demo83')
        assert.equal(reply.days[0].input,502)
      } else if(reply!==native) {
        failures.push(action+' while awaiting labels: received '+reply.days[0]?.input+' extra tokens, project='+reply.projects[0]?.project)
      }
      if(action==='detach') assert.equal(d.resume({},0),true)
      const total=request('usage.total',{from,to},{total:0})
      await until(()=>out.some(r=>r.id===total),action+' total missing')
      const actual=out.find(r=>r.id===total).result.total
      if(actual!==(action==='normal'?502:0)) failures.push(action+' headline: '+actual+' after native fallback')
      assert.equal(d.pendingRequests.size,0)
    } finally {stop()}
  }
  // Hold one real chart read after the host reply, then let a newer calendar
  // complete. Only the newer, actually delivered day may seed usage.total.
  clock=now
  await grant(false,true)
  await save('chart-data',chart)
  const first=session('android'),other=session('android')
  const withInput=input=>({...native,days:[{day:0,agentId:'codex',input,output:0,reasoning:0,
    cacheRead:0,cacheWrite:0,requests:1,turns:1,cost:null,cacheSaved:0,unpricedTokens:input}]})
  async function response(client,id) {
    await until(()=>client.out.some(e=>e.id===id),'missing response '+id)
    const replies=client.out.filter(e=>e.id===id)
    assert.equal(replies.length,1)
    assert.doesNotMatch(JSON.stringify(replies),/delivery|preferences\.json|chart-data\.json|mtimeNs|projectKey/)
    return replies[0].result
  }
  const calendar=(client,n)=>response(client,client.request('usage.summary',query,withInput(n)))
  const total=(client,n)=>response(client,client.request('usage.total',{from,to},{total:n}))
  const sum=data=>data.days.reduce((n,row)=>n+row.input,0)
  let release
  try {
    holdChart=new Promise(resolve=>{release=resolve})
    const delayed=first.request('usage.summary',query,withInput(10))
    await until(()=>!holdChart,'first calendar read')
    assert.equal(sum(await calendar(first,20)),522)
    assert.equal(sum(await calendar(other,60)),562)
    release()
    await response(first,delayed)
    assert.equal((await total(first,20)).total,522,'older calendar overwrote delivered day')
    assert.equal((await total(other,60)).total,562,'two device caches crossed')
    assert.equal((await total(first,20)).total,20,'headline must be single-use')
    await calendar(first,30)
    first.d.detached(first.d.connection)
    assert.equal(first.d.resume({},0),true)
    assert.equal((await total(first,30)).total,30,'cache survived a connection change')
    await calendar(first,40)
    clock+=30001
    assert.equal((await total(first,40)).total,40,'expired headline was reused')
    await calendar(first,50)
    holdChart=new Promise(resolve=>{release=resolve})
    const pending=first.request('usage.total',{from,to},{total:50})
    await until(()=>!holdChart,'headline authorization read')
    await grant(false,false)
    release()
    assert.equal((await response(first,pending)).total,50,'in-flight headline escaped after revocation')
    assert.equal(first.d.pendingRequests.size+other.d.pendingRequests.size,0)
  } finally {release?.();first.stop();other.stop()}
  assert.deepEqual(failures,[])
}
