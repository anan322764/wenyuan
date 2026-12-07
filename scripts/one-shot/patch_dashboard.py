from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
start = s.index('  const renderDashboard = () => (')
end = s.index('  const renderUpload = () => (', start)
new_dashboard = r'''  const renderDashboard = () => (
    <div className="page course-home-page">
      {renderTopbar('课程中心', '课程库 · 我的学习空间')}

      <section className="course-welcome">
        <div className="course-welcome-copy">
          <span className="course-welcome-kicker"><Sparkles size={15} /> AI 课程学习空间</span>
          <h2>把一本书，<br />变成可以抽查的课程。</h2>
          <p>每门课程都包含知识点、知识图谱和 AI 背诵抽查。选择课程，开始今天的学习。</p>
          <div className="course-welcome-actions">
            <button className="primary-button light" onClick={openAddCourse}><Plus size={17} /> 添加课程</button>
            <button className="text-button light-text" onClick={() => navigate('report')}>查看训练报告 <ArrowRight size={15} /></button>
          </div>
        </div>
        <div className="course-welcome-visual" aria-hidden="true">
          <div className="course-shelf-card shelf-one"><BookOpen size={20} /><span>高中政治</span><b>39 个知识点</b></div>
          <div className="course-shelf-card shelf-two"><Network size={20} /><span>知识图谱</span><b>42 条关系</b></div>
          <div className="course-shelf-card shelf-three"><Zap size={20} /><span>AI 抽查</span><b>随时开始</b></div>
          <div className="course-orbit" />
        </div>
      </section>

      <div className="course-section-heading">
        <div><span className="section-kicker">COURSE LIBRARY</span><h2>我的课程</h2></div>
        <span className="course-count">{2 + importedCourses.length} 门课程</span>
      </div>

      <section className="course-grid">
        <article className="course-card politics-course-card">
          <div className="course-card-head">
            <div className="course-cover politics-cover">政</div>
            <div className="course-title-block"><span>高中 · 思想政治</span><h3>必修1 中国特色社会主义</h3></div>
            <span className="course-ready">已就绪</span>
          </div>
          <p className="course-description">从社会形态演进到习近平新时代中国特色社会主义思想，用概念关系串起整本教材。</p>
          <div className="course-metrics">
            <div><strong>8</strong><span>可抽查知识点</span></div>
            <div><strong>39</strong><span>图谱节点</span></div>
            <div><strong>9</strong><span>教材单元</span></div>
          </div>
          <div className="course-mastery"><span>当前掌握度</span><i><b style={{ width: '74%' }} /></i><em>74%</em></div>
          <div className="course-actions">
            <button onClick={() => openCourseKnowledge('politics')}><BookOpen size={15} /> 知识点</button>
            <button onClick={() => openCourseGraph('politics')}><Network size={15} /> 知识图谱</button>
            <button className="course-action-primary" onClick={() => openCourseQuiz('politics')}><Zap size={15} /> 抽查</button>
          </div>
        </article>

        <article className="course-card network-course-card">
          <div className="course-card-head">
            <div className="course-cover network-cover">网</div>
            <div className="course-title-block"><span>大学 · 计算机</span><h3>计算机网络 · TCP 拥塞控制</h3></div>
            <span className="course-ready">已就绪</span>
          </div>
          <p className="course-description">围绕慢启动、拥塞避免、快重传和快恢复，建立可追溯的计算机网络知识结构。</p>
          <div className="course-metrics">
            <div><strong>6</strong><span>可抽查知识点</span></div>
            <div><strong>24</strong><span>图谱节点</span></div>
            <div><strong>10</strong><span>知识单元</span></div>
          </div>
          <div className="course-mastery"><span>当前掌握度</span><i><b style={{ width: '68%' }} /></i><em>68%</em></div>
          <div className="course-actions">
            <button onClick={() => openCourseKnowledge('network')}><BookOpen size={15} /> 知识点</button>
            <button onClick={() => openCourseGraph('network')}><Network size={15} /> 知识图谱</button>
            <button className="course-action-primary" onClick={() => openCourseQuiz('network')}><Zap size={15} /> 抽查</button>
          </div>
        </article>

        {importedCourses.map((course) => (
          <article key={course.id} className="course-card imported-course-card">
            <div className="course-card-head">
              <div className="course-cover imported-cover"><FileText size={22} /></div>
              <div className="course-title-block"><span>新导入 · 本地资料</span><h3>{course.title}</h3></div>
              <span className="course-processing">解析中</span>
            </div>
            <p className="course-description"><FileText size={13} /> {course.fileName}</p>
            <div className="import-progress"><span /></div>
            <div className="import-note"><Sparkles size={14} /><p>AI 正在提取知识点并建立概念关系，完整解析需要连接后端模型。</p></div>
          </article>
        ))}

        <button className="add-course-card" onClick={openAddCourse}>
          <span className="add-course-icon"><Plus size={24} /></span>
          <strong>添加课程</strong>
          <p>导入 PDF、DOCX、EPUB 或 TXT 教材，生成知识点、图谱和抽查题。</p>
          <span className="add-course-link">选择书籍 <ArrowRight size={15} /></span>
        </button>
      </section>

      <section className="course-home-footer">
        <div className="course-footer-stat"><Flame size={19} /><div><strong>连续学习 7 天</strong><span>本周完成 48 道抽查题</span></div></div>
        <div className="course-footer-stat"><Target size={19} /><div><strong>薄弱知识点 4 个</strong><span>优先复习快重传与快恢复</span></div></div>
        <div className="course-footer-stat"><Clock3 size={19} /><div><strong>今日待复习 12 个</strong><span>建议完成一次 6 分钟抽查</span></div></div>
      </section>
    </div>
  )

'''
s = s[:start] + new_dashboard + s[end:]
p.write_text(s, encoding='utf-8')
