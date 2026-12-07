import { courses } from '../server/content/index.js'
import { getEbook } from '../server/content/ebooks.js'

const TYPES = new Set(['逐字背诵', '理解复述', '概念辨析', '对比分析', '因果分析', '场景应用', '原理解释'])
const EDGE_TYPES = new Set(['prerequisite', 'related', 'cross-chapter'])
const STATUSES = new Set(['mastered', 'review', 'weak', 'new'])

const issues = []
const stats = { courses: 0, points: 0, questions: 0, chapters: 0, units: 0, edges: 0 }
const add = (level, message) => issues.push({ level, message })
const normalize = (text) => String(text).replace(/[\s，。；、,.!?！？:：()（）「」“”"'《》]/g, '')

const idSets = { course: new Map(), point: new Map(), question: new Map(), chapter: new Map(), unit: new Map() }
const registerId = (kind, id, where) => {
  if (!id) return add('error', `${where}: 缺少 ${kind} id`)
  if (idSets[kind].has(id)) add('error', `${kind} id 重复：${id}（${where} 与 ${idSets[kind].get(id)}）`)
  else idSets[kind].set(id, where)
}

const allPrompts = new Map()
const allModelAnswers = new Map()
const pointByCourse = new Map()

for (const course of courses) {
  stats.courses += 1
  const tag = course.id
  registerId('course', course.id, '课程')

  if (!course.title || !course.subtitle || !course.description || !course.cover) add('error', `${tag}: 课程基础字段缺失`)
  if (!Array.isArray(course.chapters) || course.chapters.length < 2) add('error', `${tag}: 章节少于 2`)
  if (!Array.isArray(course.points) || course.points.length !== 6) add('error', `${tag}: 知识点应为 6，实际 ${course.points?.length}`)
  if (!Array.isArray(course.questions) || course.questions.length !== 10) add('error', `${tag}: 题目应为 10，实际 ${course.questions?.length}`)

  stats.points += course.points.length
  stats.questions += course.questions.length
  stats.chapters += course.chapters.length
  stats.edges += course.edges.length

  const pointIds = new Set(course.points.map((p) => p.id))
  pointByCourse.set(course.id, course.points)

  for (const chapter of course.chapters) {
    registerId('chapter', chapter.id, `${tag} 章节`)
    if (!chapter.units?.length) add('error', `${tag}/${chapter.id}: 没有单元`)
    for (const unit of chapter.units ?? []) {
      stats.units += 1
      registerId('unit', unit.id, `${tag} 单元`)
      if (!unit.shortName || !unit.name) add('warn', `${unit.id}: 单元名称不完整`)
    }
  }

  let lastPage = 0
  for (const point of course.points) {
    registerId('point', point.id, `${tag} 知识点`)
    if (!pointIds.has(point.id)) add('error', `${point.id}: 知识点不在本课`)
    if (!STATUSES.has(point.status)) add('error', `${point.id}: status 非法 ${point.status}`)
    if (!Number.isInteger(point.page) || point.page < 1) add('error', `${point.id}: page 非法 ${point.page}`)
    if (point.page < lastPage) add('warn', `${point.id}: 页码倒序（${lastPage} → ${point.page}）`)
    lastPage = point.page
    if (!point.summary || point.summary.length < 10) add('warn', `${point.id}: 摘要过短`)
  }

  const edgeKeys = new Set()
  for (const edge of course.edges) {
    if (!pointIds.has(edge.source) || !pointIds.has(edge.target)) add('error', `${tag}: 边引用了不存在的知识点`)
    if (edge.source === edge.target) add('error', `${tag}: 边自环 ${edge.source}`)
    if (!EDGE_TYPES.has(edge.type)) add('error', `${tag}: 边类型非法 ${edge.type}`)
    const key = `${edge.source}->${edge.target}`
    if (edgeKeys.has(key)) add('warn', `${tag}: 重复边 ${key}`)
    edgeKeys.add(key)
  }

  const covered = new Set()
  const promptSeen = new Map()
  for (const question of course.questions) {
    registerId('question', question.id, `${tag} 题目`)
    if (!pointIds.has(question.pointId)) add('error', `${question.id}: pointId 不存在`)
    covered.add(question.pointId)
    if (!TYPES.has(question.type)) add('error', `${question.id}: 题型非法 ${question.type}`)
    if (!question.prompt || question.prompt.length < 10) add('warn', `${question.id}: 题干过短`)
    if (!question.hint) add('warn', `${question.id}: 缺少提示`)
    if (!question.reference || question.reference.length < 40) add('warn', `${question.id}: 原文过短`)
    if (!question.modelAnswer || question.modelAnswer.length < 40) add('warn', `${question.id}: 参考答案过短`)
    if (!question.followUp || !question.followUpAnswer) add('warn', `${question.id}: 追问缺失`)

    const normalizedPrompt = normalize(question.prompt)
    if (promptSeen.has(normalizedPrompt)) add('error', `${tag}: 题干重复（${promptSeen.get(normalizedPrompt)} 与 ${question.id}）`)
    promptSeen.set(normalizedPrompt, question.id)
    if (allPrompts.has(normalizedPrompt)) add('warn', `跨课程题干重复：${allPrompts.get(normalizedPrompt)} 与 ${question.id}`)
    else allPrompts.set(normalizedPrompt, question.id)

    const normalizedAnswer = normalize(question.modelAnswer)
    if (allModelAnswers.has(normalizedAnswer)) add('warn', `参考答案雷同：${allModelAnswers.get(normalizedAnswer)} 与 ${question.id}`)
    else allModelAnswers.set(normalizedAnswer, question.id)

    const labels = new Set()
    for (const criterion of question.criteria ?? []) {
      if (!criterion.label) add('error', `${question.id}: criteria 缺 label`)
      if (labels.has(criterion.label)) add('warn', `${question.id}: criteria label 重复 ${criterion.label}`)
      labels.add(criterion.label)
      if (!criterion.aliases?.length) add('error', `${question.id}: criteria 缺 aliases`)
      for (const alias of criterion.aliases ?? []) {
        if (alias.length < 2 || alias.length > 12) add('warn', `${question.id}: alias 长度异常「${alias}」`)
      }
    }
    if ((question.criteria ?? []).length < 3) add('error', `${question.id}: criteria 少于 3 条`)

    // 中文内容里混入英文标点
    const text = `${question.prompt}${question.hint}${question.reference}${question.modelAnswer}`
    if (/[,;?!]/.test(text)) add('warn', `${question.id}: 正文含英文标点`)
  }

  for (const point of course.points) {
    if (!covered.has(point.id)) add('error', `${point.id}: 没有题目`)
  }

  const ebook = getEbook(course.id)
  if (ebook) {
    if (!/^https:\/\/basic\.smartedu\.cn\/tchMaterial\/detail\?/.test(ebook.url)) add('warn', `${tag}: 电子书地址形态异常`)
    if (!ebook.url.includes('contentId=')) add('warn', `${tag}: 电子书地址缺 contentId`)
  }
}

// 电子书覆盖
const withBook = courses.filter((course) => getEbook(course.id)).map((course) => course.id)
console.log(`电子书已配置：${withBook.length ? withBook.join('、') : '（无）'}`)

// 跨方向同名课程知识点重合度
const byTitle = new Map()
for (const course of courses) {
  if (!byTitle.has(course.title)) byTitle.set(course.title, [])
  byTitle.get(course.title).push(course)
}
const overlap = []
for (const [title, list] of byTitle) {
  if (list.length < 2) continue
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = new Set(list[i].points.map((p) => p.name))
      const b = new Set(list[j].points.map((p) => p.name))
      const samePoints = [...a].filter((name) => b.has(name))
      const promptsA = new Set(list[i].questions.map((q) => normalize(q.prompt)))
      const samePrompt = list[j].questions.filter((q) => promptsA.has(normalize(q.prompt))).length
      overlap.push({ title, a: list[i].track, b: list[j].track, samePoints, samePrompt })
    }
  }
}

console.log('\n=== 规模 ===')
console.log(`课程 ${stats.courses} · 章节 ${stats.chapters} · 单元 ${stats.units} · 知识点 ${stats.points} · 题目 ${stats.questions} · 关系 ${stats.edges}`)

console.log('\n=== 跨方向同名课程 ===')
for (const item of overlap) {
  console.log(`- ${item.title}（${item.a} vs ${item.b}）知识点重合 ${item.samePoints.length}/6，题干重合 ${item.samePrompt}/10`)
  if (item.samePoints.length) console.log(`    重合知识点：${item.samePoints.join('、')}`)
}

const errors = issues.filter((i) => i.level === 'error')
const warns = issues.filter((i) => i.level === 'warn')

console.log(`\n=== 问题：错误 ${errors.length} · 提醒 ${warns.length} ===`)
for (const item of [...errors, ...warns].slice(0, 30)) {
  console.log(`  [${item.level}] ${item.message}`)
}
if (issues.length > 30) console.log(`  … 其余 ${issues.length - 30} 条略`)

process.exitCode = errors.length ? 1 : 0
