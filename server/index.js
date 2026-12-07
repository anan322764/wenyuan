import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import express from 'express'

import { hashPassword, requireAuth, signToken, verifyPassword } from './auth.js'
import { getEbook } from './content/ebooks.js'
import { bootstrap, db } from './db.js'
import { evaluate } from './scoring.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const PORT = Number(process.env.PORT || process.env.WENYUAN_PORT || 8787)

const TRACKS = [
  {
    id: 'high-school',
    name: '高中政治',
    stage: '高中',
    description: '统编版必修 1–4：中国特色社会主义、经济与社会、政治与法治、哲学与文化。',
  },
  {
    id: 'college',
    name: '大学政治',
    stage: '本科',
    description: '高校思政课五门主干：马克思主义基本原理、概论、史纲、思想道德与法治、习近平新时代中国特色社会主义思想概论。',
  },
  {
    id: 'postgrad',
    name: '考研政治',
    stage: '考研',
    description: '考研五门：马原、毛中特、史纲、思修法基、形势与政策。',
  },
]
const TRACK_IDS = new Set(TRACKS.map((track) => track.id))

bootstrap()

const app = express()
app.use(express.json({ limit: '1mb' }))

// ---------- 小工具 ----------

const now = () => new Date().toISOString()

const findUser = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id)

const publicUser = (row) => ({ id: row.id, username: row.username, track: row.track })

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const countByTrack = () => {
  const rows = db.prepare('SELECT track, COUNT(*) AS total FROM courses GROUP BY track').all()
  const map = new Map(rows.map((row) => [row.track, row.total]))
  return TRACKS.map((track) => ({ ...track, courseCount: map.get(track.id) ?? 0 }))
}

const courseSummary = (courseId) =>
  db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM knowledge_points p WHERE p.course_id = c.id) AS point_count,
        (SELECT COUNT(*) FROM questions q WHERE q.course_id = c.id) AS question_count,
        (SELECT COUNT(*) FROM chapters ch WHERE ch.course_id = c.id) AS chapter_count
       FROM courses c WHERE c.id = ?`,
    )
    .get(courseId)

const shapeCourse = (row) => ({
  id: row.id,
  track: row.track,
  title: row.title,
  subtitle: row.subtitle,
  description: row.description,
  cover: row.cover,
  pointCount: row.point_count,
  questionCount: row.question_count,
  chapterCount: row.chapter_count,
  ebook: getEbook(row.id),
})

const shapeQuestion = (row, withAnswers = false) => ({
  id: row.id,
  pointId: row.point_id,
  type: row.type,
  prompt: row.prompt,
  hint: row.hint,
  page: row.page,
  ...(withAnswers
    ? {
        reference: row.reference,
        modelAnswer: row.model_answer,
        followUp: row.follow_up,
        followUpAnswer: row.follow_up_answer,
      }
    : { modelAnswer: row.model_answer }),
})

function buildReport(sessionId) {
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId)
  if (!session) return null

  const course = courseSummary(session.course_id)
  const questionIds = parseJson(session.question_ids_json, [])
  const answers = db.prepare('SELECT * FROM answers WHERE session_id = ?').all(sessionId)
  const readQuestion = db.prepare('SELECT * FROM questions WHERE id = ?')
  const readPoint = db.prepare('SELECT * FROM knowledge_points WHERE id = ?')

  const items = questionIds.map((questionId) => {
    const question = readQuestion.get(questionId)
    const point = question ? readPoint.get(question.point_id) : null
    const answer = answers.find((row) => row.question_id === questionId) ?? null
    return {
      questionId,
      questionType: question?.type ?? '',
      prompt: question?.prompt ?? '',
      pointId: point?.id ?? '',
      pointName: point?.name ?? '',
      pointSummary: point?.summary ?? '',
      page: question?.page ?? null,
      score: answer?.score ?? null,
      level: answer?.level ?? null,
      answer: answer?.answer ?? '',
      matched: answer ? parseJson(answer.matched_json, []) : [],
      missing: answer ? parseJson(answer.missing_json, []) : [],
      feedback: answer?.feedback ?? '',
      caution: answer?.caution ?? null,
      // 详情面板用：参考答案、原文依据、追问
      reference: question?.reference ?? '',
      modelAnswer: question?.model_answer ?? '',
      followUp: question?.follow_up ?? '',
      followUpAnswer: question?.follow_up_answer ?? '',
    }
  })

  const answered = items.filter((item) => item.score !== null)
  const average = answered.length
    ? Math.round(answered.reduce((sum, item) => sum + item.score, 0) / answered.length)
    : 0

  return {
    session: {
      id: session.id,
      courseId: session.course_id,
      courseTitle: course?.title ?? '',
      mode: session.mode,
      difficulty: session.difficulty,
      startedAt: session.started_at,
      finishedAt: session.finished_at,
      elapsedSeconds: session.elapsed_seconds,
    },
    average,
    questionCount: items.length,
    answeredCount: answered.length,
    masteredCount: answered.filter((item) => item.score >= 80).length,
    reviewCount: answered.filter((item) => item.score < 60).length,
    coveredPointCount: new Set(answered.map((item) => item.pointId)).size,
    items,
    weakItems: answered.filter((item) => item.score < 60),
  }
}

// ---------- 认证 ----------

app.post('/api/auth/register', (req, res) => {
  const username = String(req.body?.username ?? '').trim()
  const password = String(req.body?.password ?? '')

  if (username.length < 2 || username.length > 20) {
    res.status(400).json({ error: '用户名需要 2–20 个字符' })
    return
  }
  if (password.length < 6) {
    res.status(400).json({ error: '密码至少 6 位' })
    return
  }
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    res.status(409).json({ error: '该用户名已被注册' })
    return
  }

  const result = db
    .prepare('INSERT INTO users (username, password, track, created_at) VALUES (?, ?, NULL, ?)')
    .run(username, hashPassword(password), now())
  const user = findUser(result.lastInsertRowid)

  res.status(201).json({ token: signToken({ sub: user.id, username: user.username }), user: publicUser(user) })
})

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username ?? '').trim()
  const password = String(req.body?.password ?? '')
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username)

  if (!user || !verifyPassword(password, user.password)) {
    res.status(401).json({ error: '用户名或密码不正确' })
    return
  }

  res.json({ token: signToken({ sub: user.id, username: user.username }), user: publicUser(user) })
})

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = findUser(req.userId)
  if (!user) {
    res.status(401).json({ error: '账号不存在' })
    return
  }
  res.json({ user: publicUser(user) })
})

app.patch('/api/me/track', requireAuth, (req, res) => {
  const track = String(req.body?.track ?? '')
  if (!TRACK_IDS.has(track)) {
    res.status(400).json({ error: '未知的学习方向' })
    return
  }
  db.prepare('UPDATE users SET track = ? WHERE id = ?').run(track, req.userId)
  res.json({ user: publicUser(findUser(req.userId)) })
})

// ---------- 课程内容 ----------

app.get('/api/health', (_req, res) => {
  const courses = db.prepare('SELECT COUNT(*) AS total FROM courses').get()
  res.json({ ok: true, courses: courses.total, time: now() })
})

app.get('/api/tracks', (_req, res) => {
  res.json({ tracks: countByTrack() })
})

app.get('/api/courses', requireAuth, (req, res) => {
  const user = findUser(req.userId)
  const track = String(req.query.track ?? user.track ?? '')
  if (!TRACK_IDS.has(track)) {
    res.status(400).json({ error: '请先选择学习方向' })
    return
  }
  const rows = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM knowledge_points p WHERE p.course_id = c.id) AS point_count,
        (SELECT COUNT(*) FROM questions q WHERE q.course_id = c.id) AS question_count,
        (SELECT COUNT(*) FROM chapters ch WHERE ch.course_id = c.id) AS chapter_count
       FROM courses c WHERE c.track = ? ORDER BY c.sort_order`,
    )
    .all(track)
  res.json({ track, courses: rows.map(shapeCourse) })
})

app.get('/api/courses/:id', requireAuth, (req, res) => {
  const course = courseSummary(req.params.id)
  if (!course) {
    res.status(404).json({ error: '课程不存在' })
    return
  }

  const chapters = db
    .prepare('SELECT * FROM chapters WHERE course_id = ? ORDER BY sort_order')
    .all(course.id)
  const units = db
    .prepare(
      'SELECT u.* FROM units u JOIN chapters c ON c.id = u.chapter_id WHERE c.course_id = ? ORDER BY c.sort_order, u.sort_order',
    )
    .all(course.id)
  const points = db
    .prepare('SELECT * FROM knowledge_points WHERE course_id = ? ORDER BY sort_order')
    .all(course.id)
  const edges = db.prepare('SELECT * FROM edges WHERE course_id = ? ORDER BY id').all(course.id)
  const questionCounts = db
    .prepare('SELECT point_id, COUNT(*) AS total FROM questions WHERE course_id = ? GROUP BY point_id')
    .all(course.id)
  const countMap = new Map(questionCounts.map((row) => [row.point_id, row.total]))

  res.json({
    course: shapeCourse(course),
    chapters: chapters.map((chapter) => ({
      id: chapter.id,
      name: chapter.name,
      shortName: chapter.short_name,
      range: chapter.page_range,
      color: chapter.color,
      softColor: chapter.soft_color,
      units: units
        .filter((unit) => unit.chapter_id === chapter.id)
        .map((unit) => ({
          id: unit.id,
          chapterId: unit.chapter_id,
          name: unit.name,
          shortName: unit.short_name,
        })),
    })),
    nodes: points.map((point) => ({
      id: point.id,
      name: point.name,
      chapterId: point.chapter_id,
      unitId: point.unit_id,
      page: point.page,
      status: point.status,
      summary: point.summary,
      questionCount: countMap.get(point.id) ?? 0,
      courseVisible: true,
    })),
    edges: edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      label: edge.label ?? undefined,
      type: edge.type,
    })),
  })
})

// 正版电子书一律为外部链接，项目不携带教材文件

// ---------- 训练会话 ----------

app.post('/api/sessions', requireAuth, (req, res) => {
  const courseId = String(req.body?.courseId ?? '')
  const mode = String(req.body?.mode ?? 'spot')
  const difficulty = String(req.body?.difficulty ?? '中等')
  // 未传 pointIds 视为"全选"；显式传空数组应当报错，而不是静默全选
  const requestedPoints = Array.isArray(req.body?.pointIds) ? req.body.pointIds.map(String) : null
  const limit = Number(req.body?.count ?? 0) || 0

  const course = courseSummary(courseId)
  if (!course) {
    res.status(404).json({ error: '课程不存在' })
    return
  }

  const allPoints = db
    .prepare('SELECT id FROM knowledge_points WHERE course_id = ? ORDER BY sort_order')
    .all(courseId)
    .map((row) => row.id)
  const pointIds = (requestedPoints === null ? allPoints : requestedPoints).filter((id) => allPoints.includes(id))
  if (!pointIds.length) {
    res.status(400).json({ error: '请至少选择一个知识点' })
    return
  }

  const placeholders = pointIds.map(() => '?').join(', ')
  let questions = db
    .prepare(`SELECT * FROM questions WHERE course_id = ? AND point_id IN (${placeholders}) ORDER BY rowid`)
    .all(courseId, ...pointIds)

  // 随机抽查：先按知识点轮转取题，保证覆盖面，再补足剩余题量
  const byPoint = new Map()
  for (const question of questions) {
    if (!byPoint.has(question.point_id)) byPoint.set(question.point_id, [])
    byPoint.get(question.point_id).push(question)
  }
  const shuffledPoints = [...byPoint.keys()].sort(() => Math.random() - 0.5)
  for (const list of byPoint.values()) list.sort(() => Math.random() - 0.5)
  const picked = []
  let round = 0
  while (picked.length < questions.length) {
    let added = false
    for (const pointId of shuffledPoints) {
      const list = byPoint.get(pointId)
      if (list[round]) {
        picked.push(list[round])
        added = true
      }
    }
    if (!added) break
    round += 1
  }
  questions = picked

  if (limit > 0) questions = questions.slice(0, limit)
  if (!questions.length) {
    res.status(400).json({ error: '所选知识点暂无题目' })
    return
  }

  const sessionId = randomUUID()
  db.prepare(
    `INSERT INTO sessions (id, user_id, course_id, mode, difficulty, question_ids_json, elapsed_seconds, started_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    sessionId,
    req.userId,
    courseId,
    mode,
    difficulty,
    JSON.stringify(questions.map((question) => question.id)),
    now(),
  )

  res.status(201).json({
    session: {
      id: sessionId,
      courseId,
      courseTitle: course.title,
      mode,
      difficulty,
      startedAt: now(),
    },
    questions: questions.map((question) => shapeQuestion(question)),
  })
})

app.post('/api/sessions/:id/answers', requireAuth, (req, res) => {
  const session = db
    .prepare('SELECT * FROM sessions WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId)
  if (!session) {
    res.status(404).json({ error: '训练会话不存在' })
    return
  }

  const questionId = String(req.body?.questionId ?? '')
  const answer = String(req.body?.answer ?? '')
  if (answer.trim().length < 3) {
    res.status(400).json({ error: '先写下你的回答，再提交批改' })
    return
  }

  const questionIds = parseJson(session.question_ids_json, [])
  if (!questionIds.includes(questionId)) {
    res.status(400).json({ error: '该题不属于本次训练' })
    return
  }

  const question = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId)
  if (!question) {
    res.status(404).json({ error: '题目不存在' })
    return
  }

  const result = evaluate(
    {
      criteria: parseJson(question.criteria_json, []),
      misconception: parseJson(question.misconception_json, null),
    },
    answer,
  )

  db.prepare(
    `INSERT INTO answers (session_id, question_id, answer, score, level, matched_json, missing_json, feedback, caution, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (session_id, question_id) DO UPDATE SET
       answer = excluded.answer,
       score = excluded.score,
       level = excluded.level,
       matched_json = excluded.matched_json,
       missing_json = excluded.missing_json,
       feedback = excluded.feedback,
       caution = excluded.caution,
       created_at = excluded.created_at`,
  ).run(
    session.id,
    questionId,
    answer,
    result.score,
    result.level,
    JSON.stringify(result.matched),
    JSON.stringify(result.missing),
    result.feedback,
    result.caution,
    now(),
  )

  res.json({
    evaluation: result,
    question: shapeQuestion(question, true),
  })
})

app.post('/api/sessions/:id/finish', requireAuth, (req, res) => {
  const session = db
    .prepare('SELECT * FROM sessions WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId)
  if (!session) {
    res.status(404).json({ error: '训练会话不存在' })
    return
  }
  const elapsedSeconds = Math.max(0, Math.round(Number(req.body?.elapsedSeconds ?? 0)))
  db.prepare('UPDATE sessions SET finished_at = ?, elapsed_seconds = ? WHERE id = ?').run(
    now(),
    elapsedSeconds,
    session.id,
  )
  res.json({ report: buildReport(session.id) })
})

app.get('/api/sessions/:id', requireAuth, (req, res) => {
  const session = db
    .prepare('SELECT * FROM sessions WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId)
  if (!session) {
    res.status(404).json({ error: '训练会话不存在' })
    return
  }
  res.json({ report: buildReport(session.id) })
})

app.get('/api/reports/latest', requireAuth, (req, res) => {
  const session = db
    .prepare(
      'SELECT * FROM sessions WHERE user_id = ? AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 1',
    )
    .get(req.userId)
  res.json({ report: session ? buildReport(session.id) : null })
})

app.get('/api/me/overview', requireAuth, (req, res) => {
  const user = findUser(req.userId)
  const sessions = db
    .prepare('SELECT COUNT(*) AS total FROM sessions WHERE user_id = ?')
    .get(req.userId)
  const answers = db
    .prepare(
      'SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(score)), 0) AS average FROM answers WHERE session_id IN (SELECT id FROM sessions WHERE user_id = ?)',
    )
    .get(req.userId)
  res.json({
    user: publicUser(user),
    tracks: countByTrack(),
    stats: {
      sessionCount: sessions.total,
      answerCount: answers.total,
      averageScore: answers.average,
    },
  })
})

// ---------- 生产模式静态资源 ----------

app.use('/api', (_req, res) => {
  res.status(404).json({ error: '接口不存在' })
})

const distDir = resolve(root, 'dist')
if (existsSync(distDir)) {
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next()
    res.sendFile(resolve(distDir, 'index.html'))
  })
}

app.use((error, _req, res, _next) => {
  console.error('[wenyuan]', error)
  res.status(500).json({ error: '服务器内部错误' })
})

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[wenyuan] API 已启动: http://127.0.0.1:${PORT}`)
})
