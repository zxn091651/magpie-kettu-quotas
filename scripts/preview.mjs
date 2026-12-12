// Use the same opaque origin as Magpie's embedded page. Run with node scripts/preview.mjs.
import { createServer } from 'node:http'
import { start } from '../lib/service.mjs'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const dir = await mkdtemp(join(tmpdir(), 'kettu-frame-'))
const app = await start({ dir, port: 13479 })
const frames = createServer((req, res) => {
  const port = req.url === '/installed' ? 43827 : app.port
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(`<!doctype html><title>Magpie 插件内嵌测试</title>
  <style>body{margin:0}iframe{width:100%;height:100vh;border:0;display:block}</style>
  <iframe sandbox="allow-scripts" src="http://127.0.0.1:${port}/"></iframe>`)
})
frames.listen(13480, '127.0.0.1', () => console.log('http://127.0.0.1:13480/'))
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => {
  frames.close()
  await app.close()
  await rm(dir, { recursive: true, force: true })
})
