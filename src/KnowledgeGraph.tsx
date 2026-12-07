import { useMemo, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  FileText,
  GitBranch,
  Layers3,
  Maximize2,
  Network,
  Plus,
  Search,
  Sparkles,
  Target,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type {
  CourseChapter,
  CourseEdge,
  CourseNode,
  CourseSummary,
  CourseUnit,
  EdgeType,
  KnowledgeStatus,
} from './api'

interface KnowledgeGraphProps {
  course: CourseSummary
  chapters: CourseChapter[]
  nodes: CourseNode[]
  edges: CourseEdge[]
  onQuizNode: (nodeId: string) => void
  onOpenSource: (page: number) => void
  sourceAvailable: boolean
  onToast: (message: string) => void
}

type ScopeType = 'course' | 'chapter' | 'unit'
type StatusFilter = 'all' | KnowledgeStatus

interface VisualNode {
  id: string
  name: string
  x: number
  y: number
  kind: 'concept' | 'chapter' | 'unit'
  node?: CourseNode
  chapter?: CourseChapter
  unit?: CourseUnit
  width: number
}

interface VisualEdge {
  source: string
  target: string
  type: EdgeType | 'contains'
  label?: string
}

const CANVAS_WIDTH = 960
const CANVAS_HEIGHT = 600

const graphStatusMeta: Record<KnowledgeStatus, { label: string; color: string; soft: string }> = {
  mastered: { label: '已掌握', color: '#3f7d5f', soft: '#e6f0ea' },
  review: { label: '待巩固', color: '#b8863c', soft: '#f7efdc' },
  weak: { label: '薄弱点', color: '#c2563d', soft: '#f7e4dc' },
  new: { label: '未学习', color: '#7b8a94', soft: '#eceff1' },
}

const nodeWidth = (name: string) => Math.max(82, Array.from(name).length * 14 + 26)

function arrangeCluster(nodes: CourseNode[], centerX: number, centerY: number, radius: number): VisualNode[] {
  return nodes.map((node, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(1, nodes.length)) * Math.PI * 2
    return {
      id: node.id,
      name: node.name,
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
      kind: 'concept',
      node,
      width: nodeWidth(node.name),
    }
  })
}

export default function KnowledgeGraph({ course, chapters, nodes, edges, onQuizNode, onOpenSource, sourceAvailable, onToast }: KnowledgeGraphProps) {
  const initialChapter = chapters[0]
  const initialUnit = initialChapter.units[0]
  const [scopeType, setScopeType] = useState<ScopeType>('chapter')
  const [activeChapterId, setActiveChapterId] = useState(initialChapter.id)
  const [activeUnitId, setActiveUnitId] = useState(initialUnit.id)
  const [selectedNodeId, setSelectedNodeId] = useState(nodes.find((node) => node.chapterId === initialChapter.id)?.id ?? '')
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [zoom, setZoom] = useState(1)

  const allChapters = chapters
  const allNodes = nodes
  const allEdges = edges
  const chapterById = useMemo(() => new Map(allChapters.map((chapter) => [chapter.id, chapter])), [allChapters])
  const unitById = useMemo(() => new Map(allChapters.flatMap((chapter) => chapter.units.map((unit) => [unit.id, unit] as const))), [allChapters])
  const nodeById = useMemo(() => new Map(allNodes.map((node) => [node.id, node])), [allNodes])

  const activeChapter = chapterById.get(activeChapterId) ?? allChapters[0]
  const activeUnit = unitById.get(activeUnitId) ?? activeChapter.units[0]
  const selectedNode = nodeById.get(selectedNodeId) ?? allNodes.find((node) => node.chapterId === activeChapterId)

  const conceptNodesInChapter = useMemo(
    () => allNodes.filter((node) => node.chapterId === activeChapterId),
    [activeChapterId, allNodes],
  )
  const conceptNodesInUnit = useMemo(
    () => allNodes.filter((node) => node.unitId === activeUnitId),
    [activeUnitId, allNodes],
  )

  const visualGraph = useMemo(() => {
    if (scopeType === 'course') {
      const columns = allChapters.length > 3 ? 2 : allChapters.length
      const rows = Math.ceil(allChapters.length / columns)
      const horizontalGap = columns === 1 ? 0 : Math.min(300, 700 / (columns - 1))
      const verticalGap = rows === 1 ? 0 : 210
      const chapterCenters = allChapters.map((chapter, index) => {
        const column = index % columns
        const row = Math.floor(index / columns)
        return {
          id: chapter.id,
          x: CANVAS_WIDTH / 2 + (column - (columns - 1) / 2) * horizontalGap,
          y: CANVAS_HEIGHT / 2 + (row - (rows - 1) / 2) * verticalGap,
        }
      })
      const visuals: VisualNode[] = []
      const edges: VisualEdge[] = []
      chapterCenters.forEach((center) => {
        const chapter = chapterById.get(center.id)
        if (!chapter) return
        visuals.push({
          id: `hub-${chapter.id}`,
          name: chapter.shortName,
          x: center.x,
          y: center.y,
          kind: 'chapter',
          chapter,
          width: 116,
        })
        const featured = allNodes.filter((node) => node.chapterId === chapter.id && node.courseVisible)
        visuals.push(...arrangeCluster(featured, center.x, center.y, allChapters.length > 3 ? 78 : 115))
        featured.forEach((node) => edges.push({ source: `hub-${chapter.id}`, target: node.id, type: 'contains' }))
      })
      allEdges.forEach((edge) => {
        if (visuals.some((node) => node.id === edge.source) && visuals.some((node) => node.id === edge.target)) {
          edges.push({ source: edge.source, target: edge.target, type: edge.type, label: edge.label })
        }
      })
      return { nodes: visuals, edges }
    }

    if (scopeType === 'chapter') {
      const visuals: VisualNode[] = []
      const edges: VisualEdge[] = []
      const units = activeChapter.units
      const laneHeight = CANVAS_HEIGHT / units.length
      units.forEach((unit, unitIndex) => {
        const centerY = laneHeight * unitIndex + laneHeight / 2
        const unitNodes = allNodes.filter((node) => node.unitId === unit.id)
        visuals.push({
          id: `hub-${unit.id}`,
          name: unit.shortName,
          x: 122,
          y: centerY,
          kind: 'unit',
          unit,
          chapter: activeChapter,
          width: 148,
        })
        const twoRows = unitNodes.length > 5
        const columns = twoRows ? Math.ceil(unitNodes.length / 2) : Math.max(1, unitNodes.length)
        const spacing = columns > 1 ? Math.min(152, 580 / (columns - 1)) : 0
        unitNodes.forEach((node, nodeIndex) => {
          const column = twoRows ? Math.floor(nodeIndex / 2) : nodeIndex
          const row = twoRows ? nodeIndex % 2 : 0
          visuals.push({
            id: node.id,
            name: node.name,
            x: 335 + column * spacing,
            y: centerY + (twoRows ? (row === 0 ? -34 : 34) : 0),
            kind: 'concept',
            node,
            width: nodeWidth(node.name),
          })
          edges.push({ source: `hub-${unit.id}`, target: node.id, type: 'contains' })
        })
      })
      allEdges.forEach((edge) => {
        const source = nodeById.get(edge.source)
        const target = nodeById.get(edge.target)
        if (source?.chapterId === activeChapterId && target?.chapterId === activeChapterId) {
          edges.push({ source: edge.source, target: edge.target, type: edge.type, label: edge.label })
        }
      })
      return { nodes: visuals, edges }
    }

    const visuals: VisualNode[] = conceptNodesInUnit.map((node, index) => {
      const angle = -Math.PI / 2 + (index / Math.max(1, conceptNodesInUnit.length)) * Math.PI * 2
      return {
        id: node.id,
        name: node.name,
        x: 480 + Math.cos(angle) * 185,
        y: 300 + Math.sin(angle) * 178,
        kind: 'concept',
        node,
        width: nodeWidth(node.name),
      }
    })
    const edges: VisualEdge[] = allEdges
      .filter((edge) => {
        const source = nodeById.get(edge.source)
        const target = nodeById.get(edge.target)
        return source?.unitId === activeUnitId && target?.unitId === activeUnitId
      })
      .map((edge) => ({ source: edge.source, target: edge.target, type: edge.type, label: edge.label }))
    return { nodes: visuals, edges }
  }, [scopeType, activeChapter, activeChapterId, activeUnitId, conceptNodesInUnit, allChapters, allNodes, allEdges, chapterById, nodeById])

  const visibleNodeMap = useMemo(() => new Map(visualGraph.nodes.map((node) => [node.id, node])), [visualGraph.nodes])
  const focusId = hoveredNodeId ?? selectedNodeId
  const matchingSearch = searchTerm.trim().toLowerCase()


  const selectChapter = (chapter: CourseChapter) => {
    setScopeType('chapter')
    setActiveChapterId(chapter.id)
    setActiveUnitId(chapter.units[0]?.id ?? '')
    setSelectedNodeId(allNodes.find((node) => node.chapterId === chapter.id)?.id ?? '')
    setZoom(1)
  }

  const selectUnit = (unitId: string) => {
    setScopeType('unit')
    setActiveUnitId(unitId)
    const unit = unitById.get(unitId)
    if (unit) setActiveChapterId(unit.chapterId)
    setSelectedNodeId(allNodes.find((node) => node.unitId === unitId)?.id ?? '')
    setZoom(1)
  }

  const selectCourseOverview = () => {
    setScopeType('course')
    setSelectedNodeId(allNodes.find((node) => node.courseVisible)?.id ?? allNodes[0]?.id ?? '')
    setZoom(1)
  }

  const nodeOpacity = (visualNode: VisualNode) => {
    if (visualNode.kind !== 'concept' || !visualNode.node) return 1
    if (statusFilter !== 'all' && visualNode.node.status !== statusFilter) return 0.18
    if (matchingSearch && !visualNode.name.toLowerCase().includes(matchingSearch)) return 0.16
    return 1
  }

  const isEdgeActive = (edge: VisualEdge) => edge.source === focusId || edge.target === focusId

  const currentScopeLabel =
    scopeType === 'course'
      ? `${course.title} · 课程全景`
      : scopeType === 'chapter'
        ? activeChapter.name
        : activeUnit.name

  const selectedPrerequisites = selectedNode
    ? allEdges
        .filter((edge) => edge.target === selectedNode.id && edge.type !== 'cross-chapter')
        .map((edge) => nodeById.get(edge.source))
        .filter((node): node is CourseNode => Boolean(node))
    : []
  const selectedNext = selectedNode
    ? allEdges
        .filter((edge) => edge.source === selectedNode.id && edge.type !== 'cross-chapter')
        .map((edge) => nodeById.get(edge.target))
        .filter((node): node is CourseNode => Boolean(node))
    : []

  const masteryCounts = conceptNodesInChapter.reduce(
    (counts, node) => {
      counts[node.status] += 1
      return counts
    },
    { mastered: 0, review: 0, weak: 0, new: 0 } as Record<KnowledgeStatus, number>,
  )

  return (
    <div className="graph-workspace">
      <section className="graph-selector panel">
        <div className="graph-selector-main">
          <div className="graph-course-select">
            <BookOpen size={16} />
            <span className="graph-course-name">{course.subtitle} · {course.title}</span>
          </div>
          <div className="graph-selector-label"><Network size={17} /><span>查看范围</span></div>
          <div className="scope-tabs">
            <button className={scopeType === 'course' ? 'active' : ''} onClick={selectCourseOverview}>课程全景</button>
            {allChapters.map((chapter) => (
              <button key={chapter.id} className={scopeType !== 'course' && activeChapterId === chapter.id ? 'active' : ''} onClick={() => selectChapter(chapter)}>
                {chapter.shortName}
              </button>
            ))}
          </div>
          <div className="unit-select-wrap">
            <Layers3 size={15} />
            <select
              value={scopeType === 'unit' ? activeUnitId : ''}
              onChange={(event) => event.target.value && selectUnit(event.target.value)}
              aria-label="选择单元"
            >
              <option value="">选择单元</option>
              {activeChapter.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
            </select>
            <ChevronDown size={14} />
          </div>
        </div>
        <div className="graph-selector-actions">
          <button className="graph-ai-button" onClick={() => onToast(`已根据《${course.title}》重建知识图谱：${allNodes.length} 个知识点，${allEdges.length} 条关系`)}><Sparkles size={14} /> AI 生成图谱</button>
          <div className="graph-search">
            <Search size={15} />
            <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="搜索知识点" />
          </div>
          <div className="graph-zoom">
            <button onClick={() => setZoom((value) => Math.max(0.75, value - 0.1))} aria-label="缩小"><ZoomOut size={16} /></button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((value) => Math.min(1.45, value + 0.1))} aria-label="放大"><ZoomIn size={16} /></button>
            <button onClick={() => setZoom(1)} aria-label="重置缩放"><Maximize2 size={15} /></button>
          </div>
        </div>
      </section>

      <div className="graph-toolbar-row">
        <div className="graph-breadcrumb">
          <span>{course.title}</span><ChevronDown size={13} /><strong>{currentScopeLabel}</strong>
          <em>{visualGraph.nodes.filter((node) => node.kind === 'concept').length} 个知识点 · {visualGraph.edges.length} 条关系</em>
        </div>
        <div className="status-filter">
          {([
            ['all', '全部'],
            ['weak', '薄弱点'],
            ['review', '待巩固'],
            ['mastered', '已掌握'],
          ] as Array<[StatusFilter, string]>).map(([value, label]) => (
            <button key={value} className={statusFilter === value ? 'active' : ''} onClick={() => setStatusFilter(value)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="graph-content-grid">
        <section className="graph-canvas-card panel">
          <div className="graph-canvas-header">
            <div><span className="section-kicker">KNOWLEDGE MAP</span><h2>{currentScopeLabel}</h2></div>
            <div className="graph-legend">
              {(['mastered', 'review', 'weak', 'new'] as KnowledgeStatus[]).map((status) => (
                <span key={status}><i style={{ background: graphStatusMeta[status].color }} />{graphStatusMeta[status].label}</span>
              ))}
            </div>
          </div>
          <div className="graph-canvas">
            <svg viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`} role="img" aria-label={`${currentScopeLabel}知识图谱`}>
              <defs>
                <pattern id="graphGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <circle cx="1" cy="1" r="0.7" fill="#d7dbd5" />
                </pattern>
                <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#bdc8c1" />
                </marker>
              </defs>
              <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="url(#graphGrid)" />
              <g transform={`translate(${CANVAS_WIDTH / 2 - (CANVAS_WIDTH / 2) * zoom} ${CANVAS_HEIGHT / 2 - (CANVAS_HEIGHT / 2) * zoom}) scale(${zoom})`}>
                {visualGraph.edges.map((edge, index) => {
                  const source = visibleNodeMap.get(edge.source)
                  const target = visibleNodeMap.get(edge.target)
                  if (!source || !target) return null
                  const active = isEdgeActive(edge)
                  return (
                    <g key={`${edge.source}-${edge.target}-${index}`} className={`graph-edge ${edge.type} ${active ? 'active' : ''}`}>
                      <line
                        x1={source.x}
                        y1={source.y}
                        x2={target.x}
                        y2={target.y}
                        markerEnd={edge.type === 'contains' ? undefined : 'url(#arrow)'}
                      />
                      {edge.label && <text x={(source.x + target.x) / 2} y={(source.y + target.y) / 2 - 6}>{edge.label}</text>}
                    </g>
                  )
                })}

                {visualGraph.nodes.map((visualNode) => {
                  const concept = visualNode.node
                  const status = concept ? graphStatusMeta[concept.status] : null
                  const isSelected = visualNode.id === selectedNodeId
                  const isHovered = visualNode.id === hoveredNodeId
                  const opacity = nodeOpacity(visualNode)
                  const height = visualNode.kind === 'concept' ? 34 : visualNode.kind === 'chapter' ? 48 : 42
                  const isHub = visualNode.kind !== 'concept'
                  const fill = visualNode.kind === 'chapter'
                    ? visualNode.chapter?.color
                    : visualNode.kind === 'unit'
                      ? visualNode.chapter?.softColor
                      : '#fbfaf6'
                  const border = visualNode.kind === 'chapter'
                    ? visualNode.chapter?.color
                    : visualNode.kind === 'unit'
                      ? visualNode.chapter?.color
                      : status?.color
                  const textColor = visualNode.kind === 'chapter' ? '#fff' : '#31433c'
                  return (
                    <g
                      key={visualNode.id}
                      className={`graph-node ${isHub ? 'hub' : 'concept'} ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
                      style={{ opacity }}
                      onMouseEnter={() => setHoveredNodeId(visualNode.id)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      onClick={() => {
                        if (visualNode.kind === 'chapter' && visualNode.chapter) selectChapter(visualNode.chapter)
                        else if (visualNode.kind === 'unit' && visualNode.unit) selectUnit(visualNode.unit.id)
                        else setSelectedNodeId(visualNode.id)
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          if (visualNode.kind === 'chapter' && visualNode.chapter) selectChapter(visualNode.chapter)
                          else if (visualNode.kind === 'unit' && visualNode.unit) selectUnit(visualNode.unit.id)
                          else setSelectedNodeId(visualNode.id)
                        }
                      }}
                    >
                      <rect
                        x={visualNode.x - visualNode.width / 2}
                        y={visualNode.y - height / 2}
                        width={visualNode.width}
                        height={height}
                        rx={visualNode.kind === 'concept' ? 10 : 13}
                        fill={fill}
                        stroke={border}
                        strokeWidth={isSelected ? 2.4 : 1.2}
                      />
                      {concept && <circle cx={visualNode.x - visualNode.width / 2 + 12} cy={visualNode.y} r={3.5} fill={status?.color} />}
                      {visualNode.kind === 'chapter' && <Network x={visualNode.x - visualNode.width / 2 + 9} y={visualNode.y - 9} width={16} height={16} color="#fff" opacity={0.82} />}
                      {visualNode.kind === 'unit' && <Layers3 x={visualNode.x - visualNode.width / 2 + 10} y={visualNode.y - 8} width={15} height={15} color={visualNode.chapter?.color} />}
                      <text
                        x={visualNode.x + (isHub ? 8 : 7)}
                        y={visualNode.y + 1}
                        textAnchor="middle"
                        fill={textColor}
                        className={isHub ? 'hub-label' : 'node-label'}
                      >
                        {visualNode.name}
                      </text>
                    </g>
                  )
                })}
              </g>
            </svg>
            <div className="graph-canvas-tip"><Sparkles size={14} /> 点击章节或单元深入查看，点击知识点查看依据与关联</div>
          </div>
        </section>

        <aside className="graph-detail-column">
          {selectedNode ? (
            <section className="graph-node-detail panel">
              <div className="node-detail-heading">
                <span className="node-detail-icon" style={{ color: graphStatusMeta[selectedNode.status].color, background: graphStatusMeta[selectedNode.status].soft }}><GitBranch size={18} /></span>
                <div><span className="section-kicker">知识点详情</span><h2>{selectedNode.name}</h2></div>
                <span className="node-status-pill" style={{ color: graphStatusMeta[selectedNode.status].color, background: graphStatusMeta[selectedNode.status].soft }}>{graphStatusMeta[selectedNode.status].label}</span>
              </div>
              <p className="node-summary">{selectedNode.summary}</p>
              <div className="node-location">
                <span><BookOpen size={14} /> {chapterById.get(selectedNode.chapterId)?.name}</span>
                <span><Layers3 size={14} /> {unitById.get(selectedNode.unitId)?.shortName}</span>
                <span><FileText size={14} /> 第 {selectedNode.page} 页</span>
              </div>

              <div className="node-relations">
                <div><span>前置知识</span><div>{selectedPrerequisites.length ? selectedPrerequisites.map((node) => <button key={node.id} onClick={() => setSelectedNodeId(node.id)}>{node.name}</button>) : <em>无</em>}</div></div>
                <div><span>后续关联</span><div>{selectedNext.length ? selectedNext.map((node) => <button key={node.id} onClick={() => setSelectedNodeId(node.id)}>{node.name}</button>) : <em>无</em>}</div></div>
              </div>

              <button className="primary-button full" onClick={() => onQuizNode(selectedNode.id)}><Plus size={16} /> 加入本次抽查</button>
              <button
                className="node-source-button"
                disabled={!sourceAvailable}
                title={sourceAvailable ? undefined : '该课程暂无可查看的正版电子书'}
                onClick={() => onOpenSource(selectedNode.page)}
              >
                <FileText size={14} /> {sourceAvailable ? `查看原文第 ${selectedNode.page} 页` : '无正版电子书'} <ArrowRight size={14} />
              </button>

            </section>
          ) : (
            <section className="graph-node-detail panel empty"><Target size={24} /><p>点击一个知识点查看详情</p></section>
          )}

          <section className="graph-insight-panel panel">
            <div className="graph-insight-heading"><Sparkles size={16} /><span>章节掌握概览</span></div>
            <div className="mastery-mini-row">
              {(['mastered', 'review', 'weak', 'new'] as KnowledgeStatus[]).map((status) => (
                <div key={status}><span style={{ background: graphStatusMeta[status].color }} /><strong>{masteryCounts[status]}</strong><em>{graphStatusMeta[status].label}</em></div>
              ))}
            </div>
            <div className="graph-insight-tip">
              <Target size={15} />
              <p>{masteryCounts.weak > 0 ? `当前章节有 ${masteryCounts.weak} 个薄弱知识点，建议从「${conceptNodesInChapter.find((node) => node.status === 'weak')?.name}」开始抽查。` : '当前章节没有明显薄弱点，可以尝试提高抽查难度。'}</p>
            </div>
            <button className="secondary-button full" onClick={() => {
              const weakNodes = conceptNodesInChapter.filter((node) => node.status === 'weak' || node.status === 'review')
              if (weakNodes.length) onQuizNode(weakNodes[0].id)
              else onToast('当前章节暂无薄弱知识点')
            }}><CheckCircle2 size={15} /> 从薄弱点开始</button>
          </section>
        </aside>
      </div>
    </div>
  )
}











