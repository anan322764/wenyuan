import test from 'node:test'
import assert from 'node:assert/strict'

import { courses } from '../server/content/index.js'
import { getEbook } from '../server/content/ebooks.js'

const TRACKS = ['high-school', 'college', 'postgrad']
const pointsOf = (course) => course.points ?? []
const questionsOf = (course) => course.questions ?? []

test('US-5 内容：共 14 门课，三个方向分别是 4 / 5 / 5 门', () => {
  assert.equal(courses.length, 14)

  const countByTrack = Object.fromEntries(
    TRACKS.map((track) => [track, courses.filter((course) => course.track === track).length]),
  )
  assert.deepEqual(countByTrack, { 'high-school': 4, college: 5, postgrad: 5 })
})

test('US-5 内容：每门课都是 6 个知识点、10 道题，合计 84 / 140', () => {
  for (const course of courses) {
    assert.equal(pointsOf(course).length, 6, `${course.id} 知识点数量不对`)
    assert.equal(questionsOf(course).length, 10, `${course.id} 题目数量不对`)
  }

  assert.equal(courses.reduce((sum, course) => sum + pointsOf(course).length, 0), 84)
  assert.equal(courses.reduce((sum, course) => sum + questionsOf(course).length, 0), 140)
})

test('US-5 内容：课程、知识点、题目的 id 全局唯一', () => {
  const ids = [
    ...courses.map((course) => course.id),
    ...courses.flatMap((course) => pointsOf(course).map((point) => point.id)),
    ...courses.flatMap((course) => questionsOf(course).map((question) => question.id)),
  ]

  assert.equal(new Set(ids).size, ids.length)
})

test('US-5 内容：每道题的知识点与章节引用都能在课程内找到', () => {
  for (const course of courses) {
    const pointIds = new Set(pointsOf(course).map((point) => point.id))
    const chapterIds = new Set(course.chapters.map((chapter) => chapter.id))
    const unitIds = new Set(course.chapters.flatMap((chapter) => chapter.units.map((unit) => unit.id)))

    for (const question of questionsOf(course)) {
      assert.ok(pointIds.has(question.pointId), `${question.id} 的知识点不存在`)
      assert.ok(question.prompt.trim().length > 0, `${question.id} 缺少题干`)
    }
    for (const point of pointsOf(course)) {
      assert.ok(chapterIds.has(point.chapterId), `${point.id} 的章节不存在`)
      assert.ok(unitIds.has(point.unitId), `${point.id} 的单元不存在`)
    }
    for (const edge of course.edges ?? []) {
      assert.ok(pointIds.has(edge.source), `${course.id} 的边起点不存在`)
      assert.ok(pointIds.has(edge.target), `${course.id} 的边终点不存在`)
    }
  }
})

test('US-6 评分要素：每道题至少 1 条要素，每条要素都有名称与别名', () => {
  for (const course of courses) {
    for (const question of questionsOf(course)) {
      assert.ok(Array.isArray(question.criteria), `${question.id} 缺少 criteria`)
      assert.ok(question.criteria.length >= 1, `${question.id} 没有评分要素`)

      for (const criterion of question.criteria) {
        assert.equal(typeof criterion.label, 'string')
        assert.ok(criterion.label.trim().length > 0, `${question.id} 的要素缺少名称`)
        assert.ok(Array.isArray(criterion.aliases) && criterion.aliases.length > 0, `${question.id} 的要素缺少别名`)
        assert.ok(
          criterion.aliases.every((alias) => typeof alias === 'string' && alias.trim().length > 0),
          `${question.id} 存在空别名`,
        )
      }
    }
  }
})

test('US-6 评分要素：配置了误区的题目必须同时给出触发词与正确要素', () => {
  for (const course of courses) {
    for (const question of questionsOf(course)) {
      if (!question.misconception) continue
      assert.ok(question.misconception.triggers.length > 0, `${question.id} 的误区缺少触发词`)
      assert.ok(question.misconception.expected.length > 0, `${question.id} 的误区缺少正确要素`)
      assert.ok(question.misconception.message.trim().length > 0, `${question.id} 的误区缺少提示语`)
    }
  }
})

test('US-7 电子书：只有配置了正版链接的高中课程可以跳转', () => {
  const ebook = getEbook('hs-1')
  assert.ok(ebook)
  assert.match(ebook.url, /^https:\/\//)
  assert.ok(ebook.label.length > 0)

  assert.equal(getEbook('col-1'), null)
  assert.equal(getEbook('pg-1'), null)
  assert.equal(getEbook('not-a-course'), null)
})
