import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export const sha = buf => createHash('sha256').update(buf).digest('hex')
export const original = '37c70ac4f8b2307a80394f609e8d4ff1d8a6c58a1494530fa387bff7a290b597'
export const previousAdapted = 'c6066849e327ba0d031cbaff0b48fb3e6da769d688d2d6c28febb82370de1602'
export const desktopAdapted = 'fb45ce5caa5ddaf653003cf299390c5900240ae1d0bca2bf1320bea0736f6591'
export const adapted = '26f446d9bbae524b19db7cdd62cb59de96b642fe28c572244fd95be833076d61'
export const paths = {
  main: 'out/main/index.js',
  preload: 'out/preload/index.js',
  plans: 'out/renderer/assets/plan-cards-DVOSO7Fp.js',
  usage: 'out/renderer/assets/usage-page-CNVusyQv.js',
  remote: 'out/main/chunks/index-227ca181.js',
}

function editOnce(input, old, next) {
  if (input.split(old).length !== 2) throw Error('Kettu 代码版本不匹配，停止生成')
  return input.replace(old, () => next)
}

function changes(read) {
  // Function.toString() differs between Bun and Node. Use the same source bytes
  // for the Magpie host and CLI, including on a Windows checkout with CRLF.
  const source = readFileSync(new URL('./native.mjs', import.meta.url),'utf8').replaceAll('\r\n','\n')
  const [reader, ...renderer] = source.split(/^export /m).slice(1).map(s => s.trim())
  const mobile = readFileSync(new URL('./android.mjs',import.meta.url),'utf8')
    .replaceAll('\r\n','\n').split(/^export /m).slice(1).map(s=>s.trim())
  const helpers = [reader, ...renderer.slice(0,2), ...mobile].join('\n')
  const session = 'var DeviceSession = class {'
  const end = 'this.state = "closed";\n\t\tif (wasForeground'
  let remote = editOnce(read(paths.remote), session, helpers + '\n' + session)
  remote = editOnce(remote, 'this.fromHost(data);\n\t\t\tthis.toDevice(data);',
    'this.fromHost(data);\n\t\t\tthis.toDevice(this.magpieFeed?.project(data) ?? data);')
  remote = editOnce(remote, 'this.welcome(connection, null);',
    'this.magpieFeed = androidQuotaFeed(this);\n\t\tthis.welcome(connection, null);')
  remote = editOnce(remote,end,'this.magpieFeed?.stop();\n\t\t'+end)
  const setting = 'handle("settings:get", 0, () => settings.get());'
  const expose = 'electron.contextBridge.exposeInMainWorld("kettu", api);'
  const cards = 'let{cards:h,unreported:g,limitsOff:_}=U(a,o,e,l,r),v='
  const next = 'let{cards:h,unreported:g,limitsOff:_}=U(a,o,e,l,r);' +
    'h.push(...useMagpieQuotas(Q,a,r,magpieNativeRings,h));let v='
  const header = 'import {magpieNativeRings} from "./plan-cards-DVOSO7Fp.js";\n' +
    renderer.join('\n') + '\n'
  return {
    [paths.remote]: remote,
    [paths.main]: editOnce(read(paths.main), setting, setting +
      '\nhandle("magpie:plan-quotas", 0, ' + reader + ');'),
    [paths.preload]: editOnce(read(paths.preload), expose,
      'api.magpieQuotas = () => invoke("magpie:plan-quotas");\n' + expose),
    [paths.plans]: read(paths.plans) + '\nexport { an as magpieNativeRings };\n',
    [paths.usage]: header + editOnce(read(paths.usage), cards, next),
  }
}

export function archive(buf) {
  const start = 8 + buf.readUInt32LE(4)
  const tree = JSON.parse(buf.subarray(16, 16 + buf.readUInt32LE(12)))
  const entry = path => path.split('/').reduce((dir,k) => dir.files[k], tree)
  const bytes = path => {
    const info = entry(path)
    const offset = start + Number(info.offset)
    const content = buf.subarray(offset, offset + info.size)
    if (sha(content) !== info.integrity.hash) throw Error('文件校验失败 ' + path)
    return content
  }
  return { tree, start, entry, bytes }
}

export function build(buf) {
  if (sha(buf) !== original) throw Error('只适配指定的 Windows Kettu 0.1.65 原版，文件不匹配，未写入。')
  const { tree, start, entry, bytes } = archive(buf)
  const edits = changes(path => bytes(path).toString())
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
  const json = Buffer.from(JSON.stringify(tree))
  const head = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4)
  head.writeUInt32LE(4,0)
  head.writeUInt32LE(head.length-8,4)
  head.writeUInt32LE(head.length-12,8)
  head.writeUInt32LE(json.length,12)
  json.copy(head,16)
  const result = Buffer.concat([head, ...payload])
  if (sha(result) !== adapted) throw Error('适配结果与已验证版本不一致，停止写入。' + sha(result))
  const check = archive(result)
  for (const path of Object.keys(edits)) check.bytes(path)
  return result
}
