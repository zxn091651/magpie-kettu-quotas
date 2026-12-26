// This fixture never executes Kettu, opens a real prompt or writes to the input path.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,readdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,basename} from 'node:path'
import {archive, identify, prepare, prepareTrial, recognizeTrial, sha} from '../adapter/archive.mjs'
import {manager,backupFor} from '../adapter/manage.mjs'
import {priceReader} from '../lib/dashboard.mjs'
import {chartAssets} from '../adapter/usage-build.mjs'

const bytes=await readFile(process.argv[2])
const verified=identify(sha(bytes))
assert.ok(chartAssets[verified?.version] && verified.version!=='0.1.67' && verified.original===sha(bytes))
const {start,entry,bytes:content}=archive(bytes)
function mutate(file,before,after,source=bytes) {
  const prev=archive(source).bytes(file), next=Buffer.from(prev.toString().replaceAll(before,after))
  assert.equal(prev.length,next.length)
  assert.notEqual(sha(prev),sha(next))
  const head=source.subarray(16,16+source.readUInt32LE(12)).toString()
  const result=Buffer.from(source)
  result.write(head.replaceAll(sha(prev),sha(next)),16)
  next.copy(result,start+Number(entry(file).offset))
  return result
}
const trialVersion='9.9.'+'9'.repeat(verified.version.length-4)
const raw=mutate('package.json',verified.version,trialVersion)
const hash=sha(raw)
assert.throws(()=>prepare(raw),/暂不支持/)
assert.throws(()=>prepareTrial(bytes),/已识别/)
const selection=verified.version==='0.1.70'?'B':'V'
const anchor=verified.version==='0.1.108'?'function L(){return E(D(k.getState())':
  verified.version==='0.1.98'?'function _0(){return gn(O(D.getState())':
  verified.version==='0.1.91'?'function L(){return ln(T(w.getState())':
  verified.version==='0.1.90'?'function _m(){return on(T(E.getState())':
  verified.version==='0.1.88'?'function cm(){return an(E(D.getState())':
  verified.version==='0.1.86'?'function L(){return r(n(i.getState())':
  verified.version==='0.1.85'?'function jn(){return s(o(a.getState())':
  verified.version==='0.1.84'?'function jn(){return S(x(b.getState())':
  verified.version==='0.1.83'?'function On(){return S(x(b.getState())':
  ['0.1.80','0.1.81','0.1.82'].includes(verified.version)?'function En(){return S(x(b.getState())':['0.1.75','0.1.76','0.1.77','0.1.78'].includes(verified.version)?'function xn(){return x(b(y.getState())':['0.1.73','0.1.74'].includes(verified.version)?'function bn(){return x(b(y.getState())':['0.1.71','0.1.72'].includes(verified.version)?'function V(){return _(g(h.getState())':'function '+selection+'(){return h(m(p.getState())'
const broken=mutate('out/renderer/assets/'+chartAssets[verified.version].host,anchor,anchor.replace(/(p|h|y|b|a|i|D|E|w|k)\.getState/,'Z.getState'))
assert.throws(()=>prepareTrial(broken),/接口已变化/)
const drift=mutate('package.json',verified.version,trialVersion,broken)
const indexFile='out/renderer/assets/'+Object.keys(archive(bytes).entry('out/renderer/assets').files).find(n=>/^index-[\w-]+\.js$/.test(n))
const usageFile='out/renderer/assets/'+Object.keys(archive(bytes).entry('out/renderer/assets').files).find(n=>/^usage-page-[\w-]+\.js$/.test(n))
const remoteFile='out/main/chunks/'+Object.keys(entry('out/main/chunks').files).find(n=>
  /\.c?js$/.test(n) && !entry('out/main/chunks/'+n).unpacked && content('out/main/chunks/'+n).includes('clearStaleFocusedSessions'))
const noSessions=['0.1.91','0.1.98','0.1.108'].includes(verified.version)
  ? mutate(indexFile,'{hasAgent:a,key:o,agent:s,model:c,provider:l}=','{hasAgent:a,key:o,agent:s,model:x,provider:l}=',drift)
  : verified.version==='0.1.81'
  ? mutate(indexFile,'function yge(){let e=U(e=>e.main)','function zge(){let e=U(e=>e.main)',drift)
  : ['0.1.88','0.1.90'].includes(verified.version)
  ? mutate(indexFile,'{hasAgent:a,key:o,agent:s,model:c}=','{hasAgent:a,key:o,agent:s,model:x}=',drift)
  : mutate(indexFile,'{hasAgent:n,key:r,agent:i,model:a}=','{hasAgent:n,key:r,agent:i,model:x}=',drift)
const panelMarker=['0.1.86','0.1.88','0.1.90','0.1.91','0.1.98','0.1.108'].includes(verified.version)?'quota.cardsLabel':'plan-limits-title'
const panelDrift=['0.1.86','0.1.88','0.1.90','0.1.91','0.1.98','0.1.108'].includes(verified.version)?'quota.cardsXXXXX':'plan-limits-XXXXX'
const totalDrift=mutate(remoteFile,'clearStaleFocusedSessions','clearStaleFocusedXXXXXXXs',
  mutate(usageFile,panelMarker,panelDrift,noSessions))
const corruptPkg=Buffer.from(raw)
corruptPkg[corruptPkg.length-1]^=1
const corruptPayload=Buffer.from(raw)
corruptPayload[start+Number(entry(usageFile).offset)]^=1
const root=await mkdtemp(join(tmpdir(),'kettu-trial-'))
const dir=join(root,'resources'), file=join(dir,'app.asar')
const backup=backupFor(file,{version:trialVersion,original:hash,experimental:true})
let prompts=0
const yes=async(action,path,target)=>{
  prompts++
  assert.equal(path,file)
  assert.equal(target.experimental,true)
  return true
}
const closed=async()=>{}
try {
  await mkdir(dir)
  await writeFile(join(root,'Kettu.exe'),'marker')
  await writeFile(file,raw)
  const cancel=manager(root,async()=>{
    const shown=await cancel.status()
    assert.equal(shown.state,'confirming')
    assert.equal(shown.features.chart,true)
    assert.ok(shown.deadline>Date.now())
    assert.equal(cancel.cancelPrompt('stale'),false)
    assert.equal(cancel.cancelPrompt(shown.promptId),true)
    assert.deepEqual(await readdir(dir),['app.asar'])
    prompts++
    return true
  },closed)
  assert.equal((await cancel.status()).state,'newer')
  await cancel.firstRun()
  await cancel.firstRun()
  assert.equal((await cancel.status()).state,'declined')
  assert.equal(prompts,1)
  const timeout=manager(root,async()=>{throw Error('timeout')},closed)
  await timeout.firstRun()
  assert.equal((await timeout.status()).state,'blocked')
  const swap=manager(root,async()=>{await writeFile(file,drift);return true},closed)
  await swap.firstRun()
  assert.equal(sha(await readFile(file)),sha(drift))
  // Higher-version single-module drift connects the remaining modules and keeps price lookup.
  await writeFile(file,noSessions)
  const partialApp=manager(root,yes,async()=>{})
  assert.equal(await partialApp.firstRun(),true)
  const preview=await partialApp.status()
  assert.equal(preview.state,'installed')
  assert.equal(preview.features.chart,false)
  assert.equal(preview.features.sessions,false)
  assert.deepEqual(await readdir(dir),['app.asar',basename(backupFor(file,{version:trialVersion,original:sha(noSessions),experimental:true}))])
  await partialApp.firstRun()
  const partialInfo=await partialApp.status()
  assert.equal(partialInfo.state,'installed')
  assert.deepEqual(partialInfo.features,preview.features)
  assert.equal(partialInfo.experimental,true)
  assert.deepEqual(partialInfo.features,{plans:true,android:true,chart:false,today:false,androidUsage:false,sessions:false})
  assert.ok((await priceReader(partialApp)()).models['gpt-6.3-astra'])
  assert.match(archive(await readFile(file)).bytes(usageFile).toString(),/setTimeout\(load, 15000\)/)
  await partialApp.change('restore')
  assert.equal(sha(await readFile(file)),sha(noSessions))
  await rm(backupFor(file,{version:trialVersion,original:sha(noSessions),experimental:true}))
  await rm(file+'.magpie-restored-'+trialVersion+'-'+sha(noSessions).slice(0,16),{force:true})
  // Double-module drift (chart + sessions broken) still applies mobileQuotas and replays cleanly.
  const dual=prepareTrial(noSessions)
  assert.deepEqual(dual.target.features,{plans:true,android:true,chart:false,today:false,androidUsage:false,sessions:false})
  assert.match(archive(dual.result).bytes(remoteFile).toString(),/magpieMobileQuotas/)
  assert.equal(recognizeTrial(noSessions,dual.target.adapted,dual.target.features).adapted,dual.target.adapted)
  // Total structure drift, integrity corruption and same-version repacks must reject without writing.
  prompts=0
  for(const [rejected,pattern] of [[totalDrift,/未通过完整性或模块结构检查/],[corruptPayload,/未通过完整性或模块结构检查/],[corruptPkg,/暂不支持 Kettu 未知版本/]]) {
    await writeFile(file,rejected)
    const skip=manager(root,yes,closed)
    await skip.firstRun()
    assert.match((await skip.status()).reason,pattern)
    assert.equal(sha(await readFile(file)),sha(rejected))
  }
  await writeFile(file,broken)
  const sameVer=manager(root,yes,closed)
  await sameVer.firstRun()
  assert.equal((await sameVer.status()).state,'unsupported')
  assert.deepEqual(await readdir(dir),['app.asar'])
  assert.equal(prompts,0)
  await writeFile(file,raw)
  let running=true
  const app=manager(root,yes,async()=>{
    if(running) throw Object.assign(Error('running'),{code:'KETTU_RUNNING'})
  })
  prompts=0
  setTimeout(()=>{running=false},80)
  assert.equal(await app.firstRun(),true)
  assert.equal(prompts,1)
  assert.equal(sha(await readFile(backup)),hash)
  const installed=sha(await readFile(file))
  assert.notEqual(installed,hash)
  const restarted=manager(root,yes,closed)
  await restarted.firstRun()
  const info=await restarted.status()
  assert.equal(info.state,'installed')
  assert.equal(info.experimental,true)
  assert.equal(info.version,trialVersion)
  assert.deepEqual(info.features,{plans:true,android:true,chart:true,today:true,androidUsage:true,sessions:true})
  assert.ok((await priceReader(restarted)()).models['gpt-6.3-astra'])
  await assert.rejects(restarted.change('install'))
  await writeFile(backup,'broken')
  await assert.rejects(restarted.change('restore'))
  assert.equal(sha(await readFile(file)),installed)
  assert.equal(prompts,1)
  await writeFile(backup,raw)
  await restarted.change('restore')
  assert.equal(sha(await readFile(file)),hash)
  assert.equal(prompts,2)
  const fresh=manager(root,yes,closed)
  await fresh.firstRun()
  assert.equal((await fresh.status()).state,'newer')
  assert.equal((await fresh.status()).hasBackup,true)
  assert.equal(prompts,2)
  console.log('Automatic higher-version check OK: partial subset, dual drift, total drift, corruption, same-version repack, cancellation, timeout, hash race, backup, restore and no automatic retry.')
} finally { await rm(root,{recursive:true,force:true}) }
