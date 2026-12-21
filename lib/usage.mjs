import { open, lstat, readFile, readdir } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { homedir, networkInterfaces } from 'node:os'
import { isIP } from 'node:net'
import { dirname, join } from 'node:path'
import { clientName, duration, modelName, normalizedHost, usageId as id } from './client-usage.mjs'
import { routeHints } from './routes.mjs'
import { usageClient } from '../adapter/agents.mjs'

const quarter = 900000

// Only unique private addresses may corroborate a paired host. Never send
// addresses, names, caller keys or the raw host identifier to the renderer.
function privateAddress(value) {
  if(typeof value!=='string') return ''
  const ip=normalizedHost(value)
  if(isIP(ip)===4 && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip)) return id(ip)
  if(isIP(ip)===6 && /^f[cd]/.test(ip)) return id(ip)
  return ''
}

async function pairedDevices(file,now) {
  const index=new Map()
  const devices=[]
  if(!file) return {index,devices}
  try {
    const stat=await lstat(file)
    if(!stat.isFile() || stat.size>2097152) return {index,devices}
    const {hosts}=JSON.parse(await readFile(file,'utf8'))
    const local=new Set(Object.values(networkInterfaces()).flat().map(n=>privateAddress(n.address)))
    const seen=new Set()
    for(const h of hosts) {
      if(!h || h.removed || !/^[a-f0-9]{32}$/.test(h.id) || !Number.isSafeInteger(h.addedAt)) continue
      if(!seen.has(h.id)) {
        seen.add(h.id)
        const name=[h.name,h.deviceName,h.systemName].find(x=>typeof x==='string' &&
          x.trim() && !isIP(x.trim()) && !/[:/@\\]|\d+\.\d+\.\d+\.\d+/.test(x))
        devices.push({key:id('device|'+h.id),peer:id(now+'|host|'+h.id),
          name:name?.trim().replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,48)||'远程电脑 '+seen.size})
      }
      for(const a of Array.isArray(h.addresses)?h.addresses:[]) {
        const key=privateAddress(a?.host)
        if(!key || local.has(key)) continue
        if(index.has(key) && index.get(key)?.host!==h.id) index.set(key,null)
        else index.set(key,{host:h.id,since:h.addedAt})
      }
    }
    return {index,devices}
  } catch { return {index:new Map(),devices:[]} }
}

export async function pairedAddresses(file) {
  return (await pairedDevices(file,Date.now())).index
}

function event(row) {
  if (!(row?.status>=200 && row.status<300) || row.handed_on) return
  const at=Date.parse(row.t)
  const values=[row.in??0,row.out??0,row.cache_read??0,row.cache_write??0,row.cache_write_1h??0]
  if (!(at>0) || !values.every(v=>Number.isSafeInteger(v) && v>=0 && v<=1e10) ||
      values[4]>values[3] || !values.some(Boolean)) return
  const [input,output,cacheRead,cacheWrite,cacheWrite1h]=values
  // Magpie includes reasoning in output, and the one-hour write in cache_write.
  const session=id(row.native_session)||id(row.session)
  const alias=id(row.session)
  const provider=id(row.provider)
  const loopback=!row.via && /^(?:(?:::ffff:)?127(?:\.\d{1,3}){3}|::1)$/i.test(row.client_ip??'')
  const response=id(row.response_id) || (row.route_id ? id(row.t+'|'+row.route_id) : '')
  // Response identifiers are scoped to the upstream provider.
  const key=response ? [provider,modelName(row.model),response].join('|') : ''
  const agent=row.agent==='claude'?'claude-code':row.agent==='agy'?'antigravity':
    ['codex','claude-code','t3code','claude-desktop','antigravity','opencode'].includes(row.agent)?row.agent:''
  return {at,model:modelName(row.model),session,alias,key,agent,usageClient:clientName(row.agent),hasProvider:!!provider,loopback,client:privateAddress(row.client_ip),
    input,output,cacheRead,cacheWrite,cacheWrite1h,
    duration:duration(row.ms),auxiliary:!!row.kind && row.kind!=='composer_predictions'}
}

// Re-read from the last complete newline. No raw lines or session identifiers on disk.
export function logReader(file, limit=128*1024*1024) {
  const maxBytes=Math.max(0,Number.isFinite(limit)?Math.floor(limit):128*1024*1024)
  const maxRows=120000
  let inode, offset=0, rows=[], skipped=0, truncated=false, stamp, tail
  const archiveCache=new Map()
  const archivePattern=/^usage-(\d+)\.jsonl(\.gz)?$/

  function archiveParser(drop=false) {
    return {rows:[],skipped:0,drop,remainder:Buffer.alloc(0)}
  }

  function parseArchiveLine(state,line) {
    if(state.drop) { state.drop=false; return }
    if(!line.length) return
    try {
      const item=event(JSON.parse(line.toString('utf8')))
      if(item) state.rows.push(item)
    } catch { state.skipped++ }
  }

  function consumeArchive(state,chunk) {
    if(!chunk.length) return
    const block=state.remainder.length ? Buffer.concat([state.remainder,chunk]) : chunk
    let p=0, end
    while((end=block.indexOf(10,p))!==-1) {
      parseArchiveLine(state,block.subarray(p,end))
      p=end+1
    }
    state.remainder=block.subarray(p)
    if(state.remainder.length>1024*1024) throw Error('oversized log line')
  }

  function finishArchive(state,complete=true) {
    if(complete && state.remainder.length) parseArchiveLine(state,state.remainder)
    state.remainder=Buffer.alloc(0)
  }

  async function scanArchives() {
    const dir=join(dirname(file),'usage-archive')
    let dirStat
    try { dirStat=await lstat(dir) }
    catch(error) { if(error.code==='ENOENT') return []; return [] }
    if(dirStat.isSymbolicLink() || !dirStat.isDirectory()) return []
    let names
    try { names=await readdir(dir) } catch { return [] }
    const entries=[]
    for(const name of names) {
      const match=archivePattern.exec(name)
      if(!match) continue
      const path=join(dir,name)
      let stat
      try { stat=await lstat(path) } catch { continue }
      if(stat.isSymbolicLink() || !stat.isFile()) continue
      entries.push({name,path,number:Number(match[1]),gzip:!!match[2],ino:stat.ino,
        size:stat.size,mtimeMs:stat.mtimeMs})
    }
    entries.sort((a,b)=>a.number-b.number || a.name.localeCompare(b.name))
    const live=new Set(entries.map(entry=>entry.name))
    for(const name of archiveCache.keys()) if(!live.has(name)) archiveCache.delete(name)
    return entries
  }

  async function readArchive(entry,budget) {
    const key=[entry.name,entry.ino,entry.size,entry.mtimeMs].join('|')
    const cached=archiveCache.get(entry.name)
    if(cached?.key===key && ((!cached.truncated && cached.bytes<=budget) || cached.limit===budget)) return cached
    if(budget<=0) return {rows:[],skipped:0,bytes:0,truncated:entry.size>0,key,limit:budget}
    let used=0, wasTruncated=false, parsed
    if(entry.gzip) {
      const input=createReadStream(entry.path)
      const gunzip=createGunzip()
      input.on('error',error=>gunzip.destroy(error))
      const stream=input.pipe(gunzip)
      let stopped=false
      const state=archiveParser()
      try {
        for await(const chunk of stream) {
          if(used+chunk.length>budget) {
            const take=budget-used
            if(take>0) consumeArchive(state,chunk.subarray(0,take))
            used+=take
            wasTruncated=true
            stopped=true
            break
          }
          consumeArchive(state,chunk)
          used+=chunk.length
        }
        finishArchive(state,!wasTruncated)
      } catch(error) { if(!stopped) throw error }
      finally { input.destroy(); gunzip.destroy() }
      parsed=state
    } else {
      const fd=await open(entry.path,'r')
      const start=Math.max(0,entry.size-budget)
      const state=archiveParser(start>0)
      try {
        let pos=start
        while(pos<entry.size) {
          const chunk=Buffer.alloc(Math.min(entry.size-pos,512*1024))
          const {bytesRead}=await fd.read(chunk,0,chunk.length,pos)
          if(!bytesRead) break
          consumeArchive(state,chunk.subarray(0,bytesRead))
          used+=bytesRead
          pos+=bytesRead
        }
        wasTruncated=start>0
        finishArchive(state)
      } finally { await fd.close() }
      parsed=state
    }
    const result={rows:parsed.rows,skipped:parsed.skipped,bytes:used,truncated:wasTruncated,key,limit:budget}
    archiveCache.set(entry.name,result)
    return result
  }

  async function readActive() {
    let stat
    try { stat=await lstat(file) }
    catch(error) {
      if(error.code==='ENOENT') {
        inode=undefined; offset=0; rows=[]; skipped=0; truncated=false; stamp=undefined; tail=undefined
        return null
      }
      throw error
    }
    if(!stat.isFile()) throw Error('usage file')
    const fd=await open(file,'r')
    try {
      const {ino,size,mtimeMs}=await fd.stat()
      async function marker(pos) {
        const b=Buffer.alloc(Math.min(pos,128))
        await fd.read(b,0,b.length,pos-b.length)
        return b
      }
      if(ino!==inode || size<offset || (size===offset && stamp!==mtimeMs) ||
          (offset && !(await marker(offset)).equals(tail)) || size-offset>maxBytes) {
        offset=Math.max(0,size-maxBytes)
        rows=[]; skipped=0; inode=ino; truncated=offset>0
        tail=await marker(offset)
      }
      const start=offset
      let drop=start>0 && tail.at(-1)!==10
      let remainder=Buffer.alloc(0)
      for(let pos=start;pos<size;) {
        const chunk=Buffer.alloc(Math.min(size-pos,512*1024))
        const {bytesRead}=await fd.read(chunk,0,chunk.length,pos)
        if(!bytesRead) throw Error('log changed')
        const block=Buffer.concat([remainder,chunk.subarray(0,bytesRead)])
        let p=0, end
        while((end=block.indexOf(10,p))!==-1) {
          if(!drop && end>p) {
            try {
              const item=event(JSON.parse(block.toString('utf8',p,end)))
              if(item) rows.push(item)
            } catch { skipped++ }
          }
          drop=false
          p=end+1
        }
        remainder=block.subarray(p)
        if(remainder.length>1024*1024) throw Error('oversized log line')
        pos+=bytesRead
        offset=pos-remainder.length
        tail=await marker(offset)
        if(rows.length>maxRows) { rows=rows.slice(-maxRows); truncated=true }
      }
      stamp=mtimeMs
      return {rows,skipped,truncated,bytes:Math.min(size,maxBytes)}
    } catch(error) { inode=undefined; throw error }
    finally { await fd.close() }
  }

  return async () => {
    const active=await readActive()
    const archives=await scanArchives()
    if(!active && archives.length===0) {
      const error=Error('usage file')
      error.code='ENOENT'
      throw error
    }
    const activeRows=active?.rows??[]
    const result=[...activeRows]
    let bytes=active?.bytes??0
    let totalSkipped=active?.skipped??0
    let wasTruncated=active?.truncated??false
    let remainingRows=Math.max(0,maxRows-result.length)
    let remainingBytes=Math.max(0,maxBytes-bytes)
    for(const entry of archives.slice().reverse()) {
      if(remainingRows===0 || remainingBytes===0) { wasTruncated=true; break }
      let archive
      try { archive=await readArchive(entry,remainingBytes) }
      catch { totalSkipped++; continue }
      totalSkipped+=archive.skipped
      bytes+=archive.bytes
      remainingBytes=Math.max(0,maxBytes-bytes)
      if(archive.truncated) wasTruncated=true
      const take=archive.rows.length>remainingRows ? archive.rows.slice(-remainingRows) : archive.rows
      if(take.length<archive.rows.length) wasTruncated=true
      result.push(...take)
      remainingRows=Math.max(0,maxRows-result.length)
    }
    result.sort((a,b)=>a.at-b.at)
    return {rows:result,skipped:totalSkipped,truncated:wasTruncated}
  }
}

async function nativeUsage(file) {
  if(!(await lstat(file)).isFile()) throw Error('usage database')
  const db=globalThis.Bun
    ? new (await import('bun:sqlite')).Database(file,{readonly:true,create:false})
    : new (await import('node:sqlite')).DatabaseSync(file,{readOnly:true})
  try {
    db.exec('PRAGMA query_only=ON')
    const statement=db.prepare('SELECT agent_id,project,turn,session_id,model,at,input,output,reasoning,cache_read,cache_write,cache_write_1h,cost FROM usage WHERE source = ? ORDER BY at LIMIT 200001')
    try {
      const result=statement.all('kettu')
      if(result.length>200000) throw Error('too many native rows')
      return result
    } finally { statement.finalize?.() }
  } finally { db.close() }
}

async function nativeLogUsage(file) {
  const db=globalThis.Bun
    ? new (await import('bun:sqlite')).Database(file,{readonly:true,create:false})
    : new (await import('node:sqlite')).DatabaseSync(file,{readOnly:true})
  try {
    db.exec('PRAGMA query_only=ON')
    const statement=db.prepare('SELECT agent_id,project,turn,session_id,model,at,input,output,reasoning,cache_read,cache_write,cache_write_1h,cost FROM usage WHERE source = ? ORDER BY at LIMIT 200001')
    try {
      const result=statement.all('log')
      if(result.length>200000) return []
      return result
    } finally { statement.finalize?.() }
  } finally { db.close() }
}

// Compare disjoint fields. The 1h cache write is already part of cacheWrite.
const vector = r => [r.input,r.output,r.cacheRead,r.cacheWrite-r.cacheWrite1h,r.cacheWrite1h]
const total = v => v.reduce((a,b)=>a+b,0)
const empty = () => [0,0,0,0,0]
function accumulate(v,part,sign=1) {
  for(let i=0;i<5;i++) v[i]+=sign*part[i]
}

// A native turn can contain many requests. Look for a contiguous run with
// identical counters, including when another request preceded the turn.
function exactRun(items,want) {
  const v=empty(), target=total(want)
  if(!target) return
  let left=0
  for(let right=0;right<items.length;right++) {
    accumulate(v,vector(items[right]))
    while(total(v)>target) accumulate(v,vector(items[left++]),-1)
    if(v.every((n,i)=>n===want[i])) return items.slice(left,right+1)
  }
}

// Each position has its own price. Unused credit can only cover that same
// counter, including when comparing rows with missing session identifiers.
function overlap(items,budget) {
  if(!items.length || !total(budget)) return
  for(const {left} of items) {
    for(let i=0;i<budget.length;i++) {
      const used=Math.min(budget[i],left[i])
      budget[i]-=used
      left[i]-=used
    }
  }
}

// A configured URL is corroboration only. It never links unrelated sessions,
// and a newer setting cannot vouch for older requests.
function routeEvidence(row,calls,hints) {
  const primary=calls.filter(c=>!c.auxiliary)
  if(!primary.length) return ''
  const family=row.agent_id?.split('~')[0]
  if(!['codex','claude-code'].includes(family)) return 'session'
  if(primary.some(c=>c.agent && c.agent!==family)) return 'conflict'
  const hint=hints[row.agent_id]
  if(!hint || primary.some(c=>c.at<hint.modified)) return 'session'
  if(hint.kind==='other') return 'conflict'
  return hint.kind==='magpie' && primary.some(c=>c.agent===family)?'address':'session'
}

// Only retain a digest and a start time. A missing or ambiguous live session
// must not change the classification of historical calls.
async function runningSessions(folder,now) {
  async function load(name,limit) {
    const file=join(folder,name+'.json')
    const stat=await lstat(file)
    if(!stat.isFile() || stat.size>limit) return
    return JSON.parse(await readFile(file,'utf8'))
  }
  const live=await load('running-sessions',1048576)
  if(!live?.sessions?.length || live.gracefulShutdown!==false) return new Map()
  const sessions=await load('sessions',33554432)
  const active=new Map(live.sessions.filter(s=>s.sessionId && !s.waitingForUser &&
    Number.isSafeInteger(s.startedAt) && s.startedAt<=now && now-s.startedAt<2*86400000)
    .map(s=>[s.sessionId,s.startedAt]))
  const result=new Map()
  for(const s of sessions.sessions) {
    const key=id(s.acpSessionId)
    if(!key || !active.has(s.id) || s.projectPath?.startsWith('kettu-host:')) continue
    const agent=usageClient(s.agentId?.split('~')[0])
    if(agent) result.set(key,result.has(key)?null:{agent,start:active.get(s.id)})
  }
  return result
}

const findRun=(calls,want)=>exactRun(calls,want) ?? (calls.some(c=>c.auxiliary)
  ?exactRun(calls.filter(c=>!c.auxiliary),want):null)

// The next native turn is only a candidate. Prefer an exact contiguous
// subsequence. In particular a tiny later turn cannot swallow a large log.
function clientSettlement(row,items,gateway,add) {
  items.sort((a,b)=>a.at-b.at)
  const hour=row.cache_write_1h??0
  const want=[row.input,row.output+(row.reasoning??0),row.cache_read,row.cache_write-hour,hour]
  const emit=(item,state)=>add(item,state,vector(item),1,state==='settled'?row:undefined)
  if(gateway) {
    // This turn was replaced. Never consume client counts against native
    // tokens which are no longer in the merged view. A complementary run
    // (gateway 10 + client 90 = native 100) is independent evidence.
    const gap=want.map((n,i)=>n-gateway[i])
    const complement=gap.every(n=>n>=0) && exactRun(items,gap)
    if(complement) {
      const separate=new Set(complement)
      for(const item of complement) emit(item,'extra')
      items=items.filter(item=>!separate.has(item))
    }
    if(!items.length) return
  }
  const exact=exactRun(items,gateway??want)
  if(exact) {
    const selected=new Set(exact)
    for(const item of items) emit(item,selected.has(item)?'settled':'extra')
    return
  }
  // A client and the host can account for a multi-request turn differently.
  // Bound approximate coverage by both the last request and the whole turn.
  const last=items.at(-1)
  const n=items.reduce((sum,r)=>sum+total(vector(r)),0)
  const gapMs=row.at-last.at-duration(last.duration)
  if(!gateway && items.length>1 && gapMs<=120000 && total(want)>0 &&
     Math.abs(n-total(want))<=total(want)*0.2) {
    for(const item of items) emit(item,'settled')
    return
  }
  // A plausible but non-identical group gets bounded per-field credit.
  // Very distant calls or a gross mismatch remain independent.
  const entries=items.map(item=>({item,left:vector(item)}))
  if(gapMs<=600000 && n<=2*total(want)) overlap(entries,[...(gateway??want)])
  for(const {item,left} of entries) {
    const used=vector(item).map((v,i)=>v-left[i])
    add(item,'settled',used,1,row)
    add(item,'extra',left,total(used)?0:1)
  }
}

export function reconcile(events,native,now=Date.now(),reliableFrom=0,hints={},addresses=new Map(),running=new Map(),clients=[]) {
  const days=new Map(),seen=new Set(),buckets=new Map()
  const evidence=new Map(),adopted=new Map()
  const localSessions=new Set()
  const sessionAgents=new Map()
  const sessionProjects=new Map()
  let repeats=0
  function day(at,model) {
    const date=new Date(at).setHours(0,0,0,0),key=date+'|'+model
    if(!days.has(key)) days.set(key,{date,model,sessions:new Map(),calls:[]})
    return days.get(key)
  }
  function session(group,key) {
    if(!group.sessions.has(key)) group.sessions.set(key,{turns:[],items:[],budget:empty()})
    return group.sessions.get(key)
  }
  function add(item,state,v,requests=1,turn) {
    if(!total(v)) return
    const q=Math.floor(item.at/quarter), model=item.model
    // Preserve the local match. Other sessions get only a per-snapshot digest.
    const known=localSessions.has(item.session)||localSessions.has(item.alias)
    const candidate=!known && item.session && !item.fromLog ?id(now+'|'+item.session):''
    const local=!!(known||item.loopback||state==='ongoing')
    const paired=!local && addresses.get(item.client)
    const peer=paired && item.at>=paired.since?id(now+'|host|'+paired.host):''
    const clientAgent=peer && ['codex','claude-code','t3code','claude-desktop','antigravity','opencode'].includes(item.agent)?item.agent:''
    const turnAgent=turn?.agent_id
    const owner=turnAgent??sessionAgents.get(localSessions.has(item.session)?item.session:item.alias)
    // An exact turn wins. Calls outside that turn (including other models)
    // inherit a project only if all known session identifiers agree.
    const primary=sessionProjects.get(item.session), alias=sessionProjects.get(item.alias)
    const projectKey=turn?id(turn.project):
      primary===undefined?alias:alias===undefined||alias===primary?primary:null
    const family=usageClient(owner?.split('~')[0])
    const client=turnAgent && family ? family : usageClient(item.usageClient??item.agent)||family
    const profile=family && client===family && owner.includes('~') ? id(owner) : ''
    const key=[q,model,state,candidate,local,peer,clientAgent,client,profile,projectKey,item.fromLog].join('|')
    if(!buckets.has(key)) buckets.set(key,{q,model,state,local,...(candidate?{candidate}:{}),
      ...(projectKey?{projectKey}:{}),...(item.fromLog?{fromLog:true,cost:0}:{}),
      ...(client?{client}:{}),...(profile?{profile}:{}),
      ...(peer?{peer,clientAgent}:{}),requests:0,input:0,output:0,cacheRead:0,cacheWrite:0,cacheWrite1h:0})
    const b=buckets.get(key)
    if(item.fromLog) b.cost=b.cost===null || item.cost==null?null:b.cost+item.cost*total(v)/total(vector(item))
    b.requests+=requests
    b.input+=v[0]; b.output+=v[1]; b.cacheRead+=v[2]
    b.cacheWrite+=v[3]+v[4]; b.cacheWrite1h+=v[4]
  }
  for(const row of native??[]) {
    if(row.at>now) continue
    const group=day(row.at,modelName(row.model))
    const sessionKey=id(row.session_id)
    if(sessionKey) {
      localSessions.add(sessionKey)
      const projectKey=id(row.project)
      if(!sessionProjects.has(sessionKey)) sessionProjects.set(sessionKey,projectKey)
      else if(sessionProjects.get(sessionKey)!==projectKey) sessionProjects.set(sessionKey,null)
      if(!sessionAgents.has(sessionKey)) sessionAgents.set(sessionKey,row.agent_id)
      else if(sessionAgents.get(sessionKey)!==row.agent_id) sessionAgents.set(sessionKey,null)
    }
    const s=session(group,sessionKey)
    const hour=row.cache_write_1h??0
    s.turns.push({row,at:row.at,want:[row.input,row.output+(row.reasoning??0),row.cache_read,row.cache_write-hour,hour],calls:[]})
  }
  for(const item of events) {
    if(item.at>now) continue
    if(item.key && seen.has(item.key)) { repeats++; continue }
    if(item.key) seen.add(item.key)
    if(!native) { add(item,'pending',vector(item)); continue }
    day(item.at,item.model).calls.push(item)
  }
  const carry=new Map()
  for(const group of days.values()) {
    const {sessions,calls}=group
    for(const s of sessions.values()) s.turns.sort((a,b)=>a.at-b.at)
    const next=new Date(group.date)
    next.setDate(next.getDate()+1)
    const tomorrow=days.get(+next+'|'+group.model)?.sessions
    for(const item of calls.sort((a,b)=>a.at-b.at)) {
      const key=sessions.get(item.session)?.turns.length?item.session:
        sessions.get(item.alias)?.turns.length?item.alias:item.session||''
      const s=session(group,key)
      const turn=key && s.turns[lowerBound(s.turns,item.at)]
      // Avoid subtracting across unidentified sessions just because the model matches.
      if(!key && item.hasProvider) { add(item,'extra',vector(item)); continue }
      if(turn) turn.calls.push(item)
      else {
        const active=running.has(item.session)?running.get(item.session):running.get(item.alias)
        if(active && !item.auxiliary && !addresses.get(item.client) &&
          item.at>=active.start && active.agent===usageClient(item.usageClient??item.agent)) {
          add(item,'ongoing',vector(item))
          continue
        }
        const entry={item,left:vector(item)}
        s.items.push(entry)
        // Only the unassigned tail can belong to tomorrow's first turn.
        const owner=tomorrow?.get(item.session)?.turns.length?item.session:item.alias
        const first=owner && tomorrow?.get(owner)?.turns[0]
        if(first && (!s.turns.length || owner===key)) {
          if(!carry.has(first)) carry.set(first,[])
          carry.get(first).push(entry)
        }
      }
    }
  }
  for(const [turn,tail] of carry) {
    if(findRun(turn.calls,turn.want) || modelName(turn.row.model)==='unknown') continue
    const run=findRun([...tail.map(e=>e.item),...turn.calls],turn.want)
    if(!run || routeEvidence(turn.row,run,hints)==='conflict') continue
    const exact=new Set(run)
    const previous=tail.filter(e=>exact.has(e.item))
    for(const e of previous) e.claimed=true
    turn.calls=[...previous.map(e=>e.item),...turn.calls]
  }
  for(const {sessions} of days.values()) {
    for(const s of sessions.values()) {
      s.items=s.items.filter(e=>!e.claimed)
      for(const {row,calls,want} of s.turns) {
        const run=findRun(calls,want)
        // Claim only the corresponding turn, not the entire model/session.
        // Auxiliary calls alone do not establish a route for the main request.
        const route=routeEvidence(row,calls,hints)
        const linked=row.at>=reliableFrom && modelName(row.model)!=='unknown' && (route==='address'||route==='session')
        if(run || linked) {
          evidence.set(row,route==='address'?'address':run?'exact':'session')
          if(clients.length) {
            const credit=empty()
            for(const c of run??calls) accumulate(credit,vector(c))
            adopted.set(row,credit)
          }
          const exact=new Set(run)
          for(const c of calls) {
            const state=exact.has(c)?'matched':run?'extra':'linked'
            add(c,state,vector(c),1,state==='extra'?undefined:row)
          }
        } else {
          if(route==='conflict') evidence.set(row,'conflict')
          accumulate(s.budget,want)
          for(const item of calls) {
            if(route==='conflict' && item.hasProvider) add(item,'extra',vector(item))
            else s.items.push({item,left:vector(item)})
          }
        }
      }
      s.items.sort((a,b)=>a.item.at-b.item.at)
      overlap(s.items,s.budget)
    }
    // Unidentified rows can only use unconsumed counters of this model/day.
    // Do not cancel one identified session against another.
    const unknown=sessions.get('')
    if(unknown) {
      const remaining=empty()
      for(const [key,s] of sessions) if(key) {
        if(total(unknown.budget)) overlap(s.items.filter(x=>!x.item.hasProvider),unknown.budget)
        accumulate(remaining,s.budget)
      }
      overlap(unknown.items,remaining)
    }
    for(const s of sessions.values()) for(const {item,left} of s.items) {
      const covered=vector(item).map((n,i)=>n-left[i])
      add(item,'pending',covered)
      // A partial token adjustment is not another complete API request.
      add(item,'extra',left,total(covered)?0:1)
    }
  }
  // A client log describes the same calls as a native turn, not a second
  // upstream. Do this after gateway reconciliation so it can never replace
  // a turn, change its route evidence, or consume a different profile's budget.
  if(clients.length) {
    const bySession=new Map(),gateway=new Map(),claimed=new Set()
    const index=(map,key,value)=>{
      if(!key) return
      if(!map.has(key)) map.set(key,[])
      map.get(key).push(value)
    }
    const sessionKey=(session,family)=>session && family?session+'|'+family:''
    for(const r of native??[]) if(r.at<=now) {
      const key=sessionKey(id(r.session_id),clientName(r.agent_id?.split('~')[0]))
      if(!key) continue
      if(!bySession.has(key)) bySession.set(key,new Map())
      index(bySession.get(key),modelName(r.model),r)
    }
    for(const models of bySession.values()) for(const rows of models.values()) rows.sort((a,b)=>a.at-b.at)
    const callKey=(r,session,model)=>session && [session,model,r.input,r.output,r.cacheRead,r.cacheWrite].join('|')
    for(const r of events) if(r.at<=now) {
      index(gateway,callKey(r,r.session,r.model),r)
      if(r.alias!==r.session) index(gateway,callKey(r,r.alias,r.model),r)
    }
    const groups=new Map(),late=new Map()
    function assign(item,turn,state) {
      if(turn) index(groups,turn,item)
      else add(item,state,vector(item))
    }
    const baseName=name=>name.replace(/-\d{8}$/,'')
    const effortBase=name=>baseName(name).replace(/-(?:minimal|low|medium|high|xhigh)$/,'')
    for(const r of [...clients].sort((a,b)=>a.at-b.at)) {
      if(r.at>now || (r.key && seen.has(r.key))) continue
      if(r.key) seen.add(r.key)
      const key=r.session
      const models=r.host?null:bySession.get(sessionKey(key,r.agent))
      let model=r.model==='unknown' && models?.size===1?models.keys().next().value:r.model
      if(models && !models.has(model)) {
        const aliases=[...models.keys()].filter(m=>
          (m===effortBase(model) && model!==effortBase(model)) ||
          (baseName(m)===baseName(model) && (m===baseName(m) || model===baseName(model))))
        if(aliases.length===1) model=aliases[0]
      }
      const calls=gateway.get(callKey(r,key,model))??[]
      const duplicate=calls.find(c=>!claimed.has(c) &&
        (Math.abs(c.at-r.at)<10000 || Math.abs(c.at+duration(c.duration)-r.at)<2000 ||
          Math.abs(r.at+duration(r.duration)-c.at)<2000) &&
        (!c.usageClient || c.usageClient===r.agent) &&
        (r.host?c.client===r.host:!addresses.get(c.client)))
      if(duplicate) {claimed.add(duplicate);continue}
      const same=models?.get(model)??[]
      const next=lowerBound(same,r.at)
      const turn=same[next]?.at-r.at<=86400000?same[next]:null
      const prior=same[next-1]
      const live=!r.host && running.get(key)
      const inFlight=(live && r.at>=live.start && live.agent===r.agent) ||
        same[next-1]?.at>=new Date(r.at).setHours(0,0,0,0)
      const item={...r,model,fromLog:true,session:r.host?'':key,alias:'',client:r.host,loopback:!r.host}
      const state=!native?'pending':inFlight?'ongoing':!key && !r.host?'unverified':'extra'
      if(prior && r.at-prior.at<=3000 && (!turn || prior.agent_id===turn.agent_id))
        index(late,prior,{item,turn,state})
      else assign(item,turn,state)
    }
    // Delay the boundary decision until all trailing requests are present.
    // Only a complete five-counter match may move them into the previous turn.
    for(const [prior,tail] of late) {
      const h=prior.cache_write_1h??0
      const want=[prior.input,prior.output+(prior.reasoning??0),prior.cache_read,prior.cache_write-h,h]
      const earlier=(groups.get(prior)??[]).sort((a,b)=>a.at-b.at)
      const run=new Set(exactRun([...earlier,...tail.map(e=>e.item)],want))
      for(const {item,turn,state} of tail) assign(item,run.has(item)?prior:turn,state)
    }
    for(const [turn,items] of groups) {
      clientSettlement(turn,items,adopted.get(turn),add)
    }
  }
  const records=[],covered=new Map()
  for(const row of native??[]) {
    if(row.at>now) continue
    const q=Math.floor(row.at/quarter),model=modelName(row.model)
    const route=evidence.get(row),replaced=!!route && route!=='conflict'
    records.push({q,model,state:'native',requests:1,replaced,route,
      input:row.input,output:row.output+(row.reasoning??0),cacheRead:row.cache_read,
      cacheWrite:row.cache_write,cacheWrite1h:row.cache_write_1h??0,cost:row.cost})
    if(!replaced) continue
    // Opaque grouping keys only. Never persist paths, agent names or session IDs.
    const agent=id(row.agent_id),project=id(row.project)
    const key=[q,model,agent,project,row.cost!=null].join('|')
    if(!covered.has(key)) covered.set(key,{q,model,agent,project,state:'covered',requests:0,
      input:0,output:0,reasoning:0,cacheRead:0,cacheWrite:0,cacheWrite1h:0,turns:0,cost:null})
    const b=covered.get(key)
    b.requests++; b.turns+=row.turn??0
    b.input+=row.input; b.output+=row.output; b.reasoning+=row.reasoning??0
    b.cacheRead+=row.cache_read; b.cacheWrite+=row.cache_write; b.cacheWrite1h+=row.cache_write_1h??0
    if(row.cost!=null) b.cost=(b.cost??0)+row.cost
  }
  return {version:2,writtenAt:now,db:native!==null,repeats,records,covered:[...covered.values()],buckets:[...buckets.values()]}
}

function lowerBound(rows,at) {
  let lo=0, hi=rows.length
  while(lo<hi) {
    const mid=(lo+hi)>>>1
    if(rows[mid].at<at) lo=mid+1
    else hi=mid
  }
  return lo
}

export function reconcileWithLogs(rows,native,nativeLogs,now,reliableFrom=0,hints={},addresses=new Map(),running=new Map(),clients=[]) {
  if(!nativeLogs?.length || native===null) return reconcile(rows,native,now,reliableFrom,hints,addresses,running,clients)
  const validLogs=nativeLogs.filter(r=>r && r.at<=now && typeof r.agent_id==='string' && r.agent_id)
  if(!validLogs.length) return reconcile(rows,native,now,reliableFrom,hints,addresses,running,clients)
  const logAgents=[...new Set(validLogs.map(r=>r.agent_id))].sort()
  const logAgentSet=new Set(logAgents)
  const logHarnesses=new Set(logAgents.map(a=>a.split('~')[0]))
  const byModel=new Map()
  for(const row of validLogs) {
    const model=modelName(row.model)
    if(!byModel.has(model)) byModel.set(model,[])
    byModel.get(model).push({row,used:false,vec:vector({
      input:row.input,output:row.output+(row.reasoning??0),cacheRead:row.cache_read,
      cacheWrite:row.cache_write,cacheWrite1h:row.cache_write_1h??0})})
  }
  const sameVec=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i])
  const matchedCalls=new Set()
  const logBuckets=new Map()
  for(const r of [...rows].sort((a,b)=>a.at-b.at)) {
    if(r.at>now || addresses.get(r.client)) continue
    const model=modelName(r.model)
    const list=byModel.get(model)
    if(!list) continue
    const v=vector(r)
    const lo=lowerBound(list.map(e=>e.row),r.at-120000)
    let best=null,bestScore=Infinity
    for(let i=lo;i<list.length;i++) {
      const entry=list[i]
      const diff=entry.row.at-r.at
      if(diff>120000) break
      if(entry.used || !sameVec(entry.vec,v)) continue
      const sessMatch=r.session && id(entry.row.session_id)===r.session
      const score=(sessMatch?0:1000000)+Math.abs(diff)
      if(score<bestScore) { bestScore=score; best=entry }
    }
    if(!best) continue
    best.used=true
    matchedCalls.add(r)
    const q=Math.floor(r.at/quarter)
    const key=[q,model,'matched','log'].join('|')
    if(!logBuckets.has(key)) logBuckets.set(key,{q,model,state:'matched',logMatched:true,local:true,
      requests:0,input:0,output:0,cacheRead:0,cacheWrite:0,cacheWrite1h:0})
    const b=logBuckets.get(key)
    b.requests++; b.input+=v[0]; b.output+=v[1]; b.cacheRead+=v[2]; b.cacheWrite+=v[3]+v[4]; b.cacheWrite1h+=v[4]
  }
  const remainingRows=rows.filter(r=>!matchedCalls.has(r))
  const remainingNative=native.filter(r=>!logAgentSet.has(r.agent_id))
  const remainingClients=clients.filter(r=>!logHarnesses.has(r.agent))
  const base=reconcile(remainingRows,remainingNative,now,reliableFrom,hints,addresses,running,remainingClients)
  const logRecords=validLogs.map(row=>({
    q:Math.floor(row.at/quarter),model:modelName(row.model),state:'native',requests:1,replaced:false,route:null,
    input:row.input,output:row.output+(row.reasoning??0),cacheRead:row.cache_read,
    cacheWrite:row.cache_write,cacheWrite1h:row.cache_write_1h??0,cost:row.cost,
  }))
  return {...base,logAgents,records:[...base.records,...logRecords],buckets:[...base.buckets,...logBuckets.values()]}
}

export function usageReader(log=join(homedir(),'.config','magpie','usage.jsonl'),db,origin,
  hostsFile=!db && process.env.APPDATA ? join(process.env.APPDATA,'Kettu','remote','hosts.json') : null,clients) {
  const read=logReader(log)
  const reader=async (now=Date.now(),remote,maxAge,clientReady=false) => {
    const logs=clients?.read(now,clientReady)
    const {rows,skipped,truncated}=await read().catch(e=>{
      if(e.code==='ENOENT' && logs) return {rows:[],skipped:0,truncated:false}
      throw e
    })
    const dbFile=db??join(process.env.APPDATA,'Kettu','state','usage.db')
    let native=null,nativeLogs=[]
    try {
      native=await nativeUsage(dbFile)
      nativeLogs=await nativeLogUsage(dbFile).catch(()=>[])
    } catch {}
    // A size cap can cut off the oldest day. Later days still have route
    // evidence. A broken line has no reliable date.
    const reliableFrom=skipped?Infinity:truncated&&rows.length?new Date(rows[0].at).setHours(24,0,0,0):0
    const hints=native && origin?await routeHints(origin).catch(()=>({})):{}
    const {index,devices}=await pairedDevices(hostsFile,now)
    await applyComparisons(devices,hostsFile,now,remote,maxAge)
    const running=native?await runningSessions(db?dirname(db):join(process.env.APPDATA,'Kettu','state'),now).catch(()=>new Map()):undefined
    const snapshot=reconcileWithLogs(rows,native,nativeLogs,now,reliableFrom,hints,index,running,logs?.rows)
    if(logs) snapshot.logStatus=logs.status
    if(snapshot.buckets.length>40000) {
      const base=snapshot.buckets.filter(b=>!b.fromLog)
      if(base.length>40000) throw Error('usage snapshot too large')
      const recent=snapshot.buckets.filter(b=>b.fromLog).sort((a,b)=>b.q-a.q)
      snapshot.buckets=base.concat(recent.slice(0,40000-base.length))
      snapshot.logStatus='partial'
    }
    const endpoints=Object.fromEntries(Object.entries(hints).map(([agent,h])=>[agent,h.kind]))
    return {...snapshot,skipped,truncated,endpoints,devices}
  }
  reader.remote=async(snapshot,remote,maxAge)=>{
    const devices=snapshot.devices.map(({comparison,comparisons,...device})=>device)
    await applyComparisons(devices,hostsFile,Date.now(),remote,maxAge)
    return {...snapshot,devices}
  }
  return reader
}

async function applyComparisons(devices,hostsFile,now,remote,maxAge=105000) {
  if(!remote || !Number.isSafeInteger(remote.writtenAt) || now<remote.writtenAt ||
     now-remote.writtenAt>maxAge || !devices.length) return
  const end=new Date(now).setHours(24,0,0,0)
  const previous=await pairedDevices(hostsFile,remote.writtenAt)
  const today=new Date(now).setHours(0,0,0,0)
  const yesterday=new Date(today).setDate(new Date(today).getDate()-1)
  const ranges=Array.isArray(remote.ranges)?remote.ranges.slice(0,12):[remote]
  for(const range of ranges) {
    if(!range || !Array.isArray(range.devices)) continue
    const period=typeof range.key==='string'?range.key:
      range.to===today && range.from===yesterday && remote.writtenAt>=today ? -1 :
      range.to===end && [1,7,30,90,365].find(n=>new Date(end).setDate(new Date(end).getDate()-n)===range.from)
    if(!period) continue
    for(const device of devices) {
      const peer=previous.devices.find(d=>d.key===device.key)?.peer
      const match=peer && range.devices.find(d=>d?.peer===peer)
      const rows=match?.rows
      if(!Array.isArray(rows) || rows.length>2000 || !rows.every(r=>Array.isArray(r) &&
        r.length===4 && modelName(r[0])===r[0] && r.slice(1).every(n=>Number.isSafeInteger(n)&&n>=0))) continue
      const item={period,rows,at:remote.writtenAt,overlaps:match.overlaps}
      if(Number.isSafeInteger(match.desktopOverlap) && match.desktopOverlap>0) item.desktopOverlap=match.desktopOverlap
      ;(device.comparisons??=[]).push(item)
      const rank=value=>value==='all'?Infinity:
        (typeof value==='string'&&value.startsWith('custom:')?0:Number(value)||0)
      if(rank(period)>0 && (!device.comparison || rank(period)>rank(device.comparison.period))) device.comparison=item
    }
  }
}
