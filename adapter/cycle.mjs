// Fixed paths only. Poll metadata, not the gateway or full usage history.
export async function magpieRevision() {
  const fs=require('node:fs/promises')
  const {join}=require('node:path')
  const dir=join(require('node:os').homedir(),'.config','magpie-kettu-quotas')
  async function stamp(name) {
    try {
      const st=await fs.lstat(join(dir,name))
      if(st.isFile()) return st.mtimeMs+'-'+st.size
    } catch {}
    return ''
  }
  async function requested() {
    const name='requested-range.json'
    try {
      const st=await fs.lstat(join(dir,name))
      const value=JSON.parse(await fs.readFile(join(dir,name),'utf8'))
      if(!st.isFile() || !Number.isSafeInteger(value.from) || !Number.isSafeInteger(value.to) ||
         value.from>Date.now() || value.to<=value.from || value.to-value.from>36600*86400000) return null
      return {stamp:st.mtimeMs+'-'+st.size,from:value.from,to:value.to}
    } catch { return null }
  }
  return Promise.all([stamp('chart-data.json'),stamp('cards.json'),requested()])
}

// A single desktop snapshot drives all four comparisons. Kettu's own host
// selection, date range and visible page remain untouched.
export async function magpieCollect(snapshot,hosts,requested) {
  const end=new Date(snapshot.writtenAt).setHours(24,0,0,0)
  const queries=[1,7,30,90,365,'all'].map(days=>{
    if(days==='all') {
      const startDate=new Date(end)
      startDate.setFullYear(startDate.getFullYear()-100)
      const start=startDate.setHours(0,0,0,0)
      return {scope:'computer',key:'all',from:start,to:end,dayStarts:[start,end]}
    }
    const dayStarts=Array.from({length:days+1},(_,i)=>{
      const d=new Date(end)
      return d.setDate(d.getDate()-days+i)
    })
    return {scope:'computer',key:String(days),from:dayStarts[0],to:end,dayStarts}
  })
  if(requested && requested.to>requested.from && requested.from<=Date.now()) {
    const from=new Date(requested.from).setHours(0,0,0,0)
    const to=new Date(requested.to).setHours(0,0,0,0)
    if(to>from) {
      const span=Math.ceil((to-from)/86400000)
      const dayStarts=span>18000?[from,to]:Array.from({length:span+1},(_,i)=>{
        const d=new Date(from);return d.setDate(d.getDate()+i)
      })
      queries.push({scope:'computer',key:'custom:'+requested.from+':'+requested.to,
        from:requested.from,to:requested.to,dayStarts})
    }
  }
  const ranges=await Promise.all(queries.map(async query=>{
    const replies=new Map()
    await Promise.all(hosts.map(async host=>{
      try {
        const reply=await C(host,'usage.summary',query)
        if(Array.isArray(reply?.models) && Array.isArray(reply?.days)) replies.set(host,reply)
      } catch { /* Offline hosts must not clear other devices' results. */ }
    }))
    return magpieRemotePreview(snapshot,query,replies,true)
  }))
  const current=ranges.filter(Boolean)
  if(current.length) await window.kettu.magpieRemoteUsage({writtenAt:snapshot.writtenAt,ranges:current})
}

let magpieStamp, magpieCardsStamp, magpieLast, magpieRange='', magpieExpires=0, magpieReading=false
let magpieDirty=false, magpieCollecting=false, magpiePeers='', magpiePending
async function magpieQueue(snapshot,hosts,requested) {
  magpiePending=snapshot && hosts.length ? {snapshot,hosts,requested} : null
  if(magpieCollecting) return
  magpieCollecting=true
  try {
    while(magpiePending) {
      const job=magpiePending
      magpiePending=null
      try {
        const ctx=await magpieContext(job.hosts,{scope:'computer'},job.snapshot)
        if(ctx) await magpieCollect(ctx,job.hosts,job.requested)
      } catch { /* Retry on the next snapshot. */ }
    }
  } finally { magpieCollecting=false }
}
export async function magpieTick() {
  if(magpieReading) return
  magpieReading=true
  try {
    const [stamp,cards,requested]=await window.kettu.magpieRevision()
    if(cards!==magpieCardsStamp) {
      magpieCardsStamp=cards
      if(!stamp) magpieDirty=true
      window.dispatchEvent(new Event('magpie:cards'))
    }
    const hosts=h(m(p.getState()),null).filter(host=>host!==null && H(host))
    const signature=hosts.join('|')
    const rangeKey=requested?requested.from+'-'+requested.to:''
    const changed=stamp!==magpieStamp || signature!==magpiePeers || rangeKey!==magpieRange
    const expired=magpieExpires && Date.now()>magpieExpires
    if(changed || expired) {
      const snapshot=stamp?await window.kettu.magpieUsage():null
      magpieStamp=stamp
      if(snapshot?.writtenAt!==magpieLast || signature!==magpiePeers) {
        magpieLast=snapshot?.writtenAt
        magpiePeers=signature
        magpieRange=rangeKey
        magpieExpires=snapshot?snapshot.writtenAt+Math.max(105000,(snapshot.syncSeconds||15)*1000+45000):0
        magpieDirty=true
        void magpieQueue(snapshot,hosts,requested)
      }
    }
    if(magpieDirty && U && !G && !z.getState().loading && V().length) {
      magpieDirty=false
      Y()
    }
  } catch { /* Native queries remain available during plugin restarts. */ }
  finally { magpieReading=false }
}
if(typeof window!=='undefined' && window.kettu?.magpieRevision && typeof setInterval==='function') {
  setInterval(magpieTick,1000)
  void magpieTick()
}
