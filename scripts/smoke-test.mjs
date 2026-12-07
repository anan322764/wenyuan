const BASE = process.env.WENYUAN_API || 'http://127.0.0.1:8787'

let token = ''
const step = (message) => console.log('· ' + message)

async function call(method, path, body) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  const data = text ? JSON.parse(text) : {}
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${data.error ?? ''}`)
  return data
}

function assert(condition, message) {
  if (!condition) throw new Error('断言失败: ' + message)
}

const username = `smoke_${Date.now().toString(36)}`
const password = 'wenyuan2026'

const health = await call('GET', '/health')
step(`健康检查: ${health.courses} 门课程`)

const registered = await call('POST', '/auth/register', { username, password })
token = registered.token
assert(registered.user.track === null, '新用户方向应为空')
step(`注册成功: ${registered.user.username}`)

const logged = await call('POST', '/auth/login', { username, password })
token = logged.token
step('登录成功')

const tracks = await call('GET', '/tracks')
assert(tracks.tracks.length === 3, '应有 3 个方向')
step(`方向: ${tracks.tracks.map((track) => `${track.name}(${track.courseCount})`).join(' / ')}`)

const noTrack = await call('GET', '/courses').catch((error) => ({ error }))
assert(noTrack.error, '未选方向时 /courses 应报错')

await call('PATCH', '/me/track', { track: 'college' })
const collegeCourses = await call('GET', '/courses')
assert(collegeCourses.courses.length === 5, '大学方向应有 5 门课')
step(`大学方向课程: ${collegeCourses.courses.map((course) => course.title).join(' / ')}`)

const highSchool = await call('GET', '/courses?track=high-school')
const postgrad = await call('GET', '/courses?track=postgrad')
assert(highSchool.courses.length === 4, '高中方向应有 4 门课')
assert(postgrad.courses.length === 5, '考研方向应有 5 门课')
step(`高中 ${highSchool.courses.length} 门 / 考研 ${postgrad.courses.length} 门`)

const target = collegeCourses.courses[0]
const detail = await call('GET', `/courses/${target.id}`)
assert(detail.nodes.length === 6, '课程应有 6 个知识点')
assert(detail.chapters.length >= 2, '课程应有至少 2 章')
assert(detail.edges.length >= 4, '课程应有至少 4 条关系')
step(`${target.title}: ${detail.nodes.length} 知识点 / ${detail.chapters.length} 章 / ${detail.edges.length} 条关系`)

const ebook = detail.course.ebook
assert(ebook === null || /^https?:\/\//.test(ebook.url), '电子书字段应为 null 或链接')
step(`正版电子书: ${ebook ? `${ebook.provider} -> ${ebook.url}` : '未配置（界面显示「无」）'}`)
const session = await call('POST', '/sessions', {
  courseId: target.id,
  mode: 'spot',
  difficulty: '中等',
  pointIds: detail.nodes.map((node) => node.id),
  count: 4,
})
assert(session.questions.length === 4, '应生成 4 道题')
step(`会话已创建: ${session.session.id.slice(0, 8)}… / ${session.questions.length} 题`)

const first = session.questions[0]
const graded = await call('POST', `/sessions/${session.session.id}/answers`, {
  questionId: first.id,
  answer: first.modelAnswer,
})
assert(graded.evaluation.score >= 80, `标准答案应得高分，实际 ${graded.evaluation.score}`)
assert(graded.question.reference.length > 10, '应返回原文依据')
assert(graded.question.followUp.length > 4, '应返回追问')
step(`评分: ${graded.evaluation.score} 分 · ${graded.evaluation.level} · 命中 ${graded.evaluation.matched.length} 个要素`)

const poor = await call('POST', `/sessions/${session.session.id}/answers`, {
  questionId: session.questions[1].id,
  answer: '不知道',
})
assert(poor.evaluation.score < 50, `无效答案应低分，实际 ${poor.evaluation.score}`)
step(`低质量答案: ${poor.evaluation.score} 分（遗漏 ${poor.evaluation.missing.length} 个要素）`)

const finished = await call('POST', `/sessions/${session.session.id}/finish`, { elapsedSeconds: 128 })
assert(finished.report.answeredCount === 2, '报告应有 2 道已答题')
assert(finished.report.items.length === 4, '报告应含 4 道题')
assert(typeof finished.report.average === 'number', '报告应有平均分')
step(`报告: 平均 ${finished.report.average} 分 · 掌握 ${finished.report.masteredCount} · 需复习 ${finished.report.reviewCount}`)

const latest = await call('GET', '/reports/latest')
assert(latest.report.session.id === session.session.id, '最新报告应是刚完成的会话')
step('最新报告可读取')

const overview = await call('GET', '/me/overview')
assert(overview.stats.sessionCount === 1, '概览应统计到 1 次训练')
assert(overview.stats.answerCount === 2, '概览应统计到 2 次作答')
step(`概览: ${overview.stats.sessionCount} 次训练 / ${overview.stats.answerCount} 次作答 / 平均 ${overview.stats.averageScore} 分`)

// 重新选方向后课程应切换
const switched = await call('PATCH', '/me/track', { track: 'high-school' })
assert(switched.user.track === 'high-school', '方向应切换为高中')
const afterSwitch = await call('GET', '/courses')
assert(afterSwitch.courses.every((course) => course.track === 'high-school'), '切换后只返回高中课程')
step(`切换方向后: ${afterSwitch.courses.length} 门高中课程`)

// 未授权访问
const anonymous = await fetch(`${BASE}/api/courses`)
assert(anonymous.status === 401, '未登录访问课程应 401')
step('未登录访问被拒绝(401)')

console.log('\n端到端验证通过 ✅')
