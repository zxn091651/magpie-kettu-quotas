import { createHash } from 'node:crypto'
import { accounts, groupAccounts, summarize } from './quotas.mjs'
import { magpieAccountKey } from '../adapter/native.mjs'

const kettuBrandAliases = new Map([
  ['claude','claude'], ['claude-code','claude'], ['anthropic','claude'],
  ['codex','codex'], ['openai','codex'], ['chatgpt','codex'],
  ['antigravity','antigravity'], ['agy','antigravity'], ['agy-cli','antigravity'],
  ['gemini','gemini'], ['gemini-cli','gemini'], ['google','gemini'],
  ['copilot','copilot'], ['github-copilot','copilot'], ['copilot-cli','copilot'],
  ['deepseek','deepseek'], ['kimi','kimi'], ['kimi-code','kimi'],
  ['glm','glm'], ['zhipu','glm'], ['grok','grok'], ['grok-build','grok'],
  ['minimax','minimax'], ['minimax-code','minimax'], ['qwen','qwen'], ['qwen-code','qwen'],
  ['qoder','qoder'], ['qoder-cn','qoder-cn'], ['cursor','cursor'], ['cursor-cli','cursor'],
])

export function canonicalQuotaBrand(raw) {
  if (typeof raw !== 'string') return null
  const normalized = raw.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!normalized || normalized.length > 32) return null
  return kettuBrandAliases.get(normalized) ?? normalized
}

export function kettuIdentityHash(brand, address) {
  const canonical = canonicalQuotaBrand(brand)
  if (!canonical || typeof address !== 'string') return null
  const email = address.trim().toLowerCase()
  if (!email || !email.includes('@') || email.length > 320) return null
  return createHash('sha256').update('kettu:quota-account:v1\0' + canonical + '\0' + email).digest('hex')
}

const providerNames = new Map([
  ['codex','Codex'], ['chatgpt','ChatGPT'], ['claude','Claude'], ['agy-cli','Antigravity'],
  ['antigravity','Antigravity'], ['grok','Grok'], ['kimi','Kimi'], ['deepseek','DeepSeek'],
])
const spans = new Map([[5, 'five_hour'], [24, '1_day'], [168, 'seven_day'], [720, 'monthly']])
const currencies = new Map([['$', 'USD'], ['¥', 'CNY'], ['￥','CNY'], ['€','EUR'], ['£','GBP']])

export const defaults = { mode: 'both', mask: true, balances: true, syncSeconds: 15 }
export const validSyncSeconds = value => Number.isInteger(value) && value>=1 && value<=86400
const ids = list => Array.isArray(list) ? [...new Set(list.filter(id=>typeof id==='string' && /^[a-z0-9-]{1,32}$/.test(id)))].slice(0,2000) : []
export function preferences(value = {}) {
  const usage=true
  const androidUsage=usage && value.chartMode!=='native' && value.androidUsage===true
  return {
    mode: ['auto','both','accounts','pooled','active'].includes(value.mode) ? value.mode : defaults.mode,
    mask: value.mask !== false,
    android: value.android===true,
    androidUsage,
    // The existing 0.1.68 adapter checks this flag on disk and in the snapshot.
    // It follows usage sharing and is no longer a separate user preference.
    androidAll: androidUsage,
    usage,
    chartMode: ['smart','native','magpie'].includes(value.chartMode) ? value.chartMode : 'smart',
    balances: value.balances !== false,
    threshold: Number.isInteger(value.threshold) ? Math.min(50,Math.max(1,value.threshold)) : 4,
    reset: ['aligned','latest','earliest','average'].includes(value.reset) ? value.reset : 'aligned',
    windowSecs: Number.isInteger(value.windowSecs) ? Math.min(86400,Math.max(0,value.windowSecs)) : 300,
    keptOnly: value.keptOnly !== false,
    syncSeconds: validSyncSeconds(value.syncSeconds) ? value.syncSeconds : defaults.syncSeconds,
    includeNew: value.includeNew !== false,
    exceptions: ids(value.exceptions),
  }
}

function limit(w, index, observedAt) {
  const base = spans.get(w.span) || 'usage'
  const pool = [w.pool, w.lane].filter(Boolean).join(' · ')
  const window = pool || base === 'usage' ? base + '_' + index : base
  const usedPercent = Math.round((100 - w.left) * 100) / 100
  return {
    window, label: pool ? base + ' · ' + pool : w.name,
    usedPercent, state: usedPercent >= 100 ? 'reached' : 'ok',
    resetsAt: w.held && !w.count ? null : w.reset || null, observedAt,
  }
}

function makeCard(members, pooled, prefs, now) {
  const item = members[0]
  const windows = pooled ? summarize(members,prefs) : item.windows
  const provider = providerNames.get(item.provider) || item.provider
  const observedAt = Math.max(...members.map(a => a.readAt)) || now
  const limits = windows.filter(w => w.left !== null).map((w,i) => limit(w,i,observedAt))
  const balances = prefs.balances ? windows.filter(w => w.kind === 'balance').map(w => ({
    amount: Number(w.amount.toFixed(6)), currency: currencies.get(w.unit) || w.unit || 'credits',
    label: !pooled && item.shared ? '共享余额' : '余额',
  })) : []
  if (!limits.length && !balances.length) return null
  let who = pooled ? members.length + ' 账号汇总' : [item.label, item.source].filter(Boolean).join(' · ')
  if (prefs.mask) who = who.replace(/([^\s@])[^\s@]*?([^\s@]?)@/g, '$1•••$2@')
  const plan = item.plan || (balances.length ? 'API' : '')
  return {
    id: pooled ? 'pool-' + item.group : 'acct-' + item.id,
    accountKey: pooled || item.balanceOnly ? null : magpieAccountKey(item.user) || magpieAccountKey(item.label),
    provider: item.provider, name: ('Magpie · ' + who + (who === provider ? '' : ' · ' + provider)).slice(0,180),
    tier: plan.slice(0,60), pooled, count: members.length,
    cached: members.some(a => a.cached), readAt: observedAt, limits, balances,
  }
}

function metrics(windows) {
  return windows.map(w=>({
    name:w.name,pool:w.pool,left:w.left,reset:w.reset,held:!!w.held,
    text:w.kind==='balance' ? [Number(w.amount.toFixed(4)),w.unit].join(' ') :
      w.kind==='unlimited' ? '不限量' : w.left===null ? '待更新' : '',
    waves:w.waves,
  }))
}

export function report(data, options = {}, now = Date.now(), hints = {}) {
  const prefs = preferences(options)
  const all = accounts(data, now)
  const exceptions = new Set(prefs.exceptions)
  const checked = a => a.balanceOnly ? prefs.balances : prefs.includeNew !== exceptions.has(a.id)
  const selected = all.filter(a=>checked(a) && (prefs.mode!=='active' || a.active))
  const sizes = new Map()
  for (const item of selected) sizes.set(item.provider, (sizes.get(item.provider) || 0)+1)
  const cards = []
  const groups = []
  const selectedIds = new Set(selected.map(a=>a.id))
  for (const members of groupAccounts(all)) {
    const first = members[0]
    const group = members.filter(a=>selectedIds.has(a.id))
    const pool = prefs.mode==='pooled' || (prefs.mode==='auto' && sizes.get(first.provider)>prefs.threshold)
    const exported = new Set()
    if (group.length && (pool || (prefs.mode==='both' && group.length>1))) {
      const card = makeCard(group, group.length>1,prefs,now)
      if (card) {
        cards.push(card)
        for (const item of group) if (makeCard([item],false,prefs,now)) exported.add(item.id)
      }
    }
    if (!pool) {
      for (const item of group) {
        const card = makeCard([item],false,prefs,now)
        if (card) { cards.push(card); exported.add(item.id) }
      }
    }
    groups.push({
      id:first.group, provider:providerNames.get(first.provider)||first.provider,
      plan:first.plan || '默认', balanceOnly:first.balanceOnly, pool,
      totals:metrics(summarize(group,prefs)),
      rows:members.map(a=>{
        const label=[a.label,a.source].filter(Boolean).join(' · ')
        return {id:a.id, label:prefs.mask ? label.replace(/([^\s@])[^\s@]*?([^\s@]?)@/g,'$1•••$2@') : label,
          checked:checked(a), active:a.active, visible:exported.has(a.id), cached:a.cached,
          failed:a.failed, readAt:a.readAt, windows:metrics(a.windows)}
      }),
    })
  }
  // Resolve before display filtering. Hiding an account must not make a
  // different account appear to be the one used by this agent.
  for(const [agent,vendors] of [['claude-code',['claude']],['codex',['codex','chatgpt']]]) {
    const route=hints[agent]
    if(route?.kind!=='magpie') continue
    const choices=all.filter(a=>vendors.includes(a.provider) && !a.balanceOnly)
    const active=choices.length===1 ? choices : choices.filter(a=>a.active)
    if(active.length!==1 || active[0].failed) continue
    const card=cards.find(c=>c.id==='acct-'+active[0].id)
    if(!card?.limits.length) continue
    card.chatAgent=agent
    if(route.providerKey) card.chatProvider=route.providerKey
  }
  return { snapshot:{ version: 1, writtenAt: now, accounts: all.length, android:prefs.android, cards }, groups }
}

export function snapshot(data, options = {}, now = Date.now()) {
  return report(data,options,now).snapshot
}

// Official Kettu external quota v1 payload (GET /v1/kettu/quotas).
// Uses Kettu's SHA-256 identity hash and never emits raw emails.
function kettuCard(members, pooled, prefs, now) {
  const item = members[0]
  const windows = pooled ? summarize(members, prefs) : item.windows
  const provider = providerNames.get(item.provider) || item.provider
  const brand = canonicalQuotaBrand(item.provider)
  const observedAt = Math.trunc(Math.max(...members.map(a => a.readAt)) || now)
  const limits = windows.filter(w => w.left !== null).slice(0, 16).map((w, i) => {
    const base = limit(w, i, observedAt)
    const state = base.usedPercent >= 100 ? 'reached' : base.usedPercent >= 90 ? 'warning' : 'ok'
    const entry = {
      window: base.window.slice(0, 80),
      label: base.label.slice(0, 80),
      usedPercent: base.usedPercent,
      resetsAt: base.resetsAt ? Math.trunc(base.resetsAt) : null,
      state,
      observedAt,
    }
    if (w.kind === 'count' && Number.isFinite(w.limit) && w.limit > 0) {
      const unit = (w.unit || 'credits').trim().slice(0, 24)
      if (unit) {
        entry.amount = {
          used: Math.max(0, Number((w.limit - w.available).toFixed(4))),
          total: Number(w.limit.toFixed(4)),
          unit,
        }
      }
    }
    return entry
  })
  const balances = prefs.balances ? windows.filter(w => w.kind === 'balance').slice(0, 8).map(w => ({
    label: (!pooled && item.shared ? '共享余额' : '余额').slice(0, 64),
    amount: Number(w.amount.toFixed(4)),
    currency: (currencies.get(w.unit) || w.unit || 'credits').slice(0, 16),
  })) : []
  if (!limits.length && !balances.length) return null
  let who = pooled ? members.length + ' 账号汇总' : [item.label, item.source].filter(Boolean).join(' · ')
  if (prefs.mask) who = who.replace(/([^\s@])[^\s@]*?([^\s@]?)@/g, '$1•••$2@')
  const title = ('Magpie · ' + who + (who === provider ? '' : ' · ' + provider)).slice(0, 120)
  const tier = (item.plan || (balances.length ? 'API' : '')).slice(0, 48)
  const isPooled = pooled && members.length >= 2
  const id = (isPooled ? 'pool-' + item.group : 'acct-' + item.id).replace(/[^A-Za-z0-9._:/-]/g, '-').slice(0, 96)
  const accountIdentityHash = isPooled || item.balanceOnly || !brand
    ? null
    : kettuIdentityHash(brand, item.user) || kettuIdentityHash(brand, item.label)
  return {
    id,
    title,
    ...(brand ? { brand } : {}),
    ...(tier ? { tier } : {}),
    ...(isPooled ? { pooled: { count: Math.min(10000, members.length) } } : {}),
    ...(accountIdentityHash ? { accountIdentityHash } : {}),
    limits,
    balances,
    state: members.some(a => a.cached) ? 'stale' : 'ready',
    observedAt,
  }
}

export function kettuQuotas(data, options = {}, now = Date.now(), hints = {}) {
  const prefs = preferences(options)
  const all = accounts(data, now)
  const exceptions = new Set(prefs.exceptions)
  const checked = a => a.balanceOnly ? prefs.balances : prefs.includeNew !== exceptions.has(a.id)
  const selected = all.filter(a => checked(a) && (prefs.mode !== 'active' || a.active))
  const sizes = new Map()
  for (const item of selected) sizes.set(item.provider, (sizes.get(item.provider) || 0) + 1)
  const cards = []
  const selectedIds = new Set(selected.map(a => a.id))
  for (const members of groupAccounts(all)) {
    const first = members[0]
    const group = members.filter(a => selectedIds.has(a.id))
    const pool = prefs.mode === 'pooled' || (prefs.mode === 'auto' && sizes.get(first.provider) > prefs.threshold)
    if (group.length && (pool || (prefs.mode === 'both' && group.length > 1))) {
      const card = kettuCard(group, group.length > 1, prefs, now)
      if (card) cards.push(card)
    }
    if (!pool) {
      for (const item of group) {
        const card = kettuCard([item], false, prefs, now)
        if (card) cards.push(card)
      }
    }
  }
  for (const [agent, vendors] of [['claude-code', ['claude']], ['codex', ['codex', 'chatgpt']]]) {
    const route = hints[agent]
    if (route?.kind !== 'magpie') continue
    const choices = all.filter(a => vendors.includes(a.provider) && !a.balanceOnly)
    const active = choices.length === 1 ? choices : choices.filter(a => a.active)
    if (active.length !== 1 || active[0].failed) continue
    const card = cards.find(c => c.id === 'acct-' + active[0].id)
    if (card?.limits.length) card.route = { active: true }
  }
  const nextRefreshSeconds = Math.min(3600, Math.max(15, Math.round(prefs.syncSeconds || 15)))
  return { version: 1, nextRefreshSeconds, cards: cards.slice(0, 64) }
}

export function fitKettuPayload(payload, maxBytes = 131072) {
  const cards = Array.isArray(payload?.cards) ? payload.cards.slice(0, 64) : []
  let out = { version: 1, nextRefreshSeconds: payload?.nextRefreshSeconds ?? 60, cards }
  let body = JSON.stringify(out)
  while (Buffer.byteLength(body) > maxBytes && out.cards.length > 0) {
    out = { ...out, cards: out.cards.slice(0, out.cards.length - 1) }
    body = JSON.stringify(out)
  }
  return body
}
