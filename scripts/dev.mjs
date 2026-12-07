import { spawn } from 'node:child_process'
import net from 'node:net'

const API_PORT = Number(process.env.WENYUAN_PORT || 8787)
const WEB_PORT = 5173
const API_URL = `http://127.0.0.1:${API_PORT}`
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`
const isWindows = process.platform === 'win32'

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const major = Number(process.versions.node.split('.')[0])
if (major < 22) {
  console.error(`[dev] 需要 Node 22 或更高版本（当前 ${process.version}），后端用到了内置的 node:sqlite。`)
  process.exit(1)
}

function portFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, '127.0.0.1')
  })
}

async function probe(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return response.ok || response.status < 500
  } catch {
    return false
  }
}

async function waitReady() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const [apiReady, webReady] = await Promise.all([probe(`${API_URL}/api/health`), probe(WEB_URL)])
    if (apiReady && webReady) return true
    await sleep(500)
  }
  return false
}

function openBrowser(url) {
  if (process.env.WENYUAN_NO_BROWSER) {
    console.log(`[dev] 已跳过自动打开浏览器，请手动访问 ${url}`)
    return
  }
  const command = isWindows ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
  try {
    const child = spawn(command, { stdio: 'ignore', shell: true, detached: true })
    child.unref()
  } catch {
    console.log(`[dev] 自动打开浏览器失败，请手动访问 ${url}`)
  }
}

const children = []
let shuttingDown = false

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) child.kill()
  }
  setTimeout(() => process.exit(code), 250)
}

function run(label, command, args, useShell) {
  const child = spawn(command, args, { stdio: 'inherit', shell: useShell, env: process.env })
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`\n[dev] ${label} 已退出（code=${code}）。`)
      console.error('[dev] 常见原因：端口被占用、Node 版本过低、或依赖未安装完整。')
      console.error('[dev] 可以运行 node scripts/doctor.mjs 做一次自检。')
    }
    shutdown(code ?? 1)
  })
  children.push(child)
}

const apiFree = await portFree(API_PORT)
const webFree = await portFree(WEB_PORT)

if (!apiFree || !webFree) {
  const busy = [!apiFree ? `后端 ${API_PORT}` : null, !webFree ? `前端 ${WEB_PORT}` : null].filter(Boolean)
  console.error(`[dev] 端口已被占用：${busy.join('、')}`)
  console.error(`[dev] 通常说明已经有一个问源在运行，直接打开 ${WEB_URL} 即可。`)
  console.error('[dev] 如果打不开，说明是别的程序占了端口，排查命令：')
  console.error(`       Get-NetTCPConnection -LocalPort ${API_PORT},${WEB_PORT} -State Listen`)
  process.exit(1)
}

console.log('[dev] 正在启动问源…')
console.log(`[dev]   后端接口 ${API_URL}/api/health`)
console.log(`[dev]   前端页面 ${WEB_URL}`)
console.log('[dev] 首次启动会自动创建数据库并写入 13 门课程，请稍等。\n')

run('后端', process.execPath, ['server/index.js'], false)
run('前端', isWindows ? 'npm run dev:web' : 'npm', isWindows ? [] : ['run', 'dev:web'], isWindows)

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

if (await waitReady()) {
  console.log(`\n[dev] 服务已就绪：${WEB_URL}\n`)
  openBrowser(WEB_URL)
} else {
  console.error('\n[dev] 等待服务就绪超时，请查看上面的报错信息。')
}
