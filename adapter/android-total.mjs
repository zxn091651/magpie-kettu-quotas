// Android asks for a calendar summary, optionally hourly bars, then today's
// usage.total. Only carry the corresponding day across this one refresh.
export function androidWithTotals(project,readSnapshot,now=Date.now) {
  const pending=new WeakMap()
  function forDay(days,day) {
    const byAgent=Object.create(null)
    const sum={total:0,byAgent,requests:0,turns:0,cost:null,unpricedTokens:0,cacheSaved:0}
    for(const row of days) {
      if(row.day!==day) continue
      const parts=['input','output','reasoning','cacheRead','cacheWrite'].map(k=>row[k]??0)
      if(typeof row.agentId!=='string'||!parts.every(n=>Number.isSafeInteger(n)&&n>=0)) return null
      const tokens=parts.reduce((n,t)=>n+t,0)
      byAgent[row.agentId]=(byAgent[row.agentId]??0)+tokens
      sum.total+=tokens
      for(const key of ['requests','turns','unpricedTokens','cacheSaved']) sum[key]+=row[key]??0
      if(row.cost!=null) sum.cost=(sum.cost??0)+row.cost
    }
    if(!Number.isSafeInteger(sum.total) || ![sum.requests,sum.turns,sum.unpricedTokens].every(Number.isSafeInteger) ||
       !Number.isFinite(sum.cacheSaved) || (sum.cost!==null && !Number.isFinite(sum.cost))) return null
    return sum
  }
  return async function reply(session,data,query,method='usage.summary') {
    if(session.device?.kind!=='android'||data?.type!=='response'||!data.result) return data
    try {
      if(method==='usage.total') {
        const entry=pending.get(session)
        pending.delete(session)
        if(!entry?.sum || query?.from!==entry.from || query.to!==entry.to ||
           now()<entry.at || now()-entry.at>30000 || now()>=entry.to ||
           !Number.isSafeInteger(data.result.total)) return data
        // Recheck both saved consent and snapshot validity after the hourly request.
        const fresh=await readSnapshot()
        if(!fresh || fresh.mode!==entry.mode || fresh.androidAll!==entry.all) return data
        return {...data,result:{...data.result,...entry.sum}}
      }
      if(method!=='usage.summary') return data
      const starts=query?.dayStarts
      const day=Array.isArray(starts)?starts.length-2:-1
      const from=starts?.[day],to=starts?.[day+1]
      // Android's full calendar ends tomorrow, even on a historical page.
      // The intermediate hourly query has no clock and one-hour slots.
      const daily=day>=0 && to-from>=22*3600000 && to-from<=26*3600000
      const hourly=!query?.clock && query?.scope==='computer' && query.project==null &&
        query.model==null && day>=0 && to-from===3600000
      if(hourly) return project(session,data,query,readSnapshot)
      pending.delete(session)
      if(!daily || query.scope!=='computer' || query.project!=null || query.model!=null ||
         !(from<=now() && now()<to)) return project(session,data,query,readSnapshot)
      const entry={from,to,at:now()}
      pending.set(session,entry)
      const snapshot=await readSnapshot()
      if(!snapshot) return data
      const projected=await project(session,data,query,()=>snapshot)
      if(projected!==data) {
        entry.mode=snapshot.mode
        entry.all=snapshot.androidAll
        entry.sum=forDay(projected.result.days,day)
      }
      return projected
    } catch { return data }
  }
}
