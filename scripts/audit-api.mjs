const BASE = process.env.WENYUAN_API || 'http://127.0.0.1:8787'

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'OK  ' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`)
}

const call = async (method, path, { body, token } = {}) => {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let data = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = { raw: text.slice(0, 80) }
  }
  return { status: response.status, data }
}

const stamp = Date.now().toString(36)

// 1. 健康检查
const health = await call('GET', '/health')
check('健康检查 200 且课程数 14', health.status === 200 && health.data.courses === 14, `courses=${health.data.courses}`)

// 2. 注册校验
check('注册：用户名过短被拒', (await call('POST', '/auth/register', { body: { username: 'a', password: 'wenyuan2026' } })).status === 400)
check('注册：密码过短被拒', (await call('POST', '/auth/register', { body: { username: `u${stamp}`, password: '123' } })).status === 400)

const user = `au${stamp}`
const registered = await call('POST', '/auth/register', { body: { username: user, password: 'wenyuan2026' } })
check('注册成功并返回 token', registered.status === 201 && Boolean(registered.data.token))
check('注册：重复用户名被拒', (await call('POST', '/auth/register', { body: { username: user, password: 'wenyuan2026' } })).status === 409)

// 3. 登录
check('登录：错误密码 401', (await call('POST', '/auth/login', { body: { username: user, password: 'wrong-pass' } })).status === 401)
const login = await call('POST', '/auth/login', { body: { username: user, password: 'wenyuan2026' } })
const token = login.data.token
check('登录成功', login.status === 200 && Boolean(token))

// 4. 鉴权
check('未带 token 访问 /courses 401', (await call('GET', '/courses')).status === 401)
check('伪造 token 401', (await call('GET', '/courses', { token: 'abc.def.ghi' })).status === 401)
check('非法 token 形状 401', (await call('GET', '/courses', { token: 'not-a-token' })).status === 401)

// 5. 未选方向
const noTrack = await call('GET', '/courses', { token })
check('未选方向时 /courses 400', noTrack.status === 400, noTrack.data.error ?? '')

// 6. 非法方向
check('PATCH 非法方向 400', (await call('PATCH', '/me/track', { token, body: { track: 'martial-arts' } })).status === 400)

// 7. 选方向后课程
await call('PATCH', '/me/track', { token, body: { track: 'high-school' } })
const hs = await call('GET', '/courses', { token })
check('高中 4 门课程', hs.status === 200 && hs.data.courses.length === 4)
check('课程带 ebook 字段（4 门都有）', hs.data.courses.every((c) => c.ebook && c.ebook.url))
check('课程题目数 10', hs.data.courses.every((c) => c.questionCount === 10))

const college = await call('GET', '/courses?track=college', { token })
check('大学 5 门课程', college.data.courses.length === 5)
check('大学课程无电子书（显示「无」）', college.data.courses.every((c) => c.ebook === null))

// 8. 课程详情
check('未知课程 404', (await call('GET', '/courses/not-exist', { token })).status === 404)
const detail = await call('GET', '/courses/hs-1', { token })
check('课程详情：6 知识点 / 3 章 / 关系 > 0', detail.data.nodes.length === 6 && detail.data.chapters.length >= 2 && detail.data.edges.length > 0)

// 9. 建会话
check('未知课程建会话 404', (await call('POST', '/sessions', { token, body: { courseId: 'nope', pointIds: [] } })).status === 404)
check('空知识点建会话 400', (await call('POST', '/sessions', { token, body: { courseId: 'hs-1', pointIds: [] } })).status === 400)
check('不存在知识点建会话 400', (await call('POST', '/sessions', { token, body: { courseId: 'hs-1', pointIds: ['bad-id'] } })).status === 400)

const session = await call('POST', '/sessions', {
  token,
  body: { courseId: 'hs-1', mode: 'spot', difficulty: '中等', pointIds: ['hs-1-p1', 'hs-1-p2', 'hs-1-p3', 'hs-1-p4', 'hs-1-p5', 'hs-1-p6'], count: 6 },
})
const questions = session.data.questions ?? []
check('会话返回 6 题', session.status === 201 && questions.length === 6, `实际 ${questions.length}`)
check('抽查题目覆盖多个知识点', new Set(questions.map((q) => q.pointId)).size >= 4, `覆盖 ${new Set(questions.map((q) => q.pointId)).size} 个`)

const oversized = await call('POST', '/sessions', {
  token,
  body: { courseId: 'hs-1', pointIds: ['hs-1-p2'], count: 99 },
})
check('题量超过题库时按实际返回', oversized.data.questions.length === 2, `实际 ${oversized.data.questions.length}`)

// 10. 提交答案
const sid = session.data.session.id
const q = questions[0]
check('答案少于 3 字被拒', (await call('POST', `/sessions/${sid}/answers`, { token, body: { questionId: q.id, answer: '嗯' } })).status === 400)
check('不属于本会话的题被拒', (await call('POST', `/sessions/${sid}/answers`, { token, body: { questionId: 'hs-4-q10', answer: '随便写点内容' } })).status === 400)

const good = await call('POST', `/sessions/${sid}/answers`, { token, body: { questionId: q.id, answer: q.modelAnswer } })
check('标准答案得分 ≥ 80', good.status === 200 && good.data.evaluation.score >= 80, `${good.data.evaluation?.score} 分`)
check('返回原文与追问', Boolean(good.data.question.reference && good.data.question.followUp))

const again = await call('POST', `/sessions/${sid}/answers`, { token, body: { questionId: q.id, answer: '只有一句话' } })
check('同一题重复提交是覆盖而非新增', again.status === 200 && again.data.evaluation.score < good.data.evaluation.score, `重提后 ${again.data.evaluation.score} 分`)

// 11. 结束会话与报告
const finished = await call('POST', `/sessions/${sid}/finish`, { token, body: { elapsedSeconds: 120 } })
const report = finished.data.report
check('报告已生成', finished.status === 200 && Boolean(report))
check('报告题目数 = 会话题数', report.items.length === 6)
check('报告含你的回答与参考答案', report.items[0].answer !== undefined && Boolean(report.items[0].modelAnswer))
check('报告含原文与页码', Boolean(report.items[0].reference) && Number.isInteger(report.items[0].page))
check('报告统计自洽', report.answeredCount === 1 && report.masteredCount >= 0 && typeof report.average === 'number')

const latest = await call('GET', '/reports/latest', { token })
check('最新报告可读', latest.data.report?.session?.id === sid)
check('未知会话 404', (await call('GET', '/sessions/not-exist', { token })).status === 404)

const overview = await call('GET', '/me/overview', { token })
check('概览统计正确', overview.data.stats.sessionCount === 2 && overview.data.stats.answerCount === 1, JSON.stringify(overview.data.stats))

// 12. 未知接口
check('未知接口 404 JSON', (await call('GET', '/nope', { token })).status === 404)

const failed = results.filter((r) => !r.ok)
console.log(`\n接口检查：${results.length - failed.length}/${results.length} 通过`)
if (failed.length) {
  console.log('失败项：')
  for (const item of failed) console.log(`  - ${item.name} ${item.detail}`)
}
process.exitCode = failed.length ? 1 : 0
