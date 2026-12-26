import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile, rename, realpath, lstat, unlink, copyFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { createReadStream } from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { join, basename, resolve } from 'node:path'
import { identify, isNewerRelease, build, sha, unsupportedBuild, archive, prepareTrial, recognizeTrial } from './archive.mjs'

const exec = promisify(execFile)
const system = (...parts) => join(process.env.SystemRoot || 'C:/Windows','System32',...parts)
export const backupFor = (file, target) => file + '.magpie-' + target.version +
  (target.experimental || !['0.1.65','0.1.67'].includes(target.version) ? '-'+target.original.slice(0,16) : '') + '.bak'
const restoredMarker = (file,target) => file + '.magpie-restored-' + target.version + '-' + target.original.slice(0,16)
const cache = new Map()

async function digest(file, fresh = false) {
  const stat = await lstat(file,{bigint:true})
  if (!stat.isFile()) throw Error('资源文件不是普通文件')
  const key = [stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].join('/')
  // Windows can give rapid, equal-size writes the very same timestamp.
  // Only cache a read that began after the timestamp had settled.
  const stable = Math.max(Number(stat.mtimeMs),Number(stat.ctimeMs)) < Date.now()-1000
  const previous = cache.get(file)
  if (!fresh && stable && previous?.key === key) return previous.hash
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(file)) hash.update(bytes)
  const value = hash.digest('hex')
  if (stable) cache.set(file,{key,hash:value})
  else cache.delete(file)
  return value
}

async function missingOrHash(file, fresh) {
  try { return await digest(file,fresh) }
  catch (err) { if (err.code === 'ENOENT') return null; throw err }
}

async function hasRestoredMarker(file,target) {
  try { return (await readFile(restoredMarker(file,target),'utf8')).trim()===target.original }
  catch { return false }
}

// Cache small analysis results only. Never retain the ASAR or syntax trees.
const inspected = new Map()
async function inspect(file,hash) {
  const known = identify(hash)
  if (known) return known
  if (inspected.has(hash)) return inspected.get(hash)
  const data=await readFile(file)
  if (sha(data)!==hash) throw Error('检查期间资源已变化。')
  let target=unsupportedBuild(data,hash)
  if(target.hasMarker) {
    // An embedded fingerprint alone cannot authorize a restore. Reproduce
    // the entire adapted archive from the independently hashed original.
    const {magpieQuotaSource:original,magpieQuotaFeatures:features}=archive(data).tree
    const failure={...target,reason:'无法核实兼容接入的原版备份或接入文件，已停止写入。'}
    if(typeof original!=='string' || !/^[a-f0-9]{64}$/.test(original)) return failure
    const backup=backupFor(file,{original,version:target.version,experimental:true})
    if(await missingOrHash(backup,true)!==original) return failure
    try {
      const checked=recognizeTrial(await readFile(backup),hash,features)
      if(checked.original!==original || checked.adapted!==hash) return failure
      target=checked
    } catch { return failure }
  }
  if (inspected.size>=12) inspected.clear()
  inspected.set(hash,target)
  return target
}

async function checkClosed() {
  const {stdout} = await exec(system('tasklist.exe'),['/FI','IMAGENAME eq Kettu.exe','/NH'],
    {windowsHide:true,timeout:8000})
  if (!stdout.trim()) throw Error('无法确认 Kettu 运行状态')
  if (/Kettu\.exe/i.test(stdout)) throw Object.assign(Error('请先从系统托盘完全退出 Kettu，再重试。'), {code:'KETTU_RUNNING'})
}

async function waitForClosed(ensureClosed, timeout=120000) {
  const deadline=Date.now()+timeout
  while(true) {
    try {
      await ensureClosed()
      return
    } catch(error) {
      if(error?.code!=='KETTU_RUNNING') throw error
      if(Date.now()>=deadline)
        throw Object.assign(Error('Windows 确认已完成，但 Kettu 仍在运行，未修改文件。请完全退出 Kettu 后重新接入。'),{code:'TIMEOUT'})
      await new Promise(resolve=>setTimeout(resolve,500))
    }
  }
}

// A newer build uses the same local confirmation as a verified build. The
// compatibility check starts automatically, while every write still needs a
// visible Windows confirmation.
const compatibilityDialog=`
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
# A hidden console can pass SW_HIDE to the first top-level window. WinForms
# still raises Shown and reports Visible even when the HWND is hidden.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class MagpiePrompt {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hwnd, int command);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);
  public static bool Displayed(IntPtr hwnd) {
    if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;
    int cloaked;
    return DwmGetWindowAttribute(hwnd, 14, out cloaked, sizeof(int)) != 0 || cloaked == 0;
  }
}
'@
$form = New-Object System.Windows.Forms.Form
$form.Text = "Magpie / Kettu · 接入确认"
$form.ShowInTaskbar = $true
$form.WindowState = "Normal"
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedDialog"
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true
$form.AutoSize = $true
$form.AutoSizeMode = "GrowAndShrink"
$layout = New-Object System.Windows.Forms.FlowLayoutPanel
$layout.FlowDirection = "TopDown"
$layout.AutoSize = $true
$layout.WrapContents = $false
$layout.Padding = New-Object System.Windows.Forms.Padding(16)
$label = New-Object System.Windows.Forms.Label
$label.AutoSize = $true
$label.MaximumSize = New-Object System.Drawing.Size(510,0)
$label.Text = $env:MAGPIE_CONFIRM_TEXT
$layout.Controls.Add($label)
$buttons = New-Object System.Windows.Forms.FlowLayoutPanel
$buttons.AutoSize = $true
$no = New-Object System.Windows.Forms.Button
$no.Text = "不允许"
$no.AutoSize = $true
$no.DialogResult = "Cancel"
$allow = New-Object System.Windows.Forms.Button
$allow.Text = $env:MAGPIE_ALLOW_LABEL
$allow.AutoSize = $true
$allow.DialogResult = "OK"
$buttons.Controls.Add($no)
$buttons.Controls.Add($allow)
$layout.Controls.Add($buttons)
$form.Controls.Add($layout)
$form.CancelButton = $no
$form.Add_Shown({
  [void][MagpiePrompt]::ShowWindow($form.Handle, 5)
  $form.BringToFront()
  $form.Activate()
  $no.Select()
  $form.Refresh()
  $screen = [System.Windows.Forms.Screen]::FromControl($form).WorkingArea
  # DWM cloaking is unavailable in some remote-desktop sessions. Treat a
  # visible, non-minimized form on any working screen as displayed instead of
  # closing it because an optional compositor query failed.
  if (-not [System.Windows.Forms.Screen]::AllScreens -or
      -not [MagpiePrompt]::Displayed($form.Handle) -or
      -not $screen.IntersectsWith($form.Bounds)) {
    $form.Tag = "HIDDEN"
    $form.Close()
    return
  }
  [Console]::Out.WriteLine("SHOWN")
  [Console]::Out.Flush()
  $timer.Start()
})
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 120000
$timer.Add_Tick({ $timer.Stop(); $form.Tag = "TIMEOUT"; $form.Close() })
try {
  if ($form.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { "ALLOW_ONCE" }
  elseif ($form.Tag -eq "TIMEOUT") { "TIMEOUT" }
  else { "DECLINED" }
} finally { $timer.Dispose(); $form.Dispose() }
`

const featureNames={
  plans:'套餐卡与重置列表',sessions:'聊天栏与侧栏额度',chart:'用量图表与远程对照',
  today:'侧栏今日用量',android:'Android 额度',androidUsage:'Android 用量与项目名',
}
const fullCoverage=Object.fromEntries(Object.keys(featureNames).map(k=>[k,true]))
function describe(features) {
  if(!features) return ''
  const names=enabled=>Object.keys(featureNames).filter(k=>features[k]===enabled).map(k=>featureNames[k]).join('、')
  const missing=names(false)
  return '本次接入支持'+names(true)+'。'+(missing?'以下功能保留原生显示，等待插件更新：'+missing+'。':'')
}

// A web request alone must never authorize a change to the desktop app.
function promptFailure(code,message) {
  return Object.assign(Error(message),{code})
}

// A spawned PowerShell process alone does not mean Windows displayed a dialog.
async function confirmLocally(action, file, target, shown=()=>{}, signal) {
  const newer=action==='install' && target.experimental
  const text = action === 'install'
    ? '将先备份并校验原版，再修改 app.asar，包括套餐限额和设备会话模块。支持远程对照的构建会定期读取在线配对电脑的用量汇总。手机同步默认关闭，保留此前的选择。在 Magpie 分别勾选后，所有已配对的 Kettu App (Android) 可接收遮挡邮箱的额度或全部网关用量汇总，包括远程和未归属调用。支持项目同步的构建还会发送匹配到的本机和远端项目目录名。'
    : '要移除 Magpie 额度接入并还原 Kettu 原版资源吗？'
  const note = 'Kettu '+target.version+' · '+(target.experimental?'兼容接入':'已核对原版')+' SHA-256 '+target.original.slice(0,16)+'…'
  const question=newer?'是否允许接入通过结构检查的功能？兼容接入无法保证所有功能正常，暂时无法匹配的功能会保留 Kettu 原生显示。':
    action==='install'?'允许安装 Magpie 额度与用量图表适配吗？':'请确认还原备份。'
  const features=newer && target.features
  const scope=features?[
    '将先备份并校验原版，再修改 app.asar。'+describe(features),
    features.chart && '会定期读取在线配对电脑的用量汇总。',
    (features.android || features.androidUsage) && '将修改设备会话模块。手机同步默认关闭，保留此前选择。仅按 Magpie 中分别勾选的权限向所有已配对的 Kettu App (Android) 共享数据。',
    features.android && '同步额度会遮挡邮箱。',
    features.androidUsage && '同步用量包含全部网关汇总、远程和未归属调用，以及匹配到的本机和远端项目目录名。',
  ].filter(Boolean).join(''):text
  const message = [note, question, scope, file, '确认后请从系统托盘完全退出 Kettu，插件才会写入文件。'].join('\n\n')
  const label=action==='install'?'允许本次接入':'还原原版'
  const encoded=Buffer.from(compatibilityDialog,'utf16le').toString('base64')
  const unavailable=()=>promptFailure('DIALOG','Windows 确认窗口未能正常显示或返回结果，未修改 Kettu。请检查 PowerShell 是否可用后重试。')
  return new Promise((resolve,reject)=>{
    let visible=false, output='', opening
    const child=execFile(system('WindowsPowerShell','v1.0','powershell.exe'),
      ['-NoProfile','-ExecutionPolicy','Bypass','-STA','-EncodedCommand',encoded], {
        windowsHide:false,timeout:150000,env:{...process.env,MAGPIE_CONFIRM_TEXT:message,MAGPIE_ALLOW_LABEL:label},
      },(error,stdout)=>{
        clearTimeout(opening)
        if(signal?.aborted) return resolve(false)
        if(error || !visible) return reject(unavailable())
        const result=stdout.trim().split(/\s+/).join(' ')
        if(result==='SHOWN TIMEOUT') return reject(promptFailure('TIMEOUT','确认窗口已超时，未修改 Kettu。'))
        if(result==='SHOWN DECLINED') return resolve(false)
        if(result!=='SHOWN ALLOW_ONCE') return reject(unavailable())
        resolve(true)
      })
    opening=setTimeout(()=>{ if(!visible) { reject(unavailable()); child.kill() } },30000)
    signal?.addEventListener('abort',()=>child.kill(),{once:true})
    child.stdout.on('data',chunk=>{
      output+=chunk
      if(!visible && /^SHOWN\r?\n/.test(output) && !signal?.aborted) {
        visible=true
        clearTimeout(opening)
        shown()
      }
    })
  })
}

export async function replaceArchive(action, path, ensureClosed = checkClosed, confirm = confirmLocally) {
  return replaceChecked(action,path,ensureClosed,confirm)
}

async function replaceChecked(action,path,ensureClosed,confirm,trialHash,preview,onInstalling) {
  if (!['install','restore'].includes(action)) throw Error('不支持的操作')
  const file = await realpath(path)
  if (basename(file) !== 'app.asar' || file.toLowerCase() !== resolve(path).toLowerCase())
    throw Error('请使用 Kettu 原始安装目录')
  const previous = await digest(file,true)
  let target = await inspect(file,previous)
  let trial
  if(trialHash!==undefined) {
    if(action!=='install' || !target.reason || target.hasMarker || !isNewerRelease(target.version) ||
       previous!==trialHash) throw Error('构建已变化，请刷新后重新确认。')
    // The first probe is read-only, so coverage can be shown before exit.
    // Subsequent retries wait for exit before rebuilding the verified edits.
    const data=await readFile(file)
    if(sha(data)!==trialHash) throw Error('检查期间资源已变化。')
    try { trial=prepareTrial(data) }
    catch { throw Object.assign(Error('Kettu '+target.version+' 未通过完整性或模块结构检查，未修改文件。仍可在 Magpie 查看本机额度和用量，Kettu 保留原生显示，等待插件更新。'),{code:'INCOMPATIBLE'}) }
    target=trial.target
    preview?.(target.features)
  }
  if (target.reason) throw Error(target.reason)
  const {original,adapted} = target
  const upgrading = target.previous.includes(previous)
  const backup = backupFor(file,target)
  if(trial) {
    const saved=await missingOrHash(backup,true)
    if(saved!==null && saved!==original) throw Error('已有备份与本次原版不匹配，已停止接入。')
  }
  const expected = action === 'install' ? adapted : original
  if (!upgrading && previous !== (action === 'install' ? original : adapted))
    throw Error('版本或接入状态已变化，停止写入。')
  if (upgrading && await missingOrHash(backup,true)!==original)
    throw Error('原版备份缺失或不匹配，已停止重新接入。')
  // All entry points (including upgrades and the CLI) require an explicit
  // local Yes before creating even the backup or a temporary file.
  if (await confirm(action,file,target) !== true) return false
  await waitForClosed(ensureClosed)
  onInstalling?.()
  if (await digest(file,true) !== previous) throw Error('确认期间资源已变化，停止写入。')
  let result
  if (action === 'install') {
    // Always rebuild from a verified original. Never stack edits or overwrite
    // the original backup with a previously adapted resource.
    result = trial ? trial.result : build(await readFile(upgrading ? backup : file))
    if (sha(result)!==expected) throw Error('适配结果与预检不一致。')
    await ensureClosed()
    if(await digest(file,true)!==previous) throw Error('准备期间资源已变化，已停止接入。')
    if (previous === original && await missingOrHash(backup,true) === null)
      await copyFile(file,backup,constants.COPYFILE_EXCL)
  } else result = await readFile(backup)
  if (await digest(backup,true) !== original || sha(result) !== expected) throw Error('备份或适配结果未通过校验。')
  const tmp = file + '.magpie-' + randomUUID()
  try {
    await writeFile(tmp,result,{flag:'wx'})
    if (await digest(tmp,true) !== expected || await digest(file,true) !== previous || await digest(backup,true)!==original)
      throw Error('文件校验失败，已停止替换。')
    await ensureClosed()
    await rename(tmp,file)
  } finally {
    cache.delete(tmp)
    await unlink(tmp).catch(()=>{})
  }
  if (await digest(file,true) !== expected) throw Error('替换后校验失败，请保留备份并检查安装目录。')
  if(action==='restore') await writeFile(restoredMarker(file,target),original,{flag:'w'})
  else await unlink(restoredMarker(file,target)).catch(()=>{})
  return true
}

async function detect(root) {
  if (process.platform !== 'win32') return {state:'unsupported'}
  const dirs = root ? [root] : [
    join(process.env.LOCALAPPDATA || 'C:/','Programs','Kettu'),
    join(process.env.ProgramFiles || 'C:/Program Files','Kettu'),
    'D:/Kettu','C:/Kettu','E:/Kettu',
  ]
  const matches = new Set()
  for (const dir of dirs) {
    if (!/^[a-z]:[\\/]/i.test(dir)) continue
    try {
      const exe = await lstat(join(dir,'Kettu.exe'))
      if (exe.isFile()) matches.add(resolve(dir,'resources','app.asar'))
    } catch (err) { if (err.code !== 'ENOENT') throw err }
  }
  if (matches.size !== 1) return {state:matches.size ? 'multiple' : 'missing'}
  const [file] = matches
  const hash = await digest(file)
  const target = await inspect(file,hash)
  if(target.reason && !target.hasMarker && isNewerRelease(target.version)) {
    const {version}=target
    const saved=await missingOrHash(backupFor(file,{version,original:hash,experimental:true}))
    if(saved!==null && saved!==hash) return {state:'backup',file,version}
    return {state:'newer',file,version,original:hash,hash,hasBackup:saved!==null}
  }
  if (target.reason) return {state:'unsupported',file,...target}
  const {original,version} = target
  const backup = await missingOrHash(backupFor(file,target))
  if ((backup || hash !== original) && backup !== original) return {state:'backup',file}
  const state=target.previous.includes(hash)?'upgrade':hash===original?'ready':'installed'
  return {state,file,version,original,hasBackup:!!backup,hash,
    ...(!target.experimental && ['0.1.82','0.1.83','0.1.84','0.1.85','0.1.86','0.1.88','0.1.90','0.1.91','0.1.98','0.1.108'].includes(version)?{features:fullCoverage}:{}),
    ...(target.experimental?{experimental:true,worker:target.worker,
      ...(target.features?{features:target.features,coverage:describe(target.features)}:{})}:{})}
}

export function manager(root, confirm = confirmLocally, ensureClosed = checkClosed) {
  let busy = false
  let settled, waiting, lastInstalled
  async function observe() {
    const result=await detect(root)
    if (result.state==='installed') lastInstalled=result
    if (lastInstalled && result.file===lastInstalled.file && result.hash &&
        result.hash!==lastInstalled.hash && result.state!=='installed') {
      result.previousVersion=lastInstalled.version
    }
    return result
  }
  let phase = '', phaseHash, failure, features, prompt, deadline, changed
  function show(hash,state,reason) {
    if(hash!==phaseHash) features=undefined
    phaseHash=hash
    phase=state
    failure=reason
    deadline=state==='confirming'?Date.now()+120000:undefined
    changed?.()
  }
  function failed(hash,error) {
    const kind={INCOMPATIBLE:'unsupported',DIALOG:'dialogError',TIMEOUT:'timedOut'}[error.code]
    show(hash,kind||'blocked',(kind || error.code==='KETTU_RUNNING')?error.message:undefined)
  }
  async function runAction(action,info) {
    const {file,hash,state}=info
    const newer=action==='install' && state==='newer'
    if(hash!==phaseHash) show(hash,'')
    const probe=newer && !features
    if(probe) show(hash,'checking')
    return replaceChecked(action,file,ensureClosed,async (op,path,target)=>{
      if(action==='install') features=target.features
      const controller=new AbortController()
      prompt={id:randomUUID(),controller}
      const shown=()=>show(hash,'confirming')
      if(confirm===confirmLocally) show(hash,'opening')
      else shown()
      try {
        const allowed=await confirm(op,path,target,shown,controller.signal)
        if (controller.signal.aborted || allowed!==true) return false
        show(hash,'waitingExit')
        return true
      } finally { prompt=undefined }
    },newer?hash:undefined,probe?selected=>{features=selected}:undefined,()=>show(hash,'installing'))
  }
  return {
    onChange(fn) { changed=fn },
    cancelPrompt(id) {
      if(!prompt || !id || prompt.id!==id || !['opening','confirming'].includes(phase)) return false
      prompt.controller.abort()
      return true
    },
    async status() {
      try {
        const result = await observe()
        if (result.state==='newer') result.newer=true
        if (['ready','upgrade','newer','installed'].includes(result.state) && result.hash===phaseHash && phase) {
          result.state=phase
          if(failure) result.reason=failure
          if(phase==='unsupported') result.features=Object.fromEntries(Object.keys(featureNames).map(k=>[k,false]))
          else if(features) result.features=features
          if(prompt) result.promptId=prompt.id
          if(deadline) result.deadline=deadline
        }
        return result
      } catch { return {state:'unreadable'} }
    },
    // A restored original with a backup stays restored. A recognized prior
    // integration with an intact backup can request an upgrade.
    async firstRun() {
      if (busy) return false
      busy = true
      let current
      try {
        const info=await observe()
        const {state,hash,hasBackup} = info
        current=hash
        if (hash!==phaseHash) show(hash,'')
        if (state==='installed') {
          settled=waiting=undefined
          return true
        }
        if (hash && hash===settled) return true
        if (!['ready','upgrade','newer'].includes(state)) return true
        // A verified backup is a recovery resource, not proof that the
        // current native archive was reconnected. A restored native build
        // must still be allowed to open the local confirmation dialog.
        if ((state==='ready' || state==='newer') && hasBackup && await hasRestoredMarker(info.file,info)) return true
        const installed=await runAction('install',info)
        show(hash,installed?'':'declined')
        await observe()
        // Do not ask again for the same build, including after cancellation.
        settled=installed?undefined:hash
        waiting=undefined
        return true
      } catch (error) {
        // A new build may wait for exit only *before* the one-use prompt.
        if (error.code === 'KETTU_RUNNING' && (!['waitingExit','installing'].includes(phase) || identify(current))) {
          waiting=current
          show(current,'waiting')
          return false
        }
        settled=current
        waiting=undefined
        failed(current,error)
        return true
      } finally { busy = false }
    },
    async change(action) {
      if (busy) throw Error('正在处理，请在本机确认或等待完成。')
      busy = true
      try {
        const info=await detect(root)
        const {state,file,reason,hash} = info
        if (reason) throw Error(reason)
        if (!file || !((action==='install' && ['ready','upgrade','newer'].includes(state)) ||
          (action==='restore' && ['installed','upgrade'].includes(state))))
          throw Error('当前版本或接入状态不支持此操作，请刷新。')
        if(action==='install') {
          settled=hash
          waiting=undefined
          try {
            if(!await runAction('install',info)) {
              show(hash,'declined')
              return '已取消，未修改 Kettu。'
            }
          } catch(error) {
            failed(hash,error)
            if(['INCOMPATIBLE','DIALOG','TIMEOUT'].includes(error.code)) return error.message
            throw error
          }
        } else {
          try {
            if(!await runAction('restore',info)) {
              show(hash,'')
              return '已取消，未修改 Kettu。'
            }
          } catch(error) {
            show(hash,'')
            if(['DIALOG','TIMEOUT'].includes(error.code)) return error.message
            throw error
          }
        }
        if(action==='restore') lastInstalled=undefined
        settled=waiting=undefined
        show(hash,'')
        if(action==='restore') return '已还原。可重新打开 Kettu。'
        const installed=await observe()
        return installed.coverage?'重新打开 Kettu 后生效。'+installed.coverage:'已启用。重新打开 Kettu，进入「用量 → 套餐限额」。'
      } finally { busy = false }
    },
  }
}
