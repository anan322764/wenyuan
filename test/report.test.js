import test from 'node:test'
import assert from 'node:assert/strict'

import { summarizeAnswers } from '../server/scoring.js'

function item(score, pointId = 'p1') {
  return { score, pointId }
}

test('US-8 汇总：空数据返回全 0，不会除零得到 NaN', () => {
  const summary = summarizeAnswers([])

  assert.equal(summary.average, 0)
  assert.equal(summary.answeredCount, 0)
  assert.equal(summary.masteredCount, 0)
  assert.equal(summary.reviewCount, 0)
  assert.equal(summary.coveredPointCount, 0)
  assert.deepEqual(summary.weakItems, [])
})

test('US-8 汇总：未作答的题不计入平均分与题数', () => {
  const summary = summarizeAnswers([item(90), { score: null, pointId: 'p2' }, { pointId: 'p3' }])

  assert.equal(summary.average, 90)
  assert.equal(summary.answeredCount, 1)
})

test('US-8 汇总：平均分四舍五入到整数', () => {
  assert.equal(summarizeAnswers([item(80), item(81)]).average, 81)
  assert.equal(summarizeAnswers([item(70), item(71), item(72)]).average, 71)
  assert.equal(summarizeAnswers([item(59), item(60)]).average, 60)
})

test('US-8 汇总：80 分算掌握，60 分不算需复习，59 分才算', () => {
  const summary = summarizeAnswers([item(80), item(79), item(60), item(59)])

  assert.equal(summary.masteredCount, 1)
  assert.equal(summary.reviewCount, 1)
  assert.equal(summary.weakItems.length, 1)
  assert.equal(summary.weakItems[0].score, 59)
})

test('US-8 汇总：覆盖知识点按 pointId 去重', () => {
  const summary = summarizeAnswers([item(70, 'p1'), item(80, 'p1'), item(90, 'p2')])

  assert.equal(summary.answeredCount, 3)
  assert.equal(summary.coveredPointCount, 2)
})

test('US-8 汇总：弱项保持原顺序，且不修改入参', () => {
  const items = [item(40, 'p1'), item(90, 'p2'), item(30, 'p3')]
  const snapshot = JSON.stringify(items)

  const summary = summarizeAnswers(items)

  assert.deepEqual(
    summary.weakItems.map((entry) => entry.score),
    [40, 30],
  )
  assert.equal(JSON.stringify(items), snapshot)
})

test('US-8 汇总：全部满分时掌握数等于作答数，弱项为空', () => {
  const summary = summarizeAnswers([item(96, 'p1'), item(96, 'p2')])

  assert.equal(summary.average, 96)
  assert.equal(summary.masteredCount, 2)
  assert.equal(summary.reviewCount, 0)
  assert.deepEqual(summary.weakItems, [])
})
