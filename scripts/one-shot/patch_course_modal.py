from pathlib import Path
p = Path(r'D:\xuexi\26年下\现代软件工程\wenyuan\src\App.tsx')
s = p.read_text(encoding='utf-8')
old = """      <main className={view === 'quiz' ? 'quiz-shell-main' : 'main-content'}>{renderCurrentView()}</main>
      {toast && <div className="toast"><CheckCircle2 size={17} /> {toast}</div>}
"""
new = """      <main className={view === 'quiz' ? 'quiz-shell-main' : 'main-content'}>{renderCurrentView()}</main>

      {isAddCourseOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => { if (!importingCourse) setIsAddCourseOpen(false) }}>
          <section className="add-course-modal" role="dialog" aria-modal="true" aria-labelledby="add-course-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div><span className="section-kicker">IMPORT A COURSE</span><h2 id="add-course-title">添加课程</h2></div>
              <button className="icon-button" onClick={() => setIsAddCourseOpen(false)} disabled={importingCourse} aria-label="关闭弹窗"><X size={18} /></button>
            </div>

            {importingCourse ? (
              <div className="course-import-processing">
                <div className="import-processing-icon"><Sparkles size={25} /><span /></div>
                <h3>正在创建课程</h3>
                <p>{newCourseFile?.name}</p>
                <div className="import-steps">
                  {['读取书籍文件', '提取知识点与概念关系', '生成知识图谱和抽查题'].map((step, index) => (
                    <div key={step} className={index === 0 ? 'done' : index === 1 ? 'active' : ''}><span>{index === 0 ? <Check size={13} /> : index + 1}</span><p>{step}</p></div>
                  ))}
                </div>
                <small>当前为演示流程，真实解析需要连接 AI 与文档处理后端。</small>
              </div>
            ) : (
              <>
                <div className="modal-body">
                  <label className="modal-field">
                    <span>课程名称</span>
                    <input value={newCourseName} onChange={(event) => setNewCourseName(event.target.value)} placeholder="例如：高中政治 · 必修2《经济与社会》" autoFocus />
                  </label>

                  <div className="modal-field">
                    <span>导入书籍或资料</span>
                    <input ref={courseFileInputRef} type="file" accept=".pdf,.docx,.epub,.txt" hidden onChange={(event) => handleCourseFile(event.target.files?.[0])} />
                    <button
                      className={`course-file-drop ${newCourseFile ? 'has-file' : ''}`}
                      onClick={() => courseFileInputRef.current?.click()}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => { event.preventDefault(); handleCourseFile(event.dataTransfer.files[0]) }}
                    >
                      <span className="course-file-icon">{newCourseFile ? <CheckCircle2 size={22} /> : <UploadCloud size={24} />}</span>
                      {newCourseFile ? (
                        <div><strong>{newCourseFile.name}</strong><span>{Math.max(1, Math.round(newCourseFile.size / 1024))} KB · 点击可重新选择</span></div>
                      ) : (
                        <div><strong>选择书籍文件</strong><span>支持 PDF、DOCX、EPUB、TXT，也可以拖到这里</span></div>
                      )}
                    </button>
                  </div>

                  <div className="modal-note"><Sparkles size={15} /><p>导入后会为课程建立知识点、章节结构和知识图谱，并生成可抽查内容。</p></div>
                </div>
                <div className="modal-footer">
                  <button className="secondary-button" onClick={() => setIsAddCourseOpen(false)}>取消</button>
                  <button className="primary-button" onClick={submitCourseImport}>开始导入 <ArrowRight size={16} /></button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {toast && <div className="toast"><CheckCircle2 size={17} /> {toast}</div>}
"""
if old not in s:
    raise SystemExit('return block not found')
s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
