import { createServer } from 'node:http'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { report, preferences } from './cards.mjs'
import { manager } from '../adapter/manage.mjs'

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
  await rename(tmp, path)
}

export async function start(options = {}, adapter = manager(options.kettuDir || process.env.KETTU_DIR)) {
  const root = options.dir || join(homedir(), '.config', 'magpie-kettu-quotas')
  const file = join(root, 'cards.json')
  const settings = join(root, 'preferences.json')
  const origin = gateway(options.magpieUrl || process.env.MAGPIE_URL || process.env.MAGPIE_ADDR || undefined)
  const key = options.magpieApiKey || process.env.MAGPIE_API_KEY
  const token = randomBytes(32).toString('hex')
  await mkdir(root, { recursive: true, mode: 0o700 })
  let prefs = preferences(JSON.parse(await readFile(settings, 'utf8').catch(e => {
    if (e.code === 'ENOENT') return '{"mode":"both","balances":false}'
    throw e
  })))
  let current = null, groups = [], error = '', inflight, pending, closed = false
  let firstRun = options.autoConnect === true
  let attempt
  function connect() {
    if (!firstRun || closed || attempt) return
    attempt = adapter.firstRun().then(done => {
      firstRun = !done
      if (!closed && !done) pending = setTimeout(connect,5000)
    }).finally(()=>{ attempt = null })
  }
  async function sync(live) {
    try {
      const headers = { Accept: 'application/json' }
      if (key) headers.Authorization = 'Bearer ' + key
      const resp = await fetch(origin + '/v1/magpie/quotas' + (live || !prefs.keptOnly ? '' : '?kept=1'), {
        headers, redirect: 'error', signal: AbortSignal.timeout(live ? 20000 : 8000),
      })
      if (!resp.ok) {
        error = [401,403].includes(resp.status) ? '请配置允许查询额度的只读网关密钥' : 'Magpie 网关返回 HTTP ' + resp.status
        return
      }
      const body = await resp.json()
      const data = Array.isArray(body) ? body : body?.data
      if (!Array.isArray(data)) throw new Error()
      const {snapshot:next,groups:preview} = report(data, prefs)
      if (data.length && !next.accounts) throw new Error()
      await save(file, next)
      current = next
      groups = preview
      if (!pending) connect()
      error = ''
    } catch {
      error = '同步失败，请检查本机 Magpie 网关和快照目录权限'
    }
  }
  function refresh(live = false) {
    if (!inflight) inflight = sync(live).finally(() => { inflight = null })
    return inflight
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
      const { port } = server.address()
      if (!['127.0.0.1:' + port,'localhost:' + port].includes(req.headers.host)) return reply(403)
      const path = new URL(req.url, 'http://127.0.0.1').pathname
      if (req.method === 'GET' && path === '/') return reply(200, html, 'text/html')
      if (req.method === 'GET' && path === '/control.js') return reply(200, script, 'text/javascript')
      if (!['/status','/settings','/refresh','/adapter/install','/adapter/restore'].includes(path)) return reply(404)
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
      let notice = ''
      if (path.startsWith('/adapter/')) {
        if (req.method !== 'POST' || !source || req.headers['x-action-confirm'] !== 'local-dialog') return reply(403)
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
        const next = preferences({...prefs,...JSON.parse(body)})
        await save(settings, next)
        prefs = next
        await inflight
        await refresh()
      } else if (req.method === 'POST' && path === '/refresh') {
        await inflight
        await refresh(true)
      } else if (path !== '/status' || req.method !== 'GET') return reply(404)
      reply(200, JSON.stringify({ ...current, groups, prefs, error, notice, origin, port, adapter:await adapter.status() }), 'application/json')
    } catch { reply(400) }
  })
  await new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen(Number(options.port ?? 43827), '127.0.0.1', resolve)
  })
  const timer = setInterval(() => refresh(), 30000)
  const ready = refresh()
  return { port: server.address().port, ready, file, async close() {
    closed = true
    clearTimeout(pending)
    clearInterval(timer)
    await new Promise(resolve => server.close(resolve))
    await inflight
    await attempt
  } }
}
