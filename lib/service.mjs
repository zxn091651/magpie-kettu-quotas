import { watch } from 'node:fs'
import { createServer } from 'node:http'
import { mkdir, readFile, rename, writeFile, rm, lstat } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { report, preferences, validSyncSeconds, kettuQuotas, canonicalQuotaBrand, fitKettuPayload } from './cards.mjs'
import { routeHints } from './routes.mjs'
import { manager } from '../adapter/manage.mjs'
import { usageReader } from './usage.mjs'
import { clientCache } from './client-usage.mjs'
import { androidAdjustments, chartBuckets, priceReader, usageOverview } from './dashboard.mjs'

export function gateway(raw = '127.0.0.1:3425') {
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : 'http://' + raw)
  if (['0.0.0.0','[::]'].includes(url.hostname)) url.hostname = '127.0.0.1'
  if (!['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw new Error('仅支持本机 Magpie 网关')
  return url.origin
}

async function save(path, value) {
  const tmp = path + '.' + randomBytes(6).toString('hex') + '.tmp'
  await writeFile(tmp, JSON.stringify(value), { flag: 'wx', mode: 0o600 })
  try {
    // Windows can briefly lock the target while another process reads it.
    for (const delay of [40,120,300,0]) {
      try { return await rename(tmp, path) }
      catch (e) {
        if (!delay || !['EBUSY','EPERM','EACCES'].includes(e.code)) throw e
        await sleep(delay)
      }
    }
  } catch (e) {
    await rm(tmp,{force:true}).catch(()=>{})
    throw e
  }
}

export async function start(options = {}, adapter = manager(options.kettuDir || process.env.KETTU_DIR), intervals = globalThis) {
  const root = options.dir || join(homedir(), '.config', 'magpie-kettu-quotas')
  const file = join(root, 'cards.json')
  const settings = join(root, 'preferences.json')
  const readPrices = priceReader(adapter)
  const chartFile = join(root,'chart-data.json')
  const remoteFile = join(root,'remote-usage.json')
  const requestedRangeFile = join(root,'requested-range.json')
  async function activeRange() {
    try {
      const value=JSON.parse(await readFile(requestedRangeFile,'utf8'))
      if(Number.isSafeInteger(value.from)&&Number.isSafeInteger(value.to)&&value.to>value.from &&
         value.to-value.from<=36600*86400000) return 'custom:'+value.from+':'+value.to
    } catch {}
    return undefined
  }
  const maxAge=()=>Math.max(105000,prefs.syncSeconds*1000+45000)
  async function recentDevices() {
    try {
      const stat=await lstat(remoteFile)
      if(stat.isFile() && stat.size<6000000 && Date.now()-stat.mtimeMs<maxAge())
        return JSON.parse(await readFile(remoteFile,'utf8'))
      if(stat.isFile()) await rm(remoteFile,{force:true})
    } catch { /* optional data from a running desktop */ }
  }
  // Keep per-period comparisons until midnight, even across a disconnect.
  const remoteHistory=new Map()
  const phoneHistory=new Map()
  function applyRemoteHistory(stats,today,update=true) {
    const active=new Set()
    for(const device of stats.devices??[]) if(device.remote) {
      for(const [range,period] of Object.entries(device.periods)) {
        const key=device.key+'|'+range
        active.add(key)
        const prior=remoteHistory.get(key)
        if(update && period.comparison && (!prior || period.comparison.at>=prior.at))
          remoteHistory.set(key,period.comparison)
        else if(prior?.at>=today) period.comparison=prior
      }
    }
    if(update) for(const k of remoteHistory.keys()) if(!active.has(k)) remoteHistory.delete(k)
    return stats
  }
  let readUsage, usageStats, usagePrices={}, phoneUsage, usageStatus=''
  let lastUsage, remoteTimer, watcher, revision=0
  const clients=options.clientUsage ?? (!options.dir && !options.usageDb && !options.usageLog &&
    process.platform==='win32' ? clientCache(()=>{
      // A fast export can finish during the first gateway scan. Publish the
      // result after that scan rather than waiting for the next timer.
      void refreshUsage(false,true)
    }) : undefined)
  async function updateUsage(remoteOnly=false,clientReady=false) {
    try {
      readUsage ??= usageReader(options.usageLog,options.usageDb,options.usageDb?undefined:origin,options.hostsFile,clients)
      const settingsAtStart=prefs
      const remote=await recentDevices()
      if(remoteOnly && (!remote || !lastUsage || remote.writtenAt>lastUsage.writtenAt)) return
      const result=remoteOnly?await readUsage.remote(lastUsage,remote,maxAge()):await readUsage(Date.now(),remote,maxAge(),clientReady)
      const prices=await readPrices()
      if(settingsAtStart!==prefs) return
      lastUsage=result
      usagePrices=prices
      const mode=prefs.chartMode
      if(!prefs.androidAll || mode!=='smart') phoneHistory.clear()
      const stats=applyRemoteHistory(usageOverview(result,prices,await activeRange()),
        new Date(result.writtenAt).setHours(0,0,0,0))
      const today=new Date(result.writtenAt).setHours(0,0,0,0)
      usageStats=stats
      phoneUsage=undefined
      usageStatus=result.db?'每 '+prefs.syncSeconds+' 秒更新':'Kettu 数据库不可用 · 仅可单独查看 Magpie'
      if(result.logStatus==='loading') usageStatus+=' · 正在读取客户端用量'
      if(result.logStatus==='history') usageStatus+=' · 正在补齐客户端历史'
      if(result.logStatus==='unavailable') usageStatus+=' · 客户端用量未能更新'
      if(result.logStatus==='partial') usageStatus+=' · 客户端历史未能更新'
      const previewOnly=mode==='native' || (mode==='smart' && !result.db)
      if(previewOnly && !result.devices.length) {
        await rm(chartFile,{force:true})
      } else {
        const {writtenAt,db}=result
        const projected=chartBuckets(result,previewOnly?'magpie':mode)
        // Legacy readers and the Android grant cover the gateway only.
        const buckets=projected.filter(b=>!b.fromLog)
        const desktop=projected.filter(b=>b.fromLog).map(({fromLog,cost,...b})=>b)
        // v1 adapters must never add a full gateway feed over native usage.
        const chart={version:mode==='smart'?2:1,writtenAt,db,mode,buckets,previewOnly,
          syncSeconds:prefs.syncSeconds,
          ...(result.logAgents?.length?{logAgents:result.logAgents}:{}),
          androidProjects:!previewOnly && prefs.androidUsage,
          androidUsage:!previewOnly && prefs.androidUsage,androidAll:!previewOnly && prefs.androidAll}
        const devices=result.devices??[]
        const checks=[]
        if(chart.androidAll && mode==='smart') {
          const periodRank=value=>{
            if(value==='all') return Number.POSITIVE_INFINITY
            if(typeof value==='number') return value
            if(typeof value!=='string') return -1
            if(value.startsWith('custom:')) {
              const [,from,to]=value.split(':').map(Number)
              return Number.isSafeInteger(from)&&Number.isSafeInteger(to)?Math.max(0,(to-from)/86400000):-1
            }
            const number=Number(value)
            return Number.isFinite(number)?number:-1
          }
          for(const key of phoneHistory.keys()) if(!devices.some(d=>d.key===key)) phoneHistory.delete(key)
          for(const {key,comparison,comparisons} of devices) {
            let prior=phoneHistory.get(key)
            if(prior?.at<today) { phoneHistory.delete(key); prior=undefined }
            const candidates=(comparisons?.length?comparisons:comparison?[comparison]:[])
              .filter(c=>Array.isArray(c?.overlaps) && c.at>=today)
              .sort((a,b)=>periodRank(b.period)-periodRank(a.period))
            for(const item of candidates) {
              if(prior && periodRank(item.period)<periodRank(prior.period)) break
              // A preview saved before the grant may have totals but no deductions.
              const expected=item.rows.reduce((n,[,k,m,s])=>n+k+m-s,0)-(item.desktopOverlap??0)
              const received=item.overlaps.reduce((n,r)=>Array.isArray(r)&&r.length===12?
                n+r[3]+r[4]+r[5]+r[6]-r[8]-r[9]-r[10]-r[11]:NaN,0)
              if(received===expected) { phoneHistory.set(key,item); break }
            }
            if(phoneHistory.has(key)) checks.push(phoneHistory.get(key))
          }
          chart.androidRest=androidAdjustments(buckets,checks)
        }
        const bytes=Buffer.byteLength(JSON.stringify(chart))
        if(buckets.length>40000 || bytes>8000000) throw Error('chart size')
        if(desktop.length) {
          let left=8000000-bytes-16
          chart.desktop=[]
          for(const item of desktop.sort((a,b)=>b.q-a.q)) {
            left-=Buffer.byteLength(JSON.stringify(item))+1
            if(left<0 || buckets.length+chart.desktop.length>=40000) {
              usageStatus+=' · 桌面图表仅含部分客户端历史'
              break
            }
            chart.desktop.push(item)
          }
          if(!chart.desktop.length) delete chart.desktop
        }
        if(!remoteOnly || chart.androidRest) await save(chartFile,chart)
        if(chart.androidUsage) {
          let tokens=0,ninety=0,year=0,allTokens=0
          const start=new Date(today).setDate(new Date(today).getDate()-89)
          const yearStart=new Date(today).setDate(new Date(today).getDate()-364)
          const rest=new Map(chart.androidRest?.map(([i,...v])=>[i,v.reduce((a,b)=>a+b,0)]))
          for(const [i,b] of buckets.entries()) {
            if(b.state==='covered' || !(chart.androidAll || b.local || b.state==='matched' || b.state==='linked')) continue
            const n=rest.get(i)??(b.input+b.output+b.cacheRead+b.cacheWrite)
            allTokens+=n
            if(b.q*900000>=today) tokens+=n
            if(b.q*900000>=start) ninety+=n
            if(b.q*900000>=yearStart) year+=n
          }
          phoneUsage={writtenAt,mode,tokens,ninety,year,allTokens,all:chart.androidAll,devices:devices.length,
            checked:checks.length}
        }
      }
    } catch {
      if(remoteOnly) return
      lastUsage=undefined
      usageStats=undefined
      phoneUsage=undefined
      usageStatus='用量读取失败，请检查本机 Magpie 日志和目录权限'
      await rm(chartFile,{force:true})
    }
  }
  const origin = gateway(options.magpieUrl || process.env.MAGPIE_URL || process.env.MAGPIE_ADDR || undefined)
  const key = options.magpieApiKey || process.env.MAGPIE_API_KEY
  const token = randomBytes(32).toString('hex')
  await mkdir(root, { recursive: true, mode: 0o700 })
  // The old preview must never consume the new chart feed.
  await rm(join(root,'usage-preview.json'),{force:true}).catch(()=>{})
  const saved = JSON.parse(await readFile(settings, 'utf8').catch(e => {
    if (e.code === 'ENOENT') return '{"mode":"both","balances":false}'
    throw e
  }))
  // 0.5.2 persisted enabled defaults without a user action. Neither legacy
  // flag proves consent. Keep the migration marker separate from UI input.
  const migratePhone=saved.androidConsentVersion!==1
  let prefs = preferences(migratePhone ? {...saved,android:false,androidUsage:false} : saved)
  const saveSettings=value=>save(settings,{...value,androidConsentVersion:1})
  let initialized=false
  let current = null, kettuCurrent = null, groups = [], error = '', inflight, pending, closed = false
  let attempt, monitor, skipNextConnect=false
  adapter.onChange?.(()=>{revision++})
  function connect() {
    if (options.autoConnect !== true || closed || attempt || pending) return
    // Arm after the first successful sync. A long quota interval or a later
    // gateway outage must not delay detecting a replaced desktop bundle.
    const startupCheck=!monitor
    monitor ??= intervals.setInterval(connect,15000)
    if(startupCheck) skipNextConnect=true
    attempt = adapter.firstRun().then(done => {
      if (!closed && !done) pending = setTimeout(recheck,5000)
    }).finally(()=>{ attempt = null })
  }
  function recheck() {
    pending = undefined
    connect()
  }
  let retryTimer, retryCount=0, retrying=false, cacheFallback=false
  async function sync(manual, probe) {
    const cached = probe || (!manual && prefs.keptOnly)
    function failed(message, temporary=false, refused=false) {
      error=message
      retrying=false
      if(closed || manual || !temporary) {
        retryCount=0
        return
      }
      // Magpie may start its page plugins before its loopback listener.
      // Only a refused connection proves the provider never got a request.
      // Once a request might have reached it, retry with cache reads only.
      const delays=current ? [1000,3000] : [1000,3000,6000,10000]
      if(retryCount>=delays.length) return
      const delay=delays[retryCount++]
      retrying=true
      if(delay<quotaSeconds()*1000)
        retryTimer=setTimeout(()=>refreshQuotas(false,probe || !refused),delay)
    }
    let phase='gateway'
    const signal=AbortSignal.timeout(cached ? 8000 : 20000)
    try {
      const headers = { Accept: 'application/json' }
      if (key) headers.Authorization = 'Bearer ' + key
      const resp = await fetch(origin + '/v1/magpie/quotas' + (cached ? '?kept=1' : ''), {
        headers, redirect: 'error', signal,
      })
      if (!resp.ok) {
        if ([401,403].includes(resp.status)) return failed('请配置允许查询额度的只读网关密钥')
        return failed('Magpie 网关返回 HTTP ' + resp.status, [408,500,502,503,504].includes(resp.status))
      }
      phase='read'
      const body = await resp.json()
      const data = Array.isArray(body) ? body : body?.data
      if (!Array.isArray(data)) return failed('Magpie 返回的额度格式异常',true)
      if(probe && !prefs.keptOnly && !data.length && current?.accounts)
        return failed('已连接 Magpie，等待额度缓存更新',true)
      phase='report'
      const hints=options.usageDb || options.routeConfig===false ? {} : await routeHints(origin).catch(()=>({}))
      const {snapshot:next,groups:preview} = report(data, prefs,Date.now(),hints)
      if (data.length && !next.accounts) return failed('Magpie 返回的账号信息不完整',true)
      const kettuNext = kettuQuotas(data, prefs, next.writtenAt, hints)
      phase='write'
      next.syncSeconds=prefs.syncSeconds
      await save(file, next)
      current = next
      kettuCurrent = kettuNext
      groups = preview
      cacheFallback=probe && !prefs.keptOnly
      error = ''
      retryCount=0
      retrying=false
    } catch (e) {
      if (phase==='write') {
        if (e.code==='ENOSPC') return failed('额度快照写入失败，磁盘空间不足')
        if (['EPERM','EACCES','EROFS'].includes(e.code)) return failed('额度快照写入受限，请检查文件占用和目录权限')
        return failed(e.code==='EBUSY'?'额度快照文件被占用':'无法写入本机额度快照')
      }
      if (phase==='report') return failed('无法处理 Magpie 额度数据')
      if (signal.aborted) return failed('读取 Magpie 额度超时',true)
      if (phase==='read') return failed('Magpie 返回的额度数据不完整',true)
      const refused=['ECONNREFUSED','ConnectionRefused'].includes(e.cause?.code ?? e.code)
      return failed('无法连接本机 Magpie 网关',true,refused)
    }
    if (!pending) {
      if (skipNextConnect) skipNextConnect=false
      else connect()
    }
  }
  let quotaTimer, usageFlight, readingRemote=false
  const quotaSeconds = () => prefs.syncSeconds
  function scheduleQuotas() {
    intervals.clearInterval(quotaTimer)
    if(!closed) quotaTimer=intervals.setInterval(()=>refresh(),quotaSeconds()*1000)
  }
  function refreshQuotas(manual,probe=false) {
    if(closed) return
    if(!inflight) {
      clearTimeout(retryTimer)
      inflight=sync(manual,probe).finally(()=>{inflight=null;revision++})
    }
    return inflight
  }
  function refreshUsage(remoteOnly=false,clientReady=false) {
    if(closed) return
    if(usageFlight && (remoteOnly || readingRemote || clientReady)) return usageFlight.then(()=>refreshUsage(remoteOnly,clientReady))
    if(!usageFlight) {
      readingRemote=remoteOnly
      usageFlight=updateUsage(remoteOnly,clientReady).catch(()=>{usageStatus='无法更新统计文件'})
      .finally(()=>{usageFlight=null;revision++})
    }
    return usageFlight
  }
  function refresh(live=false) {
    return Promise.all([refreshQuotas(live),refreshUsage()])
  }
  // Remote callbacks reuse the same input and timestamp. Never trigger a
  // second log scan, gateway call or new desktop cycle from a remote reply.
  function onRemote() {
    clearTimeout(remoteTimer)
    if(!closed) remoteTimer=setTimeout(()=>refreshUsage(true),50)
  }
  const nonce = randomBytes(24).toString('hex')
  const script = await readFile(new URL('../page/control.js', import.meta.url), 'utf8')
  const html = (await readFile(new URL('../page/control.html', import.meta.url), 'utf8'))
    .replaceAll('__TOKEN__', token).replaceAll('__NONCE__', nonce)
  const server = createServer(async (req, res) => {
    const localOrigin = 'http://127.0.0.1:' + server.address().port
    const reply = (status, body = '', mime = 'text/plain') => {
      res.writeHead(status, { 'Content-Type': mime + '; charset=utf-8', 'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
        'Content-Security-Policy': "default-src 'none'; connect-src 'self' " + localOrigin + "; script-src 'nonce-" + nonce + "'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" })
      res.end(body)
    }
    try {
      if(!initialized) return reply(503)
      const { port } = server.address()
      if (!['127.0.0.1:' + port,'localhost:' + port].includes(req.headers.host)) return reply(403)
      const {pathname:path,searchParams}=new URL(req.url, 'http://127.0.0.1')
      if (req.method === 'GET' && path === '/') return reply(200, html, 'text/html')
      if (req.method === 'GET' && path === '/control.js') return reply(200, script, 'text/javascript')
      if (path === '/v1/kettu/quotas') {
        if (req.method !== 'GET') return reply(405, 'Method Not Allowed')
        if (!kettuCurrent) {
          return error
            ? reply(503, JSON.stringify({ error }), 'application/json')
            : reply(200, fitKettuPayload({ version: 1, nextRefreshSeconds: Math.min(3600, Math.max(15, prefs.syncSeconds)), cards: [] }), 'application/json')
        }
        const filterRaw = searchParams.get('brand') ?? searchParams.get('provider')
        const filter = filterRaw ? canonicalQuotaBrand(filterRaw) : null
        const cards = filterRaw
          ? (filter ? kettuCurrent.cards.filter(c => c.brand === filter) : [])
          : kettuCurrent.cards
        return reply(200, fitKettuPayload({ ...kettuCurrent, cards }), 'application/json')
      }
      if (!['/status','/settings','/refresh','/usage-range','/adapter/install','/adapter/restore','/adapter/cancel'].includes(path)) return reply(404)
      // Magpie embeds the page in an opaque sandbox. Only the API supports
      // preflights. Never allow a cross-origin read of the token-bearing HTML.
      const source = req.headers.origin
      if (source && source !== 'null' && source !== 'http://' + req.headers.host) return reply(403)
      res.setHeader('Vary', 'Origin')
      if (source) res.setHeader('Access-Control-Allow-Origin', source)
      if (req.method === 'OPTIONS') {
        const method = path === '/status' ? 'GET' : 'POST'
        if (!source || req.headers['access-control-request-method'] !== method) return reply(403)
        res.setHeader('Access-Control-Allow-Methods', method)
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-UI-Token, X-Action-Confirm')
        return reply(204)
      }
      // A retained frame must reload after a service restart. Keep 403
      // distinguishable from the Magpie gateway's upstream auth failures.
      if (req.headers['x-ui-token'] !== token) return reply(403, 'Page authorization expired')
      if(path==='/status' && req.method==='GET' && searchParams.get('revision')===String(revision))
        return reply(204)
      let notice = ''
      if (path.startsWith('/adapter/')) {
        if (req.method !== 'POST' || !source || req.headers['x-action-confirm'] !== 'local-dialog') return reply(403)
        if(path==='/adapter/cancel') {
          const id=searchParams.get('id')
          return reply(adapter.cancelPrompt?.(id)?204:409)
        }
        try {
          notice = await adapter.change(path.slice('/adapter/'.length))
        } catch (e) {
          notice = e.code && e.code !== 'KETTU_RUNNING' ? '无法完成操作，请检查目录写入权限和 Windows 确认窗口。' : e.message
        }
        await refresh()
      } else if (req.method === 'POST' && path === '/settings') {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 65536) return reply(413)
        }
        const patch=JSON.parse(body)
        if(Object.hasOwn(patch,'syncSeconds') && !validSyncSeconds(patch.syncSeconds))
          return reply(400,'同步间隔需为 1 到 86400 的整数')
        const next = preferences({...prefs,...patch})
        await saveSettings(next)
        const previousSeconds=quotaSeconds()
        prefs = next
        if(previousSeconds!==quotaSeconds()) scheduleQuotas()
        await Promise.all([inflight,usageFlight])
        await refresh()
      } else if (req.method === 'POST' && path === '/usage-range') {
        let body=''
        for await (const chunk of req) {
          body+=chunk
          if(body.length>4096) return reply(413)
        }
        const range=JSON.parse(body)
        if(range?.clear===true) {
          await rm(requestedRangeFile,{force:true})
          revision++
          return reply(204)
        }
        if(!Number.isSafeInteger(range.from)||!Number.isSafeInteger(range.to)||range.from>Date.now()||range.to<=range.from ||
           range.to-range.from>36600*86400000) return reply(400,'日期范围无效')
        await save(requestedRangeFile,{from:range.from,to:range.to})
        revision++
      } else if (req.method === 'POST' && path === '/refresh') {
        await inflight
        await refresh(true)
      } else if (path !== '/status' || req.method !== 'GET') return reply(404)
      const observedRevision=revision
      const link=await adapter.status()
      let displayedUsage=usageStats
      const customFrom=Number(searchParams.get('from')), customTo=Number(searchParams.get('to'))
      if(path==='/status' && req.method==='GET' && lastUsage &&
         Number.isSafeInteger(customFrom) && Number.isSafeInteger(customTo) &&
         customTo>customFrom && customTo-customFrom<=36600*86400000) {
        displayedUsage=applyRemoteHistory(usageOverview(lastUsage,usagePrices,'custom:'+customFrom+':'+customTo),
          new Date(lastUsage.writtenAt).setHours(0,0,0,0),false)
      }
      reply(200, JSON.stringify({ ...current, revision:observedRevision, groups, prefs, error, retrying, cacheFallback, notice, origin, port,
        usageStatus,
        usageStats:displayedUsage, phoneUsage:link.features?.androidUsage===false?undefined:phoneUsage, adapter:link }), 'application/json')
    } catch { reply(400) }
  })
  await new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen(Number(options.port ?? 43827), '127.0.0.1', resolve)
  })
  // Older adapters check these flags even when an old snapshot is still fresh.
  // Revoke legacy sharing before serving the page or starting the first sync.
  if(migratePhone || ['syncSeconds','android','usage','androidUsage','androidAll'].some(k=>prefs[k]!==saved[k])) {
    try { await saveSettings({...saved,...prefs}) }
    catch(error) { server.close(); throw error }
  }
  initialized=true
  try {
    watcher=watch(root,(_event,name)=>{if(name==='remote-usage.json') onRemote()})
    watcher.on('error',()=>watcher.close())
  } catch { /* Polling still reads the latest snapshot on each cycle. */ }
  scheduleQuotas()
  // Start the adapter check as soon as the plugin service is ready. Waiting
  // for the first successful quota request left newly installed plugins with
  // no Windows confirmation when the page or gateway was still initializing.
  connect()
  const ready = refresh()
  return { port: server.address().port, ready, file, async close() {
    closed = true
    clients?.close?.()
    clearTimeout(retryTimer)
    clearTimeout(pending)
    intervals.clearInterval(monitor)
    intervals.clearInterval(quotaTimer)
    watcher?.close()
    clearTimeout(remoteTimer)
    await new Promise(resolve => server.close(resolve))
    await Promise.all([inflight,usageFlight])
    await attempt
  } }
}
