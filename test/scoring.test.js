import test from 'node:test'
import assert from 'node:assert/strict'

import { evaluate } from '../server/scoring.js'

/** 一份最小可用的题目契约，字段与 server/content/*.js 保持一致 */
const question = {
  criteria: [
    { label: '生产力决定生产关系', aliases: ['生产力决定生产关系', '生产力决定'] },
    { label: '生产关系反作用于生产力', aliases: ['生产关系反作用', '反作用'] },
    { label: '上层建筑随之变革', aliases: ['上层建筑', '随之变革'] },
  ],
  misconception: {
    triggers: ['社会形态可以随意跳过'],
    expected: ['生产力决定生产关系'],
    message: '社会形态更替的顺序由生产力发展状况决定，不是由主观意志决定的。',
  },
}

const FULL_ANSWER =
  '生产力的发展是社会形态更替的根本动力。生产力决定生产关系，生产关系对生产力有反作用，' +
  '适合生产力状况时推动发展，不适合时则阻碍发展。生产关系的变革又带动上层建筑随之变革，' +
  '社会形态便由原始社会、奴隶社会、封建社会、资本主义社会依次更替。'

test('US-1 评分：要素全覆盖时得高分并判定为掌握扎实', () => {
  const result = evaluate(question, FULL_ANSWER)

  assert.equal(result.missing.length, 0)
  assert.equal(result.matched.length, 3)
  assert.ok(result.score >= 80, `期望 >= 80，实际 ${result.score}`)
  assert.equal(result.level, '掌握扎实')
  assert.equal(result.caution, null)
})

test('US-1 评分：空答案拿到下限分并给出引导式反馈', () => {
  const result = evaluate(question, '   ')

  assert.equal(result.score, 6)
  assert.deepEqual(result.matched, [])
  assert.equal(result.level, '需要复习')
  assert.match(result.feedback, /还没有命中/)
})

test('US-1 评分：部分命中时列出缺失要素，反馈里点名已答出的要素', () => {
  const result = evaluate(question, '因为生产力决定生产关系。')

  assert.deepEqual(result.matched, ['生产力决定生产关系'])
  assert.equal(result.missing.length, 2)
  assert.ok(result.score < 50, `期望 < 50，实际 ${result.score}`)
  assert.equal(result.level, '需要复习')
  assert.match(result.feedback, /生产力决定生产关系/)
})

test('US-1 评分：忽略空格与中英文标点，比较前统一小写', () => {
  const withPunctuation = evaluate(question, '生产力 决定 生产关系；上层建筑，随之变革！')
  const plain = evaluate(question, '生产力决定生产关系上层建筑随之变革')

  assert.deepEqual(withPunctuation.matched, plain.matched)
  assert.equal(withPunctuation.score, plain.score)
})

test('US-1 评分：分数被限制在 6–96 之间，不会出现 0 分或满分', () => {
  const longAnswer = FULL_ANSWER.repeat(3)

  // 要素全覆盖 + 答案充分展开 → 触顶 96
  assert.equal(evaluate(question, longAnswer).score, 96)

  // 没配要素时覆盖率恒为 0，分数只由答案完整度贡献，但仍有 6 分下限
  assert.equal(evaluate({ criteria: [] }, '').score, 6)
  assert.equal(evaluate({ criteria: [] }, longAnswer).score, 14)
})

test('US-2 混淆检测：命中误区触发提醒，同时答出正确要素则不提醒', () => {
  const wrong = evaluate(question, '社会形态可以随意跳过，只要制度设计得好就行。')
  const corrected = evaluate(question, '社会形态可以随意跳过吗？不能，生产力决定生产关系。')

  assert.equal(wrong.caution, question.misconception.message)
  assert.equal(corrected.caution, null)
})

test('US-2 混淆检测：题目没有配置误区时永远不提醒', () => {
  const plainQuestion = { criteria: question.criteria }

  assert.equal(evaluate(plainQuestion, '社会形态可以随意跳过').caution, null)
})

test('US-1 评分：返回结构稳定，matched 与 missing 都是要素名称数组', () => {
  const result = evaluate(question, FULL_ANSWER)

  assert.deepEqual(Object.keys(result).sort(), [
    'caution',
    'feedback',
    'level',
    'matched',
    'missing',
    'score',
  ])
  assert.ok(result.matched.every((label) => typeof label === 'string'))
})
