import { courses } from '../server/content/index.js'

const REQUIRED_COURSE_KEYS = ['id', 'track', 'title', 'subtitle', 'description', 'cover']
const REQUIRED_POINT_KEYS = ['id', 'chapterId', 'unitId', 'name', 'summary', 'page', 'status']
const REQUIRED_QUESTION_KEYS = [
  'id',
  'pointId',
  'type',
  'prompt',
  'hint',
  'reference',
  'page',
  'criteria',
  'modelAnswer',
  'followUp',
  'followUpAnswer',
]
const STATUSES = new Set(['mastered', 'review', 'weak', 'new'])
const TYPES = new Set(['逐字背诵', '理解复述', '概念辨析', '对比分析', '因果分析', '场景应用', '原理解释'])
const EDGE_TYPES = new Set(['prerequisite', 'related', 'cross-chapter'])

const problems = []
const fail = (message) => problems.push(message)

const seenCourseIds = new Set()

for (const course of courses) {
  const tag = course.id ?? '(无 id)'
  for (const key of REQUIRED_COURSE_KEYS) if (!course[key]) fail(`${tag}: 缺少字段 ${key}`)
  if (seenCourseIds.has(course.id)) fail(`${tag}: 课程 id 重复`)
  seenCourseIds.add(course.id)

  if (!Array.isArray(course.chapters) || course.chapters.length < 2) fail(`${tag}: chapters 少于 2 章`)
  if (!Array.isArray(course.points) || course.points.length !== 6) fail(`${tag}: points 应为 6 个，实际 ${course.points?.length}`)
  if (!Array.isArray(course.questions) || course.questions.length !== 10) fail(`${tag}: questions 应为 10 个，实际 ${course.questions?.length}`)
  if (!Array.isArray(course.edges) || course.edges.length < 4) fail(`${tag}: edges 过少`)

  const chapterIds = new Set((course.chapters ?? []).map((chapter) => chapter.id))
  const unitIds = new Set((course.chapters ?? []).flatMap((chapter) => chapter.units.map((unit) => unit.id)))
  const pointIds = new Set((course.points ?? []).map((point) => point.id))

  for (const chapter of course.chapters ?? []) {
    if (!chapter.units?.length) fail(`${tag}/${chapter.id}: 没有单元`)
    for (const unit of chapter.units ?? []) {
      if (unit.id !== undefined && !unit.id.startsWith(`${course.id}-`)) fail(`${tag}/${unit.id}: 单元 id 前缀不符合规范`)
    }
  }

  for (const point of course.points ?? []) {
    for (const key of REQUIRED_POINT_KEYS) if (point[key] === undefined) fail(`${point.id}: 缺少字段 ${key}`)
    if (!chapterIds.has(point.chapterId)) fail(`${point.id}: chapterId 不存在`)
    if (!unitIds.has(point.unitId)) fail(`${point.id}: unitId 不存在`)
    if (!STATUSES.has(point.status)) fail(`${point.id}: status 非法 ${point.status}`)
    if (!Number.isInteger(point.page) || point.page < 1) fail(`${point.id}: page 非法 ${point.page}`)
    if (!point.id.startsWith(`${course.id}-p`)) fail(`${point.id}: 知识点 id 前缀不符合规范`)
  }

  for (const edge of course.edges ?? []) {
    if (!pointIds.has(edge.source)) fail(`${tag}: 边 source 不存在 ${edge.source}`)
    if (!pointIds.has(edge.target)) fail(`${tag}: 边 target 不存在 ${edge.target}`)
    if (!EDGE_TYPES.has(edge.type)) fail(`${tag}: 边 type 非法 ${edge.type}`)
  }

  const questionIds = new Set()
  const coveredPoints = new Set()

  for (let index = 0; index < (course.questions ?? []).length; index += 1) {
    const question = course.questions[index]
    if (questionIds.has(question.id)) fail(`${question.id}: 题目 id 重复`)
    questionIds.add(question.id)
    for (const key of REQUIRED_QUESTION_KEYS) if (question[key] === undefined) fail(`${question.id}: 缺少字段 ${key}`)
    if (!pointIds.has(question.pointId)) fail(`${question.id}: pointId 不存在`)
    coveredPoints.add(question.pointId)
    if (!TYPES.has(question.type)) fail(`${question.id}: 题型非法 ${question.type}`)
    if (!Array.isArray(question.criteria) || question.criteria.length < 3) fail(`${question.id}: criteria 少于 3 条`)
    for (const criterion of question.criteria ?? []) {
      if (!criterion.label) fail(`${question.id}: criteria 缺少 label`)
      if (!Array.isArray(criterion.aliases) || !criterion.aliases.length) fail(`${question.id}: criteria 缺少 aliases`)
    }
    const normalize = (value) => String(value).toLowerCase().replace(/[\s，。；、,.!?！？:：()（）]/g, '')
    const answer = normalize(question.modelAnswer)
    const matched = (question.criteria ?? []).filter((criterion) =>
      criterion.aliases.some((alias) => answer.includes(normalize(alias))),
    )
    if (matched.length < (question.criteria ?? []).length) {
      fail(`${question.id}: modelAnswer 未覆盖全部要素（${matched.length}/${question.criteria.length}）`)
    }
  }
  for (const point of course.points ?? []) {
    if (!coveredPoints.has(point.id)) fail(`${point.id}: 该知识点没有题目`)
  }
}

const tracks = new Map()
for (const course of courses) tracks.set(course.track, (tracks.get(course.track) ?? 0) + 1)

console.log(`课程总数: ${courses.length}`)
for (const [track, count] of tracks) console.log(`  ${track}: ${count} 门`)
console.log(`知识点总数: ${courses.reduce((sum, course) => sum + (course.points?.length ?? 0), 0)}`)
console.log(`题目总数: ${courses.reduce((sum, course) => sum + (course.questions?.length ?? 0), 0)}`)

if (problems.length) {
  console.error(`\n发现 ${problems.length} 个问题：`)
  for (const problem of problems.slice(0, 40)) console.error('  - ' + problem)
  process.exit(1)
}
console.log('\n内容校验通过')
