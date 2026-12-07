from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
old = """  const handleGraphQuizNode = (nodeId: string) => {
    if (!activeQuestionBank.some((question) => question.pointId === nodeId)) {
      showToast('当前示例题库尚未覆盖该知识点，接入 AI 出题后可直接生成')
      return
    }
    setSelectedKPs((current) => current.includes(nodeId) ? current : [...current, nodeId])
    showToast('已将知识点加入本次抽查范围')
  }
"""
new = """  const handleGraphQuizNode = (nodeId: string, courseId: CourseId) => {
    const bank = courseId === 'politics' ? politicsQuestions : questions
    if (!bank.some((question) => question.pointId === nodeId)) {
      showToast('当前示例题库尚未覆盖该知识点，接入 AI 出题后可直接生成')
      return
    }
    setActiveCourseId(courseId)
    setUploadedName(courseId === 'politics' ? '高中政治 · 必修1《中国特色社会主义》' : '计算机网络 · TCP 拥塞控制')
    setSelectedKPs((current) => activeCourseId === courseId
      ? (current.includes(nodeId) ? current : [...current, nodeId])
      : [nodeId])
    showToast('已将知识点加入本次抽查范围')
  }
"""
if old not in s:
    raise SystemExit('handler not found')
s = s.replace(old, new)
s = s.replace("      <KnowledgeGraph onQuizNode={handleGraphQuizNode} onToast={showToast} />", "      <KnowledgeGraph key={graphCourseId} initialCourseId={graphCourseId} onQuizNode={handleGraphQuizNode} onToast={showToast} />")
s = s.replace("      {renderTopbar('设置本次训练', '抽查设置 · 计算机网络')}", "      {renderTopbar('设置本次训练', `抽查设置 · ${activeCourseName}`)}")
s = s.replace("        {['上传资料', '确认知识点', '设置训练'].map((step, index) => (", "        {['选择课程', '确认知识点', '设置训练'].map((step, index) => (")
s = s.replace("<div className=\"document-summary-title\"><span>当前资料</span><strong>{uploadedName.replace(/\\.(pdf|docx|txt)$/i, '')}</strong><p>第 5 章 · 传输层</p></div>", "<div className=\"document-summary-title\"><span>当前课程</span><strong>{uploadedName.replace(/\\.(pdf|docx|txt)$/i, '')}</strong><p>{activeCourseId === 'politics' ? '必修1 · 4 课 · 9 个单元' : '第 5 章 · 传输层'}</p></div>")
s = s.replace("<div className=\"plan-document\"><FileText size={18} /><div><strong>{uploadedName.replace(/\\.(pdf|docx|txt)$/i, '')}</strong><span>第 5 章 · TCP 拥塞控制</span></div></div>", "<div className=\"plan-document\"><FileText size={18} /><div><strong>{uploadedName.replace(/\\.(pdf|docx|txt)$/i, '')}</strong><span>{activeCourseId === 'politics' ? '必修1 · 中国特色社会主义' : '第 5 章 · TCP 拥塞控制'}</span></div></div>")
s = s.replace("        {renderTopbar('训练报告', '本次抽查 · TCP 拥塞控制')}", "        {renderTopbar('训练报告', `本次抽查 · ${activeCourseName}`)}")
p.write_text(s, encoding='utf-8')
