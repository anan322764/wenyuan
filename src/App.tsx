import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  BookText,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  Flame,
  GraduationCap,
  HelpCircle,
  Home,
  Layers3,
  Lightbulb,
  ListChecks,
  LockKeyhole,
  LogOut,
  Menu,
  Mic,
  Network,
  Quote,
  RotateCcw,
  Sparkles,
  Square,
  Target,
  Timer,
  TrendingUp,
  Volume2,
  X,
  Zap,
} from 'lucide-react'
import './App.css'
import KnowledgeGraph from './KnowledgeGraph'
import {
  api,
  tokenStore,
  type CourseDetail,
  type CourseNode,
  type CourseSummary,
  type Evaluation,
  type KnowledgeStatus,
  type Report,
  type ReportItem,
  type SessionInfo,
  type SessionQuestion,
  type TrackId,
  type TrackInfo,
  type TrainingMode,
  type User,
} from './api'

type View = 'login' | 'track' | 'dashboard' | 'knowledge' | 'graph' | 'setup' | 'quiz' | 'report'

const modeMeta: Record<TrainingMode, { name: string; description: string; tag: string }> = {
  recite: { name: '逐字背诵', description: '适合定义、条文和需要精确记忆的内容。', tag: '严格核对' },
  recall: { name: '理解复述', description: '用自己的话讲清概念，检查是否真正理解。', tag: '语义判断' },
  spot: { name: '随机抽查', description: '从知识点中随机提问，快速发现记忆漏洞。', tag: '推荐' },
  follow: { name: '连续追问', description: '答完继续追问，验证理解深度。', tag: '深度训练' },
}

const statusMeta: Record<KnowledgeStatus, { label: string; className: string }> = {
  mastered: { label: '已掌握', className: 'status-mastered' },
  review: { label: '待巩固', className: 'status-review' },
  weak: { label: '薄弱点', className: 'status-weak' },
  new: { label: '未学习', className: 'status-new' },
}

const questionTypeTone: Record<string, string> = {
  理解复述: 'mint',
  逐字背诵: 'blue',
  对比分析: 'sand',
  场景应用: 'coral',
  原理解释: 'blue',
  因果分析: 'violet',
  概念辨析: 'mint',
}

function ScoreRing({ score, size = 120, stroke = 10 }: { score: number; size?: number; stroke?: number }) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const filled = (Math.max(0, Math.min(100, score)) / 100) * circumference

  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="score-ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} />
        <circle
          className="score-ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={`${filled} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="score-ring-label">
        <strong>{score}</strong>
        <span>分</span>
      </div>
    </div>
  )
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <div className="brand-mark" aria-hidden="true">
        <span>问</span>
        <i />
      </div>
      {!compact && (
        <div className="brand-copy">
          <strong>问源</strong>
          <span>WENYUAN</span>
        </div>
      )}
    </div>
  )
}

type SpeechRecognitionEventLike = { results: ArrayLike<{ 0: { transcript: string } }> }
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}

function App() {
  const [booting, setBooting] = useState(() => Boolean(tokenStore.get()))
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>('login')
  const [tracks, setTracks] = useState<TrackInfo[]>([])
  const [courses, setCourses] = useState<CourseSummary[]>([])
  const [detail, setDetail] = useState<CourseDetail | null>(null)

  const [selectedKPs, setSelectedKPs] = useState<string[]>([])
  const [mode, setMode] = useState<TrainingMode>('spot')
  const [difficulty, setDifficulty] = useState('中等')
  const [questionCount, setQuestionCount] = useState(4)
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [questions, setQuestions] = useState<SessionQuestion[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [answeredQuestion, setAnsweredQuestion] = useState<
    (SessionQuestion & { reference: string; followUp: string; followUpAnswer: string }) | null
  >(null)
  const [results, setResults] = useState<Record<string, { score: number; level: string }>>({})
  const [report, setReport] = useState<Report | null>(null)
  const [reportDetail, setReportDetail] = useState<ReportItem | null>(null)
  const [trackSwitchMode, setTrackSwitchMode] = useState(false)
  const [followUpAnswer, setFollowUpAnswer] = useState('')
  const [followUpSubmitted, setFollowUpSubmitted] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authForm, setAuthForm] = useState({ username: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [recognition, setRecognition] = useState<SpeechRecognitionLike | null>(null)

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 2600)
  }, [])

  const activeTrack = useMemo(
    () => tracks.find((track) => track.id === user?.track) ?? null,
    [tracks, user],
  )
  const currentQuestion = questions[currentIndex]
  const currentNode = detail?.nodes.find((node) => node.id === currentQuestion?.pointId) ?? null
  const nodeById = useMemo(() => new Map((detail?.nodes ?? []).map((node) => [node.id, node])), [detail])

  const loadDashboard = useCallback(async (trackId?: TrackId | null) => {
    const [trackResponse, courseResponse] = await Promise.all([api.tracks(), api.courses(trackId ?? undefined)])
    setTracks(trackResponse.tracks)
    setCourses(courseResponse.courses)
  }, [])

  useEffect(() => {
    const token = tokenStore.get()
    if (!token) return
    api
      .me()
      .then(async (response) => {
        setUser(response.user)
        const trackResponse = await api.tracks()
        setTracks(trackResponse.tracks)
        if (response.user.track) {
          await loadDashboard(response.user.track)
          setView('dashboard')
        } else {
          setView('track')
        }
      })
      .catch(() => {
        tokenStore.clear()
        setView('login')
      })
      .finally(() => setBooting(false))
  }, [loadDashboard])

  useEffect(() => {
    if (view !== 'quiz' || evaluation) return
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [view, evaluation])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [view, currentIndex])

  const submitAuth = async () => {
    const username = authForm.username.trim()
    if (!username || !authForm.password) {
      setAuthError('请填写用户名和密码')
      return
    }
    setBusy(true)
    setAuthError('')
    try {
      const response =
        authMode === 'register'
          ? await api.register(username, authForm.password)
          : await api.login(username, authForm.password)
      tokenStore.set(response.token)
      setUser(response.user)
      setAuthForm({ username: '', password: '' })
      const trackResponse = await api.tracks()
      setTracks(trackResponse.tracks)
      if (response.user.track) {
        await loadDashboard(response.user.track)
        setView('dashboard')
      } else {
        setView('track')
      }
    } catch (error) {
      setAuthError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const logout = () => {
    tokenStore.clear()
    setUser(null)
    setCourses([])
    setDetail(null)
    setReport(null)
    setSession(null)
    setView('login')
  }

  const chooseTrack = async (trackId: TrackId) => {
    setBusy(true)
    try {
      const response = await api.setTrack(trackId)
      setUser(response.user)
      await loadDashboard(trackId)
      setTrackSwitchMode(false)
      setView('dashboard')
    } catch (error) {
      showToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const openCourse = async (courseId: string, target: 'knowledge' | 'graph') => {
    if (!courseId) return
    setBusy(true)
    try {
      const response = await api.course(courseId)
      setDetail(response)
      setSelectedKPs(response.nodes.map((node) => node.id))
      setView(target)
    } catch (error) {
      showToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // 正版电子书：只有配了直达链接的课程才可跳转，没配就提示「无」
  const openEbook = (courseId: string, page?: number) => {
    const ebook =
      (detail?.course.id === courseId ? detail.course.ebook : undefined) ??
      courses.find((item) => item.id === courseId)?.ebook
    if (!ebook) {
      showToast('该课程暂无可查看的正版电子书')
      return
    }
    window.open(ebook.url, '_blank', 'noopener,noreferrer')
    showToast(page ? `已在新标签打开「${ebook.provider}」，请翻到第 ${page} 页` : `已在新标签打开「${ebook.provider}」正版电子书`)
  }
  const toggleKnowledgePoint = (id: string) => {
    setSelectedKPs((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  const goSetup = () => {
    if (!selectedKPs.length) {
      showToast('请至少选择一个知识点')
      return
    }
    setQuestionCount(Math.min(4, Math.max(1, selectedKPs.length)))
    setView('setup')
  }

  const availableQuestions = useMemo(
    () =>
      (detail?.nodes ?? [])
        .filter((node) => selectedKPs.includes(node.id))
        .reduce((sum, node) => sum + node.questionCount, 0),
    [detail, selectedKPs],
  )

  const startTraining = async () => {
    if (!detail) return
    if (!selectedKPs.length) {
      showToast('请至少选择一个知识点')
      return
    }
    setBusy(true)
    try {
      const response = await api.createSession({
        courseId: detail.course.id,
        mode,
        difficulty,
        pointIds: selectedKPs,
        count: questionCount,
      })
      setSession(response.session)
      setQuestions(response.questions)
      setCurrentIndex(0)
      setAnswer('')
      setEvaluation(null)
      setAnsweredQuestion(null)
      setResults({})
      setFollowUpAnswer('')
      setFollowUpSubmitted(false)
      setShowHint(false)
      setElapsedSeconds(0)
      setReport(null)
      setView('quiz')
    } catch (error) {
      showToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const submitAnswer = async () => {
    if (!session || !currentQuestion || evaluation) return
    if (answer.trim().length < 3) {
      showToast('先写下你的回答，再提交批改')
      return
    }
    setBusy(true)
    try {
      const response = await api.submitAnswer(session.id, currentQuestion.id, answer)
      setEvaluation(response.evaluation)
      setAnsweredQuestion(response.question)
      setResults((current) => ({
        ...current,
        [currentQuestion.id]: { score: response.evaluation.score, level: response.evaluation.level },
      }))
    } catch (error) {
      showToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const finishSession = async () => {
    if (!session) return
    setBusy(true)
    try {
      const response = await api.finishSession(session.id, elapsedSeconds)
      setReport(response.report)
      setView('report')
    } catch (error) {
      showToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const nextQuestion = async () => {
    if (currentIndex >= questions.length - 1) {
      await finishSession()
      return
    }
    setCurrentIndex((index) => index + 1)
    setAnswer('')
    setEvaluation(null)
    setAnsweredQuestion(null)
    setFollowUpAnswer('')
    setFollowUpSubmitted(false)
    setShowHint(false)
  }

  const retryCurrentAnswer = () => {
    setEvaluation(null)
    setAnsweredQuestion(null)
    setFollowUpAnswer('')
    setFollowUpSubmitted(false)
  }

  const resetTraining = () => {
    setEvaluation(null)
    setAnsweredQuestion(null)
    setAnswer('')
    setCurrentIndex(0)
    setElapsedSeconds(0)
    setResults({})
    setView('setup')
  }

  const startVoiceInput = () => {
    if (isRecording) {
      recognition?.stop()
      setIsRecording(false)
      return
    }
    const speechWindow = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike
      webkitSpeechRecognition?: new () => SpeechRecognitionLike
    }
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
    if (!Recognition) {
      showToast('当前浏览器不支持语音识别，可直接输入文字')
      return
    }
    const instance = new Recognition()
    instance.lang = 'zh-CN'
    instance.continuous = true
    instance.interimResults = true
    instance.onresult = (event) => {
      let transcript = ''
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += event.results[index][0].transcript
      }
      setAnswer((current) => `${current ? `${current} ` : ''}${transcript}`)
    }
    instance.onend = () => setIsRecording(false)
    instance.onerror = () => {
      setIsRecording(false)
      showToast('语音识别中断，请检查麦克风权限')
    }
    setRecognition(instance)
    instance.start()
    setIsRecording(true)
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, '0')
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`
  }

  const navigate = (nextView: View) => {
    setMobileNavOpen(false)
    if (nextView === 'report' && !report) {
      showToast('完成一次抽查后即可查看训练报告')
      return
    }
    setView(nextView)
  }

  const renderSidebar = () => (
    <>
      <div className={`sidebar-backdrop ${mobileNavOpen ? 'visible' : ''}`} onClick={() => setMobileNavOpen(false)} />
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <BrandMark />
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="关闭菜单">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="主导航">
          <span className="nav-caption">学习空间</span>
          {([
            { id: 'dashboard' as View, label: '我的课程', icon: Home },
            { id: 'report' as View, label: '训练报告', icon: BarChart3 },
          ]).map((item) => {
            const Icon = item.icon
            const active =
              item.id === 'dashboard'
                ? ['dashboard', 'knowledge', 'graph', 'setup'].includes(view)
                : view === item.id
            return (
              <button key={item.id} className={`nav-item ${active ? 'active' : ''}`} onClick={() => navigate(item.id)}>
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.id === 'report' && report && <span className="nav-badge">{report.answeredCount}</span>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="focus-mini-card">
            <div className="focus-mini-icon"><Flame size={18} /></div>
            <div>
              <strong>{activeTrack ? activeTrack.name : '未选择方向'}</strong>
              <span>{courses.length} 门课程可用</span>
            </div>
          </div>
          <div className="user-card">
            <div className="avatar">{user?.username.slice(0, 1) ?? '?'}</div>
            <div className="user-copy">
              <strong>{user?.username ?? '未登录'}</strong>
              <span>{activeTrack ? `${activeTrack.stage} · ${activeTrack.name}` : '请先选择方向'}</span>
            </div>
            <button className="icon-button" onClick={logout} aria-label="退出登录" title="退出登录">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )

  const renderTopbar = (title: string, subtitle: string) => (
    <header className="page-topbar">
      <div className="topbar-title">
        <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="打开菜单">
          <Menu size={20} />
        </button>
        <div>
          <span className="eyebrow">{subtitle}</span>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="topbar-actions">
        <span className="track-chip"><GraduationCap size={15} /> {activeTrack?.name ?? '未选方向'}</span>
        {view !== 'track' && (
          <button className="topbar-primary" onClick={() => { setTrackSwitchMode(true); setView('track') }}>
            <RotateCcw size={16} />
            切换方向
          </button>
        )}
      </div>
    </header>
  )

  const renderLogin = () => (
    <div className="auth-page">
      <div className="auth-visual">
        <BrandMark />
        <h1>把一本书，<br />变成可以抽查的课程。</h1>
        <p>高中、大学、考研三个方向的政治内容：闭卷抽查、要素批改、原文溯源，登录后按你的目标投送。</p>
        <ul className="auth-points">
          <li><CheckCircle2 size={16} /> 14 门课程、84 个知识点、140 道题</li>
          <li><CheckCircle2 size={16} /> 关键要素批改与遗漏检测</li>
          <li><CheckCircle2 size={16} /> 训练记录保存到你的账号</li>
        </ul>
      </div>

      <div className="auth-card">
        <div className="auth-tabs">
          <button className={authMode === 'login' ? 'active' : ''} onClick={() => { setAuthMode('login'); setAuthError('') }}>登录</button>
          <button className={authMode === 'register' ? 'active' : ''} onClick={() => { setAuthMode('register'); setAuthError('') }}>注册</button>
        </div>
        <h2>{authMode === 'login' ? '登录你的账号' : '创建新账号'}</h2>
        <p className="auth-hint">{authMode === 'login' ? '登录后继续上次的学习进度。' : '注册后需要先选择学习方向，之后可随时切换。'}</p>

        <form className="auth-form" onSubmit={(event) => { event.preventDefault(); void submitAuth() }}>
          <label>
            <span>用户名</span>
            <input
              value={authForm.username}
              onChange={(event) => setAuthForm((form) => ({ ...form, username: event.target.value }))}
              placeholder="2–20 个字符"
              autoComplete="username"
              autoFocus
            />
          </label>
          <label>
            <span>密码</span>
            <input
              type="password"
              value={authForm.password}
              onChange={(event) => setAuthForm((form) => ({ ...form, password: event.target.value }))}
              placeholder="至少 6 位"
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>
          {authError && <div className="auth-error"><AlertCircle size={15} /> {authError}</div>}
          <button className="primary-button full" type="submit" disabled={busy}>
            {busy ? '处理中…' : authMode === 'login' ? '登录' : '注册并继续'} <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </div>
  )

  const renderTrack = () => (
    <div className="page track-page">
      {renderTopbar(trackSwitchMode ? '切换学习方向' : '选择学习方向', '第一次使用 · 选择你要备考的方向')}
      <div className="page-intro narrow">
        <p>选好方向后，课程中心只会显示这个方向的教材。之后可以在右上角「切换方向」里随时更改。</p>
      </div>
      <div className="track-grid">
        {tracks.map((track) => (
          <button
            key={track.id}
            className={`track-card ${user?.track === track.id ? 'current' : ''}`}
            onClick={() => void chooseTrack(track.id)}
            disabled={busy}
          >
            <span className="track-badge">{track.stage}</span>
            <h3>{track.name}</h3>
            <p>{track.description}</p>
            <span className="track-count">{track.courseCount} 门课程</span>
            <span className="track-enter">进入该方向 <ArrowRight size={15} /></span>
          </button>
        ))}
      </div>
      {trackSwitchMode && (
        <button className="back-link" onClick={() => { setTrackSwitchMode(false); setView(user?.track ? 'dashboard' : 'track') }}>
          <ArrowLeft size={15} /> 返回课程中心
        </button>
      )}
    </div>
  )

  const renderDashboard = () => {
    const totalPoints = courses.reduce((sum, course) => sum + course.pointCount, 0)
    const totalQuestions = courses.reduce((sum, course) => sum + course.questionCount, 0)
    return (
      <div className="page course-home-page">
        {renderTopbar('课程中心', `${activeTrack?.name ?? ''} · 我的学习空间`)}

        <section className="course-welcome">
          <div className="course-welcome-copy">
            <span className="course-welcome-kicker"><Sparkles size={15} /> {activeTrack?.name ?? '政治'} · 主动回忆</span>
            <h2>把一本书，<br />变成可以抽查的课程。</h2>
            <p>每门课程都包含知识点、知识图谱和闭卷抽查。选择课程，开始今天的学习。</p>
            <div className="course-welcome-actions">
              <button className="primary-button light" onClick={() => void openCourse(courses[0]?.id ?? '', 'knowledge')} disabled={!courses.length}>
                <BookOpen size={17} /> 从第一门课开始
              </button>
              <button className="text-button light-text" onClick={() => navigate('report')}>查看训练报告 <ArrowRight size={15} /></button>
            </div>
          </div>
          <div className="course-welcome-visual" aria-hidden="true">
            <div className="course-shelf-card shelf-one"><BookOpen size={20} /><span>{activeTrack?.name ?? '政治'}</span><b>{totalPoints} 个知识点</b></div>
            <div className="course-shelf-card shelf-two"><Network size={20} /><span>知识图谱</span><b>{courses.length} 门课程</b></div>
            <div className="course-shelf-card shelf-three"><Zap size={20} /><span>AI 抽查</span><b>{totalQuestions} 道题</b></div>
            <div className="course-orbit" />
          </div>
        </section>

        <div className="course-section-heading">
          <div><span className="section-kicker">COURSE LIBRARY</span><h2>我的课程</h2></div>
          <span className="course-count">{courses.length} 门课程</span>
        </div>

        <section className="course-grid">
          {courses.map((course) => (

            <article key={course.id} className="course-card politics-course-card">
              <div className="course-card-head">
                <div className="course-cover politics-cover">{course.cover}</div>
                <div className="course-title-block"><span>{course.subtitle}</span><h3>{course.title}</h3></div>
                <span className="course-ready">已就绪</span>
              </div>
              <p className="course-description">{course.description}</p>
              <div className="course-metrics">
                <div><strong>{course.pointCount}</strong><span>可抽查知识点</span></div>
                <div><strong>{course.questionCount}</strong><span>抽查题</span></div>
                <div><strong>{course.chapterCount}</strong><span>章节</span></div>
              </div>
              <div className="course-actions">
                <button onClick={() => void openCourse(course.id, 'knowledge')} disabled={busy}><BookOpen size={15} /> 知识点</button>
                {course.ebook ? (
                  <button onClick={() => openEbook(course.id)}><BookText size={15} /> 电子书</button>
                ) : (
                  <button disabled title="该课程暂无可查看的正版电子书"><BookText size={15} /> 无电子书</button>
                )}

                <button onClick={() => void openCourse(course.id, 'graph')} disabled={busy}><Network size={15} /> 知识图谱</button>
                <button className="course-action-primary" onClick={() => void openCourse(course.id, 'knowledge')} disabled={busy}><Zap size={15} /> 抽查</button>
              </div>
            </article>
          ))}

        </section>

        <section className="course-home-footer">
          <div className="course-footer-stat"><Flame size={19} /><div><strong>{activeTrack?.stage ?? '—'} · {activeTrack?.name ?? '未选方向'}</strong><span>可在右上角切换方向</span></div></div>
          <div className="course-footer-stat"><Target size={19} /><div><strong>{totalPoints} 个可抽查知识点</strong><span>覆盖 {courses.length} 门教材</span></div></div>
          <div className="course-footer-stat"><Clock3 size={19} /><div><strong>{totalQuestions} 道题</strong><span>每题都有要素评分标准</span></div></div>
        </section>
      </div>
    )
  }

  const renderKnowledge = () => {
    if (!detail) return null
    const weakNodes = detail.nodes.filter((node) => node.status === 'weak' || node.status === 'review')
    return (
      <div className="page knowledge-page">
        {renderTopbar('知识点预览', `${activeTrack?.name ?? ''} / ${detail.course.title}`)}
        <div className="process-steps">
          {['选择课程', '确认知识点', '设置训练'].map((step, index) => (
            <div key={step} className={`process-step ${index === 0 ? 'done' : index === 1 ? 'active' : ''}`}>
              <span>{index === 0 ? <Check size={13} /> : index + 1}</span><p>{step}</p>{index < 2 && <i />}
            </div>
          ))}
        </div>

        <div className="knowledge-layout">
          <section className="knowledge-main">
            <div className="knowledge-heading">
              <div>
                <span className="section-kicker">课程内容已就绪</span>
                <h2>共 {detail.nodes.length} 个可抽查知识点</h2>
                <p>选择要加入本次训练的内容，也可以随时查看知识图谱。</p>
              </div>
              <div className="selection-actions">
                <button className="text-button" onClick={() => setSelectedKPs(detail.nodes.map((node) => node.id))}>全选</button>
                <button className="text-button" onClick={() => setSelectedKPs([])}>清空</button>
              </div>
            </div>

            <div className="knowledge-grid">
              {detail.nodes.map((node, index) => {
                const selected = selectedKPs.includes(node.id)
                const status = statusMeta[node.status]
                return (
                  <button key={node.id} className={`knowledge-card ${selected ? 'selected' : ''}`} onClick={() => toggleKnowledgePoint(node.id)}>
                    <span className="knowledge-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="knowledge-checkbox">{selected && <Check size={14} />}</span>
                    <div className="knowledge-card-title"><h3>{node.name}</h3><span className={`status-pill ${status.className}`}>{status.label}</span></div>
                    <p>{node.summary}</p>
                    <div className="knowledge-card-footer"><span><FileText size={14} /> 第 {node.page} 页</span><span>{node.questionCount} 道题</span></div>
                  </button>
                )
              })}
            </div>
          </section>

          <aside className="knowledge-aside">
            <div className="panel document-summary-card">
              <div className="summary-document-icon"><FileText size={23} /></div>
              <div className="document-summary-title"><span>当前课程</span><strong>{detail.course.title}</strong><p>{detail.course.subtitle} · {detail.chapters.length} 章 {detail.chapters.reduce((sum, chapter) => sum + chapter.units.length, 0)} 单元</p></div>
              <div className="summary-stats">
                <div><strong>{detail.nodes.length}</strong><span>知识点</span></div>
                <div><strong>{detail.nodes.reduce((sum, node) => sum + node.questionCount, 0)}</strong><span>题目</span></div>
                <div><strong>{selectedKPs.length}</strong><span>已选</span></div>
              </div>
            </div>

            <div className="panel tip-card">
              <div className="tip-icon"><Lightbulb size={19} /></div>
              <h3>复习建议</h3>
              <p>{weakNodes.length ? `「${weakNodes.map((node) => node.name).join('」「')}」需要优先巩固，建议加入本次抽查。` : '当前知识点掌握情况较好，可以提高抽查难度。'}</p>
              <button className="text-button" onClick={() => setSelectedKPs(weakNodes.map((node) => node.id))}>选择薄弱点 <ArrowRight size={14} /></button>
            </div>

            <div className="aside-cta">
              <div><span>已选择</span><strong>{selectedKPs.length} 个知识点</strong></div>
              <button className="primary-button full" onClick={goSetup}>下一步：设置训练 <ArrowRight size={16} /></button>
              {detail.course.ebook ? (
                <button className="aside-graph-link" onClick={() => openEbook(detail.course.id)}><BookText size={15} /> 打开正版电子书 <ArrowRight size={14} /></button>
              ) : (
                <button className="aside-graph-link" disabled title="该课程暂无可查看的正版电子书"><BookText size={15} /> 无正版电子书</button>
              )}

              <button className="aside-graph-link" onClick={() => setView('graph')}><Network size={15} /> 查看知识图谱 <ArrowRight size={14} /></button>
            </div>
          </aside>
        </div>
      </div>
    )
  }

  const renderSetup = () => {
    if (!detail) return null
    return (
      <div className="page setup-page">
        {renderTopbar('设置本次训练', `抽查设置 · ${detail.course.title}`)}
        <div className="process-steps">
          {['选择课程', '确认知识点', '设置训练'].map((step, index) => (
            <div key={step} className={`process-step ${index < 2 ? 'done' : 'active'}`}>
              <span>{index < 2 ? <Check size={13} /> : index + 1}</span><p>{step}</p>{index < 2 && <i />}
            </div>
          ))}
        </div>

        <div className="setup-layout">
          <section className="setup-main">
            <div className="setup-block">
              <div className="setup-block-heading"><span className="step-number">01</span><div><h2>选择训练模式</h2><p>不同模式会改变提问方式和反馈重点。</p></div></div>
              <div className="mode-grid">
                {(Object.keys(modeMeta) as TrainingMode[]).map((modeId) => {
                  const meta = modeMeta[modeId]
                  const icons = { recite: Volume2, recall: Brain, spot: Zap, follow: TrendingUp }
                  const ModeIcon = icons[modeId]
                  return (
                    <button key={modeId} className={`mode-card ${mode === modeId ? 'active' : ''}`} onClick={() => setMode(modeId)}>
                      <div className="mode-card-top"><span className="mode-icon"><ModeIcon size={20} /></span>{mode === modeId && <span className="mode-check"><Check size={13} /></span>}</div>
                      <h3>{meta.name}</h3><p>{meta.description}</p><span className="mode-tag">{meta.tag}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="setup-block">
              <div className="setup-block-heading"><span className="step-number">02</span><div><h2>题量与难度</h2><p>建议每次控制在 5～10 分钟，保持主动回忆强度。</p></div></div>
              <div className="settings-row">
                <div className="setting-group"><label>本次抽查题量</label><div className="segmented-control">{ [4, 6, 8, 10].map((count) => <button key={count} className={questionCount === count ? 'active' : ''} onClick={() => setQuestionCount(count)}>{count} 题</button>) }</div></div>
                <div className="setting-group"><label>题目难度</label><div className="segmented-control">{ ['基础', '中等', '挑战'].map((item) => <button key={item} className={difficulty === item ? 'active' : ''} onClick={() => setDifficulty(item)}>{item}</button>) }</div></div>
              </div>
              <div className="option-row"><div><div className="option-icon"><LockKeyhole size={17} /></div><div><strong>提交前隐藏原文</strong><span>避免边看答案边作答，确保是主动回忆。</span></div></div><span className="always-on">已开启</span></div>
              <div className="option-row"><div><div className="option-icon"><HelpCircle size={17} /></div><div><strong>答错后继续追问</strong><span>针对遗漏内容追加一个问题，检查真实理解。</span></div></div><span className="always-on">已开启</span></div>
            </div>
          </section>

          <aside className="setup-aside">
            <div className="panel session-plan-card">
              <span className="section-kicker">本次训练</span>
              <h3>{modeMeta[mode].name}</h3>
              <div className="plan-document"><FileText size={18} /><div><strong>{detail.course.title}</strong><span>{detail.course.subtitle}</span></div></div>
              <div className="plan-list">
                <div><span><ListChecks size={16} /> 抽查范围</span><strong>{selectedKPs.length} 个知识点</strong></div>
                <div><span><HelpCircle size={16} /> 题目数量</span><strong>{Math.min(questionCount, availableQuestions)} 题</strong></div>
                <div><span><Timer size={16} /> 预计用时</span><strong>约 {Math.max(3, Math.min(questionCount, availableQuestions))} 分钟</strong></div>
                <div><span><Target size={16} /> 难度</span><strong>{difficulty}</strong></div>
              </div>
              <div className="plan-note"><Sparkles size={16} /><p>提交后由后端按关键要素批改，并把本次得分写入你的训练记录。</p></div>
              <button className="primary-button full large" onClick={() => void startTraining()} disabled={busy}>开始抽查 <ArrowRight size={17} /></button>
              <button className="back-link" onClick={() => setView('knowledge')}><ArrowLeft size={15} /> 返回知识点选择</button>
            </div>
          </aside>
        </div>
      </div>
    )
  }

  const renderQuiz = () => {
    if (!currentQuestion || !currentNode) return null
    const progress = ((currentIndex + (evaluation ? 1 : 0)) / questions.length) * 100
    const tone = questionTypeTone[currentQuestion.type] || 'mint'
    const reference = answeredQuestion?.reference ?? ''
    return (
      <div className="quiz-page">
        <header className="quiz-header">
          <button className="quiz-brand-button" onClick={() => showToast('本次训练尚未完成')}><BrandMark compact /></button>
          <div className="quiz-progress-area">
            <div className="quiz-progress-copy"><span>第 {currentIndex + 1} / {questions.length} 题</span><strong>{Math.round(progress)}%</strong></div>
            <div className="quiz-progress-bar"><span style={{ width: `${progress}%` }} /></div>
          </div>
          <div className="quiz-header-actions">
            <span className="quiz-timer"><Timer size={16} /> {formatTime(elapsedSeconds)}</span>
            <button className="icon-button" onClick={() => setView('setup')} aria-label="退出训练"><X size={19} /></button>
          </div>
        </header>

        <main className="quiz-main">
          <section className={`question-panel ${evaluation ? 'has-feedback' : ''}`}>
            {!evaluation ? (
              <>
                <div className="question-meta-row">
                  <span className={`type-badge ${tone}`}>{currentQuestion.type}</span>
                  <span className="point-badge"><Layers3 size={14} /> {currentNode.name}</span>
                  <span className="source-page"><FileText size={14} /> 原文第 {currentQuestion.page} 页</span>
                </div>
                <h1>{currentQuestion.prompt}</h1>
                <p className="question-instruction">这是一次闭卷抽查。先尝试完整回忆，提交后才会显示原文与诊断。</p>

                <div className="answer-box">
                  <div className="answer-box-header">
                    <label htmlFor="answer">你的回答</label>
                    <div className="answer-tools">
                      <button className={isRecording ? 'recording' : ''} onClick={startVoiceInput}>
                        {isRecording ? <Square size={13} fill="currentColor" /> : <Mic size={15} />}{isRecording ? '停止录音' : '语音作答'}
                      </button>
                      <button onClick={() => setAnswer(currentQuestion.modelAnswer)}>填入示例回答</button>
                    </div>
                  </div>
                  <textarea
                    id="answer"
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder="试着不看原文，用自己的话完整回答……"
                    onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') void submitAnswer() }}
                  />
                  <div className="answer-box-footer"><span>{answer.length} 字</span><span>Ctrl + Enter 提交</span></div>
                </div>

                <div className="question-actions">
                  <button className="hint-button" onClick={() => setShowHint((value) => !value)}><Lightbulb size={16} /> {showHint ? '隐藏提示' : '查看提示'}</button>
                  <button className="primary-button" onClick={() => void submitAnswer()} disabled={busy}>提交回答 <ArrowRight size={16} /></button>
                </div>
                {showHint && <div className="hint-panel"><Lightbulb size={17} /><p>{currentQuestion.hint}</p></div>}
              </>
            ) : (
              <div className="feedback-view">
                <div className="feedback-top">
                  <div className="feedback-score-block">
                    <ScoreRing score={evaluation.score} size={116} stroke={9} />
                    <div>
                      <span className={`feedback-level ${evaluation.score >= 80 ? 'good' : evaluation.score >= 50 ? 'mid' : 'low'}`}>{evaluation.level}</span>
                      <h2>回答诊断</h2>
                      <p>{evaluation.feedback}</p>
                    </div>
                  </div>
                  <span className="evaluated-badge"><Sparkles size={14} /> 已按要素比对原文</span>
                </div>

                <div className="diagnosis-grid">
                  <div className="diagnosis-card positive"><div className="diagnosis-title"><CheckCircle2 size={17} /> 已覆盖</div><div className="diagnosis-tags">{evaluation.matched.length ? evaluation.matched.map((item) => <span key={item}>{item}</span>) : <em>暂未命中关键要素</em>}</div></div>
                  <div className="diagnosis-card missing"><div className="diagnosis-title"><AlertCircle size={17} /> 还需要补充</div><div className="diagnosis-tags">{evaluation.missing.length ? evaluation.missing.map((item) => <span key={item}>{item}</span>) : <em>关键点已完整覆盖</em>}</div></div>
                </div>

                {evaluation.caution && <div className="caution-panel"><AlertCircle size={18} /><div><strong>注意这里容易混淆</strong><p>{evaluation.caution}</p></div></div>}

                <div className="source-card">
                  <div className="source-card-heading"><div><Quote size={17} /><span>原文依据</span></div><span>第 {currentQuestion.page} 页</span></div>
                  <p>{reference}</p>
                  {detail?.course.ebook ? (
                    <button className="source-link" onClick={() => detail && openEbook(detail.course.id, currentQuestion.page)}>查看正版教材第 {currentQuestion.page} 页 <ArrowRight size={14} /></button>
                  ) : (
                    <span className="ebook-none">该课程暂无可查看的正版电子书</span>
                  )}

                </div>

                {answeredQuestion && (
                  <div className="follow-up-card">
                    <div className="follow-up-heading"><span className="follow-up-icon"><TrendingUp size={18} /></span><div><span>继续追问</span><h3>{answeredQuestion.followUp}</h3></div></div>
                    {!followUpSubmitted ? (
                      <>
                        <textarea value={followUpAnswer} onChange={(event) => setFollowUpAnswer(event.target.value)} placeholder="再想一步，写下你的理解……" />
                        <div className="follow-up-actions">
                          <button className="text-button" onClick={() => setFollowUpAnswer(answeredQuestion.followUpAnswer)}>填入示例回答</button>
                          <button className="secondary-button" onClick={() => followUpAnswer.trim() && setFollowUpSubmitted(true)}>提交追问 <ArrowRight size={15} /></button>
                        </div>
                      </>
                    ) : (
                      <div className="follow-up-result"><CheckCircle2 size={18} /><div><strong>追问参考</strong><p>{answeredQuestion.followUpAnswer}</p></div></div>
                    )}
                  </div>
                )}

                <div className="feedback-actions">
                  <button className="text-button" onClick={retryCurrentAnswer}><RotateCcw size={15} /> 重新作答</button>
                  <button className="primary-button" onClick={() => void nextQuestion()} disabled={busy}>
                    {currentIndex >= questions.length - 1 ? '查看训练报告' : '下一题'} <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </section>

          <aside className="quiz-aside">
            <div className="quiz-plan-panel">
              <div className="quiz-plan-heading"><span>本次抽查</span><strong>{questions.length} 题</strong></div>
              <div className="quiz-plan-list">
                {questions.map((question, index) => {
                  const point = nodeById.get(question.pointId)
                  const result = results[question.id]
                  const state = index === currentIndex ? 'current' : result ? 'done' : 'future'
                  return (
                    <div key={question.id} className={`quiz-plan-item ${state}`}>
                      <span className="quiz-plan-index">{result ? <Check size={13} /> : index + 1}</span>
                      <div><strong>{point?.name}</strong><span>{question.type}</span></div>
                      {result && <em>{result.score}</em>}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="hidden-source-panel">
              <div className="hidden-source-icon"><LockKeyhole size={19} /></div>
              <div><strong>{evaluation ? '原文已解锁' : '原文已隐藏'}</strong><p>{evaluation ? `已定位到第 ${currentQuestion.page} 页` : '提交回答后可查看对应段落，确保先主动回忆。'}</p></div>
            </div>

            <div className="quiz-tip-panel"><Lightbulb size={17} /><p><strong>答题建议</strong>先搭结构，再补细节。不要追求一字不差，先保证条件、过程和结论完整。</p></div>
          </aside>
        </main>
      </div>
    )
  }

  const renderGraph = () => {
    if (!detail) return null
    return (
      <div className="page graph-page">
        {renderTopbar('知识图谱', `${activeTrack?.name ?? ''} · 课程知识结构`)}
        <KnowledgeGraph
          key={detail.course.id}
          course={detail.course}
          chapters={detail.chapters}
          nodes={detail.nodes}
          edges={detail.edges}
          onQuizNode={(nodeId) => {
            setSelectedKPs((current) => (current.includes(nodeId) ? current : [...current, nodeId]))
            showToast('已将知识点加入本次抽查范围')
          }}
          onOpenSource={(page) => openEbook(detail.course.id, page)}
          sourceAvailable={Boolean(detail.course.ebook)}
          onToast={showToast}
        />
        <button className="back-link" onClick={() => setView('knowledge')}><ArrowLeft size={15} /> 返回知识点预览</button>
      </div>
    )
  }

  const renderReport = () => {
    if (!report) return null
    const answered = report.items.filter((item) => item.score !== null)
    return (
      <div className="page report-page">
        {renderTopbar('训练报告', `${report.session.courseTitle} · ${modeMeta[report.session.mode].name}`)}
        <section className="report-hero">
          <div className="report-hero-copy">
            <span className="report-kicker"><Award size={16} /> 本次抽查完成</span>
            <h2>{report.average >= 80 ? '这轮记得很扎实。' : report.average >= 60 ? '大框架有了，细节还要再补。' : '有几个知识点需要回到原文。'}</h2>
            <p>你完成了 {report.answeredCount} 道题，覆盖 {report.coveredPointCount} 个知识点，记录已保存到账号。</p>
            <div className="report-actions">
              <button className="primary-button" onClick={resetTraining}><RotateCcw size={16} /> 再抽查一次</button>
              <button className="secondary-button" onClick={() => navigate('dashboard')}>回到概览</button>
            </div>
          </div>
          <div className="report-score-wrap"><ScoreRing score={report.average} size={164} stroke={12} /><span>本次理解度</span></div>
        </section>

        <section className="report-stat-grid">
          <article><div className="report-stat-icon mint"><CheckCircle2 size={19} /></div><span>掌握扎实</span><strong>{report.masteredCount} <small>题</small></strong></article>
          <article><div className="report-stat-icon coral"><AlertCircle size={19} /></div><span>需要复习</span><strong>{report.reviewCount} <small>题</small></strong></article>
          <article><div className="report-stat-icon sand"><Clock3 size={19} /></div><span>本次用时</span><strong>{formatTime(report.session.elapsedSeconds)}</strong></article>
          <article><div className="report-stat-icon blue"><FileText size={19} /></div><span>已作答</span><strong>{report.answeredCount} <small>题</small></strong></article>
        </section>

        <div className="report-layout">
          <section className="panel report-knowledge-panel">
            <div className="panel-heading"><div><span className="section-kicker">知识点诊断</span><h3>这次真正掌握了吗？</h3></div><span className="count-chip">{answered.length} 个知识点</span></div>
            <div className="report-knowledge-list">
              {answered.map((item) => (
                <div key={item.questionId} className="report-knowledge-item">
                  <span className={`report-status-dot ${(item.score ?? 0) >= 80 ? 'good' : (item.score ?? 0) >= 60 ? 'mid' : 'low'}`} />
                  <div className="report-knowledge-main"><strong>{item.pointName}</strong><span>{item.level}</span></div>
                  <div className="report-score-bar"><i><b style={{ width: `${item.score}%` }} /></i><em>{item.score}</em></div>
                  <button
                    className="icon-button-small"
                    onClick={() => setReportDetail(item)}
                    aria-label={`查看${item.pointName}的作答与参考答案`}
                    title="查看作答与参考答案"
                  ><ArrowRight size={16} /></button>
                </div>
              ))}
            </div>
          </section>

          <aside className="report-side">
            <div className="panel next-review-panel">
              <div className="next-review-heading"><div className="next-review-icon"><CalendarDays size={20} /></div><div><span>下一轮复习</span><strong>建议明天晚上</strong></div></div>
              <div className="review-timeline">
                <div className="active"><span>1</span><div><strong>今天 · 巩固错题</strong><p>重新阅读原文，并复述一次。</p></div></div>
                <div><span>2</span><div><strong>明天 · 随机抽查</strong><p>优先抽取得分低于 60 的知识点。</p></div></div>
                <div><span>3</span><div><strong>3 天后 · 混合测试</strong><p>与已掌握知识点混合出题。</p></div></div>
              </div>
            </div>
            <div className="panel weak-summary-panel">
              <div className="weak-summary-heading"><Flame size={18} /><span>最需要再练</span></div>
              {report.weakItems.length ? report.weakItems.map((item) => (
                <div key={item.questionId} className="weak-summary-item"><div><strong>{item.pointName}</strong><span>{item.pointSummary}</span></div><em>{item.score}</em></div>
              )) : <p className="all-good-copy">这轮没有低于 60 分的知识点。下一轮会提高题目难度。</p>}
              <button
                className="secondary-button full"
                onClick={() => {
                  const ids = report.weakItems.length
                    ? report.weakItems.map((item) => item.pointId)
                    : (detail?.nodes ?? []).map((node: CourseNode) => node.id)
                  setSelectedKPs(ids)
                  setView('setup')
                }}
              >针对薄弱点再练 <ArrowRight size={15} /></button>
            </div>
          </aside>
        </div>

        <section className="report-note"><Sparkles size={17} /><p><strong>评分依据：</strong>分数来自关键要素覆盖度、答案完整性与概念混淆检测，由后端计算并存入训练记录。</p></section>
      </div>
    )
  }

  const renderCurrentView = () => {
    switch (view) {
      case 'login': return renderLogin()
      case 'track': return renderTrack()
      case 'dashboard': return renderDashboard()
      case 'knowledge': return renderKnowledge()
      case 'graph': return renderGraph()
      case 'setup': return renderSetup()
      case 'quiz': return renderQuiz()
      case 'report': return renderReport()
    }
  }
  if (booting) {
    return <div className="boot-screen"><BrandMark /><p>正在连接后端…</p></div>
  }

  const isBare = view === 'login' || view === 'quiz'

  return (
    <div className={`app-shell ${isBare ? 'focus-mode' : ''}`}>
      {!isBare && renderSidebar()}
      <main className={view === 'quiz' ? 'quiz-shell-main' : 'main-content'}>{renderCurrentView()}</main>
      {reportDetail && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setReportDetail(null)}>
          <section
            className="report-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-detail-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="section-kicker">{reportDetail.questionType} · {reportDetail.score ?? 0} 分 · {reportDetail.level}</span>
                <h2 id="report-detail-title">{reportDetail.pointName}</h2>
              </div>
              <button className="icon-button" onClick={() => setReportDetail(null)} aria-label="关闭"><X size={18} /></button>
            </div>

            <div className="report-detail-body">
              <div className="report-detail-block">
                <span className="report-detail-label">题目</span>
                <p className="report-detail-prompt">{reportDetail.prompt}</p>
              </div>

              <div className="report-detail-grid">
                <div className="report-detail-block">
                  <span className="report-detail-label">你的回答</span>
                  <p className="report-detail-answer">{reportDetail.answer || '（未作答）'}</p>
                </div>
                <div className="report-detail-block">
                  <span className="report-detail-label">参考答案</span>
                  <p className="report-detail-model">{reportDetail.modelAnswer || '（暂无参考答案）'}</p>
                </div>
              </div>

              <div className="report-detail-tags">
                <div>
                  <span>已覆盖</span>
                  {reportDetail.matched.length ? reportDetail.matched.map((label) => <em key={label}>{label}</em>) : <em>—</em>}
                </div>
                <div>
                  <span>遗漏</span>
                  {reportDetail.missing.length ? reportDetail.missing.map((label) => <em key={label}>{label}</em>) : <em>—</em>}
                </div>
              </div>

              {reportDetail.feedback && <p className="report-detail-feedback">{reportDetail.feedback}</p>}

              <div className="report-detail-block">
                <span className="report-detail-label">原文依据{reportDetail.page ? ` · 第 ${reportDetail.page} 页` : ''}</span>
                <p className="report-detail-source">{reportDetail.reference || '（暂无原文）'}</p>
              </div>

              {reportDetail.followUp && (
                <div className="report-detail-block">
                  <span className="report-detail-label">追问与参考解释</span>
                  <p className="report-detail-prompt">{reportDetail.followUp}</p>
                  <p className="report-detail-source">{reportDetail.followUpAnswer}</p>
                </div>
              )}
            </div>

            <div className="report-detail-footer">
              <button className="secondary-button" onClick={() => setReportDetail(null)}>关闭</button>
              <button
                className="primary-button"
                onClick={() => {
                  setSelectedKPs([reportDetail.pointId])
                  setQuestionCount(4)
                  setReportDetail(null)
                  setView('setup')
                }}
              >
                用这个知识点再练 <ArrowRight size={16} />
              </button>
            </div>
          </section>
        </div>
      )}
      {toast && <div className="toast"><CheckCircle2 size={17} /> {toast}</div>}
    </div>
  )
}

export default App
