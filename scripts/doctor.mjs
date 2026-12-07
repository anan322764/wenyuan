import { existsSync } from 'node:fs'
import net from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const API_PORT = 8787
const WEB_PORT = 5173
const API_URL = `http://127.0.0.1:${API_PORT}`
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`

const results = []
const add = (ok, label, detail) => results.push({ ok, label, detail })

async function probe(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500) })
    return response.ok
  } catch {
    return false
  }
}

function portFree(port) {
  return new Promise((done) => {
    const server = net.createServer()
    server.once('error', () => done(false))
    server.once('listening', () => server.close(() => done(true)))
    server.listen(port, '127.0.0.1')
  })
}

// 1. Node 版本
const major = Number(process.versions.node.split('.')[0])
add(major >= 22, 'Node 版本', `${process.version}（需要 22+）`)

// 2. 依赖
const hasExpress = existsSync(resolve(ROOT, 'node_modules/express'))
const hasVite = existsSync(resolve(ROOT, 'node_modules/vite'))
add(hasExpress, '后端依赖 express', hasExpress ? '已安装' : '缺失，先运行 npm install')
add(hasVite, '前端依赖 vite', hasVite ? '已安装' : '缺失，先运行 npm install')

// 3. 内容文件
for (const file of ['high-school.js', 'college.js', 'postgrad.js', 'index.js']) {
  const target = resolve(ROOT, 'server/content', file)
  const exists = existsSync(target)
  add(exists, `内容文件 ${file}`, exists ? '存在' : '缺失')
}

// 4. 数据库
try {
  const dbPath = process.env.WENYUAN_DB || resolve(ROOT, 'server/data/wenyuan.db')
  const db = new DatabaseSync(dbPath)
  const row = db.prepare('SELECT COUNT(*) AS total FROM courses').get()
  db.close()
  add(true, '数据库', `${row.total} 门课程 · ${dbPath}`)
} catch (error) {
  add(false, '数据库', String(error).slice(0, 120))
}

// 5. 服务状态（先探服务，再判断端口）
const apiUp = await probe(`${API_URL}/api/health`)
const webUp = await probe(WEB_URL)
add(apiUp, '后端服务', apiUp ? `已就绪 ${API_URL}` : '未运行')
add(webUp, '前端服务', webUp ? `已就绪 ${WEB_URL}` : '未运行')

// 6. 端口：自己的服务占着算正常，别的程序占着才是问题
const apiFree = await portFree(API_PORT)
const webFree = await portFree(WEB_PORT)
add(apiUp || apiFree, `端口 ${API_PORT}`, apiUp ? '由本项目的后端占用（正常）' : apiFree ? '空闲' : '被其它程序占用')
add(webUp || webFree, `端口 ${WEB_PORT}`, webUp ? '由本项目的前端占用（正常）' : webFree ? '空闲' : '被其它程序占用')

for (const item of results) {
  console.log(`${item.ok ? 'OK  ' : 'FAIL'}  ${item.label.padEnd(20, ' ')} ${item.detail}`)
}

const failed = results.filter((item) => !item.ok).length
console.log('')
if (!apiUp || !webUp) {
  console.log('服务还没运行：在项目根目录执行 npm run dev，或双击 启动问源.bat。')
  console.log('启动后两个服务都就绪时会自动打开 http://127.0.0.1:5173')
} else if (failed === 0) {
  console.log('自检通过，打开 http://127.0.0.1:5173 即可使用。')
} else {
  console.log(`有 ${failed} 项需要处理。`)
}

process.exitCode = failed === 0 ? 0 : 1
