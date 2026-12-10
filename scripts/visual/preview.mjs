import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const sleep = ms => new Promise(done => setTimeout(done, ms))

/** Start `vite preview` on a fixed port and wait until it answers. Returns { url, stop }. */
export async function startPreview(port) {
  const server = spawn(
    resolve('node_modules/.bin/vite'),
    ['preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let log = ''
  server.stdout.on('data', chunk => { log += chunk })
  server.stderr.on('data', chunk => { log += chunk })

  const url = `http://127.0.0.1:${port}/`
  const startedAt = Date.now()
  while (Date.now() - startedAt < 30000) {
    try {
      const response = await fetch(url)
      if (response.ok) return {
        url,
        stop: () => server.kill('SIGTERM'),
        log: () => log 
      }
    } catch {
      /* the preview is not up yet */
    }
    await sleep(200)
  }
  server.kill('SIGTERM')
  throw new Error(`vite preview did not answer on ${url}\n${log}`)
}
