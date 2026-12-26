import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { archive, prepare, sha, isNewerRelease } from '../adapter/archive.mjs'
import { discover } from '../adapter/structure.mjs'
import { trialUsage } from '../adapter/usage-build.mjs'
import { manager, replaceArchive } from '../adapter/manage.mjs'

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

test('an exact structural match never authorizes an unknown hash, even for a listed version',()=>{
  for(const version of ['1.23.456','0.1.65','0.1.67','0.1.68','0.1.69','0.1.70','0.1.71']) {
    const files=fixture(version), raw=pack(files)
    assert.deepEqual(discover(new Map(Object.entries(files)),paths.main).paths,paths)
    assert.throws(()=>prepare(raw),err=>err.message.includes('暂不支持 Kettu '+version) &&
      err.message.includes(sha(raw).slice(0,16)))
  }
})

test('the memoized quota panel permits only a matching optional read-errors argument',()=>{
  const files=fixture(), call='collect(hosts,env,used,busy,time)', extra=call.replace('time)','time,errors)')
  const check=()=>discover(new Map(Object.entries(files)),paths.main)
  files[paths.usage]=files[paths.usage].replace(call,'UI.useMemo(()=>'+extra+',[hosts,env,used,busy,time,errors])')
  assert.throws(check)
  const original=files[paths.plans]
  for(const arg of ['errors','errors=[]','errors={unexpected:true}','errors={},unknown']){
    files[paths.plans]=original.replace('busy,time){','busy,time,'+arg+'){')
    assert.throws(check)
  }
  files[paths.plans]=original.replace('busy,time){','busy,time,errors={}){')
  assert.equal(check().panel.arity,6)
  files[paths.usage]=fixture()[paths.usage].replace(call,extra)
  assert.throws(check)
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

test('the compile-cache bootstrap must directly load the verified application module',()=>{
  const f=fixture(),boot='out/main/index.js',app='out/main/app.js'
  const modules=new Map(Object.entries(f))
  modules.set(app,f[paths.main])
  const loader='let node_module = require("node:module");\n(0, node_module.createRequire)(__filename)("./app.js");'
  modules.set(boot,loader)
  assert.equal(discover(modules,boot).paths.main,app)
  for(const bad of [loader.replace('app.js','other.js'),loader+'run();',loader+loader,
    loader.replace('__filename','other'),loader.replace('\n','node_module=other;\n')]){
    modules.set(boot,bad)
    assert.throws(()=>discover(modules,boot))
  }
  modules.set(boot,loader)
  modules.delete(app)
  assert.throws(()=>discover(modules,boot))
})

test('a CommonJS device session must be loaded exactly once from the main entry',()=>{
  const files=fixture(),remote='out/main/chunks/index-test.cjs'
  const declare='var remote_host_default = (0, path.join)(__dirname, "./chunks/index-test.cjs");'
  const load='const host = new UtilityHost({label: "remote-host", modulePath: remote_host_default});'
  files[remote]=files[paths.remote]
  delete files[paths.remote]
  const modules=new Map(Object.entries(files))
  assert.throws(()=>discover(modules,paths.main),/设备会话分包引用/)
  modules.set(paths.main,files[paths.main]+declare+load)
  assert.equal(discover(modules,paths.main).paths.remote,remote)
  modules.set(paths.main,files[paths.main]+declare+declare.replace('remote_host','other')+load)
  assert.throws(()=>discover(modules,paths.main),/设备会话分包引用/)
  // A unique path is not enough if the remote host no longer runs that chunk.
  modules.set(paths.main,files[paths.main]+declare+load.replace('remote_host','device_host'))
  assert.throws(()=>discover(modules,paths.main),/设备会话分包引用/)
})

test('0.1.78 session-only replay keeps its own holding and model selector',()=>{
  // Minimal archived interface. Parsing this fixture must not depend on any
  // newer layout flags in the 0.1.80+ wrapper, even when the chart is absent.
  const ui=`function Qbe(){return{...p,key:m,model:_}}
    function compact(){let {hasAgent:n,key:r,agent:i,model:a}=Qbe(),s=MA(M3(i?i.hostId:void 0),t)}
    function popup(){let r=MA(M3(),wu())}
    function composer(){let fn=k?k.provider??null:Ve,pn=cy(),ae=Qm(e=>ie?nh(e,A).byId[ie]?.account??null:null),Ve=z0({optimistic:ke,pendingProvider:e.pendingProvider,localSwitch:De,sessionProvider:e.provider});
      return memo({limitAgentAccount:ae,activeRunning:Ze},[e.config,z.account,ae,Ze,Ye,qe,])}
    function tray({agentWorktree:a,shownError:o,agentId:s,limitAgentId:c,agentName:l,hostId:u,config:d,agentAccount:f,limitAgentAccount:p,}){
      return (0,$.jsx)(Che,{sessionId:e,agentId:s,limitAgentId:c,agentName:l,hostId:u,config:d,agentAccount:f,limitAgentAccount:p,})}
    function Che({agentAccount:o,limitAgentAccount:s,}){let y=uB(i,n),b=(0,Q.useMemo)(()=>x(y??[],h),[y,h]),a=0;
      return meter({limits:y??[],holding:b,account:s,model:g,subagent:_})}`
  const path='out/renderer/assets/index-test.js'
  const input=archive(pack({[path]:ui,'out/main/chunks/worker-test.js':'var prices_default = null;'}))
  const edits={[paths.main]:'if(age > 105000) return []'}
  const {features}=trialUsage(input,edits,{paths:{main:paths.main}},fn=>fn(),key=>key==='sessions')
  assert.equal(features.sessions,true)
  assert.match(edits[path],/magpieMeter\(magpieAgent,y,b,magpieRows,magpieNow,h,x,magpieProvider\)/)
})

test('only stable releases strictly above the verified range qualify for automatic checks',()=>{
  for(const version of ['0.1.109','0.1.110','0.2.0','1.0.0']) assert.ok(isNewerRelease(version))
  for(const version of ['0.1.108','0.1.108-beta.1','0.1.107','0.1.100','0.1.98','0.1.98-beta.1','0.1.97','0.1.92','0.1.91','0.1.91-beta.1','0.1.90','0.1.90-beta.1','0.1.89','0.1.88','0.1.88-beta.1','0.1.87','0.1.86','0.1.86-beta.1','0.1.85','0.1.85-beta.1','0.1.84','0.1.84-beta.1','0.1.83','0.1.83-beta.1','0.1.82','0.1.81','0.1.80','0.1.79','0.1.78','0.1.77','0.1.76','0.1.75','0.1.74','0.1.73','0.1.72','0.1.9','0.1.074','0.1.82-beta.1','1.2.3-dev',undefined,'bad'])
    assert.equal(isNewerRelease(version),false)
})

test('incompatible structures and same-version repacks block automatic, manual and CLI writes',
  {skip:process.platform!=='win32'},async t=>{
    const dir=await mkdtemp(join(tmpdir(),'magpie-update-'))
    t.after(()=>rm(dir,{recursive:true,force:true}))
    const file=join(dir,'resources','app.asar')
    await mkdir(join(dir,'resources'))
    await writeFile(join(dir,'Kettu.exe'),'marker')
    let prompts=0
    const yes=async()=>{prompts++;return true}
    const app=manager(dir,yes,async()=>{})
    const unmatchable=version=>{
      const files=fixture(version)
      files[paths.usage]=files[paths.usage].replace('plan-limits-title','renamed-limits-title')
      files[paths.remote]=files[paths.remote].replace('clearStaleFocusedSessions','renamedFocusedSessions')
      return pack(files)
    }
    const corrupt=pack(fixture('1.23.457'))
    corrupt[corrupt.length-1]^=1
    for(const [version,raw,newer] of [
      ['1.23.456',unmatchable('1.23.456'),true],
      ['1.23.457',corrupt,true],
      ...['0.1.108','0.1.108-beta.1','0.1.107','0.1.100','0.1.98','0.1.98-beta.1','0.1.97','0.1.92','0.1.91','0.1.91-beta.1','0.1.90','0.1.90-beta.1','0.1.89','0.1.88','0.1.88-beta','0.1.87','0.1.86','0.1.86-beta','0.1.85','0.1.85-beta','0.1.84','0.1.84-beta','0.1.83','0.1.83-beta','0.1.82','0.1.81','0.1.80','0.1.79','0.1.78','0.1.77','0.1.76','0.1.75','0.1.74','0.1.73','0.1.82-beta','0.1.68','0.1.69','0.1.70','0.1.71']
        .map(v=>[v,pack(fixture(v)),false]),
    ]) {
      await writeFile(file,raw)
      const state=await app.status()
      assert.equal(state.state,newer?'newer':'unsupported')
      assert.equal(state.version,version)
      if(!newer) assert.ok(state.reason.includes(sha(raw).slice(0,16)))
      assert.equal(await app.firstRun(),true)
      for(const action of ['install','restore']) {
        if(newer && action==='install') assert.match(await app.change(action),/未通过完整性或模块结构检查/)
        else await assert.rejects(app.change(action),/暂不支持 Kettu|不支持此操作/)
        await assert.rejects(replaceArchive(action,file,async()=>{},yes),/暂不支持 Kettu/)
      }
      assert.equal(prompts,0)
      assert.deepEqual(await readdir(join(dir,'resources')),['app.asar'])
      assert.deepEqual(await readFile(file),raw)
    }
  })

test('newer builds without chart or session assets still connect passing modules and restore cleanly',
  {skip:process.platform!=='win32'},async t=>{
    const dir=await mkdtemp(join(tmpdir(),'magpie-partial-'))
    t.after(()=>rm(dir,{recursive:true,force:true}))
    const file=join(dir,'resources','app.asar')
    await mkdir(join(dir,'resources'))
    await writeFile(join(dir,'Kettu.exe'),'marker')
    const raw=pack(fixture('1.23.456'))
    const original=sha(raw)
    await writeFile(file,raw)
    const seen=[]
    const app=manager(dir,async(action,_path,target)=>{
      seen.push({action,features:target.features})
      return true
    },async()=>{})
    assert.equal((await app.status()).state,'newer')
    assert.equal(await app.firstRun(),true)
    assert.equal(seen.length,1)
    assert.deepEqual(seen[0].features,{plans:true,android:true,chart:false,today:false,androidUsage:false,sessions:false})
    const installed=await app.status()
    assert.equal(installed.state,'installed')
    assert.equal(installed.experimental,true)
    assert.deepEqual(installed.features,seen[0].features)
    assert.match(installed.coverage,/套餐卡与重置列表.*Android 额度/)
    assert.match(installed.coverage,/等待插件更新.*用量图表与远程对照/)
    const patched=archive(await readFile(file))
    assert.match(patched.bytes(paths.remote).toString(),/magpieMobileQuotas/)
    const restarted=manager(dir,async()=>true,async()=>{})
    assert.equal((await restarted.status()).state,'installed')
    assert.deepEqual((await restarted.status()).features,seen[0].features)
    await restarted.change('restore')
    assert.equal(sha(await readFile(file)),original)
  })
