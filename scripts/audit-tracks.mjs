import { courses } from '../server/content/index.js'

const byTrack = new Map()
for (const course of courses) {
  if (!byTrack.has(course.track)) byTrack.set(course.track, [])
  byTrack.get(course.track).push(course)
}

const trackLabels = { 'high-school': '高中政治', college: '大学政治', postgrad: '考研政治' }

for (const [track, list] of byTrack) {
  console.log(`\n== ${trackLabels[track] ?? track} (${list.length} 门) ==`)
  for (const course of list) {
    const chapters = course.chapters.map((chapter) => chapter.shortName).join(' / ')
    console.log(`- ${course.id}  ${course.title}`)
    console.log(`    章节: ${chapters}`)
    console.log(`    知识点: ${course.points.map((point) => point.name).join('、')}`)
  }
}

// 跨方向同名/近名检测
const normalize = (value) => value.replace(/[《》\s·]/g, '').replace(/^必修\d/, '')
const groups = new Map()
for (const course of courses) {
  const key = normalize(course.title)
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(course)
}

console.log('\n== 跨方向同名课程 ==')
let duplicated = 0
for (const [, list] of groups) {
  if (list.length > 1) {
    duplicated += 1
    console.log(`- ${list[0].title}: ${list.map((course) => course.track).join(' / ')}`)
  }
}
if (!duplicated) console.log('（无）')

// 内容重叠度：同名课程之间知识点名称重合比例
console.log('\n== 同名课程知识点重合度 ==')
for (const [, list] of groups) {
  if (list.length < 2) continue
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = new Set(list[i].points.map((point) => point.name))
      const b = new Set(list[j].points.map((point) => point.name))
      const same = [...a].filter((name) => b.has(name))
      console.log(`- ${list[i].track} vs ${list[j].track} 「${list[i].title}」重合 ${same.length}/6`)
      if (same.length) console.log(`    完全相同: ${same.join('、')}`)
    }
  }
}

console.log(`\n合计 ${courses.length} 门 / ${courses.reduce((sum, course) => sum + course.points.length, 0)} 知识点`)
