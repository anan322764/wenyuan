/**
 * 正版电子书入口。
 *
 * 只认「按课程配置」的直达链接：
 * - 配了 url → 界面可点击并跳转；
 * - 没配 → 界面显示「无」，不再跳到平台首页假装能看。
 *
 * 项目不携带任何教材原文件。要启用某门课，在 COURSE_EBOOK 里加一条即可：
 *   'hs-1': { label: '必修1 中国特色社会主义', provider: '国家中小学智慧教育平台', url: 'https://...' }
 */

const COURSE_EBOOK = {
  // 高中思想政治必修 1–4（人民教育出版社，统编版，国家中小学智慧教育平台官方电子课本）
  'hs-1': {
    label: '必修1 中国特色社会主义',
    provider: '国家中小学智慧教育平台（人教社，86 页）',
    url: 'https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=c7c07640-970b-4def-814a-0f77eba4a2d9&catalogType=tchMaterial&subCatalog=dzjc',
  },
  'hs-2': {
    label: '必修2 经济与社会',
    provider: '国家中小学智慧教育平台（人教社，70 页）',
    url: 'https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=e36cf7c0-c787-4b34-ba7a-84a78baac331&catalogType=tchMaterial&subCatalog=dzjc',
  },
  'hs-3': {
    label: '必修3 政治与法治',
    provider: '国家中小学智慧教育平台（人教社，122 页）',
    url: 'https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=507cf8b4-327e-41ad-9f6d-babb59f5eef1&catalogType=tchMaterial&subCatalog=dzjc',
  },
  'hs-4': {
    label: '必修4 哲学与文化',
    provider: '国家中小学智慧教育平台（人教社，134 页）',
    url: 'https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=561cdda2-8f90-4b13-b987-8d8c3bb9e554&catalogType=tchMaterial&subCatalog=dzjc',
  },

  // 大学（马工程）与考研教材不在中小学平台，需要各自的正版电子书详情页，拿到后按同样格式补：
  // 'col-1': { label: '马克思主义基本原理（2023年版）', provider: '高等教育出版社', url: 'https://...' },
}

export function getEbook(courseId) {
  const entry = COURSE_EBOOK[courseId]
  if (!entry || typeof entry.url !== 'string' || !/^https?:\/\//.test(entry.url)) return null
  return {
    label: entry.label ?? '正版电子书',
    provider: entry.provider ?? '',
    url: entry.url,
    note: entry.note ?? '',
  }
}
