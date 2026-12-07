from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
marker = "  const toggleKnowledgePoint = (id: string) => {\n    setSelectedKPs((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))\n  }\n"
addition = marker + """
  const openCourseKnowledge = (courseId: CourseId) => {
    const points = courseId === 'politics' ? politicsKnowledgePoints : knowledgePoints
    setActiveCourseId(courseId)
    setSelectedKPs(points.map((point) => point.id))
    setUploadedName(courseId === 'politics' ? '高中政治 · 必修1《中国特色社会主义》' : '计算机网络 · TCP 拥塞控制')
    setView('knowledge')
  }

  const openCourseGraph = (courseId: CourseId) => {
    setActiveCourseId(courseId)
    setGraphCourseId(courseId)
    setView('graph')
  }

  const openCourseQuiz = (courseId: CourseId) => {
    const points = courseId === 'politics' ? politicsKnowledgePoints : knowledgePoints
    setActiveCourseId(courseId)
    setSelectedKPs(points.map((point) => point.id))
    setUploadedName(courseId === 'politics' ? '高中政治 · 必修1《中国特色社会主义》' : '计算机网络 · TCP 拥塞控制')
    setQuestionCount(4)
    setView('setup')
  }

  const openAddCourse = () => {
    setNewCourseName('')
    setNewCourseFile(null)
    setImportingCourse(false)
    setIsAddCourseOpen(true)
  }

  const handleCourseFile = (file?: File) => {
    if (!file) return
    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!extension || !['pdf', 'docx', 'epub', 'txt'].includes(extension)) {
      showToast('目前支持 PDF、DOCX、EPUB 和 TXT 文件')
      return
    }
    setNewCourseFile(file)
    if (!newCourseName) setNewCourseName(file.name.replace(/\\.(pdf|docx|epub|txt)$/i, ''))
  }

  const submitCourseImport = () => {
    if (!newCourseName.trim()) {
      showToast('请填写课程名称')
      return
    }
    if (!newCourseFile) {
      showToast('请选择要导入的书籍或资料')
      return
    }
    setImportingCourse(true)
    window.setTimeout(() => {
      setImportedCourses((current) => [
        ...current,
        { id: `imported-${Date.now()}`, title: newCourseName.trim(), fileName: newCourseFile.name },
      ])
      setImportingCourse(false)
      setIsAddCourseOpen(false)
      setView('dashboard')
      showToast('课程已添加，AI 解析任务已创建')
    }, 2300)
  }
"""
if marker not in s:
    raise SystemExit('marker not found')
s = s.replace(marker, addition, 1)
p.write_text(s, encoding='utf-8')
