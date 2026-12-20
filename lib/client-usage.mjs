import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {isAbsolute, join, delimiter} from 'node:path'
import {lstat} from 'node:fs/promises'
import {isIP} from 'node:net'
import {hostname} from 'node:os'
import {usageClient} from '../adapter/agents.mjs'

export const usageId = s => typeof s==='string' && s.trim() ? createHash('sha256').update(s.trim()).digest('hex').slice(0,32) : ''
export const modelName = value => typeof value==='string' && /^[\w./:+-]{1,128}$/.test(value) ? value.toLowerCase() : 'unknown'
export const clientName = s => usageClient(s==='agy'?'antigravity':s)
export const duration = ms => Number.isSafeInteger(ms) && ms>0 && ms<=3600000?ms:0
const here=hostname().toLowerCase()
export function normalizedHost(value) {
  if(typeof value!=='string') return ''
  const host=value.trim().toLowerCase().replace(/^\[([^\]]+)\]$/,'$1').replace(/^::ffff:/,'')
  if(host===here || host==='localhost' || /^127(?:\.\d+){3}$/.test(host)) return ''
  if(isIP(host)!==6) return host
  if(host.includes('%')) return host
  const canonical=new URL('http://['+host+']/').hostname
  return canonical==='[::1]'?'':canonical.slice(1,-1)
}

function cells(record) {
  const fields=[]
  const field=/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|$)/y
  while(fields.length<256) {
    const m=field.exec(record)
    if(!m) break
    fields.push(m[2]??m[1].replaceAll('""','"'))
    if(!m[3]) return fields
  }
  throw Error('Invalid usage export')
}

// Parse the public CSV stream without writing it to disk. In particular, do
// not keep provider accounts, request text, or the original session IDs.
export async function clientRows(stream) {
  let header,source,carry='',record='',quoted=false,size=0
  const rows=[]
  function line(s) {
    const part=s.replace(/\r$/,'')
    for(const _ of part.matchAll(/"/g)) quoted=!quoted
    record+=part
    if(record.length>1048576) throw Error('Long CSV record')
    if(quoted) {record+='\n';return}
    const text=record
    record=''
    if(!text) return
    if(!header) {
      header=cells(text.replace(/^\uFEFF/,''))
      source=header.indexOf('source')
      if(!['time','model','agent','source','session','input_tokens','output_tokens','cache_read_tokens','cache_write_tokens']
        .every(k=>header.includes(k))) throw Error('Unknown usage export')
      return
    }
    if(!text.includes('log')) return
    const values=cells(text)
    if(values.length!==header.length || values[source]!=='log') return
    const get=k=>values[header.indexOf(k)]??''
    if(!['','0','false'].includes(get('handed_on')) || !['','0','false'].includes(get('rejected')) ||
      ['true','1'].includes(get('error')) ||
      !/^(?:0|2\d\d)?$/.test(get('status'))) return
    const at=Date.parse(get('time'))
    const counts=['input_tokens','output_tokens','cache_read_tokens','cache_write_tokens','cache_write_1h_tokens']
      .map(k=>Number(get(k)))
    if(!(at>0) || !counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10) ||
       !counts.some(Boolean) || counts[4]>counts[3]) return
    const [input,output,cacheRead,cacheWrite,cacheWrite1h]=counts
    const agent=clientName(get('agent'))
    // Some clients include the Magpie route in the model column. Preserve
    // unknown namespaces and model variants (including search and effort).
    const model=modelName(get('model')||get('served_model')||get('sent_model')||get('requested_model'))
      .replace(/^(?:agy-cli|openai|codex|claude|anthropic|google|gemini)\/(?=(?:gpt|gemini|claude|codex)-[\w.+-]+$)/,'')
    const session=usageId(get('session'))
    const response=usageId(get('response_id'))
    const cost=Number(get('cost_usd'))
    const host=normalizedHost(get('host'))
    rows.push({at,model,agent,session,input,output,cacheRead,cacheWrite,cacheWrite1h,
      host:usageId(host),duration:duration(Number(get('duration_ms'))),
      key:response?[usageId(get('provider')),model,response].join('|'):'',
      cost:get('cost_usd') && Number.isFinite(cost) && cost>=0?cost:null})
    if(rows.length>120000) {
      rows.sort((a,b)=>b.at-a.at)
      rows.length=110000
      rows.truncated=true
    }
  }
  for await(const chunk of stream) {
    size+=chunk.length
    if(size>128*1024*1024) throw Error('Large CSV')
    const parts=(carry+chunk).split('\n')
    carry=parts.pop()
    if(carry.length>1048576) throw Error('Long CSV line')
    for(const s of parts) line(s)
  }
  if(carry) line(carry)
  if(!header || quoted) throw Error('Incomplete export')
  return rows
}

async function executable() {
  // The Windows CLI shim and its sibling are installed together. Never
  // resolve a command via the project directory or through a shell.
  for(const dir of (process.env.PATH??'').split(delimiter)) {
    if(!isAbsolute(dir)||dir.startsWith('\\\\')) continue
    try {
      const file=join(dir,'magpie.exe')
      if((await lstat(join(dir,'magpie.com'))).isFile() && (await lstat(file)).isFile()) return file
    } catch {}
  }
  throw Error('Magpie CLI unavailable')
}

export async function exportClients(history,signal) {
  const file=await executable()
  // The comparison page exposes 90 days, one year and all retained history.
  // Ask Magpie for its complete export so the renderer can apply any date
  // range without silently dropping older client calls.
  const child=spawn(file,['usage','--csv',...(history?['all']:['today'])],
    {windowsHide:true,stdio:['ignore','pipe','ignore'],signal,timeout:history?180000:45000})
  const done=new Promise((resolve,reject)=>{
    child.once('error',reject)
    child.once('close',code=>code===0?resolve():reject(Error('Export failed')))
  })
  try {
    const [rows]=await Promise.all([clientRows(child.stdout.setEncoding('utf8')),done])
    return rows
  } finally { if(child.exitCode===null && !child.killed) child.kill() }
}

// Never hold the gateway refresh or a device response behind a history export.
// Replace whole calendar days (not an append) to handle corrections and rollover.
export function clientCache(onChange,load=exportClients) {
  const controller=new AbortController()
  let rows=[],latest=0,history=0,failed=false,historyFailed=false,pending,historyPending
  let limited=false,todayLimited=false
  function refresh(now,long) {
    const day=new Date(now).setHours(0,0,0,0)
    return Promise.resolve().then(()=>load(long,controller.signal)).then(batch=>{
      if(controller.signal.aborted) return
      if(long) {
        rows=[...batch.filter(r=>r.at<day),...rows.filter(r=>r.at>=day)]
        historyFailed=false
        limited=!!batch.truncated
      } else {
        rows=[...rows.filter(r=>r.at<day),...batch.filter(r=>r.at>=day)]
        failed=false
        todayLimited=!!batch.truncated
      }
    }).catch(()=>{if(long) historyFailed=true; else failed=true})
  }
  function notify() {
    if(!controller.signal.aborted) onChange?.()
  }
  return {
    read(now,cachedOnly=false) {
      if(!cachedOnly && !pending && (!latest || now-latest>=30000 || new Date(latest).toDateString()!==new Date(now).toDateString())) {
        latest=now
        pending=refresh(now,false).finally(()=>{
          pending=null
          if(!controller.signal.aborted && !failed && !historyPending &&
            (!history || new Date(history).toDateString()!==new Date(now).toDateString() ||
             now-history>=(historyFailed?300000:6*3600000))) {
            history=now
            historyPending=refresh(now,true).finally(()=>{historyPending=null;notify()})
          }
          notify()
        })
      }
      return {rows,status:failed?'unavailable':!history&&pending?'loading':historyPending?'history':
        historyFailed||limited||todayLimited?'partial':'ready'}
    },
    close(){controller.abort()}
  }
}
