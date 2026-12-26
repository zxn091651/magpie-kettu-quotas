import {LayoutError} from './structure.mjs'

// Kettu 0.1.108 groups the summary, detail and comparison requests per host.
// Require all bindings before using this layout for a later build.
export function checkBatchLayout(code,sessions,tray,binding) {
  const [store,id]=binding(sessions,'Sa')
  const [shared,hostOf]=binding(tray,'qr'), [,request]=binding(tray,'mr')
  const unique=(src,anchors)=>anchors.every(anchor=>src.split(anchor).length===2)
  if(id!=='K'||hostOf!=='C'||request!=='rd'||!unique(store,[
    'var K=r()((e,t)=>{let n=()=>{if(eZ.size===0)return;',
    'return{byId:{},regeneratingTitles:{},loaded:!1,error:null,setAll(e,t=null,r){'
  ])||!unique(shared,[
    'function C(e){return e.startsWith(es)?ts.exec(e)?.[1]??null:null}',
    'function rd(e,t,n){let r=ct(t,n),i=typeof r==`object`&&r&&typeof r.sessionId==`string`?r.sessionId:void 0;if(e===null){let e=window.kettu.agents.request(t,r)'
  ])||!unique(code,[
    'function L(){return E(D(k.getState()),N.getState().hostFilter)}',
    'function B(e){return e===null||D(k.getState()).find(t=>t.id===e)?.connection.state===`online`}',
    'function Z(){G?oi=!0:G=X().finally(',
    'async function X(){let e=++W,t=K,n=L(),r=z(n),i=n.filter(B),a=i;',
    'function ta(e,t,n,r,i,a){return{dayStarts:n,from:e.from,to:e.to,scope:t,',
    'function M(e){if(e.length===1)return e[0];let t=e.map(e=>e.first)',
    'async function Y(e,t){let n=await Promise.allSettled(e.map(t))',
    'async function na(e){let t=K,n=ai,{page:r}=N.getState();if(!U||!B(e))return;',
    'function li(e){if(U=e,!e)return;let t=Date.now(),n=L(),r=z(n),i=n.filter(B),',
    'mr as x,','_ as E,m as D,u as O,w as k}',
    'Vc as s,dr as c,ii as l,si as u,wi as d,wr as f}from"./'+sessions+'"',
    'T=(e,t,n,r=null)=>x(e,`usage.summary`,ta(t,o.scope,n,r,o.model,o.project))',
    'E=await Y(a,async e=>{let[t,n,r]=await Promise.all([T(e,f,v,C),oe&&b?T(e,f,b):null,w?T(e,w,[w.from,w.to]):null]);return{hostId:e,summary:t,hours:n,before:r}})'
  ])) throw new LayoutError('用量刷新或电脑归属接口已变化。')
}

export function batchHost(host,files,replace) {
  host=replace(host,'try{let d=c?.key===r?c.summary.first:null;',
    'try{const mg=await magpieContext(n,o);if(e!==W)return;let d=c?.key===r?c.summary.first:null;')
  // The initial "all" query needs the merged first day. Recompute if a host
  // drops out of the subsequent detail request, preserving native missing flags.
  host=replace(host,'let D=M(E.map(e=>e.summary)).first;',
    'const magpieMain=()=>magpieApply(mg,ta(f,o.scope,v,C,o.model,o.project),new Map(E.map(e=>[e.hostId,e.summary])));'+
    'let mgRows=await magpieMain();if(e!==W)return;let D=M([...mgRows.values()]).first;')
  host=replace(host,'},k=M([...O.summaries.values()]),A={key:r,',
    '};const mgReceived=O.summaries;if(mg){O.summaries=E.length===a.length?mgRows:await magpieMain();'+
    'if(O.hours.size)O.hours=await magpieApply(mg,ta(f,o.scope,b,null,o.model,o.project),O.hours);'+
    'if(O.sameTime.size)O.sameTime=await magpieApply(mg,ta(w,o.scope,[w.from,w.to],null,o.model,o.project),O.sameTime);'+
    'if(e!==W)return}let k=M([...O.summaries.values()]),A={key:r,')
  host=replace(host,'missing:di(n,O)','missing:di(n,{summaries:mgReceived})')
  host=replace(host,'q=i.every(e=>O.summaries.has(e))','q=i.every(e=>mgReceived.has(e))')
  host=replace(host,'async function na(e){let t=K,n=ai,{page:r}=N.getState();',
    'async function na(e){if(U&&B(e)){Z();return}let t=K,n=ai,{page:r}=N.getState();')
  host=replace(host,'function li(e){if(U=e,!e)return;','function li(e){magpieWatch(e);if(U=e,!e)return;')
  return 'import{Sa as magpieSessionStore}from"./'+files.sessions+'";import{qr as magpieHostOf}from"./'+files.tray+'";\n'+host
}

export function batchHooks(hooks,replace) {
  for(const [anchor,next] of [
    ['z.getState().hostFilter','N.getState().hostFilter'],
    ['z.getState().loading','N.getState().loading'],
    ['h(m(p.getState()),null)','E(D(k.getState()),null)'],
    ['Sn(hosts,async h=>[h,await C(','Y(hosts,async h=>[h,await x('],
    ["await C(host,'usage.summary',query)","await x(host,'usage.summary',query)"],
    ['replies.set(host,R([','replies.set(host,M(['],
    ['host!==null && H(host)','host!==null && B(host)'],
    ['&& V().length','&& L().length'],
    ['      Y()','      Z()'],
    ['  if(!snapshot) return replies\n',
      '  return magpieApply(snapshot,query,replies)\n}\nasync function magpieApply(snapshot,query,replies) {\n  if(!snapshot) return replies\n  replies=new Map(replies)\n']
  ]) hooks=replace(hooks,anchor,next)
  return hooks
}
