import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile, rename, realpath, lstat, unlink, copyFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { createReadStream } from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { join, basename, resolve } from 'node:path'
import { adapted, desktopAdapted, previousAdapted, original, build, sha } from './archive.mjs'

const upgradable = new Set([previousAdapted, desktopAdapted])

const exec = promisify(execFile)
const system = (...parts) => join(process.env.SystemRoot || 'C:/Windows','System32',...parts)
const backupFor = file => file + '.magpie-0.1.65.bak'
const cache = new Map()

async function digest(file, fresh = false) {
  const stat = await lstat(file)
  if (!stat.isFile()) throw Error('资源文件不是普通文件')
  const key = [stat.ino,stat.size,stat.mtimeMs,stat.ctimeMs].join('/')
  const previous = cache.get(file)
  if (!fresh && previous?.key === key) return previous.hash
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(file)) hash.update(bytes)
  const value = hash.digest('hex')
  cache.set(file,{key,hash:value})
  return value
}

async function missingOrHash(file, fresh) {
  try { return await digest(file,fresh) }
  catch (err) { if (err.code === 'ENOENT') return null; throw err }
}

async function checkClosed() {
  const {stdout} = await exec(system('tasklist.exe'),['/FI','IMAGENAME eq Kettu.exe','/NH'],
    {windowsHide:true,timeout:8000})
  if (!stdout.trim()) throw Error('无法确认 Kettu 运行状态')
  if (/Kettu\.exe/i.test(stdout)) throw Object.assign(Error('请先从系统托盘完全退出 Kettu，再重试。'), {code:'KETTU_RUNNING'})
}

// A web request alone must never authorize a change to the desktop app.
// All text is passed as data, and the dialog defaults to No on timeout.
async function confirmLocally(action, file) {
  const text = action === 'install'
    ? '允许 Magpie 安装或升级非官方 Kettu 额度适配吗？将保留原版备份并修改以下应用资源，包括用量页和设备会话模块。向已配对 Android 设备发送额度需另行开启，默认关闭。'
    : '要移除 Magpie 额度接入并还原 Kettu 原版资源吗？'
  const message = [text, file, '请从托盘完全退出 Kettu，再选择“是”。不会自动关闭 Kettu。'].join('\n\n')
  const script = '$w = New-Object -ComObject WScript.Shell; $w.Popup($env:MAGPIE_CONFIRM_TEXT,120,"Magpie / Kettu",4388)'
  const {stdout} = await exec(system('WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',script], {
      windowsHide:true, timeout:125000, env:{ ...process.env, MAGPIE_CONFIRM_TEXT:message },
    })
  return stdout.trim() === '6'
}

export async function replaceArchive(action, path, ensureClosed = checkClosed, confirm = confirmLocally) {
  if (!['install','restore'].includes(action)) throw Error('不支持的操作')
  const file = await realpath(path)
  if (basename(file) !== 'app.asar' || file.toLowerCase() !== resolve(path).toLowerCase())
    throw Error('请使用 Kettu 原始安装目录')
  await ensureClosed()
  const backup = backupFor(file)
  const previous = await digest(file,true)
  const expected = action === 'install' ? adapted : original
  if (!upgradable.has(previous) && previous !== (action === 'install' ? original : adapted))
    throw Error('版本或接入状态已变化，停止写入。')
  // All entry points (including upgrades and the CLI) require an explicit
  // local Yes before creating even the backup or a temporary file.
  if (await confirm(action,file) !== true) return false
  await ensureClosed()
  if (await digest(file,true) !== previous) throw Error('确认期间资源已变化，停止写入。')
  let result
  if (action === 'install') {
    // Always rebuild from a verified original. Never stack edits or overwrite
    // the original backup with a previously adapted resource.
    const data = await readFile(upgradable.has(previous) ? backup : file)
    result = build(data)
    if (previous === original && await missingOrHash(backup,true) === null)
      await copyFile(file,backup,constants.COPYFILE_EXCL)
  } else result = await readFile(backup)
  if (await digest(backup,true) !== original || sha(result) !== expected) throw Error('备份或适配结果未通过校验。')
  const tmp = file + '.magpie-' + randomUUID()
  try {
    await writeFile(tmp,result,{flag:'wx'})
    if (await digest(tmp,true) !== expected || await digest(file,true) !== previous)
      throw Error('文件校验失败，已停止替换。')
    await ensureClosed()
    await rename(tmp,file)
  } finally {
    cache.delete(tmp)
    await unlink(tmp).catch(()=>{})
  }
  if (await digest(file,true) !== expected) throw Error('替换后校验失败，请保留备份并检查安装目录。')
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
  if (![original,adapted].includes(hash) && !upgradable.has(hash)) return {state:'unsupported',file}
  const backup = await missingOrHash(backupFor(file))
  if ((backup || hash !== original) && backup !== original) return {state:'backup',file}
  if (upgradable.has(hash)) return {state:'upgrade',file}
  return {state:hash === original ? 'ready' : 'installed',file}
}

export function manager(root, confirm = confirmLocally, ensureClosed = checkClosed) {
  let busy = false
  let declined = false
  let phase = ''
  return {
    async status() {
      try {
        const result = await detect(root)
        if (['ready','upgrade'].includes(result.state) && phase) result.state = phase
        return result
      } catch { return {state:'unreadable'} }
    },
    // A restored original with a backup stays restored. A recognized older
    // integration with an intact backup can request an upgrade.
    async firstRun() {
      if (declined) return true
      if (busy) return false
      busy = true
      try {
        const {state,file} = await detect(root)
        if (!['ready','upgrade'].includes(state)) return true
        // If Kettu reopened during preparation we already have our backup.
        // A fresh session still respects a backup left by a manual restore.
        if (state === 'ready' && phase !== 'waiting' && await missingOrHash(backupFor(file)) !== null) return true
        const accepted = await replaceArchive('install',file,ensureClosed,async (action,path)=>{
          phase = 'confirming'
          if (await confirm(action,path) !== true) return false
          phase = 'installing'
          return true
        })
        phase = ''
        // A refusal or timeout ends automatic attempts for this session.
        declined = !accepted
        return true
      } catch (error) {
        if (error.code === 'KETTU_RUNNING') {
          phase = 'waiting'
          return false
        }
        phase = 'blocked'
        return true
      } finally { busy = false }
    },
    async change(action) {
      if (busy) throw Error('正在处理，请在本机确认或等待完成。')
      busy = true
      try {
        const {state,file} = await detect(root)
        if (!file || !((action==='install' && ['ready','upgrade'].includes(state)) ||
          (action==='restore' && ['installed','upgrade'].includes(state))))
          throw Error('当前版本或接入状态不支持此操作，请刷新。')
        if (!await replaceArchive(action,file,ensureClosed,confirm)) return '已取消，未修改 Kettu。'
        phase = ''
        return action === 'install' ? '已启用。重新打开 Kettu，进入「用量 → 套餐限额」。' : '已还原。可重新打开 Kettu。'
      } finally { busy = false }
    },
  }
}
