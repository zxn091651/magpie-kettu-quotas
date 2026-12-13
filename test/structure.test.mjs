import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { archive, prepare, sha } from '../adapter/archive.mjs'
import { manager, backupFor } from '../adapter/manage.mjs'

// Synthetic bundles deliberately use unrelated filenames and local symbols.
const paths={
  main:'out/main/head.js',preload:'out/preload/front.js',remote:'out/main/chunks/link.js',
  usage:'out/renderer/new/metrics.js',plans:'out/renderer/new/helpers.js',
}
function fixture(version='1.23.456') {
  return {
    'package.json':JSON.stringify({name:'kettu',productName:'Kettu',version,main:paths.main}),
    [paths.main]:`
      register('settings:get', 0, () => preferences.get());
      register('settings:update', 1, update);`,
    [paths.preload]:`
      const view={settings:{get:()=>ask('settings:get'),update:p=>ask('settings:update',p)},
        devices:{restart:()=>ask('device-host:restart')}};
      runtime.contextBridge.exposeInMainWorld('kettu',view);`,
    [paths.remote]:`
      class PairedSession {
        device;state='open';pendingRequests=new Map()
        start(sock) {
          this.server.clearStaleFocusedSessions(this.device.id)
          this.welcome(sock,null)
          pipe.onMessage(packet=>{this.fromHost(packet); this.toDevice(packet)})
        }
        track(id,method){this.pendingRequests.set(id,{method})}
        fromHost(){} toDevice(){} welcome(){}
        end(){this.state='closed'}
      }`,
    [paths.usage]:`
      import { aggregate as collect } from './helpers.js'
      function Display({used}){
        const hosts=getHosts(), time=clock(), env=read(), busy=current()
        UI.useState([]); UI.useEffect(()=>{}); UI.useRef(null)
        const { limitsOff: off, cards: visible, unreported: absent } = collect(hosts,env,used,busy,time);
        return visible.map(item=>[item.rings.some(w=>w.limit.resetsAt<=time),hosts.length,'plan-limits-title'])
      }`,
    [paths.plans]:`
      function toRings(limits,time){
        return limits.map(limit=>({limit,percent:limit.usedPercent,level:'ok',reached:limit.resetsAt<=time}))
      }
      function list(hosts,env,used,busy,time){
        const cards=[]
        for(const {agents,hostId} of hosts) cards.push({hostId,rings:toRings(agents,time)})
        return {cards,unreported:[],limitsOff:[]}
      }
      export {list as aggregate}`,
  }
}

function pack(files) {
  const tree={files:{}}, contents=[]
  let offset=0
  for(const [path,text] of Object.entries(files)) {
    const names=path.split('/'), leaf=names.pop(), data=Buffer.from(text), hash=sha(data)
    let dir=tree
    for (const n of names) dir=dir.files[n]??={files:{}}
    dir.files[leaf]={size:data.length,offset:String(offset),integrity:{
      algorithm:'SHA256',hash,blockSize:4194304,blocks:[hash]}}
    offset+=data.length
    contents.push(data)
  }
  const json=Buffer.from(JSON.stringify(tree)), head=Buffer.alloc(16+4*Math.ceil(json.length/4))
  ;[4,head.length-8,head.length-12,json.length].forEach((value,i)=>head.writeUInt32LE(value,i*4))
  json.copy(head,16)
  return Buffer.concat([head,...contents])
}

test('unknown build links named imports, renamed chunks, variables, hooks and a class declaration',()=>{
  const raw=pack(fixture())
  const {result,target,paths:found}=prepare(raw)
  assert.deepEqual(found,paths)
  assert.equal(target.version,'1.23.456')
  assert.ok(target.structural)
  assert.equal(sha(prepare(raw).result),target.adapted)
  const get=key=>archive(result).bytes(paths[key]).toString()
  assert.ok(get('main').includes('register("magpie:plan-quotas"'))
  assert.ok(get('preload').includes('view.magpieQuotas = () => ask('))
  assert.ok(get('usage').includes('visible.push(...useMagpieQuotas(UI,hosts,time,magpieNativeRings,visible))'))
  assert.ok(get('plans').includes('toRings as magpieNativeRings'))
  assert.ok(get('remote').includes('this.magpieFeed?.project(packet) ?? packet'))
  assert.throws(()=>prepare(result))
})

test('ambiguous, missing, incompatible or altered modules never produce an archive',()=>{
  const files=fixture()
  for(const [file,before,after] of [
    ['package.json','"kettu"','"other"'],
    [paths.main,"'settings:get', 0","'settings:get', 1"],
    [paths.preload,'ask(\'settings:get\')','other(\'settings:get\')'],
    [paths.usage,'hosts,env,used,busy,time','time,env,used,busy,hosts'],
    [paths.usage,'UI.useRef','Foreign.useRef'],
    [paths.usage,'./helpers.js','./absent.js'],
    [paths.plans,'reached:','removed:'],
    [paths.remote,'toDevice(packet)','toDevice(modified)'],
    [paths.remote,'end(){','finish(){'],
    [paths.remote,'pendingRequests.set','pendingRequests.remove'],
  ]) {
    const changed=files[file].replace(before,after)
    assert.notEqual(changed,files[file])
    assert.throws(()=>prepare(pack({...files,[file]:changed})),file)
  }
  assert.throws(()=>prepare(pack({...files,'out/renderer/another.js':files[paths.usage]})))
  assert.throws(()=>prepare(pack({...files,'out/main/other.js':files[paths.remote]})))
  const corrupt=pack(files)
  corrupt[corrupt.length-1]^=1
  assert.throws(()=>prepare(corrupt))
})

test('a changed build gets a new prompt and backup, refusal never writes, restore checks source',
  {skip:process.platform!=='win32'},async t=>{
    const dir=await mkdtemp(join(tmpdir(),'magpie-update-'))
    t.after(()=>rm(dir,{recursive:true,force:true}))
    const file=join(dir,'resources','app.asar')
    await mkdir(join(dir,'resources'))
    await writeFile(join(dir,'Kettu.exe'),'marker')
    const a=pack(fixture()), b=pack({...fixture(),'notes.txt':'rebuild'})
    const first=prepare(a).target, second=prepare(b).target
    const prompts=[]
    const app=manager(dir,async (action,path,target)=>{
      prompts.push(target.original)
      return target.original===second.original
    },async()=>{})
    await writeFile(file,a)
    assert.equal(await app.firstRun(),true)
    assert.equal(await app.firstRun(),true)
    assert.deepEqual(prompts,[first.original])
    assert.deepEqual(await readdir(join(dir,'resources')),['app.asar'])
    await writeFile(file,b)
    assert.equal(await app.firstRun(),true)
    assert.deepEqual(prompts,[first.original,second.original])
    assert.equal((await app.status()).state,'installed')
    assert.equal(sha(await readFile(file)),second.adapted)
    assert.notEqual(backupFor(file,first),backupFor(file,second))
    // Reload with an empty inspection cache. The marker alone must never
    // authorize a restore, even if it points at an intact backup.
    const fresh=await import('../adapter/manage.mjs?restart')
    const reopened=fresh.manager(dir,async()=>true,async()=>{})
    assert.equal((await reopened.status()).state,'installed')
    const installed=await readFile(file)
    const changed=Buffer.from(installed)
    changed[changed.length-1]^=1
    await writeFile(file,changed)
    assert.equal((await reopened.status()).state,'unsupported')
    await assert.rejects(reopened.change('restore'))
    await writeFile(file,installed)
    await writeFile(backupFor(file,second),a)
    assert.equal((await app.status()).state,'backup')
    await assert.rejects(app.change('restore'))
    await writeFile(backupFor(file,second),b)
    await reopened.change('restore')
    assert.equal(sha(await readFile(file)),second.original)
    await app.firstRun()
    assert.equal((await app.status()).state,'ready')
  })
