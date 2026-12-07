/**
 * 从国家中小学智慧教育平台的教材目录里，筛出指定学段/学科的电子教材，并打印 contentId。
 *
 *   node scripts/find-textbooks.mjs             # 默认：高中 + 思想政治
 *   node scripts/find-textbooks.mjs 初中 道德与法治
 *
 * 原理：data_version.json 指向 4 个分片文件（part_100~103.json），里面是全站教材清单。
 * 拿到 contentId 后，把详情页地址填进 server/content/ebooks.js 的 COURSE_EBOOK 即可。
 */

const STAGE = process.argv[2] ?? '高中'
const SUBJECT = process.argv[3] ?? '思想政治'

const DETAIL_URL = (id) =>
  `https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=${id}&catalogType=tchMaterial&subCatalog=dzjc`

const detailApi = (id) => `https://s-file-1.ykt.cbern.com.cn/zxx/ndrs/resources/tch_material/details/${id}.json`

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`${url} -> ${response.status}`)
  return response.json()
}

const version = await getJson('https://s-file-1.ykt.cbern.com.cn/zxx/ndrs/resources/tch_material/version/data_version.json')
const parts = String(version.urls).split(',').map((url) => url.trim()).filter(Boolean)
console.log(`教材分片 ${parts.length} 个，正在下载…`)

const books = []
for (const url of parts) {
  const list = await getJson(url)
  const items = Array.isArray(list) ? list : list.list ?? list.data ?? []
  for (const item of items) {
    const tags = (item.tag_list ?? []).map((tag) => tag.tag_name)
    if (!tags.includes(STAGE) || !tags.includes(SUBJECT)) continue
    const volume = (item.tag_list ?? []).find((tag) => tag.tag_dimension_id === 'zxxcc')?.tag_name ?? ''
    const edition = (item.tag_list ?? []).find((tag) => tag.tag_dimension_id === 'zxxbb')?.tag_name ?? ''
    books.push({
      id: item.id,
      title: item.title ?? item.global_title?.['zh-CN'] ?? '',
      volume,
      edition,
      provider: (item.provider_list ?? []).map((p) => p.name).join('/'),
    })
  }
}

books.sort((a, b) => a.title.localeCompare(b.title, 'zh'))
console.log(`\n${STAGE} · ${SUBJECT} 共 ${books.length} 本\n`)

for (const book of books) {
  let pages = ''
  try {
    const detail = await getJson(detailApi(book.id))
    const requirements = detail.ti_items?.find((ti) => ti.ti_file_flag === 'source')?.custom_properties?.requirements ?? []
    pages = requirements.find((item) => item.name === 'pagesize')?.value ?? ''
    if (detail.title && detail.title !== book.title) book.title = detail.title
  } catch {
    pages = '?'
  }
  console.log(`- ${book.title}`)
  console.log(`  ${book.edition} · ${book.volume} · ${book.provider} · ${pages} 页`)
  console.log(`  id: ${book.id}`)
  console.log(`  url: ${DETAIL_URL(book.id)}\n`)
}
