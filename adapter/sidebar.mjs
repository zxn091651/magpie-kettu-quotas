// Kettu 0.1.76 keeps navigation totals in W, but the global computer
// selector in C is independent of the usage page's date and filters.
let magpieSideSequence=0, magpieSideNative, magpieSideKey
const magpieSideReads=new Map()

// Share the existing daily remote query with the comparison panel. Never
// reuse a result across snapshots, calendar days or native invalidations.
function magpieDayRead(snapshot,host,query) {
  if(host===null || query.dayStarts.length!==2 || query.to<=snapshot.writtenAt)
    return M(host,'usage.summary',query)
  const key=snapshot.writtenAt+'|'+query.from+'|'+query.to
  if(key!==magpieSideKey) {
    magpieSideKey=key
    magpieSideReads.clear()
  }
  if(!magpieSideReads.has(host))
    magpieSideReads.set(host,M(host,'usage.summary',query))
  return magpieSideReads.get(host)
}

function magpieSideScope() {
  const selection=C.getState().hostFilter??null
  const hosts=Sn().filter(G)
  const from=T(Date.now()),to=E(from,1)
  return {selection,hosts,from,to,key:JSON.stringify([from,selection,hosts])}
}

function magpieNativeToday(values) {
  const key=magpieSideScope().key
  if(magpieSideNative?.key!==key) W.setState(values)
  magpieSideNative={key,values}
  magpieSideReads.clear()
  void magpieRefreshToday()
}

async function magpieRefreshToday(chart) {
  const ticket=++magpieSideSequence
  const scope=magpieSideScope()
  const {hosts,from,to,key,selection}=scope
  function apply(values) {
    if(ticket!==magpieSideSequence || key!==magpieSideScope().key) return
    if(values) W.setState(values)
    else if(magpieSideNative?.key===key) W.setState(magpieSideNative.values)
    else void Gn()
  }
  try {
    const snapshot=chart===undefined?await window.kettu.magpieUsage():chart
    if(ticket!==magpieSideSequence) return
    if(!snapshot || snapshot.previewOnly || !hosts.length || snapshot.writtenAt<from ||
       snapshot.writtenAt>=to || !['smart','magpie'].includes(snapshot.mode)) return apply()
    const query={scope:'computer',from,to,dayStarts:[from,to]}
    const context=await magpieContext(hosts,query,snapshot,selection)
    if(ticket!==magpieSideSequence) return
    if(!context || !hosts.includes(context.target)) return apply()
    const replies=await magpieQuery(context,hosts,query,true)
    if(!replies.has(context.target)) return apply()
    let today=0,todayCost=null
    for(const reply of replies.values()) for(const row of reply.days) {
      if(row.day!==0) continue
      today+=row.input+row.output+(row.reasoning??0)+row.cacheRead+row.cacheWrite
      if(row.cost!=null) todayCost=(todayCost??0)+row.cost
    }
    if(!Number.isSafeInteger(today) || today<0 || (todayCost!==null && !Number.isFinite(todayCost))) return apply()
    apply({today,todayCost})
  } catch { apply() }
}
