from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
s = s.replace('<button className="aside-graph-link" onClick={() => setView(\'graph\')}>', '<button className="aside-graph-link" onClick={() => openCourseGraph(activeCourseId)}>')
s = s.replace("      {renderTopbar('知识图谱', '高中政治 · 必修1')}", "      {renderTopbar('知识图谱', '课程知识结构 · 概念关系')}")
p.write_text(s, encoding='utf-8')
