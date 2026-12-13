import { createHash } from 'node:crypto'
import { discover, syntax } from './structure.mjs'
import { readFileSync } from 'node:fs'

export const sha = buf => createHash('sha256').update(buf).digest('hex')
export const original = '37c70ac4f8b2307a80394f609e8d4ff1d8a6c58a1494530fa387bff7a290b597'
export const previousAdapted = 'c6066849e327ba0d031cbaff0b48fb3e6da769d688d2d6c28febb82370de1602'
export const desktopAdapted = 'fb45ce5caa5ddaf653003cf299390c5900240ae1d0bca2bf1320bea0736f6591'
export const adapted = '26f446d9bbae524b19db7cdd62cb59de96b642fe28c572244fd95be833076d61'

// Recognize exact prior outputs, including local 0.6.x builds on rollback.
// Always rebuild from the matching, verified original, never from these files.
const builds = [
  {version:'0.1.65', original, adapted, previous:[previousAdapted,desktopAdapted,
    '7284db347bbc59cd68a616332a8cce47934f53e294978c5ac76d66d8b08f79da',
    'b47671b448d5fb6072b3e985a921abc373c3eb3239a59c14d373d8ded9fbf442',
    '4988fc40d57a5827f4d571060376453b5acbdcbcf36e3b5d9e61967db574990e',
  ]},
  {version:'0.1.67',
    original:'175c5186ea7b2f358f866f2ef80bb892b848f380b8daa2f4d119aafcc6086a43',
    adapted:'4027ccce43313b451420fda8110c150c262ab6992f1d24aaf4d36c225d6c25c9',
    previous:[
      '86d0edb772e804f5e4c31e43a8b102535ceb69bb26de89aae1a35249c4486938',
      '4dde6803d8d0bc3d8ed1e679f6f5b52ca31fb7a8e5ac7ae8d13b03a9eb5563a7',
      '54aecb5b703787448f1949e951e5fff33b25d71e03c24a03a8e03f07dfee99af',
    ]},
]
export function identify(hash) {
  return builds.find(b=>b.original===hash || b.adapted===hash || b.previous.includes(hash))
}

function splice(text,edits) {
  for (const [from,to,value] of edits.sort((a,b)=>b[0]-a[0]))
    text=text.slice(0,from)+value+text.slice(to)
  return text
}

function changes(modules,{paths,panel,session,rings,main,preload}) {
  // Function.toString() differs between Bun and Node. Use the same source bytes
  // for the Magpie host and CLI, including on a Windows checkout with CRLF.
  const source = readFileSync(new URL('./native.mjs', import.meta.url),'utf8').replaceAll('\r\n','\n')
  const [reader, ...renderer] = source.split(/^export /m).slice(1).map(s => s.trim())
  const mobile = readFileSync(new URL('./android.mjs',import.meta.url),'utf8')
    .replaceAll('\r\n','\n').split(/^export /m).slice(1).map(s=>s.trim())
  const helpers = [reader, ...renderer.slice(0,2), ...mobile].join('\n')
  const header='import {magpieNativeRings} from "' + panel.ref + '";\n'+renderer.join('\n')+'\n'
  const ipc='\n'+main.handle+'("magpie:plan-quotas", 0, '+reader+');'
  const expose=preload.api+'.magpieQuotas = () => '+preload.invoke+'("magpie:plan-quotas");\n'
  const edits={
    [paths.remote]:splice(modules.get(paths.remote),[...session.edits,[session.at,session.at,helpers+'\n']]),
    [paths.main]:splice(modules.get(paths.main),[[main.at,main.at,ipc]]),
    [paths.preload]:splice(modules.get(paths.preload),[[preload.at,preload.at,expose]]),
    [paths.plans]:modules.get(paths.plans)+'\nexport { '+rings+' as magpieNativeRings };\n',
    [paths.usage]:header+splice(modules.get(paths.usage),[panel.edit]),
  }
  // A parse failure anywhere cancels the entire desktop and mobile change.
  for (const [path,code] of Object.entries(edits)) syntax(code,path===paths.plans || path===paths.usage)
  return edits
}

export function archive(buf) {
  const start = 8 + buf.readUInt32LE(4)
  const size = buf.readUInt32LE(12)
  if(buf.readUInt32LE(0)!==4 || start>buf.length || start!==16+4*Math.ceil(size/4) ||
      size>32*1024*1024 || buf.readUInt32LE(8)!==start-12) throw Error('ASAR 头无效')
  const tree = JSON.parse(buf.subarray(16,16+size))
  const entry = path => path.split('/').reduce((dir,k) => dir.files[k], tree)
  const bytes = path => {
    const info = entry(path)
    const offset = start + Number(info?.offset)
    if(!Number.isSafeInteger(offset) || offset<start || !Number.isSafeInteger(info.size) ||
        info.size<0 || offset+info.size>buf.length || info.integrity?.algorithm!=='SHA256' ||
        !Number.isSafeInteger(info.integrity.blockSize) || info.integrity.blockSize<1024)
      throw Error('ASAR 条目无效')
    const content = buf.subarray(offset, offset + info.size)
    if (sha(content) !== info.integrity.hash) throw Error('文件校验失败 ' + path)
    return content
  }
  return { tree, start, entry, bytes }
}

export function manifest(input) {
  const {name,productName,version,main}=JSON.parse(input.bytes('package.json'))
  if(name!=='kettu' || productName!=='Kettu' || typeof version!=='string' ||
      !/^\d{1,5}\.\d{1,5}\.\d{1,5}(?:-[\w.-]{1,35})?$/.test(version) ||
      typeof main!=='string' || !/^(?:\.\/)?out\/main\/(?:[\w-]+\/)*[\w.-]+\.js$/.test(main))
    throw Error('无法识别 Kettu 应用信息。')
  return {version,main:main.replace(/^\.\//,'')}
}

function sources(input,length) {
  const modules=new Map()
  const files=[]
  function list(dir,prefix) {
    for(const [name,info] of Object.entries(dir.files)) {
      if(/[\\/]/.test(name)||name==='..'||name==='.'||info.link) throw Error('ASAR 路径不受支持')
      const path=prefix+name
      if(info.files) list(info,path+'/')
      else if(!info.unpacked) files.push({path,info})
    }
  }
  list(input.tree,'')
  let offset=0
  for(const {path,info} of files.sort((a,b)=>a.info.offset-b.info.offset||a.info.size-b.info.size)) {
    if(Number(info.offset)!==offset) throw Error('资源存在空隙或重叠，可能已被修改。')
    const data=input.bytes(path)
    offset+=data.length
    if(!/^out\/(?:main|preload|renderer)\/.*\.js$/.test(path)) continue
    if (['magpie:plan-quotas','magpieNativeRings','magpieFeed','useMagpieQuotas','readMagpieSnapshot',
      'magpieAccountKey','magpieCards','magpieQuotas','androidQuotaFeed','androidProviders'].some(s=>data.includes(s)))
      throw Error('检测到已有额度接入，停止重复适配。')
    if(['settings:get','exposeInMainWorld','pendingRequests','plan-limits-title','limitsOff'].some(s=>data.includes(s)))
      modules.set(path,data.toString())
  }
  if(offset+input.start!==length) throw Error('ASAR 长度不一致')
  return modules
}

export function prepare(buf) {
  const hash=sha(buf)
  const known=identify(hash)
  if(known && known.original!==hash) throw Error('此文件已适配。')
  const input=archive(buf)
  if(Object.hasOwn(input.tree,'magpieQuotaSource')) throw Error('此文件已适配。')
  const {version,main}=manifest(input)
  const modules=sources(input,buf.length)
  const layout=discover(modules,main)
  const edits=changes(modules,layout)
  const {tree,start,entry}=input
  // Keep every original payload byte intact and append the changed resources.
  const payload = [buf.subarray(start)]
  let offset = payload[0].length
  for (const [path, code] of Object.entries(edits)) {
    const info = entry(path)
    const data = Buffer.from(code)
    const blockSize = info.integrity.blockSize
    const blocks = []
    for (let i=0; i<data.length; i+=blockSize) blocks.push(sha(data.subarray(i,i+blockSize)))
    Object.assign(info, { offset:String(offset), size:data.length,
      integrity:{ algorithm:'SHA256', hash:sha(data), blockSize, blocks } })
    offset += data.length
    payload.push(data)
  }
  // Only a hint for locating a backup. Restores also require a byte-exact
  // rebuild from that backup, including after a service restart.
  if(!known) tree.magpieQuotaSource=hash
  const json = Buffer.from(JSON.stringify(tree))
  const head = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4)
  head.writeUInt32LE(4,0)
  head.writeUInt32LE(head.length-8,4)
  head.writeUInt32LE(head.length-12,8)
  head.writeUInt32LE(json.length,12)
  json.copy(head,16)
  const result = Buffer.concat([head, ...payload])
  const output=sha(result)
  if(known && output!==known.adapted) throw Error('适配结果与已验证版本不一致，停止写入。')
  const check=archive(result)
  for(const path of Object.keys(edits)) check.bytes(path)
  const target=known || {version,original:hash,adapted:output,previous:[],structural:true}
  return {result,target,paths:layout.paths}
}

export function build(buf) {
  return prepare(buf).result
}
