from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
for token in ['  ChevronRight,\n', '  FolderOpen,\n', '  Play,\n', '  Settings2,\n']:
    s = s.replace(token, '')
s = s.replace("  knowledgePoints,\n  modeMeta,\n  questions,", "  knowledgePoints,\n  modeMeta,\n  politicsKnowledgePoints,\n  politicsQuestions,\n  questions,")
p.write_text(s, encoding='utf-8')
p2 = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\KnowledgeGraph.tsx')
s2 = p2.read_text(encoding='utf-8')
s2 = s2.replace('if (weakNodes.length) onQuizNode(weakNodes[0].id)', 'if (weakNodes.length) onQuizNode(weakNodes[0].id, activeCourseId)')
p2.write_text(s2, encoding='utf-8')
