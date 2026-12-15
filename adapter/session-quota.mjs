import { magpieAccountKey, magpieCards } from './native.mjs'
import { androidProviders } from './android.mjs'

// The same selection rules run in the renderer and the paired-device session.
// Only a default agent can use a default route. Never infer an account by model.
export function magpieSessionRow(agent, limits, rows, now, provider) {
  if (!agent || agent.disabled || agent.registered===false ||
      !['codex','claude-code'].includes(agent.id) ||
      (agent.harnessId && agent.harnessId!==agent.id)) return
  if (limits!=null && !Array.isArray(limits)) return
  if (limits?.some(w=>Number.isFinite(w?.usedPercent) && (w.resetsAt==null || w.resetsAt>now))) return
  const selected=rows.filter(row=>row?.chatAgent===agent.id && row.pooled===false &&
    (agent.id==='codex' ? ['codex','chatgpt'].includes(row.provider) : row.provider==='claude'))
  if (selected.length!==1) return
  const row=selected[0]
  if (provider!==undefined) {
    const key=provider ? magpieAccountKey('provider@'+provider.providerId) : null
    if ((provider && !key) || (row.chatProvider??null)!==key) return
  }
  const email=magpieAccountKey(agent.account?.email)
  if (email && email!==row.accountKey) return
  if (agent.account?.kind==='account' && !email) return
  return row
}

export function magpieMeter(agent,limits,holding,rows,now,model,forModel,provider) {
  const original={limits:limits??[],holding,account:agent?.account??null}
  const row=magpieSessionRow(agent,limits,rows,now,provider)
  if (!row) return original
  const rings=magpieCards([row],now,w=>w)[0]?.rings
  if (!rings?.length) return original
  return {limits:rings,holding:forModel(rings,model),account:null}
}

export function useMagpieRows(React,local) {
  const [rows,setRows]=React.useState([])
  React.useEffect(()=>{
    if (!local || !window.kettu?.magpieQuotas) return
    let stopped=false,sequence=0
    async function load() {
      const current=++sequence
      let result
      try { result=await window.kettu.magpieQuotas() } catch { result=[] }
      if (!stopped && current===sequence) setRows(Array.isArray(result)?result:[])
    }
    load()
    window.addEventListener('magpie:cards',load)
    const timer=setInterval(load,60000)
    return ()=>{stopped=true; clearInterval(timer); window.removeEventListener('magpie:cards',load)}
  },[local])
  return local ? rows : []
}

export function magpiePlanCards(native,rows,now,planCards) {
  if (!rows.length) return native
  const seen=native.map(c=>({harnessId:c.harnessId,name:c.name,email:c.account?.email,
    tier:c.tier,plan:c.account?.tier,state:'ready',rings:c.limits.map(limit=>({limit}))}))
  const extras=magpieCards(rows,now,w=>w,seen).flatMap(c=>{
    const account={kind:'external',label:c.name,email:null}
    const agent={id:c.agentId,harnessId:c.harnessId==='opencode'?'magpie':c.harnessId,
      name:c.name,account,balances:c.balances}
    return planCards([{key:c.key,hostId:null,hostIds:[null],agent,name:c.name,limits:c.rings}],now)
      .map(card=>({...card,harnessId:c.harnessId,tier:c.tier}))
  })
  return native.concat(extras)
}

export function useMagpiePlans(React,hosts,native,now,planCards,target,provider,key) {
  const local=hosts.find(h=>h.hostId===null)
  const rows=useMagpieRows(React,!!local && (!target || target.hostId===null))
  const cards=magpiePlanCards(native,rows,now,planCards)
  if (!target || !rows.length || native.some(c=>c.key===key && c.limits.some(w=>
      Number.isFinite(w.usedPercent) && (w.resetsAt==null || w.resetsAt>now)))) return {cards,key}
  const agent=local.agents.find(a=>a.id===target.agentId)
  const row=magpieSessionRow(agent,agent?.limits,rows,now,provider)
  const match=row && cards.find(c=>c.key==='magpie:'+row.id && c.windows.length)
  return {cards,key:match?.key??key}
}

// Android reads agent.limits in chat and both agent.limits and provider.usage
// in Usage. Move only the selected, already sanitized set of windows.
export function magpieMobileQuotas(agents,rows,now) {
  // A profile can be listed ahead of its default agent.
  const defaults=new Set(rows.map(row=>row?.chatAgent).filter(Boolean))
  const ordered=[...agents].sort((a,b)=>Number(defaults.has(b?.id))-Number(defaults.has(a?.id)))
  const additions=androidProviders(ordered,rows,now)
  const result=new Map()
  for (const [id,providers] of additions) {
    const agent=agents.find(a=>a.id===id)
    const row=magpieSessionRow(agent,agent?.limits,rows,now)
    const selected=row && providers.find(p=>p.id==='magpie-'+row.id)
    result.set(id,selected ? {providers:providers.filter(p=>p!==selected),
      limits:selected.usage.limits,limitsReadAt:selected.usage.observedAt} : {providers})
  }
  return result
}

export function magpieDecorate(agent,extra) {
  if (!extra) return agent
  const copy={...agent}
  if (extra.limits) {
    copy.limits=extra.limits
    copy.limitsReadAt=extra.limitsReadAt
  }
  if (extra.providers.length) copy.providers=[...(agent.providers||[]),...extra.providers]
  return copy
}
