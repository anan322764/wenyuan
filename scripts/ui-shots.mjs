import { mkdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const OUT_DIR = resolve(ROOT, 'docs/screens')
const APP_URL = process.env.WENYUAN_APP || 'http://127.0.0.1:5173/'
const API_URL = process.env.WENYUAN_API || 'http://127.0.0.1:8787'
const DEBUG_PORT = 9333

mkdirSync(OUT_DIR, { recursive: true })

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

async function api(path, body, token) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${API_URL}/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  return response.json()
}

async function patch(path, body, token) {
  const response = await fetch(`${API_URL}/api${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })
  return response.json()
}

async function signUp(suffix) {
  const username = `demo_${suffix}_${Date.now().toString(36)}`
  const password = 'wenyuan2026'
  const created = await api('/auth/register', { username, password })
  return { username, password, token: created.token }
}

const edgePath = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((candidate) => candidate)

const browser = spawn(
  edgePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1440,1000',
    `--remote-debugging-port=${DEBUG_PORT}`,
    '--user-data-dir=' + resolve(ROOT, '.shot-profile'),
    APP_URL,
  ],
  { stdio: 'ignore' },
)

let socket
let nextId = 1
const pending = new Map()

function cdp(method, params = {}) {
  const id = nextId++
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((done, fail) => {
    pending.set(id, { done, fail })
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id)
        fail(new Error(`CDP 超时: ${method}`))
      }
    }, 20000)
  })
}

async function connect() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)
      const targets = await response.json()
      const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl)
      if (page) return page.webSocketDebuggerUrl
    } catch {
      /* 还没起来 */
    }
    await sleep(400)
  }
  throw new Error('无法连接浏览器调试端口')
}

const wsUrl = await connect()
socket = new WebSocket(wsUrl)
await new Promise((done, fail) => {
  socket.onopen = done
  socket.onerror = fail
})
socket.onmessage = (event) => {
  const message = JSON.parse(event.data)
  if (message.id && pending.has(message.id)) {
    const { done, fail } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) fail(new Error(message.error.message))
    else done(message.result)
  }
}

await cdp('Page.enable')
await cdp('Runtime.enable')

async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })
  if (result.exceptionDetails) {
    const detail = result.exceptionDetails.exception?.description || result.exceptionDetails.text
    throw new Error(detail)
  }
  return result.result?.value
}

async function waitFor(selector, timeout = 12000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    const found = await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)
    if (found) return true
    await sleep(200)
  }
  throw new Error(`等待元素超时: ${selector}`)
}

async function setToken(token) {
  await evaluate(`window.localStorage.setItem('wenyuan.token', ${JSON.stringify(token)})`)
  await cdp('Page.reload', { ignoreCache: false })
  await sleep(1200)
}

async function shot(name) {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
  const file = resolve(OUT_DIR, `${name}.png`)
  writeFileSync(file, Buffer.from(data, 'base64'))
  console.log('· 截图 ' + name + '.png')
}

try {
  // 1. 登录页（全新的 profile，没有 token）
  await cdp('Page.navigate', { url: APP_URL })
  await sleep(1500)
  await waitFor('.auth-card')
  await shot('01-login')

  const withTrack = await signUp('a')
  await patch('/me/track', { track: 'high-school' }, withTrack.token)
  const withoutTrack = await signUp('b')

  // 2. 方向选择页
  await setToken(withoutTrack.token)
  await waitFor('.track-grid')
  await shot('02-track')

  // 3. 课程中心
  await setToken(withTrack.token)
  await waitFor('.course-grid')
  await sleep(400)
  await shot('03-dashboard')

  // 5. 知识点预览
  await evaluate(`document.querySelectorAll('.course-actions button')[0].click()`)
  await waitFor('.knowledge-grid')
  await sleep(300)
  await shot('04-knowledge')

  // 6. 知识图谱
  await evaluate(`document.querySelectorAll('.aside-graph-link')[1].click()`)
  await waitFor('.graph-workspace')
  await sleep(500)
  await shot('05-graph')
  await evaluate(`document.querySelector('.back-link').click()`)
  await waitFor('.knowledge-grid')
  await sleep(300)
  // 7. 训练设置
  await evaluate(`document.querySelector('.aside-cta .primary-button').click()`)
  await waitFor('.mode-grid')
  await sleep(300)
  await shot('06-setup')

  // 8. 闭卷答题
  await evaluate(`document.querySelector('.session-plan-card .primary-button').click()`)
  await waitFor('.question-panel')
  await sleep(2400)
  await shot('07-quiz')

  // 9. 批改与追问
  await evaluate(`document.querySelectorAll('.answer-tools button')[1].click()`)
  await sleep(200)
  await evaluate(`document.querySelector('.question-actions .primary-button').click()`)
  await waitFor('.feedback-view')
  await sleep(400)
  await shot('08-feedback')

  // 9. 训练报告：把剩下的题目答完
  for (let round = 0; round < 6; round += 1) {
    const isLast = await evaluate(`
      (() => {
        const button = document.querySelector('.feedback-actions .primary-button')
        return button ? button.textContent.includes('训练报告') : false
      })()
    `)
    await evaluate(`document.querySelector('.feedback-actions .primary-button').click()`)
    await sleep(300)
    if (isLast) break
    await waitFor('.answer-box')
    await evaluate(`document.querySelectorAll('.answer-tools button')[1].click()`)
    await sleep(200)
    await evaluate(`document.querySelector('.question-actions .primary-button').click()`)
    await waitFor('.feedback-view')
    await sleep(250)
  }
  await waitFor('.report-hero')
  await sleep(600)
  await shot('09-report')

  // 11. 报告里点箭头：查看作答与参考答案
  await evaluate(`document.querySelector('.report-knowledge-item .icon-button-small').click()`)
  await waitFor('.report-detail-modal')
  await sleep(500)
  await shot('10-report-detail')
  console.log('全部页面截图完成 -> docs/screens')
} finally {
  try {
    socket.close()
  } catch {
    /* ignore */
  }
  browser.kill()
}
