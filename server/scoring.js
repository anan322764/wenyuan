const normalize = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[\s，。；、,.!?！？:：()（）]/g, '')

/**
 * 与前端原型保持一致的要素评分：
 * 覆盖度 82% + 答案完整度 14% + 命中奖励 4%，再叠加混淆检测。
 */
export function evaluate(question, answer) {
  const text = normalize(answer)
  const criteria = Array.isArray(question.criteria) ? question.criteria : []

  const matchedCriteria = criteria.filter((criterion) =>
    criterion.aliases.some((alias) => text.includes(normalize(alias))),
  )
  const missingCriteria = criteria.filter((criterion) => !matchedCriteria.includes(criterion))
  const coverage = criteria.length ? matchedCriteria.length / criteria.length : 0
  const completeness = Math.min(1, text.length / 90)
  const score = Math.max(
    6,
    Math.min(96, Math.round(coverage * 82 + completeness * 14 + (matchedCriteria.length > 0 ? 4 : 0))),
  )

  let level = '需要复习'
  if (score >= 80) level = '掌握扎实'
  else if (score >= 50) level = '基本掌握'

  let feedback = ''
  if (matchedCriteria.length === 0) {
    feedback = '你的回答还没有命中这个知识点的核心要素。先回到原文，找到概念、条件和结果，再用自己的话重新组织一次。'
  } else if (missingCriteria.length === 0) {
    feedback = '关键要素覆盖完整，回答与原文的逻辑一致。你不仅记住了结论，也说明了它成立的条件。'
  } else if (score >= 50) {
    feedback = `你已经说出了「${matchedCriteria.map((item) => item.label).join('、')}」，但还缺少对「${missingCriteria
      .map((item) => item.label)
      .join('、')}」的说明。补充这些条件后，答案会更完整。`
  } else {
    feedback = `你抓住了「${matchedCriteria.map((item) => item.label).join('、')}」，但核心结构还不完整。建议对照原文，把遗漏的「${missingCriteria
      .map((item) => item.label)
      .join('、')}」重新讲一遍。`
  }

  let caution = null
  if (
    question.misconception &&
    question.misconception.triggers.some((trigger) => text.includes(normalize(trigger))) &&
    !question.misconception.expected.some((expected) => text.includes(normalize(expected)))
  ) {
    caution = question.misconception.message
  }

  return {
    score,
    level,
    matched: matchedCriteria.map((item) => item.label),
    missing: missingCriteria.map((item) => item.label),
    feedback,
    caution,
  }
}

/**
 * 汇总一份训练报告的关键指标。
 *
 * 只统计已作答的题（score 不为 null），未作答的题不参与平均分，
 * 这样中途放弃的题不会把分数拉低。
 *
 * @param {Array<{score: number|null, pointId: string}>} items
 * @returns {{average: number, answeredCount: number, masteredCount: number,
 *   reviewCount: number, coveredPointCount: number, weakItems: Array}}
 */
export function summarizeAnswers(items = []) {
  const answered = items.filter((item) => item.score !== null && item.score !== undefined)
  const average = answered.length
    ? Math.round(answered.reduce((sum, item) => sum + item.score, 0) / answered.length)
    : 0

  return {
    average,
    answeredCount: answered.length,
    masteredCount: answered.filter((item) => item.score >= 80).length,
    reviewCount: answered.filter((item) => item.score < 60).length,
    coveredPointCount: new Set(answered.map((item) => item.pointId)).size,
    weakItems: answered.filter((item) => item.score < 60),
  }
}
