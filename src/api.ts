export type TrackId = 'high-school' | 'college' | 'postgrad'
export type KnowledgeStatus = 'mastered' | 'review' | 'weak' | 'new'
export type TrainingMode = 'recite' | 'recall' | 'spot' | 'follow'
export type EdgeType = 'prerequisite' | 'related' | 'cross-chapter'

export interface User {
  id: number
  username: string
  track: TrackId | null
}

export interface TrackInfo {
  id: TrackId
  name: string
  stage: string
  description: string
  courseCount: number
}

export interface EbookLink {
  label: string
  provider: string
  url: string
  note?: string
}


export interface CourseSummary {
  id: string
  track: TrackId
  title: string
  subtitle: string
  description: string
  cover: string
  pointCount: number
  questionCount: number
  chapterCount: number
  ebook?: EbookLink | null
}

export interface CourseUnit {
  id: string
  chapterId: string
  name: string
  shortName: string
}

export interface CourseChapter {
  id: string
  name: string
  shortName: string
  range: string
  color: string
  softColor: string
  units: CourseUnit[]
}

export interface CourseNode {
  id: string
  name: string
  chapterId: string
  unitId: string
  page: number
  status: KnowledgeStatus
  summary: string
  questionCount: number
  courseVisible: boolean
}

export interface CourseEdge {
  source: string
  target: string
  type: EdgeType
  label?: string
}

export interface CourseDetail {
  course: CourseSummary
  chapters: CourseChapter[]
  nodes: CourseNode[]
  edges: CourseEdge[]
}

export interface SessionQuestion {  id: string
  pointId: string
  type: string
  prompt: string
  hint: string
  page: number
  modelAnswer: string
}

export interface SessionInfo {
  id: string
  courseId: string
  courseTitle: string
  mode: TrainingMode
  difficulty: string
  startedAt: string
}

export interface Evaluation {
  score: number
  level: '掌握扎实' | '基本掌握' | '需要复习'
  matched: string[]
  missing: string[]
  feedback: string
  caution?: string | null
}

export interface AnswerDetail {
  evaluation: Evaluation
  question: SessionQuestion & { reference: string; followUp: string; followUpAnswer: string }
}

export interface ReportItem {
  questionId: string
  questionType: string
  prompt: string
  pointId: string
  pointName: string
  pointSummary: string
  page: number | null
  score: number | null
  level: string | null
  answer: string
  matched: string[]
  missing: string[]
  feedback: string
  caution: string | null
  reference: string
  modelAnswer: string
  followUp: string
  followUpAnswer: string
}

export interface Report {
  session: {
    id: string
    courseId: string
    courseTitle: string
    mode: TrainingMode
    difficulty: string
    startedAt: string
    finishedAt: string | null
    elapsedSeconds: number
  }
  average: number
  questionCount: number
  answeredCount: number
  masteredCount: number
  reviewCount: number
  coveredPointCount: number
  items: ReportItem[]
  weakItems: ReportItem[]
}

export interface Overview {
  user: User
  tracks: TrackInfo[]
  stats: { sessionCount: number; answerCount: number; averageScore: number }
}

const TOKEN_KEY = 'wenyuan.token'

export const tokenStore = {
  get: () => {
    try {
      return window.localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (token: string) => {
    try {
      window.localStorage.setItem(TOKEN_KEY, token)
    } catch {
      /* 忽略隐私模式下的存储失败 */
    }
  },
  clear: () => {
    try {
      window.localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* 忽略 */
    }
  },
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get()
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`/api${path}`, { ...init, headers })
  } catch {
    throw new Error('无法连接后端服务，请确认已运行 npm run dev')
  }

  const text = await response.text()
  const data = text ? JSON.parse(text) : {}
  if (!response.ok) {
    if (response.status === 401) tokenStore.clear()
    throw new Error((data as { error?: string }).error || `请求失败（${response.status}）`)
  }
  return data as T
}

const post = <T,>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) })

export const api = {
  register: (username: string, password: string) =>
    post<{ token: string; user: User }>('/auth/register', { username, password }),

  login: (username: string, password: string) =>
    post<{ token: string; user: User }>('/auth/login', { username, password }),

  me: () => request<{ user: User }>('/auth/me'),

  setTrack: (track: TrackId) =>
    request<{ user: User }>('/me/track', { method: 'PATCH', body: JSON.stringify({ track }) }),

  tracks: () => request<{ tracks: TrackInfo[] }>('/tracks'),

  courses: (track?: TrackId) =>
    request<{ track: TrackId; courses: CourseSummary[] }>(
      `/courses${track ? `?track=${encodeURIComponent(track)}` : ''}`,
    ),

  course: (id: string) => request<CourseDetail>(`/courses/${encodeURIComponent(id)}`),

  overview: () => request<Overview>('/me/overview'),

  createSession: (payload: {
    courseId: string
    mode: TrainingMode
    difficulty: string
    pointIds: string[]
    count: number
  }) => post<{ session: SessionInfo; questions: SessionQuestion[] }>('/sessions', payload),

  submitAnswer: (sessionId: string, questionId: string, answer: string) =>
    post<AnswerDetail>(`/sessions/${encodeURIComponent(sessionId)}/answers`, { questionId, answer }),

  finishSession: (sessionId: string, elapsedSeconds: number) =>
    post<{ report: Report }>(`/sessions/${encodeURIComponent(sessionId)}/finish`, { elapsedSeconds }),

  latestReport: () => request<{ report: Report | null }>('/reports/latest'),
}
