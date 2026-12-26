import {batchHost,batchHooks,checkBatchLayout} from './usage-108.mjs'
import {readFileSync} from 'node:fs'
import {syntax,LayoutError} from './structure.mjs'

const source=file=>readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
const lifetime=v=>'Math.max(105000,(Number.isInteger('+v+'.syncSeconds)&&'+v+'.syncSeconds>=1&&'+v+'.syncSeconds<=86400?'+v+'.syncSeconds*1000:0)+45000)'
function replace(text,anchor,next) {
  const parts=text.split(anchor)
  if(parts.length!==2) throw new LayoutError('用量模块定位不唯一，停止接入。')
  return parts[0]+next+parts[1]
}

// Exact builds keep deterministic asset paths. A trial must independently
// identify the same interfaces, including the two minified named exports.
export const chartAssets = {
  '0.1.108':{host:'usage-DCYbkKMr.js',worker:'worker-e76fc642.cjs',sessions:'opens-on-press-CG3ose7c.js',tray:'tray-shared-BSEJeMs-.js'},
  '0.1.98':{host:'threads-W7fkgorT.js',worker:'worker-51913dfb.cjs',sessions:'sessions-BpBtNFmO.js',tray:'tray-shared-D5lDyR_g.js'},
  '0.1.91':{host:'threads-CgfU3k20.js',worker:'worker-25139c72.cjs',sessions:'view-TgFa9giT.js',tray:'tray-shared-KGROFU9c.js'},
  '0.1.90':{host:'threads-Dlrh8Hpi.js',worker:'worker-6a256e77.cjs',sessions:'sessions-DU11etEL.js',tray:'tray-shared-CQ9D3p5X.js'},
  '0.1.88':{host:'threads-Bo2fQV8p.js',worker:'worker-6ec7ec3a.cjs',sessions:'sessions-Cn-mVHdW.js',tray:'tray-shared-ebZwAc4e.js'},
  '0.1.86':{host:'threads-Bp4gCoG1.js',worker:'worker-3fe42de3.cjs',sessions:'sessions-Cq5g40_y.js',tray:'tray-shared-DZ4IsDQr.js'},
  '0.1.85':{host:'host-scope-Bs8dJd3n.js',worker:'worker-4a5f951d.cjs',sessions:'sessions-dx8_H8iC.js',tray:'tray-shared-D6atXfkk.js'},
  '0.1.84':{host:'host-scope-BcxogxhW.js',worker:'worker-2f51e255.cjs',sessions:'sessions-d7Nj9Ry2.js',tray:'tray-shared-DDTzn5ZZ.js'},
  '0.1.83':{host:'host-scope-BoYVNcUm.js',worker:'worker-56875a7b.cjs',sessions:'sessions-DFB139_t.js',tray:'tray-shared-DKjbBlz_.js'},
  '0.1.67':{host:'host-scope-BjlM_WnR.js',worker:'worker-6078abce.js',sessions:'sessions-LzqcCYRh.js',tray:'tray-shared-DtGWt9z7.js'},
  '0.1.68':{host:'host-scope-B6cRcX0K.js',worker:'worker-80791cb5.js',sessions:'sessions-Cq1kcpvM.js',tray:'tray-shared-BCcWyqOy.js'},
  '0.1.69':{host:'host-scope-CMQJznaY.js',worker:'worker-80791cb5.js',sessions:'sessions-DWPxhOVw.js',tray:'tray-shared-Bevq401k.js'},
  '0.1.70':{host:'host-scope-LUm-fvkm.js',worker:'worker-80791cb5.js',sessions:'sessions-Bm6NuBpp.js',tray:'tray-shared-DHnsuI8N.js'},
  '0.1.71':{host:'host-scope-Djt_Sdyg.js',worker:'worker-ff1ec704.js',sessions:'sessions-CKDKPH9W.js',tray:'tray-shared-BUUWVQEt.js'},
  '0.1.72':{host:'host-scope-DC8URUXX.js',worker:'worker-ff1ec704.js',sessions:'sessions-CBSU9xnn.js',tray:'tray-shared-CzxXkjGD.js'},
  '0.1.73':{host:'host-scope-CKCT09bV.js',worker:'worker-b1ce49d6.js',sessions:'sessions-DA-kpqhG.js',tray:'tray-shared-Byo5q_W_.js'},
  '0.1.74':{host:'host-scope-Cl7K0ZYe.js',worker:'worker-22e463f2.js',sessions:'sessions-DA-kpqhG.js',tray:'tray-shared-Byo5q_W_.js'},
  '0.1.75':{host:'host-scope-Dsp1GGFG.js',worker:'worker-22e463f2.js',sessions:'sessions-DPH3_CMF.js',tray:'tray-shared-qNfrec0x.js'},
  '0.1.76':{host:'host-scope-UkYaWHLz.js',worker:'worker-e35f4f5d.js',sessions:'sessions-CxbSN1Xr.js',tray:'tray-shared-BZyCblFz.js'},
  '0.1.77':{host:'host-scope-BJfJO7c7.js',worker:'worker-4e3ea419.js',sessions:'sessions-CiSQsCYR.js',tray:'tray-shared-nScSTHNU.js'},
  '0.1.78':{host:'host-scope-DEkQUkIb.js',worker:'worker-4e3ea419.js',sessions:'sessions-COse8eiF.js',tray:'tray-shared-Cr7K8umf.js'},
  '0.1.80':{host:'host-scope-DGePaSk1.js',worker:'worker-aa26a7bb.js',sessions:'sessions-FccenSYK.js',tray:'tray-shared-BOBcT5rI.js'},
  '0.1.82':{host:'host-scope-BEI0Yc99.js',worker:'worker-e9fa1ca4.js',sessions:'sessions-FNQfdZM1.js',tray:'tray-shared-C695hubX.js'},
  '0.1.81':{host:'host-scope-mCvts7dN.js',worker:'worker-ded57e15.js',sessions:'sessions-FccenSYK.js',tray:'tray-shared-BOBcT5rI.js'},
}
function sessionLayout(input) {
  const dir='out/renderer/assets'
  const names=Object.keys(input.entry(dir)?.files??{}).filter(n=>/^index-[\w-]+\.js$/.test(n))
  if(names.length!==1) return
  const ui=input.bytes(dir+'/'+names[0]).toString()
  const newer=ui.includes('function yge(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
    ui.includes('function j3(e){let t=Vy(),n=ph(),r=By(),') &&
    ui.includes('t=ku(),{hasAgent:n,key:r,agent:i,model:a}=yge()')
  const layouts=[['0.1.80','gge'],['0.1.78','Qbe'],['0.1.77','Zbe'],['0.1.76','Wye'],['0.1.75','Vye']]
    .filter(([,fn])=>ui.includes('{hasAgent:n,key:r,agent:i,model:a}='+fn+'()'))
  if(ui.includes('function mge(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
     ui.includes('function I3(e){let t=Hy(),n=fh(),r=Vy(),') &&
     ui.includes('t=Tu(),{hasAgent:n,key:r,agent:i,model:a}=mge()')) layouts.push(['0.1.82','mge'])
  if(ui.includes('function $ge(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
     ui.includes('function j3(e){let t=Ky(),n=Ch(),r=Gy(),') &&
     ui.includes('t=ku(),{hasAgent:n,key:r,agent:i,model:a}=$ge()')) layouts.push(['0.1.83','$ge'])
  if(newer) layouts.push(['0.1.81','yge'])
  if(ui.includes('function z_e(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
     ui.includes('function A3(e){let t=By(),n=Ch(),r=zy(),') &&
     ui.includes('t=Hu(),{hasAgent:n,key:r,agent:i,model:a}=z_e()')) layouts.push(['0.1.84','z_e'])
  if(ui.includes('function rye(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
     ui.includes('function b3(e){let t=Uy(),n=Ah(),r=Hy(),') &&
     ui.includes('t=Pu(),{hasAgent:n,key:r,agent:i,model:a}=rye()')) layouts.push(['0.1.85','rye'])
  if(ui.includes('function Ebe(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
     ui.includes('function r3(e){let t=ub(),n=rg(),r=lb(),') &&
     ui.includes('t=Td(),{hasAgent:n,key:r,agent:i,model:a}=Ebe()')) layouts.push(['0.1.86','Ebe'])
  if(ui.includes('function Dve(){let e=H(e=>e.main),t=H(e=>e.projectPath)') &&
     ui.includes('function Eve(e){let t=$x(),n=fu(),r=Qx(),') &&
     ui.includes('i=bs(),{hasAgent:a,key:o,agent:s,model:c}=Dve()')) layouts.push(['0.1.88','Dve'])
  if(ui.includes('function vve(){let e=U(e=>e.main),t=U(e=>e.projectPath)') &&
     ui.includes('function _ve(e){let t=k5(),n=_u(),r=C5(),') &&
     ui.includes('i=Sc(),{hasAgent:a,key:o,agent:s,model:c}=vve()')) layouts.push(['0.1.90','vve'])
  if(ui.includes('function Oye(){let e=W(e=>e.main),t=W(e=>e.projectPath)') &&
     ui.includes('function Eye(e){let t=ux(),n=Zd(),r=ix(),') &&
     ui.includes('i=Al(),{hasAgent:a,key:o,agent:s,model:c,provider:l}=Oye()')) layouts.push(['0.1.91','Oye'])
  if(ui.includes('function $I(){let e=V(e=>e.main),t=V(e=>e.projectPath)') &&
     ui.includes('function ZI(e){let t=L5(),n=cf(),r=j5(),') &&
     ui.includes('i=jl(),{hasAgent:a,key:o,agent:s,model:c,provider:l}=$I()')) layouts.push(['0.1.98','$I'])
  if(ui.includes('function mL(){let e=V(e=>e.main),t=V(e=>e.projectPath)') &&
     ui.includes('function fL(e){let t=Z4(),n=vi(),r=G4(),') &&
     ui.includes('i=ld(),{hasAgent:a,key:o,agent:s,model:c,provider:l}=mL()')) layouts.push(['0.1.108','mL'])
  if(layouts.length===1) return layouts[0][0]
}

export const priceWorkerName=/^worker-[\w-]+\.c?js$/
function priceWorker(input) {
  const dir='out/main/chunks'
  const names=Object.keys(input.entry(dir)?.files??{}).filter(name=>
    priceWorkerName.test(name) && input.bytes(dir+'/'+name).includes('var prices_default ='))
  if(names.length!==1) throw new LayoutError('无法唯一识别用量价格表。')
  return names[0]
}

export function trialAssets(input,withSessions=true) {
  const renderer='out/renderer/assets/'
  const read=name=>input.bytes(renderer+name).toString()
  function unique(dir,pattern) {
    const hits=Object.keys(input.entry(dir.slice(0,-1))?.files??{}).filter(n=>pattern.test(n))
    if(hits.length!==1) throw new LayoutError('无法唯一识别用量资源。')
    return hits[0]
  }
  const hostHits=Object.keys(input.entry(renderer.slice(0,-1))?.files??{})
    .filter(n=>/^(?:host-scope|threads|usage)-[\w-]+\.js$/.test(n) && read(n).includes('usage.summary'))
  if(hostHits.length!==1) throw new LayoutError('无法唯一识别用量资源。')
  const host=hostHits[0]
  const code=read(host)
  const v108=code.includes('Vc as s,dr as c,ii as l,si as u,wi as d,wr as f}from"./opens-on-press-')
  const v98=code.includes('Z as on,bi as sn,ju as cn}from"./sessions-')
  const v91=code.includes('nl as dt,rl as ft,vl as pt}from"./view-')
  const sessions=unique(renderer,v108?/^opens-on-press-[\w-]+\.js$/:v91?/^view-[\w-]+\.js$/:/^sessions-[\w-]+\.js$/)
  const tray=unique(renderer,/^tray-shared-[\w-]+\.js$/)
  const worker=priceWorker(input)
  function binding(name,key) {
    const text=read(name)
    const exports=syntax(text,true).body.filter(n=>n.type==='ExportNamedDeclaration' && !n.source)
      .flatMap(n=>n.specifiers).filter(n=>n.exported.name===key)
    if(exports.length!==1) throw new LayoutError('会话模块接口已变化。')
    return [text,exports[0].local.name]
  }
  const v90=code.includes('function _m(){return on(T(E.getState()),L.getState().hostFilter)}')
  const v88=code.includes('function cm(){return an(E(D.getState()),L.getState().hostFilter)}')
  const v86=code.includes('function L(){return r(n(i.getState()),I.getState().hostFilter)}')
  const v85=code.includes('function jn(){return s(o(a.getState()),V.getState().hostFilter)}')
  const v84=code.includes('function jn(){return S(x(b.getState()),V.getState().hostFilter)}')
  const v83=code.includes('function On(){return S(x(b.getState()),H.getState().hostFilter)}')
  if([v108,v98,v91,v90,v88,v86,v85,v84,v83].filter(Boolean).length>1) throw new LayoutError('无法唯一确认用量刷新接口。')
  if(v108) {
    checkBatchLayout(code,sessions,tray,binding)
    return {host,sessions,tray,worker,layout:'0.1.108'}
  }
  if(v98 || v91 || v90 || v88 || v86 || v85 || v84 || v83) {
    const [store,id]=binding(sessions,v98?'Z':v91?'Va':'Q'), [shared,hostOf]=binding(tray,v98?'vr':v91||v90?'wr':v88?'Sr':v86?'yr':'_r')
    const [,request]=binding(tray,v98?'Jn':v91||v90?'Qn':v88?'Xn':v86?'qn':'Kn')
    // The chart and navigation have separate host selectors. Check the
    // chart's refresh cycle here, leaving the daily meter independent.
    const anchors=v98?[
      'function _0(){return gn(O(D.getState()),B.getState().hostFilter)}',
      'function V(e){return e===null||O(D.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function t2(){fv?pv=!0:fv=iy().finally(',
      'async function iy(){let e=++uv,t=mv,n=_0(),r=nv(n),i=n.filter(V);',
      'function oy(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function __(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function ry(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function sy(e){let t=mv,n=dv,{page:r}=B.getState();if(!lv||!V(e))return;',
      'function ty(e){if(lv=e,!e)return;let t=Date.now(),n=_0(),r=nv(n),i=n.filter(V),',
      'Z as on,bi as sn,ju as cn}from"./'+sessions+'"',
      'Jn as C,','C as D,_ as gn,m as O,u as _n}',
    ]:v91?[
      'function L(){return ln(T(w.getState()),I.getState().hostFilter)}',
      'function R(e){return e===null||T(w.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function r_(){mh?hh=!0:mh=og().finally(',
      'async function og(){let e=++fh,t=gh,n=L(),r=ih(n),i=n.filter(R);',
      'function cg(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function lp(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function ag(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function lg(e){let t=gh,n=ph,{page:r}=I.getState();if(!dh||!R(e))return;',
      'function rg(e){if(dh=e,!e)return;let t=Date.now(),n=L(),r=ih(n),i=n.filter(R),',
      'nl as dt,rl as ft,vl as pt}from"./'+sessions+'"',
      'Qn as b,','S as w,_ as ln,m as T,u as un}',
    ]:v90?[
      'function _m(){return on(T(E.getState()),L.getState().hostFilter)}',
      'function R(e){return e===null||T(E.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function e_(){fh?ph=!0:fh=rg().finally(',
      'async function rg(){let e=++uh,t=mh,n=_m(),r=nh(n),i=n.filter(R);',
      'function ag(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function op(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function ng(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function og(e){let t=mh,n=dh,{page:r}=L.getState();if(!lh||!R(e))return;',
      'function eg(e){if(lh=e,!e)return;let t=Date.now(),n=_m(),r=nh(n),i=n.filter(R),',
      'Bt as pt,Vt as mt,zt as ht}from"./'+sessions+'"',
      'Qn as x,','_ as on,m as T,u as sn,w as E}',
    ]:v88?[
      'function cm(){return an(E(D.getState()),L.getState().hostFilter)}',
      'function R(e){return e===null||E(D.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function lg(){rh?ih=!0:rh=fh().finally(',
      'async function fh(){let e=++th,t=ah,n=cm(),r=dm(n),i=n.filter(R);',
      'function mh(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function hf(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function dh(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function hh(e){let t=ah,n=nh,{page:r}=L.getState();if(!eh||!R(e))return;',
      'function lh(e){if(eh=e,!e)return;let t=Date.now(),n=cm(),r=dm(n),i=n.filter(R),',
      'dt,Mt as ft,jt as pt}from"./'+sessions+'"',
      'Xn as x,',
      'yr as T}',
    ]:v86?[
      'function L(){return r(n(i.getState()),I.getState().hostFilter)}',
      'function R(e){return e===null||n(i.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function Ma(){ca?la=!0:ca=_a().finally(',
      'async function _a(){let e=++oa,t=ua,n=L(),r=Qi(n),i=n.filter(R);',
      'function ya(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function F(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function ga(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function ba(e){let t=ua,n=sa,{page:r}=I.getState();if(!aa||!R(e))return;',
      'function ma(e){if(aa=e,!e)return;let t=Date.now(),n=L(),r=Qi(n),i=n.filter(R),',
      'Q as ae,',
      'U as se,',
      'qn as w,',
      '}from"./'+tray+'"',
    ]:v85?[
      'function jn(){return s(o(a.getState()),V.getState().hostFilter)}',
      'function H(e){return e===null||o(a.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function q(){Ln?Rn=!0:Ln=Wn().finally(',
      'async function Wn(){let e=++W,t=G,n=jn(),r=Pn(n),i=n.filter(H);',
      'function Kn(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function B(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function Un(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function qn(e){let t=G,n=In,{page:r}=V.getState();if(!U||!H(e))return;',
      'function Vn(e){if(U=e,!e)return;let t=Date.now(),n=jn(),r=Pn(n),i=n.filter(H),',
      'Kn as A,L as ne,',
      '}from"./'+tray+'"',
    ]:v84?[
      'function jn(){return S(x(b.getState()),V.getState().hostFilter)}',
      'function H(e){return e===null||x(b.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function q(){Ln?Rn=!0:Ln=Wn().finally(',
      'async function Wn(){let e=++W,t=G,n=jn(),r=Pn(n),i=n.filter(H);',
      'function Kn(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function B(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function Un(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function qn(e){let t=G,n=In,{page:r}=V.getState();if(!U||!H(e))return;',
      'function Vn(e){if(U=e,!e)return;let t=Date.now(),n=jn(),r=Pn(n),i=n.filter(H),',
      'Kn as A,L as ne,',
      '}from"./'+tray+'"',
    ]:[
      'function On(){return S(x(b.getState()),H.getState().hostFilter)}',
      'function U(e){return e===null||x(b.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function J(){Pn?Fn=!0:Pn=Vn().finally(',
      'async function Vn(){let e=++G,t=K,n=On(),r=jn(n),i=n.filter(U);',
      'function Un(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
      'function V(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function Bn(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function Wn(e){let t=K,n=Nn,{page:r}=H.getState();',
      'function Rn(e){if(W=e,!e)return;let t=Date.now(),n=On(),r=jn(n),i=n.filter(U),',
      'Kn as A,L as ne,',
      '}from"./'+tray+'"',
    ]
    if(id!==(v98?'Q':v91?'H':v90?'X':'Y') || (v98 && (hostOf!=='w'||request!=='lf')) || (v91 && (hostOf!=='b'||request!=='su')) || (v90 && (hostOf!=='C' || request!=='iu')) || (v88 && (hostOf!=='x' || request!=='au')) || (v86 && request!=='wr') || (v85 && request!=='Sr') || (v84 && request!=='xr') ||
       store.split(v98?'var Q=n()((e,t)=>{let n=()=>{if(_G.size===0)return;':v91?'var H=i()((e,t)=>{let n=()=>{if(vT.size===0)return;':v90?'var X=t()((e,t)=>{let n=()=>{if(om.size===0)return;':v88?'var Y=t()((e,t)=>{let n=()=>{if(ef.size===0)return;':
         v86?'var Y=me()((e,t)=>{let n=()=>{if(vn.size===0)return;':
         v85?'var Y=ue()((e,t)=>{let n=()=>{if(Zt.size===0)return;':
         'var Y='+(v84?'I':'F')+'()((e,t)=>{let n=()=>{if(Ut.size===0)return;').length!==2 ||
       store.split('return{byId:{},regeneratingTitles:{},loaded:!1,error:null,setAll(e,t=null,r){').length!==2 ||
       shared.split(v98?'function w(e){return e.startsWith(ol)?sl.exec(e)?.[1]??null:null}':v91?'function b(e){return e.startsWith(as)?os.exec(e)?.[1]??null:null}':v90?'function C(e){return e.startsWith(es)?ts.exec(e)?.[1]??null:null}':v88?'function '+hostOf+'(e){return e.startsWith(ns)?rs.exec(e)?.[1]??null:null}':
         'function '+hostOf+'(e){return e.startsWith('+(v86?'yn':v85?'gn':'_n')+')?'+(v86?'bn':v85?'_n':'vn')+'.exec(e)?.[1]??null:null}').length!==2 ||
       shared.split('function '+request+'(e,t,n){let r=typeof n==`object`&&n&&typeof n.sessionId==`string`?n.sessionId:void 0;return e===null?window.kettu.agents.request(t,n)').length!==2 ||
       !anchors.every(s=>code.split(s).length===2))
      throw new LayoutError('用量刷新或电脑归属接口已变化。')
    return {host,sessions,tray,worker,layout:v98?'0.1.98':v91?'0.1.91':v90?'0.1.90':v88?'0.1.88':v86?'0.1.86':v85?'0.1.85':v84?'0.1.84':'0.1.83'}
  }
  if(code.includes('function En(){return S(x(b.getState()),H.getState().hostFilter)}')) {
    const [store,id]=binding(sessions,'Q'), [shared,fn]=binding(tray,'_r')
    const checks=[
      'function En(){return S(x(b.getState()),H.getState().hostFilter)}',
      'function U(e){return e===null||x(b.getState()).find(t=>t.id===e)?.connection.state===`online`}',
      'function J(){Mn?Nn=!0:Mn=zn().finally(',
      'function Vn(e,t,n,r,i,a){return{dayStarts:n,',
      'async function zn(){let e=++G,t=K,n=En(),r=kn(n),i=n.filter(U);',
      'function V(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
      'async function Rn(e,t){let n=await Promise.allSettled(e.map(t))',
      'async function Hn(e){let t=K,n=jn,{page:r}=H.getState();',
      'Kn as A,L as ne,',
    ]
    if(id!=='Y' || store.split('var Y=le()((e,t)=>{let n=()=>{if(Rt.size===0)return;').length!==2 ||
       store.split('return{byId:{},regeneratingTitles:{},loaded:!1,error:null,setAll(e,t=null,r){').length!==2 ||
       shared.split('function '+fn+'(e){return e.startsWith(gn)?_n.exec(e)?.[1]??null:null}').length!==2 ||
       !checks.every(s=>code.split(s).length===2))
      throw new LayoutError('用量刷新或电脑归属接口已变化。')
    return {host,sessions,tray,worker,layout:withSessions && sessionLayout(input)==='0.1.81'?'0.1.81':'0.1.80'}
  }
  const newer=code.includes('function V(){return h(m(p.getState()),B.getState().hostFilter)}')
  const v70=code.includes('function B(){return h(m(p.getState()),z.getState().hostFilter)}')
  const v71=code.includes('function V(){return _(g(h.getState()),B.getState().hostFilter)}')
  const v75=code.includes('function xn(){return x(b(y.getState()),W.getState().hostFilter)}')
  const v73=v75||code.includes('function bn(){return x(b(y.getState()),W.getState().hostFilter)}')
  const recent=v70||v71||v73
  const [store,id]=binding(sessions,recent?'Q':'X')
  // Both layouts use the same usage.total call. Only the session store
  // distinguishes them before we select the matching tray and meter.
  const store77='var Y=ce()((e,t)=>{let n=()=>{if(Lt.size===0)return;'
  const store78='var Y=le()((e,t)=>{let n=()=>{if(Rt.size===0)return;'
  const v77=v75 && id==='Y' && store.includes(store77)
  const v78=v75 && id==='Y' && store.includes(store78)
  const batched=v77||v78
  const total='async function Kn(e,t){try{let n=await k(e,`usage.total`,{from:t,to:A(t,1)})'
  if((v77 && v78) || (v75 && code.includes(total)!==batched))
    throw new LayoutError('无法唯一确认会话缓存与用量请求接口。')
  const [shared,fn]=binding(tray,batched?'gr':v73?'mr':recent?'ar':newer?'or':'rr')
  const checks=v75?[
    'function xn(){return x(b(y.getState()),W.getState().hostFilter)}',
    'function X(){Dn?On=!0:Dn=Pn().finally(',
    'function In(e,t,n,r,i,a){return{dayStarts:n,',
    'async function Pn(){let e=++q,t=J,n=xn(),r=wn(n),i=n.filter(G);',
    'function U(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
    'async function Nn(e,t){let n=await Promise.allSettled(e.map(t))',
    'async function Ln(e){let t=J,n=En,{page:r}=W.getState();',
    ...(batched?['K as O,Kn as k,L as A,',total]:['Wn as M,']),
    ...(v78?['xn as M,']:[]),
  ]:v73?[
    'function bn(){return x(b(y.getState()),W.getState().hostFilter)}',
    'function X(){En?Dn=!0:En=Nn().finally(',
    'function Fn(e,t,n,r,i,a){return{dayStarts:n,',
    'async function Nn(){let e=++q,t=J,n=bn(),r=Cn(n),i=n.filter(G);',
    'function U(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
    'async function Mn(e,t){let n=await Promise.allSettled(e.map(t))',
    'async function In(e){let t=J,n=Tn,{page:r}=W.getState();',
  ]:v71?[
    'function V(){return _(g(h.getState()),B.getState().hostFilter)}',
    'function Y(){G?wn=!0:G=kn().finally(', 'function jn(e,t,n,r,i,a){return{dayStarts:n,',
    'function kn(){let e=++W,t=K,n=V(),r=xn(n),i=n.filter(H);',
    'function z(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
    'function On(e,t){let n=await Promise.allSettled(e.map(t))',
    'zn as O}from"./'+tray+'"',
  ]:v70?[
    'function B(){return h(m(p.getState()),z.getState().hostFilter)}',
    'function Y(){G?xn=!0:G=En().finally(', 'function On(e,t,n,r,i,a){return{dayStarts:n,',
    'function En(){let e=++W,t=K,n=B(),r=yn(n),i=n.filter(V);',
    'function R(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
  ]:newer?[
    'function V(){return h(m(p.getState()),B.getState().hostFilter)}',
    'function Y(){G?xn=!0:G=En().finally(', 'function On(e,t,n,r,i,a){return{dayStarts:n,',
    'function En(){let e=++W,t=K,n=V(),r=vn(n),i=n.filter(H);',
    'function z(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
  ]:[
    'function V(){return h(m(p.getState()),z.getState().hostFilter)}',
    'function Y(){G?vn=!0:G=Cn().finally(', 'function Tn(e,t,n,r,i,a){return{dayStarts:n,',
    'function Cn(){let e=++W,t=K,n=V(),r=hn(n),i=n.filter(H);',
  ]
  const hostBody=v78?'e.startsWith(pn)?mn.exec(e)?.[1]':v77?'e.startsWith(dn)?fn.exec(e)?.[1]'
    :v73?'e.startsWith(on)?sn.exec(e)?.[1]':v71?'e.startsWith(rn)?an.exec(e)?.[1]':v70?'e.startsWith(en)?tn.exec(e)?.[1]':'e.startsWith($t)?en.exec(e)?.[1]'
  const hosts=v73?'b(y.getState())':v71?'g(h.getState())':'m(p.getState())'
  const v76=v75 && id==='Y' && store.includes('var Y=L()((e,t)=>({byId:{},regeneratingTitles:')
  const storeAnchor=v78?store78:v77?store77
    : v76?'Y=L()((e,t)=>({byId:{},regeneratingTitles:'
    : recent && (v71||v73) && store.includes(id+'=te()((e,t)=>({byId:{},regeneratingTitles:')
    ? id+'=te()((e,t)=>({byId:{},regeneratingTitles:'
    : id+'='+(recent?'b':'x')+'()((e,t)=>({byId:{},regeneratingTitles:'
  if(v77 && (store.split('return{byId:{},regeneratingTitles:{},loaded:!1,error:null,setAll(e,t=null,r){').length!==2 ||
      binding(tray,'Kn')[1]!=='hr' || !shared.includes('function hr(e,t,n){return e===null?window.kettu.agents.request(t,n)')))
    throw new LayoutError('会话缓存或用量请求接口已变化。')
  if(store.split(storeAnchor).length!==2 ||
    (v78 && (binding(tray,'Kn')[1]!=='_r' || store.split('return{byId:{},regeneratingTitles:{},loaded:!1,error:null,setAll(').length!==2)) ||
    !shared.includes('function '+fn+'(e){return '+hostBody+'??null:null}') ||
    ![...checks,'function '+(v73?'G':v70?'V':'H')+'(e){return e===null||'+hosts+'.find(t=>t.id===e)?.connection.state===`online`}'].every(s=>code.split(s).length===2))
    throw new LayoutError('用量刷新或电脑归属接口已变化。')
  return {host,sessions,tray,worker,layout:v78?'0.1.78':v77?'0.1.77':v76?'0.1.76':v75?'0.1.75':v73?'0.1.73':v71?(storeAnchor.includes('=te()')?'0.1.72':'0.1.71'):v70?'0.1.70':newer?'0.1.69':'0.1.68'}
}

function sessionMeter77(ui) {
  // The memoized tray now reads the limits itself. Forward the selected
  // provider through both components and invalidate the memo on changes.
  const provider='fn=k?k.provider??null:He,'
  ui=replace(ui,provider,provider+'magpieRoute=fn,')
  ui=replace(ui,'limitAgentAccount:re,activeRunning:$e','limitAgentAccount:re,magpieRoute,activeRunning:$e')
  ui=replace(ui,'e.config,B.account,re,$e,Ze,Ye','e.config,B.account,re,magpieRoute,$e,Ze,Ye')
  ui=replace(ui,'folder:n,isBotMain:r,swarmWorker:i,agentWorktree:a,shownError:o,agentId:s,limitAgentId:c,',
    'folder:n,isBotMain:r,swarmWorker:i,agentWorktree:a,shownError:o,agentId:s,limitAgentId:c,magpieRoute,')
  ui=replace(ui,'(She,{sessionId:e,agentId:s,limitAgentId:c,','(She,{sessionId:e,agentId:s,limitAgentId:c,magpieRoute,')
  ui=replace(ui,'limitAgentAccount:s,activeRunning:c','limitAgentAccount:s,magpieRoute,activeRunning:c')
  const limits='y=sB(i,n),b=(0,Q.useMemo)(()=>z(y??[],h),[y,h]),'
  ui=replace(ui,limits,limits+'magpieAgent=dh(state=>n?hh(state,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=bu(),')
  return replace(ui,'limits:y??[],holding:b,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent??{account:s},y,b,magpieRows,magpieNow,h,z,magpieRoute),model:g,subagent:_')
}

// 0.1.78 moved the meter into a memoized child. Pass the selected provider
// through both tray components and keep the native limit selector intact.
function trayMeter78(ui) {
  for(const anchor of [
    'fn=k?k.provider??null:Ve,pn=cy(',
    'ae=Qm(e=>ie?nh(e,A).byId[ie]?.account??null:null)',
    'Ve=z0({optimistic:ke,pendingProvider:e.pendingProvider,localSwitch:De,sessionProvider:e.provider})',
  ]) if(ui.split(anchor).length!==2) throw new LayoutError('无法确认会话的账号与供应商。')
  ui=replace(ui,'limitAgentAccount:ae,activeRunning:Ze','limitAgentAccount:ae,magpieProvider:fn,activeRunning:Ze')
  ui=replace(ui,'e.config,z.account,ae,Ze,Ye,qe,','e.config,z.account,ae,fn,Ze,Ye,qe,')
  const props='agentId:s,limitAgentId:c,agentName:l,hostId:u,config:d,agentAccount:f,limitAgentAccount:p,'
  for(const prefix of ['agentWorktree:a,shownError:o,','(0,$.jsx)(Che,{sessionId:e,'])
    ui=replace(ui,prefix+props,prefix+props+'magpieProvider,')
  ui=replace(ui,'agentAccount:o,limitAgentAccount:s,','agentAccount:o,limitAgentAccount:s,magpieProvider,')
  const holding='y=uB(i,n),b=(0,Q.useMemo)(()=>x(y??[],h),[y,h]),'
  ui=replace(ui,holding,holding+'magpieAgent=Qm(e=>n?nh(e,i).byId[n]:null),magpieRows=useMagpieRows(Q,i===null),magpieNow=wu(),')
  return replace(ui,'limits:y??[],holding:b,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent,y,b,magpieRows,magpieNow,h,x,magpieProvider),model:g,subagent:_')
}

function sessionMeter80(ui,v81,v82) {
  // The memoized tray now renders the meter in a separate child. Forward
  // the resolved provider with the model, including pending switches.
  const provider='pn=O?O.provider??null:Ue,'
  const account=v82?'ie=ph(e=>R?_h(e,k).byId[R]?.account??null:null),ae=Lk(k,R),':v81?'ie=mh(e=>R?vh(e,k).byId[R]?.account??null:null),ae=Nk(k,R),'
    :'re=lh(e=>z?ph(e,k).byId[z]?.account??null:null),ie=Nk(k,z),'
  if(ui.split(provider).length!==2 || ui.split(account).length!==2 ||
     !ui.includes('function '+(v82?'j3':'E3')+'(e,t,n){return e?!!e.provider:'+(v82?'B0':v81?'F0':'P0')+'({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}'))
    throw new LayoutError('无法确认会话额度的账号或供应商。')
  if(v81 && !ui.includes('Ue='+(v82?'B0':'F0')+'({optimistic:Oe,pendingProvider:e.pendingProvider,localSwitch:Ee,sessionProvider:e.provider})'))
    throw new LayoutError('无法确认会话供应商切换。')
  const limit=v81?'limitAgentAccount:ie':'limitAgentAccount:re'
  const deps=v81?'e.config,re.account,ie':'e.config,ne.account,re'
  const running=v82?'Qe':'$e'
  const flags=v82?',Qe,Xe,Ye':',$e,Ze,Ye'
  ui=forwardTrayProvider(ui,limit,deps,running,flags)
  const limits=v82?'y=Lk(i,n),x=(0,Q.useMemo)(()=>b(y??[],h),[y,h]),':'y=Nk(i,n),b=(0,Q.useMemo)(()=>x(y??[],h),[y,h]),'
  const agent=v82?'ph(e=>n?_h(e,i).byId[n]:void 0)':v81?'mh(e=>n?vh(e,i).byId[n]:void 0)':'lh(e=>n?ph(e,i).byId[n]:void 0)'
  ui=replace(ui,limits,limits+'magpieAgent='+agent+',magpieRows=useMagpieRows(Q,i===null),magpieNow='+(v82?'Tu':v81?'ku':'Cu')+'(),')
  if(v82) return replace(ui,'limits:y??[],holding:x,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent,y,x,magpieRows,magpieNow,h,b,magpieProvider),model:g,subagent:_')
  return replace(ui,'limits:y??[],holding:b,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent,y,b,magpieRows,magpieNow,h,x,magpieProvider),model:g,subagent:_')
}

function forwardTrayProvider(ui,limit,deps,running,flags,route='pn') {
  ui=replace(ui,limit+',activeRunning:'+running,limit+',magpieProvider:'+route+',activeRunning:'+running)
  ui=replace(ui,deps+flags,deps+','+route+flags)
  const tray='limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,model:S,subagent:C'
  for(const end of ['}){let{t:w}=J(`session`)','})]})}'])
    ui=replace(ui,tray+end,'magpieProvider,'+tray+end)
  return replace(ui,'limitAgentAccount:s,activeRunning:c','limitAgentAccount:s,magpieProvider,activeRunning:c')
}

function sessionMeter83(ui) {
  // Keep the pending switch, displayed agent and per-model limits together.
  const anchors=[
    'Ue=F0({optimistic:ke,pendingProvider:e.pendingProvider,localSwitch:Ee,sessionProvider:e.provider})',
    'fn=O?.agentId??(r?null:e.agentId),pn=O?O.provider??null:Ue,',
    'B=O?.agentId??(r?null:e.agentId),ne=wh(e=>B?Ih(e,k).byId[B]?.account??null:null),re=JO(k,B),',
    'function E3(e,t,n){return e?!!e.provider:F0({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}',
    'summary:l,threadSession:u,pendingSwitch:d}),[e,t,n,f,a,s?.agentId,l,u,d]',
    'function j3(e){let t=Ky(),n=Ch(),r=Gy(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认会话额度的账号、供应商或电脑范围。')
  ui=forwardTrayProvider(ui,'limitAgentAccount:ne','e.config,z.account,ne','Qe',',Qe,Xe,H')
  const limits='b=JO(i,n),x=(0,Q.useMemo)(()=>y(b??[],h),[b,h]),'
  ui=replace(ui,limits,limits+'magpieAgent=wh(e=>n?Ih(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=ku(),')
  return replace(ui,'limits:b??[],holding:x,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent??{account:s},b,x,magpieRows,magpieNow,h,y,magpieProvider),model:g,subagent:_')
}

function sessionMeter84(ui) {
  // mn includes the session provider when a same-agent switch omits it.
  const anchors=[
    'He=D0({optimistic:De,pendingProvider:e.pendingProvider,localSwitch:Te,sessionProvider:e.provider})',
    'fn=O?.agentId??(r?null:e.agentId),pn=O?O.provider===void 0?O.agentId===e.agentId&&!r?He:null:O.provider:null,mn=O?pn:He,',
    'R=O?.agentId??(r?null:e.agentId),ie=wh(e=>R?Fh(e,k).byId[R]?.account??null:null),z=Ak(k,R),',
    'function T3(e,t,n){return e?!!e.provider:D0({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}',
    'summary:l,threadSession:u,pendingSwitch:d}),[e,t,n,f,a,s?.agentId,l,u,d]',
    'let t=Fh(e,p.agent.hostId).byId[p.agent.agentId]',
    'function A3(e){let t=By(),n=Ch(),r=zy(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认会话额度的账号、供应商或电脑范围。')
  ui=forwardTrayProvider(ui,'limitAgentAccount:ie','e.config,re.account,ie','Qe',',Qe,Xe,Je','mn')
  const limits='b=Ak(i,n),x=(0,Q.useMemo)(()=>v(b??[],h),[b,h]),'
  ui=replace(ui,limits,limits+'magpieAgent=wh(e=>n?Fh(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=Hu(),')
  return replace(ui,'limits:b??[],holding:x,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent??{account:s},b,x,magpieRows,magpieNow,h,v,magpieProvider),model:g,subagent:_')
}

function sessionMeter85(ui) {
  const anchors=[
    'He=_0({optimistic:Oe,pendingProvider:e.pendingProvider,localSwitch:Ee,sessionProvider:e.provider})',
    'fn=O?.agentId??(n?null:e.agentId),mn=O?O.provider===void 0?O.agentId===e.agentId&&!n?He:null:O.provider:null,hn=O?mn:He,',
    'B=O?.agentId??(n?null:e.agentId),ne=jh(e=>B?Hh(e,k).byId[B]?.account??null:null),re=ek(k,B),',
    'function h3(e,t,n){return e?!!e.provider:_0({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}',
    'summary:l,threadSession:u,pendingSwitch:d}),[e,t,n,f,a,s?.agentId,l,u,d]',
    'let t=Hh(e,p.agent.hostId).byId[p.agent.agentId]',
    'function b3(e){let t=Uy(),n=Ah(),r=Hy(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认 0.1.85 会话额度的账号、供应商或电脑范围。')
  ui=forwardTrayProvider(ui,'limitAgentAccount:ne','e.config,z.account,ne','$e',',$e,Ze,Je','hn')
  const limits='y=ek(i,n),b=(0,Q.useMemo)(()=>ae(y??[],h),[y,h]),'
  ui=replace(ui,limits,limits+'magpieAgent=jh(e=>n?Hh(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=Pu(),')
  return replace(ui,'limits:y??[],holding:b,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent??{account:s},y,b,magpieRows,magpieNow,h,ae,magpieProvider),model:g,subagent:_')
}

function sessionMeter86(ui) {
  const anchors=[
    'Re=J1({optimistic:Ce,pendingProvider:e.pendingProvider,localSwitch:xe,sessionProvider:e.provider})',
    'fn=D?.agentId??(n?null:e.agentId),pn=D?D.provider===void 0?D.agentId===e.agentId&&!n?Re:null:D.provider:null,mn=D?pn:Re,',
    'ee=D?.agentId??(n?null:e.agentId),te=ag(e=>ee?Cg(e,O).byId[ee]?.account??null:null),B=bk(O,ee),',
    'function J4(e,t,n){return e?!!e.provider:J1({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}',
    'summary:l,threadSession:u,pendingSwitch:d}),[e,t,n,f,a,s?.agentId,l,u,d]',
    'let t=Cg(e,p.agent.hostId).byId[p.agent.agentId]',
    'function r3(e){let t=ub(),n=rg(),r=lb(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认 0.1.86 会话额度的账号、供应商或电脑范围。')
  ui=forwardTrayProvider(ui,'limitAgentAccount:te','e.config,z.account,te','Je',',Je,Ke,We','mn')
  const limits='y=bk(i,n),b=(0,Q.useMemo)(()=>Rt(y??[],h),[y,h]),'
  ui=replace(ui,limits,limits+'magpieAgent=ag(e=>n?Cg(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=Td(),')
  return replace(ui,'limits:y??[],holding:b,account:s,model:g,subagent:_',
    '...magpieMeter(magpieAgent??{account:s},y,b,magpieRows,magpieNow,h,Rt,magpieProvider),model:g,subagent:_')
}

// 0.1.91 resolves the provider in Kettu for both surfaces. Read the
// selected provider ID at the meter, without changing the composer state.
function sessionMeter91(ui) {
  const anchors=[
    'z=k?.agentId??(n?null:e.agentId),ie=Bd(e=>z?of(e,A).byId[z]?.account??null:null),ae=H6(A,z)',
    'Rn=An?.providerId??null,zn=Q.useMemo(()=>An?tv(void 0,An.model):void 0,[An])',
    'limitModel:Ln,activeProviderId:Rn,providerLimitModel:zn,model:v?x:Qr',
    'return{...p,customProvider:C,provider:S,key:w,model:T}',
    'function Eye(e){let t=ux(),n=Zd(),r=ix(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认 0.1.91 会话额度的账号、供应商或电脑范围。')
  const meter='T=Q.useMemo(()=>uv(C??[],w),[C,w]),E=g?S?{kind:`external`,label:S.sourceTitle,email:null,...S.tier?{tier:S.tier}:{}}:null:s,'
  ui=replace(ui,meter,meter+'magpieAgent=Bd(e=>n?of(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=Al(),magpieRes=magpieMeter(magpieAgent??{account:E},C,T,magpieRows,magpieNow,w,uv,g?{providerId:g}:null),')
  return replace(ui,'limits:C??[],holding:T,account:E,model:v,subagent:y',
    'limits:magpieRes.limits,holding:magpieRes.holding,account:magpieRes.holding===T?E:magpieRes.account,model:v,subagent:y')
}

function sessionMeter90(ui) {
  const anchors=[
    'nt=AU({optimistic:Ve,pendingProvider:e.pendingProvider,localSwitch:Le,sessionProvider:e.provider})',
    'On=k?.agentId??(n?null:e.agentId),kn=k?k.provider===void 0?k.agentId===e.agentId&&!n?nt:null:k.provider:null,An=k?kn:nt,',
    'oe=k?.agentId??(n?null:e.agentId),se=cu(e=>oe?bu(e,A).byId[oe]?.account??null:null),ce=Gb(A,oe),',
    'function jK(e,t,n){return e?!!e.provider:AU({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}',
    'summary:l,threadSession:d,pendingSwitch:f}),[e,t,n,m,a,s?.agentId,l,d,f]',
    'let t=bu(e,h.agent.hostId).byId[h.agent.agentId]',
    'function _ve(e){let t=k5(),n=_u(),r=C5(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认 0.1.90 会话额度的账号、供应商或电脑范围。')
  ui=replace(ui,'limitAgentAccount:se,activeRunning:ht','limitAgentAccount:se,magpieProvider:An,activeRunning:ht')
  ui=replace(ui,'e.config,ie.account,se,ht,pt,ut,v','e.config,ie.account,se,An,ht,pt,ut,v')
  ui=replace(ui,'limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T}){let{t:E}=X(`session`)',
    'magpieProvider,limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T}){let{t:E}=X(`session`)')
  ui=replace(ui,'limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T})]})})',
    'magpieProvider,limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T})]})})')
  ui=replace(ui,'limitAgentAccount:s,activeRunning:c','magpieProvider,limitAgentAccount:s,activeRunning:c')
  const meter='T=Q.useMemo(()=>Ip(C??[],w),[C,w]),E=g?S?{kind:`external`,label:S.sourceTitle,email:null}:null:s,'
  ui=replace(ui,meter,meter+'magpieAgent=cu(e=>n?bu(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=Sc(),magpieRes=magpieMeter(magpieAgent??{account:E},C,T,magpieRows,magpieNow,w,Ip,magpieProvider),')
  return replace(ui,'limits:C??[],holding:T,account:E,model:v,subagent:y',
    'limits:magpieRes.limits,holding:magpieRes.holding,account:magpieRes.limits===(C??[])&&magpieRes.holding===T?E:magpieRes.account,model:v,subagent:y')
}

function sessionMeter88(ui) {
  const anchors=[
    'Ke=HU({optimistic:Oe,pendingProvider:e.pendingProvider,localSwitch:Te,sessionProvider:e.provider})',
    'yn=D?.agentId??(n?null:e.agentId),bn=D?D.provider===void 0?D.agentId===e.agentId&&!n?Ke:null:D.provider:null,xn=D?bn:Ke,',
    'ee=D?.agentId??(n?null:e.agentId),te=pu(e=>ee?Cu(e,O).byId[ee]?.account??null:null),B=Gb(O,ee),',
    'function KK(e,t,n){return e?!!e.provider:HU({optimistic:void 0,pendingProvider:t?.pendingProvider,localSwitch:null,sessionProvider:t?.provider??n?.provider})!==null}',
    'summary:l,threadSession:u,pendingSwitch:d}),[e,t,n,f,a,s?.agentId,l,u,d]',
    'let t=Cu(e,p.agent.hostId).byId[p.agent.agentId]',
    'function Eve(e){let t=$x(),n=fu(),r=Qx(),i=e===void 0?r:e;',
  ]
  if(!anchors.every(s=>ui.split(s).length===2))
    throw new LayoutError('无法确认 0.1.88 会话额度的账号、供应商或电脑范围。')
  ui=replace(ui,'limitAgentAccount:te,activeRunning:at','limitAgentAccount:te,magpieProvider:xn,activeRunning:at')
  ui=replace(ui,'e.config,z.account,te,at,nt,et,_','e.config,z.account,te,xn,at,nt,et,_')
  ui=replace(ui,'limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T}){let{t:E}=X(`session`)',
    'magpieProvider,limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T}){let{t:E}=X(`session`)')
  ui=replace(ui,'limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T})]})})',
    'magpieProvider,limitAgentAccount:p,activeRunning:m,starting:h,closed:g,reports:_,direct:v,live:y,estimates:b,limitModel:x,activeProviderId:S,providerLimitModel:C,model:w,subagent:T})]})})')
  ui=replace(ui,'limitAgentAccount:s,activeRunning:c','magpieProvider,limitAgentAccount:s,activeRunning:c')
  const meter='T=Q.useMemo(()=>$d(C??[],w),[C,w]),E=g?S?{kind:`external`,label:S.sourceTitle,email:null}:null:s,'
  ui=replace(ui,meter,meter+'magpieAgent=pu(e=>n?Cu(e,i).byId[n]:void 0),magpieRows=useMagpieRows(Q,i===null),magpieNow=bs(),magpieRes=magpieMeter(magpieAgent??{account:E},C,T,magpieRows,magpieNow,w,$d,magpieProvider),')
  return replace(ui,'limits:C??[],holding:T,account:E,model:v,subagent:y',
    'limits:magpieRes.limits,holding:magpieRes.holding,account:magpieRes.limits===(C??[])&&magpieRes.holding===T?E:magpieRes.account,model:v,subagent:y')
}

function sessionQuotas(input,edits,{v76,v77,v78,v80,v81,v82,v83,v84,v85,v86,v88,v90,v91,v98,v108}) {
  const dir='out/renderer/assets'
  const matches=Object.keys(input.entry(dir)?.files??{}).filter(name=>/^index-[\w-]+\.js$/.test(name))
  if(matches.length!==1) throw new LayoutError('无法唯一定位 Kettu 主界面。')
  const path=dir+'/'+matches[0]
  const shared=source('./native.mjs').split(/^export /m).slice(2,4)
  const [choose,meter,rows,plans,hook]=source('./session-quota.mjs').split(/^export /m).slice(1)
  let ui=input.bytes(path).toString()
  // Keep provider overrides separate from the default account. Limit changes
  // to the meter props, never the state used for steering or sending.
  if(v108||v98) {
    // The composer is now lazy-loaded. Only decorate its display hook.
    const views=Object.keys(input.entry(dir).files).filter(name=>/^session-view-[\w-]+\.js$/.test(name))
    if(views.length!==1) throw new LayoutError('无法唯一定位会话视图。')
    const view=dir+'/'+views[0]
    let chat=input.bytes(view).toString()
    const anchors=v108?[
      'V=E?.agentId??(n?null:e.agentId),ne=ro(e=>V?rt(e,D).byId[V]?.account??null:null),H=ST(D,V)',
      'sa=ea?.providerId??null,ca=Q.useMemo(()=>ea?w0(void 0,ea.model):void 0,[ea])',
      'limitModel:aa,activeProviderId:sa,providerLimitModel:ca',
      'function Rs({sessionId:e,agentId:t,limitAgentId:n,hostId:r,config:i,agentAccount:a,limitAgentAccount:o,limitModel:s,activeProviderId:c,providerLimitModel:l,ran:u,activeRunning:d})',
      'h=(c?m?.limits:p)??zs,g=c?l:s,_=Q.useMemo(()=>S0(h,g),[h,g])',
      'return{...p,customProvider:w,provider:C,key:T,model:E}',
      'function fL(e){let t=Z4(),n=vi(),r=G4(),i=e===void 0?r:e;',
    ]:[
      'ie=O?.agentId??(n?null:e.agentId),ae=E1(e=>ie?m0(e,k).byId[ie]?.account??null:null),V=uw(k,ie)',
      'pa=ca?.providerId??null,ma=Q.useMemo(()=>ca?bt(void 0,ca.model):void 0,[ca])',
      'limitModel:fa,activeProviderId:pa,providerLimitModel:ma',
      'function Ua({sessionId:e,agentId:t,limitAgentId:n,hostId:r,config:i,agentAccount:a,limitAgentAccount:o,limitModel:s,activeProviderId:c,providerLimitModel:l})',
      'p=(c?f?.limits:d)??Wa,m=c?l:s,h=Q.useMemo(()=>st(p,m),[p,m])',
      'return{...p,customProvider:w,provider:C,key:T,model:E}',
      'function ZI(e){let t=L5(),n=cf(),r=j5(),i=e===void 0?r:e;',
    ]
    if(!anchors.every((s,i)=>(i<5?chat:ui).split(s).length===2))
      throw new LayoutError('无法确认会话视图的供应商或额度接口。')
    if(v108) chat=replace(chat,'return{...f,limits:h,holding:_,account:v,cache:',
      'const agent=ro(e=>n?rt(e,r).byId[n]:void 0),rows=useMagpieRows(Q,r===null),quota=magpieMeter(agent??{account:v},h,_,rows,Date.now(),g,S0,c?{providerId:c}:null);return{...f,limits:quota.limits,holding:quota.holding,account:quota.holding===_?v:quota.account,cache:')
    else chat=replace(chat,'return{...u,limits:p,holding:h,account:g,cache:',
      'const agent=E1(e=>n?m0(e,r).byId[n]:void 0),rows=useMagpieRows(Q,r===null),quota=magpieMeter(agent??{account:g},p,h,rows,Date.now(),m,st,c?{providerId:c}:null);return{...u,limits:quota.limits,holding:quota.holding,account:quota.holding===h?g:quota.account,cache:')
    edits[view]=[chat,...shared,choose,meter,rows].join('\n')
    syntax(edits[view],true)
  } else if(v91) ui=sessionMeter91(ui)
  else if(v90) ui=sessionMeter90(ui)
  else if(v88) ui=sessionMeter88(ui)
  else if(v86) ui=sessionMeter86(ui)
  else if(v85) ui=sessionMeter85(ui)
  else if(v84) ui=sessionMeter84(ui)
  else if(v83) ui=sessionMeter83(ui)
  else if(v80) ui=sessionMeter80(ui,v81,v82)
  else if(v78) ui=trayMeter78(ui)
  else if(v77) ui=sessionMeter77(ui)
  else if(v76) {
    const limits='se=ae?ru(oe,ae):void 0,'
    ui=replace(ui,limits,limits+'magpieRows=useMagpieRows(Q,A===null),')
    ui=replace(ui,'limits:se??[],holding:Sn,account:ae?.account??null,model:h?v:Fr',
      '...magpieMeter(ae,se,Sn,magpieRows,xn,bn,b,gn),model:h?v:Fr')
  } else {
    const limits='ce=oe?Zl(se,oe):void 0,'
    ui=replace(ui,limits,limits+'magpieRows=useMagpieRows(Q,A===null),')
    ui=replace(ui,'limits:ce??[],holding:Sn,account:oe?.account??null,model:h?v:Ir',
      '...magpieMeter(oe,ce,Sn,magpieRows,xn,bn,y,gn),model:h?v:Ir')
  }
  const provider=v88?'HU':v86?'J1':v85?'_0':v82?'B0':v83||v81?'F0':v80?'P0':v78?'z0':v77?'R0':v76?'y2':'b2'
  const selected=v90?'return{...h,key:_,model:x':v88||v86||v85||v84||v83?'return{...p,key:h,model:v':'return{...p,key:m,model:_'
  if(v90 && !v91) ui=replace(ui,selected+'}}',
    selected+',magpieProvider:f&&(f.provider!==void 0||f.agentId!==(d?.agentId??l?.agentId))?f.provider??null:AU({pendingProvider:d?.pendingProvider,sessionProvider:d?.provider??l?.provider})}}')
  else if(v88) ui=replace(ui,selected+'}}',
    selected+',magpieProvider:d&&(d.provider!==void 0||d.agentId!==(u?.agentId??l?.agentId))?d.provider??null:HU({pendingProvider:u?.pendingProvider,sessionProvider:u?.provider??l?.provider})}}')
  else if(v86) ui=replace(ui,selected+'}}',
    selected+',magpieProvider:d&&(d.provider!==void 0||d.agentId!==(u?.agentId??l?.agentId))?d.provider??null:J1({pendingProvider:u?.pendingProvider,sessionProvider:u?.provider??l?.provider})}}')
  else if(v85) ui=replace(ui,selected+'}}',
    selected+',magpieProvider:d&&(d.provider!==void 0||d.agentId!==(u?.agentId??l?.agentId))?d.provider??null:_0({pendingProvider:u?.pendingProvider,sessionProvider:u?.provider??l?.provider})}}')
  else if(v84) ui=replace(ui,selected+'}}',
    selected+',magpieProvider:d&&(d.provider!==void 0||d.agentId!==(u?.agentId??l?.agentId))?d.provider??null:D0({pendingProvider:u?.pendingProvider,sessionProvider:u?.provider??l?.provider})}}')
  else if(!v91) ui=replace(ui,selected+'}}',
    selected+',magpieProvider:d?d.provider??null:'+provider+'({pendingProvider:u?.pendingProvider,sessionProvider:u?.provider??l?.provider})}}')
  if(v108) {
    ui=replace(ui,'{hasAgent:a,key:o,agent:s,model:c,provider:l}=mL()',
      '{hasAgent:a,key:magpieKey,agent:s,model:c,provider:l}=mL()')
    ui=replace(ui,'{ringCards:d}=vL(i,s?s.hostId:void 0)',
      'magpieRingCards=vL(i,s?s.hostId:void 0).ringCards,{cards:d,key:o}=useMagpiePlans(Q,Z4(),magpieRingCards,i,bee,s,l,magpieKey)')
    ui=replace(ui,'providerId:l.providerId,model:c}):o,[l,s,d,c,o]',
      'providerId:l.providerId,model:c})??o:o,[l,s,d,c,o]')
    ui=replace(ui,'{nativeCards:r,externalSections:i}=vL(ld())',
      '{nativeCards:magpieNativeCards,externalSections:i}=vL(ld()),r=useMagpiePlans(Q,Z4(),magpieNativeCards,ld(),bee).cards')
  } else if(v98) {
    ui=replace(ui,'{hasAgent:a,key:o,agent:s,model:c,provider:l}=$I()',
      '{hasAgent:a,key:magpieKey,agent:s,model:c,provider:l}=$I()')
    ui=replace(ui,'{ringCards:d}=rL(i,s?s.hostId:void 0)',
      'magpieRingCards=rL(i,s?s.hostId:void 0).ringCards,{cards:d,key:o}=useMagpiePlans(Q,L5(),magpieRingCards,i,fee,s,l,magpieKey)')
    ui=replace(ui,'providerId:l.providerId,model:c}):o,[l,s,d,c,o]',
      'providerId:l.providerId,model:c})??o:o,[l,s,d,c,o]')
    ui=replace(ui,'{nativeCards:r,externalSections:i}=rL(jl())',
      '{nativeCards:magpieNativeCards,externalSections:i}=rL(jl()),r=useMagpiePlans(Q,L5(),magpieNativeCards,jl(),fee).cards')
  } else if(v91) {
    ui=replace(ui,'{hasAgent:a,key:o,agent:s,model:c,provider:l}=Oye()',
      '{hasAgent:a,key:magpieKey,agent:s,model:c,provider:l}=Oye()')
    ui=replace(ui,'{ringCards:d}=WG(i,s?s.hostId:void 0)',
      'magpieRingCards=WG(i,s?s.hostId:void 0).ringCards,{cards:d,key:o}=useMagpiePlans(Q,ux(),magpieRingCards,i,Hne,s,l,magpieKey)')
    ui=replace(ui,'providerId:l.providerId,model:c}):o,[l,s,d,c,o]',
      'providerId:l.providerId,model:c})??o:o,[l,s,d,c,o]')
    ui=replace(ui,'{nativeCards:r,externalSections:i}=WG(Al())',
      '{nativeCards:magpieNativeCards,externalSections:i}=WG(Al()),r=useMagpiePlans(Q,ux(),magpieNativeCards,Al(),Hne).cards')
  } else if(v90) {
    ui=replace(ui,'{hasAgent:a,key:o,agent:s,model:c}=vve()',
      '{hasAgent:a,key:magpieKey,agent:s,model:c,magpieProvider}=vve()')
    ui=replace(ui,'{ringCards:u}=HK(i,s?s.hostId:void 0)',
      'magpieRingCards=HK(i,s?s.hostId:void 0).ringCards,{cards:u,key:o}=useMagpiePlans(Q,k5(),magpieRingCards,i,Kte,s,magpieProvider,magpieKey)')
    ui=replace(ui,'{nativeCards:r,externalSections:i}=HK(Sc())',
      '{nativeCards:magpieNativeCards,externalSections:i}=HK(Sc()),r=useMagpiePlans(Q,k5(),magpieNativeCards,Sc(),Kte).cards')
  } else if(v88) {
    ui=replace(ui,'{hasAgent:a,key:o,agent:s,model:c}=Dve()',
      '{hasAgent:a,key:magpieKey,agent:s,model:c,magpieProvider}=Dve()')
    ui=replace(ui,'{ringCards:u}=rq(i,s?s.hostId:void 0)',
      'magpieRingCards=rq(i,s?s.hostId:void 0).ringCards,{cards:u,key:o}=useMagpiePlans(Q,$x(),magpieRingCards,i,Nc,s,magpieProvider,magpieKey)')
    ui=replace(ui,'{nativeCards:r,externalSections:i}=rq(bs())',
      '{nativeCards:magpieNativeCards,externalSections:i}=rq(bs()),r=useMagpiePlans(Q,$x(),magpieNativeCards,bs(),Nc).cards')
  } else {
    const [selection,planner,hosts,scope,now]=v86?['Ebe','lx','r3','ub','Td']
      :v85?['rye','NA','b3','Uy','Pu']
      :v84?['z_e','jA','A3','By','Hu']
      :v83?['$ge','VA','j3','Ky','ku']
      :v82?['mge','LA','I3','Hy','Tu']:v81?['yge','PA','j3','Vy','ku']
      :v80?['gge','PA','j3','zy','Cu']
      :v78?['Qbe','MA','M3','eb','wu']
      :v77?['Zbe','AA','j3','Qy','bu']:v76?['Wye','TA','O6','zy','Pl']:['Vye','DA','k6','Ry','Dl']
    ui=replace(ui,'{hasAgent:n,key:r,agent:i,model:a}='+selection+'()',
      '{hasAgent:n,key:magpieKey,agent:i,model:a,magpieProvider}='+selection+'()')
    const current=planner+'('+hosts+'(i?i.hostId:void 0),t)'
    const all=planner+'('+hosts+'(),'+now+'())'
    ui=replace(ui,'s='+current,
      '{cards:s,key:r}=useMagpiePlans(Q,'+scope+'(),'+current+',t,'+planner+',i,magpieProvider,magpieKey)')
    ui=replace(ui,'r='+all,'r=useMagpiePlans(Q,'+scope+'(),'+all+','+now+'(),'+planner+').cards')
  }
  edits[path]=[ui,...shared,choose,meter,rows,plans,hook].join('\n')
  syntax(edits[path],true)
}

function mobileQuotas(remote,commonJS) {
  const [choose,,,,,mobile,decorate]=source('./session-quota.mjs').split(/^export /m).slice(1)
  remote=replace(remote,'function androidQuotaFeed(',[choose,mobile,decorate,'function androidQuotaFeed('].join('\n'))
  remote=replace(remote,'const decorate = (agent, extra) => extra?.length\n    ? {...agent,providers:[...(agent.providers || []),...extra]} : agent',
    'const decorate = magpieDecorate')
  if(commonJS) {
    remote=replace(remote,'return data.cards',
      "if(android===true) Object.defineProperty(data.cards,'snapshot',{value:{path,stat,writtenAt:data.writtenAt,maxAge:"+lifetime('data')+"}})\n    return data.cards")
  }
  const rows=commonJS?'currentAndroidRows(session,rows)':'rows'
  for(const call of ['const extras = ','previous = '])
    remote=replace(remote,call+'androidProviders([...agents.values()],rows,Date.now())',
      call+'magpieMobileQuotas([...agents.values()],'+rows+',Date.now())')
  return remote
}

export function usageBuild(input,edits,{paths,main,preload,panel},version,files=chartAssets[version],options={}) {
  const {desktopOnly=false,separateSessions=false,attempt=fn=>fn()}=options
  const v108=version==='0.1.108'
  const v98=v108||version==='0.1.98'
  const v91=v98||version==='0.1.91'
  const v90=v91||version==='0.1.90'
  const v88=version==='0.1.88'
  const v86=version==='0.1.86'
  const v85=version==='0.1.85'
  const v85like=v90||v88||v86||v85
  const v70=version==='0.1.70'
  const v77=version==='0.1.77'
  const v78=version==='0.1.78'
  const v84=version==='0.1.84'
  const v84like=v85like||v84
  const v83=version==='0.1.83'
  const v82=version==='0.1.82'
  const v81=v82||version==='0.1.81'
  const v80=v84like||v83||v81||version==='0.1.80'
  const batched=v77||v78
  const v76=v80||batched||version==='0.1.76'
  const v75=v76||version==='0.1.75'
  const v73=v75||version==='0.1.74'||version==='0.1.73'
  const v71=version==='0.1.71'||version==='0.1.72'
  const recent=v70||v71||v73
  const newer=recent||version==='0.1.69'
  const modern=newer||version==='0.1.68'
  const hostPath='out/renderer/assets/'+files.host
  const worker=input.bytes('out/main/chunks/'+files.worker).toString()
  const pos=worker.indexOf('var prices_default =')
  const start=worker.indexOf('JSON.parse(',pos)+11
  const end=worker.indexOf('")',start)+1
  let prices
  if(pos>=0 && start>pos && end>start) {
    try { prices=JSON.parse(JSON.parse(worker.slice(start,end))) }
    catch { throw new LayoutError('无法读取 Kettu 价格表') }
  }
  if(prices?.['gpt-6.3-astra']?.input!==0.000008) throw new LayoutError('未识别 Kettu 价格表')
  let [reader,summary]=source('./usage.mjs').split(/^export /m).slice(1)
  if(v90 || v88) {
    // Allow smart merge when every native `log` agent has already been reconciled
    // against Kettu's usage.db source='log' rows. Skip logMatched gateway rows in
    // smart mode so they are never double-counted on top of Kettu's log totals.
    reader=replace(reader,"if(b.local!==undefined && typeof b.local!=='boolean') return null",
      "if(b.local!==undefined && typeof b.local!=='boolean') return null\n      if(b.logMatched!==undefined && typeof b.logMatched!=='boolean') return null")
    reader=replace(reader,"!Array.isArray(s.buckets) || s.buckets.length>40000) return null",
      "!Array.isArray(s.buckets) || s.buckets.length>40000) return null\n    if(s.logAgents!==undefined && (!Array.isArray(s.logAgents) || s.logAgents.length>200 || s.logAgents.some(a=>typeof a!=='string'||!/^[a-z0-9~._-]{1,128}$/i.test(a)))) return null")
    summary=replace(summary,
      "const logs=snapshot.target==null && Object.values(native.sources).includes('log')\n  info.blocked=mode==='smart' && (!snapshot.db || logs)",
      "const synced=new Set(snapshot.logAgents??[])\n  const nativeLogs=Object.entries(native.sources).filter(([,v])=>v==='log').map(([k])=>k)\n  info.blocked=mode==='smart' && (!snapshot.db || (snapshot.target==null && (nativeLogs.some(id=>!synced.has(id)) || (synced.size>0 && [...synced].some(id=>native.sources[id]==='kettu')))))")
    summary=replace(summary,
      "const include=mode==='magpie' || (b.state!=='pending' && !info.blocked)",
      "const include=mode==='magpie' || (b.state!=='pending' && b.logMatched!==true && !info.blocked)")
  }
  if(version==='0.1.67') {
    // Preserve the older verified binary exactly until separately tested.
    summary=replace(summary,'  const agents=new Set()\n','')
    summary=replace(summary,'    agents.add(agentId)\n','')
    summary=replace(summary,'magpieAgentId(snapshot,b)',"'Magpie'")
    summary=replace(summary,"Object.fromEntries([...agents].map(id=>[id,'log']))","first===null?{}:{Magpie:'log'}")
    summary=replace(summary,'agents:[...agents]',"agents:first===null?[]:['Magpie']")
    summary=replace(summary,'const label=magpieProject(snapshot,b,covered)\n      group(projects,agentId,JSON.stringify(label.project),label,part)',
      'const project=covered?b.project:null\n      group(projects,agentId,project,{project,scratch:false},part)')
  }
  if(modern) {
    summary=(source('./agents.mjs')+'\n'+source('./projects.mjs')).replace(/^export /gm,'')+'\n'+summary
    reader=replace(reader,"if(b.state==='covered') {",
      "if(b.projectKey!==undefined && (b.local!==true || typeof b.projectKey!=='string' || !/^[a-f0-9]{32}$/.test(b.projectKey))) return null\n      if(b.state==='covered') {")
    // Do not change the output of older, independently verified builds.
    reader=replace(reader,"prefs.usage!==true || prefs.chartMode==='native'","prefs.usage!==true")
    if(newer) reader=replace(reader,"return s\n",
      "s.androidProjects=s.androidProjects===true && s.androidUsage===true && prefs.androidUsage===true\n    return s\n")
    reader=replace(reader,'includes(s.mode) || s.mode!==',"includes(s.mode) && !(s.previewOnly===true && s.mode==='native') || s.mode!==")
    reader=replace(reader,'s.db!==true)','s.db!==true && !s.previewOnly)')
    reader=replace(reader,"(s.mode==='smart'&&b.state==='pending')","(s.mode==='smart'&&!s.previewOnly&&b.state==='pending')")
    reader=replace(reader,'age>105000','age>'+lifetime('s'))
    for(const path of [paths.main,paths.remote].filter(Boolean))
      edits[path]=replace(edits[path],'age > 105000','age > '+lifetime('data'))
    if(panel) {
      let page=replace(edits[paths.usage],'let stopped = false, timer','let stopped = false, timer, sequence=0')
      page=replace(page,'async function load() {\n      let result','async function load() {\n      const ticket=++sequence; clearTimeout(timer)\n      let result')
      page=replace(page,'if (stopped) return\n      setItems','if (stopped || ticket!==sequence) return\n      setItems')
      page=replace(page,'timer = setTimeout(load, 15000)','timer = setTimeout(load, 60000)')
      edits[paths.usage]=replace(page,'load()\n    return () => { stopped = true; clearTimeout(timer) }',
        "window.addEventListener('magpie:cards',load);load()\n    return () => { stopped = true; clearTimeout(timer);window.removeEventListener('magpie:cards',load) }")
    }
    if(paths.remote) {
      const remote=replace(edits[paths.remote],'return data.cards',
        "Object.defineProperty(data.cards,'delay',{value:Math.max(1000,Math.min(15000,(data.syncSeconds||15)*1000-age+100))})\n    return data.cards")
      edits[paths.remote]=replace(remote,'setTimeout(poll,15000)','setTimeout(poll,rows.delay||15000)')
    }
  }
  const registration=main.handle+'("magpie:plan-quotas"'
  // Only the desktop renderer consumes client-log counters. Mobile reads
  // the gateway-only array, including its unchanged adjustment indices.
  const desktopReader=v84like?replace(reader,'const age=Date.now()-s.writtenAt',`if(s.desktop!==undefined) {
      if(!Array.isArray(s.buckets) || !Array.isArray(s.desktop) ||
         s.desktop.some(b=>!b || !['extra','pending'].includes(b.state))) return null
      s.buckets=s.buckets.concat(s.desktop.map(b=>({...b,fromLog:true})))
      delete s.desktop
    }
    const age=Date.now()-s.writtenAt`):reader
  edits[paths.main]=replace(edits[paths.main],registration,
    main.handle+'("magpie:usage-chart", 0, '+desktopReader+');\n'+registration)
  const api=preload.api+'.magpieQuotas ='
  edits[paths.preload]=replace(edits[paths.preload],api,
    preload.api+'.magpieUsage = () => '+preload.invoke+'("magpie:usage-chart");\n'+api)
  let host=input.bytes(hostPath).toString()
  const batch=v108?'Y':v98?'ry':v91?'ag':v90?'ng':v88?'dh':v86?'ga':v84like?'Un':v83?'Bn':'Rn'
  const rpc=v108?'x':v98?'C':v91?'b':v90||v88?'x':v86?'w':v80?'A':batched?'k':'M'
  if(v108) host=batchHost(host,files,replace)
  else {
    host=replace(host,'try{let n=s?.key===r?s.summary.first:null;',
      'const selectedHosts=n;try{const mg=await magpieContext(selectedHosts,a);if(e!=='+(v98?'uv':v91?'fh':v90?'uh':v88?'th':v86?'oa':v84like?'W':v80?'G':v73?'q':'W')+')return;let n=s?.key===r?s.summary.first:null;')
    // Bundle symbols are pinned per layout. Replace only complete, unique anchors.
    // In 0.1.83 Vn refreshes the page and Rn observes it. Only Un builds
    // summary arguments and Bn collects the successful host responses.
    const query=(v98?'oy':v91?'cg':v90?'ag':v88?'mh':v86?'ya':v84like?'Kn':v83?'Un':v80?'Vn':v75?'In':v73?'Fn':v71?'jn':newer?'On':'Tn')+'(e,a.scope,t,n?'+(v98?'v':'h')+':null,a.model,a.project)'
    const transport=v80?batch+'(i,async r=>[r,await '+rpc:v75?'Nn(i,async r=>[r,await '+rpc:v73?'Mn(i,async r=>[r,await j':v71?'On(i,async r=>[r,await O':v70?'Tn(i,async r=>[r,await D':newer?'Tn(i,async r=>[r,await v':'Sn(i,async r=>[r,await C'
    host=replace(host,'new Map(await '+transport+'(r,`usage.summary`,'+query+')]))',
      'magpieQuery(mg,i,'+query+')')
    host='import{'+(v98?'Z':v91?'Va':recent?'Q':'X')+' as magpieSessionStore}from"./'+files.sessions+'";import{'+(v98?'vr':v91||v90?'wr':v88?'Sr':v86?'yr':v80?'_r':batched?'gr':v73?'mr':recent?'ar':newer?'or':'rr')+' as magpieHostOf}from"./'+files.tray+'";\n'+host
    if(v73) {
      // The native per-host cache cannot safely merge a gateway-wide projection.
      // Re-run the complete selected-host query when that cache is invalidated.
      const incremental=v98?'async function sy(e){':v91?'async function lg(e){':v90?'async function og(e){':v88?'async function hh(e){':v86?'async function ba(e){':v84like?'async function qn(e){':v83?'async function Wn(e){':v80?'async function Hn(e){':v75?'async function Ln(e){':'async function In(e){'
      const state=v98?'let t=mv,n=dv,{page:r}=B.getState();':v91?'let t=gh,n=ph,{page:r}=I.getState();':v90?'let t=mh,n=dh,{page:r}=L.getState();':v88?'let t=ah,n=nh,{page:r}=L.getState();':v86?'let t=ua,n=sa,{page:r}=I.getState();':v84like?'let t=G,n=In,{page:r}=V.getState();':v80?'let t=K,n='+(v83?'Nn':'jn')+',{page:r}=H.getState();':'let t=J,n='+(v75?'En':'Tn')+',{page:r}=W.getState();'
      host=replace(host,incremental+state,incremental+(v98?'if(lv&&V(e)){t2();return}':v91?'if(dh&&R(e)){r_();return}':v90?'if(lh&&R(e)){e_();return}':v88?'if(eh&&R(e)){lg();return}':v86?'if(aa&&R(e)){Ma();return}':v84like?'if(U&&H(e)){q();return}':v80?'if(W&&U(e)){J();return}':'if(K&&G(e)){X();return}')+state)
    }
    const watch='function '+(v98?'ty':v91?'rg':v90?'eg':v88?'lh':v86?'ma':v84like?'Vn':v83?'Rn':v80?'In':v75?'jn':v73?'An':v71?'En':newer?'Cn':'bn')+'(e){'
    const refresh='async function '+(v73?'Wn':v71?'Mn':newer?'kn':'En')+'(e){'
    const open=v98?'if(lv=e,!e)return;':v91?'if(dh=e,!e)return;':v90?'if(lh=e,!e)return;':v88?'if(eh=e,!e)return;':v86?'if(aa=e,!e)return;':v84like?'if(U=e,!e)return;':v80?'if(W=e,!e)return;':v73?'if(K=e,!e)return;':'if(U=e,!e)return;'
    host=replace(host,watch+open,watch+'magpieWatch(e);'+open)
    if(!v73) host=replace(host,refresh+'let t=K,',refresh+'if(U)return Y();let t=K,')
  }
  // Keep verified 0.1.69–0.1.84 bundles byte-stable. The expanded
  // long-range and client-log projection is compiled only into 0.1.85+.
  let hooks=source(v85like?'./usage-host.mjs':'./usage-host-legacy.mjs')
  if(modern) {
    let [save,preview]=source(v85like?'./remote.mjs':'./remote-legacy.mjs').split(/^export /m).slice(1)
    if(v84like) {
      // A client-only deduction is absent from Android's gateway array.
      // Count it for the desktop total, never send it as a phone adjustment.
      preview=replace(preview,'const overlaps=[]','const overlaps=[]\n    let desktopOverlap=0')
      preview=replace(preview,'const onOverlap=(b,r)=>snapshot.androidUsage',
        'const onOverlap=(b,r)=>b.fromLog?(desktopOverlap+=tokens(b)-tokens(r)):snapshot.androidUsage')
      preview=replace(preview,'table.values()],overlaps}', 'table.values()],overlaps,...(desktopOverlap?{desktopOverlap}:{})}')
      save=replace(save,'{peer,rows,overlaps} of devices','{peer,rows,overlaps,desktopOverlap=0} of devices')
      save=replace(save,'clean.push({peer,rows:items,overlaps:adjustments})',
        `if(!Number.isSafeInteger(desktopOverlap) || desktopOverlap<0 ||
           desktopOverlap>items.reduce((sum,[,k,m,s])=>sum+k+m-s,0)) ${v85like?'continue nextRange':'return'}
        clean.push({peer,rows:items,overlaps:adjustments,...(desktopOverlap?{desktopOverlap}:{})})`)
    }
    if(v76) {
      if(v85like) {
        save=replace(save,'const now=Date.now()',`const now=Date.now()
        const today=new Date(writtenAt).setHours(0,0,0,0)
        const yesterday=to===today && from===new Date(today).setDate(new Date(today).getDate()-1)`)
        save=replace(save,'to<=now',"(to<=now && !yesterday && !String(key??'').startsWith('custom:'))")
      } else {
        // Keep the previously verified 0.1.76–0.1.84 output contract. The
        // legacy writer has no range key and only accepts the five preset
        // ranges used by those builds.
        save=replace(save,'all.length>4','all.length>5')
        save=replace(save,'const now=Date.now()',`const now=Date.now()
      const today=new Date(writtenAt).setHours(0,0,0,0)
      const yesterday=to===today && from===new Date(today).setDate(new Date(today).getDate()-1)`)
        save=replace(save,'to<=now','(to<=now && !yesterday)')
      }
    }
    const [revision,...cycle]=source(v85like?'./cycle.mjs':'./cycle-legacy.mjs').split(/^export /m).slice(1)
    const channel=main.handle+'("magpie:usage-chart"'
    edits[paths.main]=replace(edits[paths.main],channel,
      main.handle+'("magpie:sync-revision", 0, '+revision.trim().split('\n//')[0]+');\n'+
      main.handle+'("magpie:device-usage", 1, '+save.trim().split('\n//')[0]+');\n'+channel)
    edits[paths.preload]=replace(edits[paths.preload],api,
      preload.api+'.magpieRevision = () => '+preload.invoke+'("magpie:sync-revision");\n'+
      preload.api+'.magpieRemoteUsage = value => '+preload.invoke+'("magpie:device-usage",value);\n'+api)
    hooks=(v73?'function magpieWatch(open){}\n':'function magpieWatch(open){if(open)q=0}\n')+hooks.slice(hooks.indexOf('async function magpieContext('))
    hooks=replace(hooks,'magpieContext(hosts,filters)','magpieContext(hosts,filters,background)')
    hooks=replace(hooks,'const selection=z.getState()', 'const selection=background?null:z.getState()')
    hooks=replace(hooks,'snapshot=await window.kettu.magpieUsage()', 'snapshot=background??await window.kettu.magpieUsage()')
    hooks=replace(hooks,'if(!snapshot) return null','if(!snapshot || (!background && snapshot.previewOnly)) return null')
    hooks=replace(hooks,'{host,agent:s.agentId}','{host,agent:s.agentId,path:s.projectPath,scratch:s.scratch}')
    if(v84like) {
      // A paired address identifies a machine, not the account. A session
      // owner, in contrast, is exact even when another profile is active.
      hooks=replace(hooks,'agent:b.clientAgent}', 'agent:b.clientAgent,byAddress:true}')
      hooks=replace(hooks,"if(budget && agent && !budget.models.has(agent+'|'+b.model)) {",
        'if(budget && agent && owner.byAddress) {')
      hooks=replace(hooks,'if(matches.length===1) agent=matches[0].agentId',
        "const ids=new Set(matches.map(r=>r.agentId))\n      agent=ids.size===1?matches[0].agentId:null")
    }
    hooks=replace(hooks,'...snapshot,owners,buckets,target','...snapshot,owners,buckets,target,peers,links')
    hooks=replace(hooks,'const {summary,info}=magpieSummary(',
      'snapshot={...snapshot,agentKeys:await magpieAgentKeys(native),projectKeys:await magpieProjectKeys(native,snapshot.links,replies)}\n    const {summary,info}=magpieSummary(')
    hooks=replace(hooks,'if(!removed) { buckets.push(b); continue }',
      'if(!removed) { buckets.push(b); continue }\n    snapshot.onOverlap?.(b,rest)')
    hooks=replace(hooks,'const host=snapshot.target','try { magpieRemotePreview(snapshot,query,replies) } catch {}\n  const host=snapshot.target')
    let polling=cycle.join('\n')
    if(v85like) polling=replace(polling,'if(snapshot?.writtenAt!==magpieLast || signature!==magpiePeers)',
      'if(snapshot?.writtenAt!==magpieLast || signature!==magpiePeers || rangeKey!==magpieRange)')
    // Keep previously verified renderer bundles byte-identical.
    if(v76) polling=replace(polling,'const ranges=await Promise.all(queries.map',`const today=new Date(snapshot.writtenAt).setHours(0,0,0,0)
  const yesterday=new Date(today).setDate(new Date(today).getDate()-1)
  queries.push({scope:'computer',from:yesterday,to:today,dayStarts:[yesterday,today]})
  const ranges=await Promise.all(queries.map`)
    let labelHandler='',labelLookup=''
    if(newer && !desktopOnly) {
      const [safe,project,relay,cache]=source('./phone-projects.mjs').split(/^export /m).slice(1)
      const mainPath=paths.main
      const ready='if (this.host === host) this.syncEventWindows(host);'
      edits[mainPath]=replace(edits[mainPath],ready,
        'if(this.host===host) magpieForwardNames=message=>{if(this.host===host)host.post(message)};\n'+ready)
      const revisionChannel=main.handle+'("magpie:sync-revision"'
      edits[mainPath]=replace(edits[mainPath],revisionChannel,
        main.handle+'("magpie:phone-projects", 1, '+relay.trim()+');\n'+revisionChannel)
      edits[mainPath]+='\nvar magpieForwardNames;\n'+safe
      edits[paths.preload]=replace(edits[paths.preload],api,
        preload.api+'.magpiePhoneProjects = value => '+preload.invoke+'("magpie:phone-projects",value);\n'+api)
      hooks+='\n'+safe+'\n'+project
      // A slow or offline peer must not delay labels for a new snapshot.
      if(v85like) polling=replace(polling,'magpiePending=snapshot && hosts.length ? {snapshot,hosts,requested} : null',
        `const context=snapshot && (hosts.length || snapshot.androidProjects)
    ? magpieContext([null,...hosts],{scope:'computer'},snapshot).catch(()=>null) : null
  if(context && snapshot.androidProjects) void context.then(ctx=>ctx && magpiePhoneLabels(ctx)).catch(()=>{})
  magpiePending=context && hosts.length ? {context,hosts,requested} : null`)
      else polling=replace(polling,'magpiePending=snapshot && hosts.length ? {snapshot,hosts} : null',
        `const context=snapshot && (hosts.length || snapshot.androidProjects)
    ? magpieContext([null,...hosts],{scope:'computer'},snapshot).catch(()=>null) : null
  if(context && snapshot.androidProjects) void context.then(ctx=>ctx && magpiePhoneLabels(ctx)).catch(()=>{})
  magpiePending=context && hosts.length ? {context,hosts} : null`)
      polling=replace(polling,"await magpieContext(job.hosts,{scope:'computer'},job.snapshot)",'await job.context')
      labelHandler=safe+'\n'+cache+'\nconst magpieNames=magpieLabelCache();\n'
      labelLookup='\n    await magpieNames.apply(snapshot)'
    }
    hooks+='\n'+preview+'\n'+polling
    if(v108) hooks=batchHooks(hooks,replace)
    else if(v80) {
      const store=v98?'B':v91?'I':v90||v88?'L':v86?'I':v84like?'V':'H'
      hooks=replace(hooks,'z.getState().hostFilter',store+'.getState().hostFilter')
      hooks=replace(hooks,'z.getState().loading',store+'.getState().loading')
      if(v98) hooks=replace(hooks,'h(m(p.getState()),null)','gn(O(D.getState()),null)')
      else if(v91) hooks=replace(hooks,'h(m(p.getState()),null)','ln(T(w.getState()),null)')
      else if(v90) hooks=replace(hooks,'h(m(p.getState()),null)','on(T(E.getState()),null)')
      else if(v88) hooks=replace(hooks,'h(m(p.getState()),null)','an(E(D.getState()),null)')
      else if(v86) hooks=replace(hooks,'h(m(p.getState()),null)','r(n(i.getState()),null)')
      else if(v85) hooks=replace(hooks,'h(m(p.getState()),null)','s(o(a.getState()),null)')
      else hooks=replace(hooks,'h(m(p.getState()),null)','S(x(b.getState()),null)')
      hooks=replace(hooks,'Sn(hosts,async h=>[h,await C(', batch+'(hosts,async h=>[h,await '+rpc+'(')
      hooks=replace(hooks,"await C(host,'usage.summary',query)","await "+rpc+"(host,'usage.summary',query)")
      hooks=replace(hooks,'replies.set(host,R([',v98?'replies.set(host,__([':v91?'replies.set(host,lp([':v90?'replies.set(host,op([':v88?'replies.set(host,hf([':v86?'replies.set(host,F([':v84like?'replies.set(host,B([':'replies.set(host,V([')
      if(v98) hooks=replace(hooks,'host!==null && H(host)','host!==null && V(host)')
      else if(v90||v88||v86) hooks=replace(hooks,'host!==null && H(host)','host!==null && R(host)')
      else if(!v84like) hooks=replace(hooks,'host!==null && H(host)','host!==null && U(host)')
      hooks=replace(hooks,'magpieDirty && U && !G &&',v98?'magpieDirty && lv && !fv &&':v91?'magpieDirty && dh && !mh &&':v90?'magpieDirty && lh && !fh &&':v88?'magpieDirty && eh && !rh &&':v86?'magpieDirty && aa && !ca &&':v84like?'magpieDirty && U && !Ln &&':v83?'magpieDirty && W && !Pn &&':'magpieDirty && W && !Mn &&')
      hooks=replace(hooks,'&& V().length',v98?'&& _0().length':v91?'&& L().length':v90?'&& _m().length':v88?'&& cm().length':v86?'&& L().length':v84like?'&& jn().length':v83?'&& On().length':'&& En().length')
      hooks=replace(hooks,'      Y()',v98?'      t2()':v91?'      r_()':v90?'      e_()':v88?'      lg()':v86?'      Ma()':v84like?'      q()':'      J()')
    } else if(v70) {
      hooks=replace(hooks,'Sn(hosts,async h=>[h,await C(', 'Tn(hosts,async h=>[h,await D(')
      hooks=replace(hooks,"await C(host,'usage.summary',query)","await D(host,'usage.summary',query)")
      hooks=replace(hooks,'host!==null && H(host)','host!==null && V(host)')
      hooks=replace(hooks,'&& V().length','&& B().length')
    } else if(newer) {
      hooks=replace(hooks,'z.getState().hostFilter','B.getState().hostFilter')
      hooks=replace(hooks,'z.getState().loading','B.getState().loading')
      if(v71) hooks=replace(hooks,'h(m(p.getState()),null)','_(g(h.getState()),null)')
      hooks=replace(hooks,'Sn(hosts,async h=>[h,await C(', v71?'On(hosts,async h=>[h,await O(':'Tn(hosts,async h=>[h,await v(')
      hooks=replace(hooks,"await C(host,'usage.summary',query)",v71?"await O(host,'usage.summary',query)":"await v(host,'usage.summary',query)")
      hooks=replace(hooks,'replies.set(host,R([','replies.set(host,z([')
    }
    if(v73 && !v80) {
      hooks=replace(hooks,'B.getState().hostFilter','W.getState().hostFilter')
      hooks=replace(hooks,'B.getState().loading','W.getState().loading')
      hooks=replace(hooks,'h(m(p.getState()),null)','x(b(y.getState()),null)')
      hooks=replace(hooks,'Tn(hosts,async h=>[h,await v(', v75?'Nn(hosts,async h=>[h,await '+rpc+'(':'Mn(hosts,async h=>[h,await j(')
      hooks=replace(hooks,"await v(host,'usage.summary',query)",v75?"await "+rpc+"(host,'usage.summary',query)":"await j(host,'usage.summary',query)")
      hooks=replace(hooks,'replies.set(host,z([','replies.set(host,U([')
      hooks=replace(hooks,'host!==null && H(host)','host!==null && G(host)')
      hooks=replace(hooks,'magpieDirty && U && !G &&',v75?'magpieDirty && K && !Dn &&':'magpieDirty && K && !En &&')
      hooks=replace(hooks,'&& V().length',v75?'&& xn().length':'&& bn().length')
      hooks=replace(hooks,'      Y()','      X()')
    }
    if(v76 && options.today!==false) {
      const originalHost=host, originalHooks=hooks
      options.today=!!attempt(()=>{
        const store=v108?'N':v98?'B':v91?'I':v90||v88?'L':v86?'I':v84like?'V':v80?'H':'W'
        const today=batched?'O':'T', addDay=batched?'A':'E'
        const nav=store+'.setState({today:r.length>0?r.reduce((e,t)=>e+t.total,0):null,todayCost:r.length>0?r.map(e=>e.cost).reduce('+(v108?'ue':v98?'m_':v91?'op':v90?'rp':v88?'ff':v86?'_i':v84like?'an':v83?'tn':v80?'$t':'Jt')+'):null})'
        let sidebar=source('./sidebar.mjs')
        if(v80) {
          const [scope,load,sequence,read]=v108?['R','ua','la','da']:v98?['ev','hy','my','gy']:v91?['nh','_g','gg','e_']:v90?['eh','mg','pg','hg']:v88?['lm','ag','ig','og']:v86?['Xi','Oa','Da','ka']:v84like?['Mn','tr','er','nr']:v83?['kn','Qn','Zn','$n']:['Dn','Xn','Yn','Zn']
          const online=v108?'B':v98?'V':v90||v88||v86?'R':v84like?'H':'U'
          const dayStart=v108?'v':v91?'fe':v90?'se':v88?'C':v86?'ae':'k', dayAdd=v108?'_':v98?'se':v91?'ae':v90?'y':v88?'_':v86?'se':'ne'
          const scopeCheck=v108?'function R(){return E(D(k.getState()),s.getState().hostFilter)}':v98?'function ev(){return gn(O(D.getState()),sn.getState().hostFilter)}':v91?'function nh(){return ln(T(w.getState()),lt.getState().hostFilter)}':v90?'function eh(){return on(T(E.getState()),at.getState().hostFilter)}':v88?'function lm(){return an(E(D.getState()),rt.getState().hostFilter)}':v86?'function Xi(){return r(n(i.getState()),_.getState().hostFilter)}':v85?'function Mn(){return s(o(a.getState()),S.getState().hostFilter)}':'function '+scope+'(){return S(x(b.getState()),w.getState().hostFilter)}'
          if(!host.includes(scopeCheck) ||
             !host.includes('async function '+load+'(){let e=++'+sequence+',t='+dayStart+'(Date.now()),n='+scope+'(),r=n.filter('+online+')') ||
             !host.includes('async function '+read+'(e,t){try{let n=await '+rpc+'(e,`usage.total`,{from:t,to:'+dayAdd+'(t,1)})'))
            throw new LayoutError('无法确认侧栏的电脑范围或今日用量接口')
          sidebar=replace(sidebar,'C.getState().hostFilter',v108?'s.getState().hostFilter':v98?'sn.getState().hostFilter':v91?'lt.getState().hostFilter':v90?'at.getState().hostFilter':v88?'rt.getState().hostFilter':v86?'_.getState().hostFilter':v85?'S.getState().hostFilter':'w.getState().hostFilter')
          sidebar=replace(sidebar,'Sn().filter(G)',scope+'().filter('+online+')')
          sidebar=replace(sidebar,'T(Date.now()),to=E(from,1)',dayStart+'(Date.now()),to='+dayAdd+'(from,1)')
          sidebar=replace(sidebar,'else void Gn()','else void '+load+'()')
          sidebar=sidebar.replaceAll('W.setState(',store+'.setState(').replaceAll("M(host,'usage.summary',query)",rpc+"(host,'usage.summary',query)")
        } else if(!host.includes('function Sn(){return x(b(y.getState()),C.getState().hostFilter)}') ||
           !host.includes('async function Gn(){let e=++Wn,t='+today+'(Date.now()),n=Sn(),r=n.filter(G)') ||
           !host.includes('async function Kn(e,t){try{let n=await '+rpc+'(e,`usage.total`,{from:t,to:'+addDay+'(t,1)})'))
          throw new LayoutError('无法确认侧栏的电脑范围或今日用量接口')
        host=replace(host,nav,nav.replace(store+'.setState','magpieNativeToday'))
        hooks=replace(hooks,'magpieContext(hosts,filters,background)','magpieContext(hosts,filters,background,sidebar)')
        const selection='background?null:'+store+'.getState().hostFilter??null'
        hooks=replace(hooks,'const selection='+selection,'const selection=sidebar!==undefined?sidebar:'+selection)
        if(v84like || v83) {
          // Keep the original subscription. All and Online can have
          // identical host IDs but different totals.
          const subscription=v108?'s.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':v98?'sn.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':v91?'lt.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':v90?'at.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':v88?'rt.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':v86?'_.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':v85?'S.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})':'w.subscribe((t,n)=>{t.hostFilter!==n.hostFilter&&e()})'
          const dedupe=v108?'if(t===Q&&n===no)return;let r=Q===null;Q=t,no=n,r||ua()':v98?'if(t===n2&&n===r2)return;let r=n2===null;n2=t,r2=n,r||hy()':v91?'if(t===i_&&n===a_)return;let r=i_===null;i_=t,a_=n,r||_g()':v90?'if(t===t_&&n===n_)return;let r=t_===null;t_=t,n_=n,r||mg()':v88?'if(t===ug&&n===dg)return;let r=ug===null;ug=t,dg=n,r||ag()':v86?'if(t===Na&&n===Pa)return;let r=Na===null;Na=t,Pa=n,!r&&Oa()':v84like?'if(t===ar&&n===or)return;let r=ar===null;ar=t,or=n,!r&&tr()'
            :'if(t===nr&&n===rr)return;let r=nr===null;nr=t,rr=n,!r&&Qn()'
          if(![subscription,dedupe].every(s=>v84like?host.split(s).length===2:host.includes(s)))
            throw new LayoutError('无法确认侧栏的电脑切换订阅。')
          if(v108) host=replace(host,'let e=R(),t=e.map(e=>e??``).join(`\n`),n=e.filter(B).map(',
            'let e=R(),t=JSON.stringify([s.getState().hostFilter,e]),n=e.filter(B).map(')
          else if(v98) host=replace(host,'let e=ev(),t=e.map(e=>e??``).join(`\n`),n=e.filter(V).map(',
            'let e=ev(),t=JSON.stringify([sn.getState().hostFilter,e]),n=e.filter(V).map(')
          else if(v91) host=replace(host,'let e=nh(),t=e.map(e=>e??``).join(`\n`),n=e.filter(R).map(',
            'let e=nh(),t=JSON.stringify([lt.getState().hostFilter,e]),n=e.filter(R).map(')
          else if(v90) host=replace(host,'let e=eh(),t=e.map(e=>e??``).join(`\n`),n=e.filter(R).map(',
            'let e=eh(),t=JSON.stringify([at.getState().hostFilter,e]),n=e.filter(R).map(')
          else if(v88) host=replace(host,'let e=lm(),t=dm(e),n=e.filter(R).map(',
            'let e=lm(),t=JSON.stringify([rt.getState().hostFilter,dm(e)]),n=e.filter(R).map(')
          else if(v86) host=replace(host,'let e=Xi(),t=Qi(e),n=e.filter(R).map(',
            'let e=Xi(),t=JSON.stringify([_.getState().hostFilter,Qi(e)]),n=e.filter(R).map(')
          else if(v85) host=replace(host,'let e=Mn(),t=Pn(e),n=e.filter(H).map(',
            'let e=Mn(),t=JSON.stringify([S.getState().hostFilter,Pn(e)]),n=e.filter(H).map(')
          else if(v84) host=replace(host,'let e=Mn(),t=Pn(e),n=e.filter(H).map(',
            'let e=Mn(),t=JSON.stringify([w.getState().hostFilter,Pn(e)]),n=e.filter(H).map(')
          else host=replace(host,'let e=kn(),t=jn(e),n=e.filter(U).map(',
            'let e=kn(),t=JSON.stringify([w.getState().hostFilter,jn(e)]),n=e.filter(U).map(')
          // "Online" includes this computer and connected peers only.
          // Unattributed gateway calls still belong exclusively to "All".
          hooks=replace(hooks,"const target=all||selection==='this-computer'?null:selection",
            "const online=selection==='online-hosts'\n  const target=all||online||selection==='this-computer'?null:selection")
          hooks=replace(hooks,'if(all || owner?.host===target) buckets.push(b)',
            'if(all || (online ? hosts.includes(owner?.host) : owner?.host===target)) buckets.push(b)')
        }
        hooks=replace(hooks,'magpieQuery(snapshot,hosts,query)','magpieQuery(snapshot,hosts,query,sidebar=false)')
        hooks=replace(hooks,"await "+rpc+"(h,'usage.summary',query)","await (sidebar?magpieDayRead(snapshot,h,query):"+rpc+"(h,'usage.summary',query))")
        hooks=replace(hooks,"await "+rpc+"(host,'usage.summary',query)","await magpieDayRead(snapshot,host,query)")
        if(v85like) hooks=replace(hooks,'void magpieQueue(snapshot,hosts,requested)','void magpieQueue(snapshot,hosts,requested)\n        void magpieRefreshToday(snapshot)')
        else hooks=replace(hooks,'void magpieQueue(snapshot,hosts)','void magpieQueue(snapshot,hosts)\n        void magpieRefreshToday(snapshot)')
        if(batched) {
          sidebar=replace(sidebar,'from=T(Date.now()),to=E(from,1)','from=O(Date.now()),to=A(from,1)')
          sidebar=replace(sidebar,"return M(host,'usage.summary',query)","return k(host,'usage.summary',query)")
          sidebar=replace(sidebar,"set(host,M(host,'usage.summary',query))","set(host,k(host,'usage.summary',query))")
        }
        hooks=sidebar+'\n'+hooks
        return true
      })
      if(!options.today) {
        host=originalHost
        hooks=originalHooks
      }
    }
    if(!desktopOnly) {
      // Keep Android usage separate from the existing quota permission. Both
      // the saved preference and a fresh chart must grant access.
      let mobileReader=replace(replace(replace(reader,'return s\n',
        's.androidAll=s.androidAll===true && prefs.androidAll===true\n    return s\n'),'if(prefs.usage!==true',
        'if(prefs.androidUsage!==true || prefs.usage!==true'),'if(![\'smart\',\'magpie\'].includes(s.mode)',
        'if(s.androidUsage!==true || ![\'smart\',\'magpie\'].includes(s.mode)')
      const remainder=hooks.slice(hooks.indexOf('async function magpieRemainder('),hooks.indexOf('async function magpieQuery('))
      let code=source('./android-usage.mjs').replace('export ','')
      let remote=edits[paths.remote]
      if(newer) {
        const lookup='snapshot.projectKeys=await magpieProjectKeys(native)'
        code=replace(code,lookup,lookup+labelLookup)
        const connect='if (message?.type === "remote-host:connect-window")'
        remote=replace(remote,connect,
          'if(message?.type==="magpie:phone-projects") return magpieNames.receive(message);\n'+connect)
    }
    // Keep earlier verified adapter hashes intact. DeviceSession on these
    // builds retains the request method until the response is delivered.
    const totals=v71||v73
    const resumable=paths.remote.endsWith('.cjs')
    if(resumable && !totals) throw new LayoutError('无法确认可续传设备的用量请求。')
    let handler='androidUsageReply'
    if(totals) {
      code=replace(code,'androidUsageReply(session,data,query)','androidUsageReply(session,data,query,readSnapshot)')
      code=replace(code,'await readMagpieUsage()', 'await readSnapshot()')
      const daily=source('./android-total.mjs').replace('export ','')
      if(resumable) {
        // Keep the file identity and consent local to this request. Snapshot
        // and preference checks in readMagpieUsage still run before merging.
        mobileReader=replace(mobileReader,'async function load(file,max) {',
          'let chartStat\n    async function load(file,max) {')
        mobileReader=replace(mobileReader,'stat=await fs.lstat(path)',
          "stat=await fs.lstat(path,{bigint:true})\n      if(file==='chart-data.json') chartStat=stat")
        mobileReader=replace(mobileReader,'return s\n',
          "if(s.previewOnly || !['smart','magpie'].includes(s.mode)) return null\n"+
          "    Object.defineProperty(s,'delivery',{value:{root,stat:chartStat,mode:s.mode,all:prefs.androidAll===true,"+
          "writtenAt:s.writtenAt,maxAge:"+lifetime('s')+"}})\n    return s\n")
        // Share the existing per-day aggregation, but commit it only after
        // DeviceSession has accepted the projected calendar for delivery.
        const parts=daily.split('  return async function reply(')
        if(parts.length!==2) throw new LayoutError('无法定位设备今日用量聚合。')
        code+='\n'+source('./android-delivery.mjs').replace('export ','')+'\n'+parts[0]+
          '  return androidDelivery(project,readSnapshot,now,forDay,pending)\n}\n'
      } else code+='\n'+daily
      handler='androidWithTotals(androidUsageReply,readMagpieUsage)'
    }
    const marker='var DeviceSession = class'
    remote=replace(remote,marker,labelHandler+'const magpieAndroidReply=(()=>{\nconst crypto=require("node:crypto").webcrypto;\n'+
      'const magpiePrices=JSON.parse('+JSON.stringify(JSON.stringify(prices))+');\n'+
      mobileReader+'\n'+summary+'\n'+remainder+'\n'+code+'\nreturn '+handler+'\n})();\n'+marker)
    const request='this.pendingRequests.set(id, {'
    const methods=totals?'(method==="usage.summary" || method==="usage.total")':'method==="usage.summary"'
    remote=replace(remote,request,request+'\n...this.device?.kind==="android" && '+methods+' ? {magpieQuery:reqParams} : {},')
    const send='this.toDevice(this.magpieFeed?.project(data) ?? data)'
    if(resumable) {
      // The resumable outbox accepts native replies while away. Delivery
      // through toDevice keeps Kettu's trace and pending-request cleanup.
      if(!remote.includes('return this.state === "open" || this.state === "away";') ||
         !remote.includes('this.pendingRequests.delete(msg.id);') ||
         !remote.includes('const trace = this.traceFor(value);'))
        throw new LayoutError('无法确认设备会话续传和请求清理。')
      remote=replace(remote,send,`const magpieQuery=data?.type==="response" && this.pendingRequests.get(data.id)?.magpieQuery;
      if(magpieQuery) {
        const pending=this.pendingRequests.get(data.id)
        const connection=this.connection
        const deliver=reply=>{
          if(this.pendingRequests.get(data.id)!==pending || pending.magpieQuery!==magpieQuery) return
          magpieAndroidReply.deliver(this,data,this.connection===connection?reply:data)
        }
        if(this.state!=="open") return deliver(data)
        void magpieAndroidReply(this,data,magpieQuery,this.pendingRequests.get(data.id).method)
          .then(deliver,()=>deliver(data)).catch(()=>{})
        return
      }
      `+send)
    } else remote=replace(remote,send,`const magpieQuery=data?.type==="response" && this.pendingRequests.get(data.id)?.magpieQuery;
      if(magpieQuery) {
        void magpieAndroidReply(this,data,magpieQuery${totals?',this.pendingRequests.get(data.id).method':''}).then(reply=>{
          if(this.state==="open" && this.pendingRequests.get(data.id)?.magpieQuery===magpieQuery) this.toDevice(reply)
        }).catch(()=>{});
        return
      }
      `+send)
    if(v75 && !separateSessions) {
      sessionQuotas(input,edits,{v76,v77,v78,v80,v81,v82,v83,v84,v85,v86,v88,v90,v91,v98,v108})
      remote=mobileQuotas(remote,paths.remote.endsWith('.cjs'))
    }
    syntax(remote,false)
    edits[paths.remote]=remote
    }
  }
  edits[hostPath]=host+'\nconst magpiePrices=JSON.parse('+JSON.stringify(JSON.stringify(prices))+');\n'+summary+'\n'+hooks
  // Magpie is a usage series, not a registered agent. Never resolve its name
  // through the agent registry or ask AgentMark for an unavailable SVG.
  if(v108) {
    const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
    let page=replace(edits[paths.usage],'function fd(e,t){let n=en.getState(),r=null;',
      'function fd(e,t){if('+external+')return e;let n=en.getState(),r=null;')
    page=replace(page,'label:fd(e,o),logo:$.jsx(W,{agent:e,size:16}),divider:t===0,checked:',
      'label:fd(e,o),logo:'+external+'?null:$.jsx(W,{agent:e,size:16}),divider:t===0,checked:')
    page=replace(page,'value:e,label:fd(e,o),logo:$.jsx(W,{agent:e,size:16}),divider:t===0',
      'value:e,label:fd(e,o),logo:'+external+'?null:$.jsx(W,{agent:e,size:16}),divider:t===0')
    edits[paths.usage]=page
  } else if(v98) {
    const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
    let page=replace(edits[paths.usage],'function cd(e,t){let n=pc.getState(),r=null;',
      'function cd(e,t){if('+external+')return e;let n=pc.getState(),r=null;')
    page=replace(page,'label:cd(e,s),logo:$.jsx(ce,{agent:e,size:16}),divider:t===0,checked:',
      'label:cd(e,s),logo:'+external+'?null:$.jsx(ce,{agent:e,size:16}),divider:t===0,checked:')
    page=replace(page,'value:e,label:cd(e,s),logo:$.jsx(ce,{agent:e,size:16}),divider:t===0',
      'value:e,label:cd(e,s),logo:'+external+'?null:$.jsx(ce,{agent:e,size:16}),divider:t===0')
    edits[paths.usage]=page
  } else if(v91) {
    const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
    let page=replace(edits[paths.usage],'function nu(e,t){let n=cs.getState(),r=null;',
      'function nu(e,t){if('+external+')return e;let n=cs.getState(),r=null;')
    page=replace(page,'label:nu(e,o),logo:$.jsx(H,{agent:e,size:16}),divider:t===0,checked:',
      'label:nu(e,o),logo:'+external+'?null:$.jsx(H,{agent:e,size:16}),divider:t===0,checked:')
    page=replace(page,'value:e,label:nu(e,o),logo:$.jsx(H,{agent:e,size:16}),divider:t===0',
      'value:e,label:nu(e,o),logo:'+external+'?null:$.jsx(H,{agent:e,size:16}),divider:t===0')
    edits[paths.usage]=page
  } else if(v90) {
    const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
    let page=replace(edits[paths.usage],'function gl(e,t){let n=ts.getState(),i=null;',
      'function gl(e,t){if('+external+')return e;let n=ts.getState(),i=null;')
    page=replace(page,'label:gl(e,o),logo:$.jsx(re,{agent:e,size:16}),divider:t===0,checked:',
      'label:gl(e,o),logo:'+external+'?null:$.jsx(re,{agent:e,size:16}),divider:t===0,checked:')
    page=replace(page,'value:e,label:gl(e,o),logo:$.jsx(re,{agent:e,size:16}),divider:t===0',
      'value:e,label:gl(e,o),logo:'+external+'?null:$.jsx(re,{agent:e,size:16}),divider:t===0')
    edits[paths.usage]=page
  } else if(v88) {
    const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
    let page=replace(edits[paths.usage],'function sm(e,t){let n=ou.getState(),r=null;',
      'function sm(e,t){if('+external+')return e;let n=ou.getState(),r=null;')
    page=replace(page,'label:sm(e,s),logo:$.jsx(H,{agent:e,size:16}),divider:t===0,checked:',
      'label:sm(e,s),logo:'+external+'?null:$.jsx(H,{agent:e,size:16}),divider:t===0,checked:')
    page=replace(page,'value:e,label:sm(e,s),logo:$.jsx(H,{agent:e,size:16}),divider:t===0',
      'value:e,label:sm(e,s),logo:'+external+'?null:$.jsx(H,{agent:e,size:16}),divider:t===0')
    edits[paths.usage]=page
  } else if(v86) {
    const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
    let page=replace(edits[paths.usage],'function qn(e,t){let n=Mt.getState(),i=null;',
      'function qn(e,t){if('+external+')return e;let n=Mt.getState(),i=null;')
    page=replace(page,'label:qn(e,o),logo:(0,$.jsx)(un,{agent:e,size:16}),divider:t===0,checked:',
      'label:qn(e,o),logo:'+external+'?null:(0,$.jsx)(un,{agent:e,size:16}),divider:t===0,checked:')
    page=replace(page,'value:e,label:qn(e,o),logo:(0,$.jsx)(un,{agent:e,size:16}),divider:t===0',
      'value:e,label:qn(e,o),logo:'+external+'?null:(0,$.jsx)(un,{agent:e,size:16}),divider:t===0')
    edits[paths.usage]=page
  } else {
    const label=v84like?'Pn':(v78||v80)?'kn':v77?'Tn':v75?'wn':'Cn'
    const store='let t='+(v84like?'dt':v83?'st':(v78||v80)?'ot':v75?'rt':(version==='0.1.72'||v73)?'nt':recent?'tt':newer?'nt':'rt')+'.getState();'
    const logo=v84like?'(0,$.jsx)(Qt,{agent:e,size:16})':(v78||v80)?'(0,$.jsx)(qt,{agent:e,size:16})':v75?'(0,$.jsx)(Ut,{agent:e,size:16})':newer?'(0,$.jsx)(Ht,{agent:e,size:16})':'(0,Q.jsx)(Ut,{agent:e,size:16})'
    let page=replace(edits[paths.usage],'function '+label+'(e){'+store,
      'function '+label+'(e){if(e==="Magpie")return "Magpie";'+store)
    page=replace(page,'label:'+label+'(e),logo:'+logo,'label:'+label+'(e),logo:e==="Magpie"?null:'+logo)
    if(modern) {
      const external='["未识别客户端","Claude Desktop","T3 Code"].includes(e)'
      page=replace(page,'if(e==="Magpie")return "Magpie";','if('+external+')return e;')
      page=replace(page,'logo:e==="Magpie"?null:', 'logo:'+external+'?null:')
    }
    edits[paths.usage]=page
  }
  for(const path of [paths.main,paths.preload,paths.usage,hostPath])
    syntax(edits[path],path===paths.usage || path===hostPath)
}

// Only publish complete groups of edits. Failed phone bridges must leave
// neither a renderer sender nor a main-process relay in a desktop-only build.
export function trialUsage(input,edits,layout,attempt,allowed) {
  const {paths}=layout
  // Replay only the original selection. New chart support must not change
  // the generated quota code or introduce dependencies on skipped modules.
  const assets=allowed('chart') && paths.usage ? attempt(()=>trialAssets(input,false)) : undefined
  const version=assets?.layout
  const features={plans:!!layout.panel,android:!!paths.remote,chart:false,today:false,androidUsage:false,sessions:false}
  if(assets) {
    const withPhone=paths.remote && allowed('androidUsage')
    for(const desktopOnly of withPhone?[false,true]:[true]) {
      const candidate={...edits}
      if(!layout.panel) candidate[paths.usage]=input.bytes(paths.usage).toString()
      const options={desktopOnly,separateSessions:true,attempt}
      if(!allowed('today')) options.today=false
      const complete=attempt(()=>{
        usageBuild(input,candidate,layout,version,assets,options)
        return true
      })
      if(!complete) continue
      Object.assign(edits,candidate)
      features.chart=true
      features.today=!!options.today
      features.androidUsage=!desktopOnly
      break
    }
  }
  // Quotas keep their own polling when no chart revision listener is present.
  if(!features.chart) {
    for(const path of [paths.main,paths.remote].filter(Boolean))
      edits[path]=replace(edits[path],'age > 105000','age > '+lifetime('data'))
  }
  const ui=allowed('sessions') && sessionLayout(input)
  if(ui) {
    attempt(()=>{
      const candidate={}
      sessionQuotas(input,candidate,{v76:ui!=='0.1.75',v77:ui==='0.1.77',v78:ui==='0.1.78',
        v80:['0.1.80','0.1.81','0.1.82','0.1.85','0.1.86','0.1.88','0.1.90','0.1.91','0.1.98','0.1.108'].includes(ui),v81:ui==='0.1.81'||ui==='0.1.82',v82:ui==='0.1.82',v83:ui==='0.1.83',v84:ui==='0.1.84',v85:ui==='0.1.85',v86:ui==='0.1.86',v88:ui==='0.1.88',v90:ui==='0.1.90'||ui==='0.1.91',v91:ui==='0.1.91'||ui==='0.1.98'||ui==='0.1.108',v98:ui==='0.1.98',v108:ui==='0.1.108'})
      for(const path of Object.keys(candidate)) {
        if(Object.hasOwn(edits,path)) throw new LayoutError('主界面与其他模块重叠。')
        if(!features.chart) candidate[path]=replace(candidate[path],'setInterval(load,60000)','setInterval(load,15000)')
      }
      Object.assign(edits,candidate)
      features.sessions=true
    })
  }
  if(paths.remote) edits[paths.remote]=mobileQuotas(edits[paths.remote],paths.remote.endsWith('.cjs'))
  // The preview reads the price table as data and never patches its worker.
  return {features,worker:assets?.worker??attempt(()=>priceWorker(input))}
}
