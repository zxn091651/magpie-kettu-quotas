// Interactive Windows desktop only. Show a harmless, self-closing probe using
// the real script, in a hidden console just like the Magpie plugin.
import { readFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const code=await readFile(new URL('../adapter/manage.mjs',import.meta.url),'utf8')
const dialog=code.replaceAll('\r\n','\n').split('const compatibilityDialog=`')[1].split('\n`')[0]
const script=dialog.replace('Magpie / Kettu · 接入确认','Magpie / Kettu · 显示测试')
  .replace('$buttons.Controls.Add($allow)','$allow.Enabled = $false')
  .replace('$timer.Interval = 120000','$timer.Interval = 1200')
  .replace('$timer.Add_Tick({', `$timer.Add_Tick({
  if ([MagpiePrompt]::IsWindowVisible($form.Handle)) { [Console]::Out.WriteLine("VISIBLE") }
`)
assert.ok(script.includes('$allow.Enabled = $false') && script.includes('Interval = 1200'))
const run=async source=>{
  const {stdout}=await promisify(execFile)(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile','-NonInteractive','-STA','-EncodedCommand',Buffer.from(source,'utf16le').toString('base64')],
    {windowsHide:true,timeout:16000,env:{...process.env,MAGPIE_CONFIRM_TEXT:'窗口测试，自动关闭，无需操作。不会修改任何应用。'}})
  return stdout.trim().split(/\s+/)
}
assert.deepEqual(await run(script),['SHOWN','VISIBLE','TIMEOUT'])
const hidden=script.replace('$form.Refresh()','$form.Refresh(); [void][MagpiePrompt]::ShowWindow($form.Handle, 0)')
assert.deepEqual(await run(hidden),['DECLINED'])
console.log('Windows dialog visible, timeout and hidden-window rejection OK')
