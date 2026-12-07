from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
s = s.replace("""  const navItems: Array<{ id: View; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: '学习概览', icon: Home },
    { id: 'upload', label: '我的资料', icon: FolderOpen },
    { id: 'graph', label: '知识图谱', icon: Network },
    { id: 'report', label: '训练报告', icon: BarChart3 },
  ]""", """  const navItems: Array<{ id: View; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: '我的课程', icon: Home },
    { id: 'report', label: '训练报告', icon: BarChart3 },
  ]""")
s = s.replace("            const active = view === item.id || (item.id === 'upload' && ['knowledge', 'setup'].includes(view))", "            const active = item.id === 'dashboard' ? ['dashboard', 'knowledge', 'graph', 'setup'].includes(view) : view === item.id")
s = s.replace("""
          <span className="nav-caption nav-caption-spaced">工具</span>
          <button className="nav-item" onClick={() => showToast('复习计划将在下一版开放')}>
            <CalendarDays size={19} strokeWidth={1.8} />
            <span>复习计划</span>
          </button>
          <button className="nav-item" onClick={() => showToast('设置功能将在下一版开放')}>
            <Settings2 size={19} strokeWidth={1.8} />
            <span>偏好设置</span>
          </button>
""", "")
s = s.replace("""      <div className="topbar-actions">
        <button className="icon-button desktop-only" aria-label="帮助" onClick={() => showToast('帮助中心将在下一版开放')}>
          <HelpCircle size={19} />
        </button>
        <button className="topbar-primary" onClick={() => navigate('upload')}>
          <Plus size={17} />
          添加资料
        </button>
      </div>""", """      <div className="topbar-actions">
        <button className="topbar-primary" onClick={openAddCourse}>
          <Plus size={17} />
          添加课程
        </button>
      </div>""")
p.write_text(s, encoding='utf-8')
