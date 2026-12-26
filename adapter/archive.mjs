import { createHash } from 'node:crypto'
import { discover, syntax, LayoutError } from './structure.mjs'
import { usageBuild, trialAssets, trialUsage } from './usage-build.mjs'
import { readFileSync } from 'node:fs'

export const sha = buf => createHash('sha256').update(buf).digest('hex')
export const original = '37c70ac4f8b2307a80394f609e8d4ff1d8a6c58a1494530fa387bff7a290b597'
export const previousAdapted = 'c6066849e327ba0d031cbaff0b48fb3e6da769d688d2d6c28febb82370de1602'
export const desktopAdapted = 'fb45ce5caa5ddaf653003cf299390c5900240ae1d0bca2bf1320bea0736f6591'
export const adapted = '26f446d9bbae524b19db7cdd62cb59de96b642fe28c572244fd95be833076d61'

// Recognize exact prior outputs, including local 0.6.x builds on rollback.
// Always rebuild from the matching, verified original, never from these files.
const builds = [
  {version:'0.1.108',original:'ea6a35ada867cdf8d3070968602e339a63d7b3517d7554bbbe222daee1940df7',
    adapted:'80a94dc29bb4a19a8d1eadbf5a4ce200f31461f217f9f1ebc25415875eb579a2',
    previous:['00cff90a6f2ed06ecbd7401c4ebd74fd84d21fb8d1228834b4c2580afe502e94']},
  {version:'0.1.98',
    original:'fce21973c1cec33838d11812d0bbaec5a8261c98cf7dbd6c4507d55f674ab187',
    adapted:'debed3cbfff813afeffdf21efc05a7cb86de266bfc29db5a1589ea0cd0fd1b00',
    previous:[]},
  {version:'0.1.91',
    original:'46fba2fbcfea8fa662c71abc8b4dd170d640c7ebea4af69fe8f223a0278ea32e',
    adapted:'f60a74776e9ae142f44725288648b1cf78d2b61302e431b4fe3bb26ed335f9d8',
    previous:['345cdfa3022e1a7af352f3ae5866b22ebe3d61c9b4a05ede8823414bbf5efd17']},
  {version:'0.1.90',
    original:'01a76b6f9fcfd446e85e78bfd6d4bd7c8fb35cfb16d1224b7b38f8c07299f87f',
    adapted:'7db44d2f848aad45a6ebdf03ea62bf0dcd54fb104fb9ebd22b2e894b9b2053fc',
    previous:['d8442a8c560e7c44cf6824d0cba0d16b05cb8db9152fb0114eeb1e9a3e44b070']},
  {version:'0.1.88',
    original:'eabbbd03893de1c094d0f0a7cf6539688268becf08baf2957836f1164b720a37',
    adapted:'329722ca6b5e3cf67b4b87a3402105b7202a02149cf3942cd4520d8462348f15',
    previous:['0865c0ec1fa54d2ea2aad8832d48efb3a23ec8e5b140267393b10d91f45529d9']},
  {version:'0.1.86',
    original:'68a7de5bda88aac5708a83f7d1e6c519e020eb2880420c0f85f0f39ded32af23',
    adapted:'64eac7a45b3e53b5e108e0a74bcefbb440d1937f61fa5704a21fe4c79c6b2a64',
    previous:[]},
  {version:'0.1.85',
    original:'cd8f23dc85f9c0ab99a052c821ec820182e4918c73d8f140eaf89227ac01481c',
    adapted:'bd77bf86924674f2d9c4ade3720ba231b8527e5e2059f7071a9456a09ffb412c',
    // 0.5.28 produced a partial trial before the 0.1.85-specific renderer paths were known.
    previous:['02c93ca3d652b79a71f4381e73f062652a06ffb0e72ddf00914bed7eb17d152e',
      'f81a829149c02991ba471b00b346dfb5c5dee9f9332a1c2ff5dbfea82a48c291',
      '081fe8a96e675b3313f6c52579054099863e8af364250451bb9a5c8288266cf4',
      'be41cab1361e6c35d06733e22c04e3694fd7ef5a84a7dc2a59478ddb601194c7',
      'd190b2f8a200798f88fd19e839bcd6da15f9c31045c90dbf8cec5240d085d0fd',
      '1c49d9feb3c5f678cd9c00c4f3ad3694a479f7fadb8f0a34140498ea1b90f3dd',
      'cb26e28a24695724deaecdd2678e48718ea9d9ef163c1f0de32a48c98c08504b',
      '73079dfb2f3ec960b871dda6a52152b589ff41f01d4d58595a6076164b6ae895']},
  {version:'0.1.84',
    original:'aa7691f26239ffa1b803a6b2bf228ba69ce416bb119264d3538d914ec1534229',
    adapted:'7092f81afbd39b93fd25b065e50a5b77a0d39498d39b18371ff98cfd4e50a6ee',
    // 0.5.26 installed the plan cards and Android quotas only.
    previous:['2942666ec9f8373962194131ce6f9a1171a6c976b3d0bf8bb9808f57044c4821',
      'df08b40829f5cebbad439ab6647937ca2b903ef488ea39414da0a3e45260f2e5']},
  {version:'0.1.83',
    original:'14a7a901d8ed8763d19a41cdf18870c0ac23b45836be95badb46a5b9782e6fd1',
    adapted:'a7295f7c781f9f12197e9df4ee89aa6522d8080ec792f43a791a8ef78c5169ba',
    // 0.5.25 installed the plan cards only. Restore or rebuild from its backup.
    previous:['bbe939c55c14fb3d79cb6a09bcd0e9872e96e70fa940e807d99b474bf1d199b3']},
  {version:'0.1.82',
    original:'ffaad6b93df3a36a0d528acd0ceaf9e567589d32aaf5643144e4ec65b72b70be',
    adapted:'5dbae4e41d8dba061cdc414c5652f73520a3f0823d8d15637ba444aab8275e54',
    // 0.5.23 partial integration, rebuilt from the same fingerprinted backup.
    previous:['17c349aaff868e0487b914e8f116171d1271ae9729db6cb891c71a54df901f30']},
  {version:'0.1.81',
    original:'9ef52921cc114af8645a961e21402b17b259848c3be0707c78e16006ef84278c',
    adapted:'683e6b5e3907152c7fdae014459444ed7883ec8edbb4fc44ab297d2e6c8f0f49', previous:[]},
  {version:'0.1.80',
    original:'c96b91e5e3201c396860895750f208aed95d2a2ef0175eb489449b20aa152250',
    adapted:'bb83ab675e07aa8bbb159b1ffb3ab461836ac8ab2d0fdce7b937e99a2acdbd89', previous:[]},
  {version:'0.1.78',
    original:'9f5a197779a2238fa4143a253c90cc9adbbbdf0a69739116afa00ace00380aab',
    adapted:'23e687423ecea7086af654c2b7a5e2ac0cafdc385450ffe532f1a3853290f8e3', previous:[]},
  {version:'0.1.77',
    original:'31c726166f10c7f69dfd33b936b9b48bc39cb52bca8e3fcb1621e08d33670066',
    adapted:'15762de1ccabec7a7678f612b480b71ccf0b4fedbdf5988c6d33c39669cb1866', previous:[]},
  {version:'0.1.76',
    original:'912dc9d56281020706c3442f47ea21c29875a79d773c5dfa9eb38727caed46b1',
    adapted:'7e3fd142fec13a0100b3a91800dd0ff84c1eba30a20d992d1019dac5c5e108cd', previous:['537e5bc5701052c14dac55f5ba554a78c1672a474bf087238b16d9f63849ed80','5f4bf70be9c3e1a909657362293b1ab82fb0ade08e7818aa5b463238e5a02124']},
  {version:'0.1.75',
    original:'8396e07e49774f4927c9a0213d353f4ed38dd98e76b131fb0f67b9060015a06b',
    adapted:'8d6af2eceb8c9c6fb79071adb0f3d7356d52228a2cef381874fa2a7998f9e353', previous:['9d0d677d324c8542df7d7628616786212852535a67bdece39c302a73636b4a8d']},
  {version:'0.1.74',
    original:'349ea19fab7f8a5b923d4580fb92e318d0078f7ef29c38744b50913046bf4251',
    adapted:'bceaac3405e103c8d886023b51c2a6c34b39105dca7b67018713e1f030049c05', previous:['d518495b68764b2cd6b1fbf940b1ac72b11e7d775b283083d40f4dfcf2ba6d57']},
  {version:'0.1.73',
    original:'99bd9a5c3106ff8164179cbc12647fca3498b0bcc8c56041e810c672e079f008',
    adapted:'773b8ba6f1a747320955b36fc5cab152b50cb44b0c50659e0ee58d47e2153b4a', previous:['f5bb14958886b92819b063d5105e0e438d01bbf6ac0e48c035265dac8fed7661']},
  {version:'0.1.72',
    original:'ca58d489d70eb02e27e3d161f11bdd983a679a26c55dbb34cbaaaf78f51251c6',
    adapted:'523ee4a85f9b828306b293043be465a9c5f8d7d6157a2d43108b82966cf98b24', previous:['e084216c9edba9aeb19e6f1e82adb88eb0369daf55bbb16426ccd95413543f33']},
  {version:'0.1.71',
    original:'2274d19095ab2dfcb52b8b629e6647919761e5610688a096c0cdf56555b7ce33',
    adapted:'93299afc31e4c022640d986491b56a65d94d7b7d175153d072509eef64c4e5fe', previous:['8449d162161d51c92cc805239592b4c19a461a8670e45721f8ff64e3409bd5d1']},
  {version:'0.1.70',
    original:'e7369fa4a37ccbb595aceb007eb89922c486a8c5d4cf299e4ae4065d5da227d9',
    adapted:'181a42a557e786b8d6a352b8b85978f7c4ef86b917e7f5e634af223c9572788c',
    previous:[]},
  {version:'0.1.69',
    original:'7a4fbf747ed7ce01fa6fa43df1aea33eebe1edbf337f2319857d2f83f887e0b0',
    adapted:'3da626f34216da3d362f0359eb588e557f1168bbcf029df2a0697cf89b6572ca',
    previous:['e7105b9160bce95a87ab25ea6e9b5208085abfe4d2e6dab069265ec32483ca4c']},
  {version:'0.1.68',
    original:'564d340f2a539c95ce5aaf1c84d6baf171241ebde9f08addbd2d0e64bd8aa669',
    adapted:'c9b63d8871ec95279d8e6dedcfee9f8bcbb5cb0dfb0e31b8d675080ac60a1a8a',
    previous:['629d2c575330f0496cd4e78136fe39d4765b10cb0dd23084248f080608cfcf38',
      '8f41855bea6376e782a0f7d06ae2f0bc092b0c31a8e5ef0e50c1ff5140689690',
      '7b9bd0e95228abf74adf019e8bbeaf4192e18bfe49f85d3a4c402d3f4b9bccd8',
      'de2767260ba2703de62c3c85623bfbcf62325346fd507a4ea6b31b4e7c456dba',
      '39921ebbc270d7b71e628f90ac605f072a12e662bfb89fcca98411ef351e4cf7']},
  {version:'0.1.65', original, adapted, previous:[previousAdapted,desktopAdapted,
    '7284db347bbc59cd68a616332a8cce47934f53e294978c5ac76d66d8b08f79da',
    'b47671b448d5fb6072b3e985a921abc373c3eb3239a59c14d373d8ded9fbf442',
    '4988fc40d57a5827f4d571060376453b5acbdcbcf36e3b5d9e61967db574990e',
  ]},
  {version:'0.1.67',
    original:'175c5186ea7b2f358f866f2ef80bb892b848f380b8daa2f4d119aafcc6086a43',
    adapted:'244b746b3e29b31b96daefeccfacad4c34c58757f8a55e02975c59a594f48356',
    previous:[
      '82d27b6beb779742977488bd2b60aa979847f67918ce0d9fb8081cac88df250f',
      '0054b80d3fa30a8b9098d8a6bb650cdd579d99a115874f7400bef69fb61989aa',
      '057e2aaefcc6d432809f854b35c8eaf8bf3712ca2e70410ca561fa6d82534cfe',
      '4027ccce43313b451420fda8110c150c262ab6992f1d24aaf4d36c225d6c25c9',
      'b94feba4e8cef8bf3a752554d296c24f2ff056cb85fd5d3a501e354e1e9ddbfb',
      '86d0edb772e804f5e4c31e43a8b102535ceb69bb26de89aae1a35249c4486938',
      '4dde6803d8d0bc3d8ed1e679f6f5b52ca31fb7a8e5ac7ae8d13b03a9eb5563a7',
      '54aecb5b703787448f1949e951e5fff33b25d71e03c24a03a8e03f07dfee99af',
    ]},
]
for(const target of builds) {
  Object.freeze(target.previous)
  Object.freeze(target)
}

export function identify(hash) {
  if(typeof hash!=='string') return
  return builds.find(b=>b.original===hash || b.adapted===hash || b.previous.includes(hash))
}

// Only a strictly newer stable release may be considered for preflight.
// Numeric components are limited to five digits by the manifest parser.
function releaseNumber(version) {
  if(typeof version!=='string' || !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(version)) return -1
  return version.split('.').reduce((n,part)=>n*100000+Number(part),0)
}
const latestVerified=Math.max(...builds.map(b=>releaseNumber(b.version)))
export const isNewerRelease=version=>releaseNumber(version)>latestVerified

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
  const [providers,feed,currentRows] = readFileSync(new URL('./android.mjs',import.meta.url),'utf8')
    .replaceAll('\r\n','\n').split(/^export /m).slice(1).map(s=>s.trim())
  const mobile = paths.remote?.endsWith('.cjs') ? [providers,feed,currentRows] : [providers,feed]
  const helpers = [reader, ...renderer.slice(0,2), ...mobile].join('\n')
  const ipc='\n'+main.handle+'("magpie:plan-quotas", 0, '+reader+');'
  const expose=preload.api+'.magpieQuotas = () => '+preload.invoke+'("magpie:plan-quotas");\n'
  const edits={}
  if(session) edits[paths.remote]=splice(modules.get(paths.remote),[...session.edits,[session.at,session.at,helpers+'\n']])
  edits[paths.main]=splice(modules.get(paths.main),[[main.at,main.at,ipc]])
  edits[paths.preload]=splice(modules.get(paths.preload),[[preload.at,preload.at,expose]])
  if(panel) {
    const header='import {magpieNativeRings} from "' + panel.ref + '";\n'+renderer.join('\n')+'\n'
    edits[paths.plans]=modules.get(paths.plans)+'\nexport { '+rings+' as magpieNativeRings };\n'
    edits[paths.usage]=header+splice(modules.get(paths.usage),[panel.edit])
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
  const entry = path => path.split('/').reduce((dir,k) => dir?.files?.[k], tree)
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
    // 0.1.83 keeps the .js entry points but emits CommonJS main chunks.
    if(!/^out\/(?:main|preload|renderer)\/.*\.js$/.test(path) &&
       !/^out\/main\/chunks\/[\w-]+\.cjs$/.test(path)) continue
    if (['magpie:plan-quotas','magpieNativeRings','magpieFeed','useMagpieQuotas','readMagpieSnapshot',
      'magpieAccountKey','magpieCards','magpieQuotas','androidQuotaFeed','androidProviders'].some(s=>data.includes(s)))
      throw Error('检测到已有额度接入，停止重复适配。')
    if(path==='out/main/index.js' || ['settings:get','exposeInMainWorld','pendingRequests','plan-limits-title','limitsOff'].some(s=>data.includes(s)))
      modules.set(path,data.toString())
  }
  if(offset+input.start!==length) throw Error('ASAR 长度不一致')
  return modules
}

// A version string can trigger a read-only check, never authorize a write.
export function unsupportedBuild(buf,hash) {
  let version,hasMarker=false
  try {
    const input=archive(buf)
    version=manifest(input).version
    hasMarker=Object.hasOwn(input.tree,'magpieQuotaSource')
  } catch {}
  return {version,hash,hasMarker,reason:'暂不支持 Kettu '+(version||'未知版本')+'（SHA-256 '+hash.slice(0,16)+'…）。已停止自动接入，未修改文件。'}
}

export function prepare(buf) {
  const hash=sha(buf)
  const known=identify(hash)
  if(!known) throw Error(unsupportedBuild(buf,hash).reason)
  if(known.original!==hash) throw Error('此文件已适配。')
  return assemble(buf,known)
}

// Pure in-memory preflight. Normal installs, CLI and upgrades always use prepare.
export function prepareTrial(buf) {
  const original=sha(buf)
  if(identify(original)) throw Error('已识别的构建请使用已验证的接入方式。')
  return assemble(buf,{original,experimental:true,previous:[]})
}

// An old trial may now be a listed build. Never return a candidate for
// installation here. Only an exact reproduction can identify it for restore.
export function recognizeTrial(buf,expected,features) {
  const original=sha(buf)
  const known=identify(original)
  if(known && known.original!==original) throw Error('原版备份已被修改。')
  const {target}=assemble(buf,{original,experimental:true,previous:[]},features??null)
  if(target.adapted!==expected) throw Error('无法重现兼容接入。')
  return target
}

function optionalLayout(fn) {
  try { return fn() }
  catch(error) { if(!(error instanceof LayoutError)) throw error }
}

function assemble(buf,known,replay) {
  const input=archive(buf)
  if(Object.hasOwn(input.tree,'magpieQuotaSource') || Object.hasOwn(input.tree,'magpieQuotaFeatures')) throw Error('此文件已适配。')
  const {version,main}=manifest(input)
  const modules=sources(input,buf.length)
  // Global integrity, manifest, IPC and final syntax checks are mandatory.
  // Only newer releases can opt into a subset. Replay is for restore only.
  const partial=known.experimental && (replay===undefined?isNewerRelease(version):replay!==null)
  const allowed=key=>!replay || replay[key]===true
  const layout=discover(modules,main,partial?optionalLayout:undefined)
  if(!allowed('android')) {
    delete layout.paths.remote
    delete layout.session
  }
  if(!allowed('plans')) {
    delete layout.paths.plans
    delete layout.panel
  }
  const edits=changes(modules,layout)
  if(known.experimental) {
    if(partial) {
      const {features,worker}=trialUsage(input,edits,layout,optionalLayout,allowed)
      if(!features.plans && !features.sessions && !features.chart && !features.android)
        throw new LayoutError('没有通过结构检查的功能。')
      if(!features.plans && !features.sessions && !features.chart) {
        delete edits[layout.paths.main]
        delete edits[layout.paths.preload]
      }
      for(const [path,code] of Object.entries(edits)) syntax(code,path.startsWith('out/renderer/'))
      known.features=features
      known.worker=worker
    } else {
      const assets=trialAssets(input)
      usageBuild(input,edits,layout,assets.layout,assets)
      known.worker=assets.worker
    }
    // Provenance for locating the original, never permission for another run.
    input.tree.magpieQuotaSource=known.original
    if(known.features) input.tree.magpieQuotaFeatures=known.features
    known.version=version
  } else if(known.version!=='0.1.65') usageBuild(input,edits,layout,known.version)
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
  const json = Buffer.from(JSON.stringify(tree))
  const head = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4)
  head.writeUInt32LE(4,0)
  head.writeUInt32LE(head.length-8,4)
  head.writeUInt32LE(head.length-12,8)
  head.writeUInt32LE(json.length,12)
  json.copy(head,16)
  const result = Buffer.concat([head, ...payload])
  const output=sha(result)
  if(known.experimental) known.adapted=output
  else if(output!==known.adapted) throw Error('适配结果与已验证版本不一致，停止写入。'+output)
  const check=archive(result)
  for(const path of Object.keys(edits)) check.bytes(path)
  return {result,target:known,paths:layout.paths}
}

export function build(buf) {
  return prepare(buf).result
}
