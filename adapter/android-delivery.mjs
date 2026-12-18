// DeviceSession can disconnect or lose permission while project names are
// in flight. Keep the delivery decision outside the wire response.
export function androidDelivery(project,readSnapshot,now,forDay,pending) {
  const proposals=new WeakMap()

  function authorized(grant) {
    try {
      const fs=require('node:fs'), {join}=require('node:path')
      const prefs=join(grant.root,'preferences.json')
      const info=fs.lstatSync(prefs)
      if(!info.isFile() || info.size>131072) return false
      const saved=JSON.parse(fs.readFileSync(prefs,'utf8'))
      if(saved.usage!==true || saved.androidUsage!==true ||
         (saved.chartMode??'smart')!==grant.mode || (saved.androidAll===true)!==grant.all) return false
      // Magpie atomically replaces this file. Check the exact file read
      // before the wait without synchronously parsing up to 8 MB again.
      const file=fs.lstatSync(join(grant.root,'chart-data.json'),{bigint:true})
      const age=now()-grant.writtenAt
      return age>=-5000 && age<=grant.maxAge && file.isFile() &&
        ['dev','ino','size','mtimeNs','ctimeNs'].every(k=>file[k]===grant.stat[k])
    } catch { return false }
  }

  async function reply(session,data,query,method='usage.summary') {
    if(session.device?.kind!=='android' || data?.type!=='response' || !data.result) return data
    try {
      if(method==='usage.total') {
        const day=pending.get(session)
        const headline={}
        pending.set(session,headline)
        if(!day?.sum || day.connection!==session.connection ||
           query?.from!==day.from || query.to!==day.to ||
           !Number.isSafeInteger(data.result.total)) return data
        const fresh=await readSnapshot()
        if(!fresh || fresh.mode!==day.mode || fresh.androidAll!==day.all ||
           fresh.delivery.all!==day.grantedAll || fresh.androidProjects!==day.projects ||
           now()<day.at || now()-day.at>30000 ||
           now()>=day.to || now()>day.expires) return data
        const result={...data,result:{...data.result,...day.sum}}
        proposals.set(result,{session,data,grant:fresh.delivery,headline})
        return result
      }
      if(method!=='usage.summary') return data
      const starts=query?.dayStarts
      const day=Array.isArray(starts)?starts.length-2:-1
      const from=starts?.[day],to=starts?.[day+1]
      const calendar=day>=0 && query.scope==='computer' && query.project==null && query.model==null
      const hourly=calendar && !query.clock && to-from===3600000
      // Reserve the refresh before awaiting anything. An older completion
      // must never publish over a newer calendar for this device.
      const ticket={}
      if(!hourly) pending.set(session,ticket)
      const snapshot=await readSnapshot()
      if(!snapshot) return data
      const result=await project(session,data,query,()=>snapshot)
      if(result===data) return data
      const grant=snapshot.delivery
      const daily=calendar && to-from>=22*3600000 && to-from<=26*3600000 && from<=now() && now()<to
      const entry=daily ? {from,to,mode:snapshot.mode,all:snapshot.androidAll,projects:snapshot.androidProjects,
        grantedAll:grant.all,expires:grant.writtenAt+grant.maxAge,sum:forDay(result.result.days,day)} : null
      proposals.set(result,{session,data,grant,ticket,entry})
      return result
    } catch { return data }
  }

  reply.deliver=(session,data,result)=>{
    const proposal=proposals.get(result)
    proposals.delete(result)
    if(session.state==='away' && session.resumable) return session.toDevice(data)
    if(session.state!=='open') return
    if(proposal?.session!==session || proposal.data!==data ||
       (proposal.headline && pending.get(session)!==proposal.headline) ||
       session.device?.kind!=='android' || !authorized(proposal.grant)) return session.toDevice(data)
    const connection=session.connection
    session.toDevice(result)
    const {ticket,entry}=proposal
    if(entry?.sum && pending.get(session)===ticket) pending.set(session,{...entry,connection,at:now()})
  }
  return reply
}
