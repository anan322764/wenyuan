from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\graphData.ts')
s = p.read_text(encoding='utf-8')
s = s.replace("id: 'politics-scientific-socialism', name: '科学社会主义', chapterId: 'politics-chapter-1', unitId: 'politics-unit-1-2', page: 15, status: 'mastered'", "id: 'politics-scientific-socialism', name: '科学社会主义', chapterId: 'politics-chapter-1', unitId: 'politics-unit-1-2', page: 15, status: 'review'")
s = s.replace("id: 'politics-xi-thought', name: '习近平新时代中国特色社会主义思想', chapterId: 'politics-chapter-4', unitId: 'politics-unit-4-3', page: 68, status: 'mastered'", "id: 'politics-xi-thought', name: '习近平新时代中国特色社会主义思想', chapterId: 'politics-chapter-4', unitId: 'politics-unit-4-3', page: 68, status: 'weak'")
p.write_text(s, encoding='utf-8')
