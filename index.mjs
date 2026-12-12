import { start } from './lib/service.mjs'

let running
export default {
  id: 'magpie-kettu-quotas',
  async server(input, options) {
    // Magpie uses the OpenCode entry format. Loading this package in a
    // different host must not start the service or adapt another application.
    if (input?.project?.id !== 'magpie') return {}
    running ??= start({ ...options, autoConnect: options?.autoConnect !== false }).catch(err => {
      running = null
      console.error('[magpie-kettu-quotas]', err.code || '无法启动额度服务')
    })
    await running
    return {}
  },
}
