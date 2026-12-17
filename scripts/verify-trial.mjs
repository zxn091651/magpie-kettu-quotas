// This fixture never executes Kettu, opens a real prompt or writes to the input path.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,readdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {archive, identify, prepare, prepareTrial, sha} from '../adapter/archive.mjs'
import {manager,backupFor} from '../adapter/manage.mjs'
import {priceReader} from '../lib/dashboard.mjs'
import {chartAssets} from '../adapter/usage-build.mjs'

const bytes=await readFile(process.argv[2])
const verified=identify(sha(bytes))
assert.ok(chartAssets[verified?.version] && verified.version!=='0.1.67' && verified.original===sha(bytes))
const {start,entry,bytes:content}=archive(bytes)
function mutate(file,before,after,source=bytes) {
  const prev=content(file), next=Buffer.from(prev.toString().replace(before,after))
  assert.equal(prev.length,next.length)
  assert.notEqual(sha(prev),sha(next))
  const head=source.subarray(16,16+source.readUInt32LE(12)).toString()
  const result=Buffer.from(source)
  result.write(head.replaceAll(sha(prev),sha(next)),16)
  next.copy(result,start+Number(entry(file).offset))
  return result
}
const trialVersion='9.9.99'
const raw=mutate('package.json',verified.version,trialVersion)
const hash=sha(raw)
assert.throws(()=>prepare(raw),/暂不支持/)
assert.throws(()=>prepareTrial(bytes),/已识别/)
const selection=verified.version==='0.1.70'?'B':'V'
const anchor=verified.version==='0.1.80'?'function En(){return S(x(b.getState())':['0.1.75','0.1.76','0.1.77','0.1.78'].includes(verified.version)?'function xn(){return x(b(y.getState())':['0.1.73','0.1.74'].includes(verified.version)?'function bn(){return x(b(y.getState())':['0.1.71','0.1.72'].includes(verified.version)?'function V(){return _(g(h.getState())':'function '+selection+'(){return h(m(p.getState())'
const broken=mutate('out/renderer/assets/'+chartAssets[verified.version].host,anchor,anchor.replace(/(p|h|y|b)\.getState/,'w.getState'))
assert.throws(()=>prepareTrial(broken),/接口已变化/)
const drift=mutate('package.json',verified.version,trialVersion,broken)
const root=await mkdtemp(join(tmpdir(),'kettu-trial-'))
const dir=join(root,'resources'), file=join(dir,'app.asar')
const backup=backupFor(file,{version:trialVersion,original:hash,experimental:true})
let prompts=0
const yes=async(action,path,target)=>{
  prompts++
  assert.equal(path,file)
  assert.equal(target.experimental,true)
  assert.equal(target.original,hash)
  return true
}
const closed=async()=>{}
try {
  await mkdir(dir)
  await writeFile(join(root,'Kettu.exe'),'marker')
  await writeFile(file,raw)
  const cancel=manager(root,async()=>{
    assert.equal((await cancel.status()).state,'confirming')
    assert.deepEqual(await readdir(dir),['app.asar'])
    prompts++
    return false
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
  const skip=manager(root,yes,closed)
  await skip.firstRun()
  assert.match((await skip.status()).reason,/结构检查/)
  await writeFile(file,broken)
  await skip.firstRun()
  assert.equal((await skip.status()).state,'unsupported')
  assert.deepEqual(await readdir(dir),['app.asar'])
  assert.equal(prompts,1)
  await writeFile(file,raw)
  let running=true
  const app=manager(root,yes,async()=>{
    if(running) throw Object.assign(Error('running'),{code:'KETTU_RUNNING'})
  })
  assert.equal(await app.firstRun(),false)
  assert.equal((await app.status()).state,'waiting')
  assert.deepEqual(await readdir(dir),['app.asar'])
  running=false
  prompts=0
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
  assert.ok((await priceReader(restarted)()).models['gpt-6.3-astra'])
  await assert.rejects(restarted.change('install'))
  await writeFile(backup,'broken')
  await assert.rejects(restarted.change('restore'))
  assert.equal(sha(await readFile(file)),installed)
  assert.equal(prompts,1)
  await writeFile(backup,raw)
  await restarted.change('restore')
  assert.equal(sha(await readFile(file)),hash)
  const fresh=manager(root,yes,closed)
  await fresh.firstRun()
  assert.equal((await fresh.status()).state,'newer')
  assert.equal((await fresh.status()).hasBackup,true)
  assert.equal(prompts,2)
  console.log('Automatic higher-version check OK: simulated build, structure drift, cancellation, timeout, hash race, backup, restore and no automatic retry.')
} finally { await rm(root,{recursive:true,force:true}) }
