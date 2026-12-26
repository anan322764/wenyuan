# 问源 · 编码规范

| 项 | 内容 |
| --- | --- |
| 适用范围 | `src/`、`server/`、`scripts/`、`test/`、`docs/` |
| 机器检查 | oxlint（`.oxlintrc.json`）、TypeScript（`tsc -b`）、`node --test` |
| AI 协作 | 见 [prompt_contract.md](../prompt_contract.md) |

## 1. 语言与运行时

- 前端：TypeScript + React 19，入口 `src/main.tsx`；
- 后端与脚本：ESM（`package.json` 中 `"type": "module"`），Node.js ≥ 22；
- 数据库：Node 内置 `node:sqlite`，不引入需要原生编译的数据库驱动；
- 不轻易新增第三方依赖；确需新增时在 PR 中说明理由与替代方案。

## 2. 目录与命名

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 目录 | 小写、连字符 | `server/content/`、`docs/screens/` |
| 普通 JS / TS 文件 | 小写、连字符或单词 | `scoring.js`、`validate-content.mjs` |
| React 组件文件 | 大驼峰 | `App.tsx`、`KnowledgeGraph.tsx` |
| 测试文件 | `*.test.js`，放在 `test/` | `scoring.test.js` |
| 函数 / 变量 | 小驼峰 | `evaluate`、`summarizeAnswers`、`createTask` 式命名 |
| 模块级常量 | 全大写下划线 | `COURSE_EBOOK`、`DB_PATH` |
| 配置对象 / 局部常量 | 小驼峰 | `modeMeta`、`GROUP_LABELS` 式的语义名 |
| 内容 id | 方向前缀 + 编号 | `hs-1`（高中）、`col-1`（大学）、`pg-1`（考研）；知识点 `hs-1-p1`、题目 `hs-1-q1` |
| 数据库表 / 字段 | 小写下划线 | `knowledge_points`、`criteria_json` |
| API 路径 | 小写、资源复数 | `/api/courses/:id`、`/api/sessions/:id/answers` |

## 3. 代码风格

- 缩进 2 个空格；行尾 LF；编码 UTF-8；文件末尾保留换行；
- 语句末尾**不加分号**；字符串用单引号（需要插值时用模板字符串）；
- 导入顺序：`node:` 内置模块 → 第三方包 → 本地相对路径，组间空一行；
- 不加不必要的空行与注释；单行避免过长，按逻辑断行；
- 注释用中文，解释「为什么」而不是复述「是什么」；对外导出的函数写 JSDoc（参数、返回值、约束）；
- 样式由 oxlint 兜底：默认不新增 `eslint-disable` / 关闭规则，确需关闭要在 PR 说明理由；
- 前端组件保持无副作用渲染：副作用放 `useEffect`，不直接改 props；
- 时间、随机数等外部依赖尽量通过参数注入（如 `now`、`today`），保证可测试。

## 4. 错误处理与输入校验

- 校验放在边界（路由入口 / 命令行入口），领域函数遇到非法输入抛出明确错误；
- 错误信息面向使用者：中文，说清**哪里错了、怎么改**（如「用户名需要 2–20 个字符」）；
- 不吞异常：`catch` 要么转换为可理解的错误，要么记录后重新抛出；
- 内部错误不向前端返回堆栈；统一返回 `{ "error": "..." }`；
- SQL 一律使用参数绑定（`db.prepare('... WHERE id = ?').get(id)`），不拼接用户输入；
- 不提交密钥、个人数据、数据库文件；`WENYUAN_SECRET` 只能用环境变量在部署时覆盖；
- 外链只允许 `https?://`，防止 `javascript:` 等协议注入（见 `server/content/ebooks.js`）。

## 5. 测试规范

- 框架：Node 内置 `node:test` + `node:assert/strict`，零依赖；
- 位置与命名：`test/<模块>.test.js`；测试名以需求编号开头（`US-1 …`），便于回溯契约；
- 每个用例覆盖正常路径 + 至少一个边界 / 异常路径（空值、越界、格式错误、重复提交）；
- 断言要具体：校验返回值字段与错误类型，不只是「不报错」；
- 纯函数优先；需要文件 / 数据库的测试用临时目录并在结束后清理；
- **禁止为了通过测试而改断言**：契约变更时，同步更新 README「需求契约」与测试，并在 PR 说明；
- `npm test` 只扫描 `test/**/*.test.js`，不把 `scripts/smoke-test.mjs` 这类手工脚本当成测试。

## 6. 提交规范（Conventional Commits）

```
<type>(<scope>): <一句话说明>
```

| type | 用途 | 示例 |
| --- | --- | --- |
| feat | 新功能 | `feat(report): 把报告汇总抽成 summarizeAnswers 纯函数` |
| fix | 缺陷修复 | `fix(ci): 测试脚本只扫描 test/ 目录` |
| test | 只改测试 | `test(auth): 覆盖口令哈希与 JWT 签发校验` |
| docs | 只改文档 | `docs: 添加 AI 工作流图与系统架构图` |
| ci | CI 配置 | `ci: 添加 GitHub Actions 流水线` |
| chore | 脚手架、模板、工具 | `chore(github): 添加 Issue 与 PR 模板` |
| refactor | 不改变行为的重构 | `refactor(report): 抽取报告汇总纯函数` |

要求：

- 一次提交只做一件事，能单独回滚；
- 标题不超过 72 个字符；正文说明「为什么」（可省略）；
- 中文描述，前后一致；
- 需求相关提交在正文或 PR 中引用 US 编号 / Issue 编号。

## 7. 分支与 PR

- `main` 始终可运行、CI 为绿；所有改动通过 PR 进入；
- 分支命名：`feat/<主题>`、`fix/<主题>`、`docs/<主题>`；
- 合并前：
  - CI 必须通过（分支保护要求「测试 / 静态检查 / 构建」）；
  - 至少一次人工评审，意见与处理结果记录在 `docs/REVIEW.md` 或 PR 评论中；
  - PR 描述包含：变更说明、关联需求 / Issue、**AI 贡献比例**、自测方式、明确没做的事；
- 不允许直接向 main 强推；历史改写仅限个人特性分支，并使用 `--force-with-lease`。

## 8. AI 协作规范（摘要）

完整版见 `prompt_contract.md`，要点：

1. 先读契约（README 的 US + Given-When-Then）再写代码；
2. 先写测试，再写实现；
3. 只改与需求相关的文件，不擅自新增依赖；
4. 不编造 API / 字段；不确定就说明；
5. AI 产出必须人工审阅后提交；PR 里如实填写 AI 贡献比例；
6. 禁止修改断言把测试凑绿；禁止改内容数据去迁就代码。

## 9. 质量门禁

| 命令 | 检查内容 | 要求 |
| --- | --- | --- |
| `npm test` | 30 个单元测试 | 全部通过 |
| `npm run lint` | oxlint（React / TypeScript / oxc 规则） | 0 warnings / 0 errors |
| `npm run build` | `tsc -b` + `vite build` | 构建成功 |
| CI | 上述三项在 push / PR 上自动执行 | 绿灯才可合并 |
| Issue | 缺陷记录现象、原因、修复与验证 | 修复后关闭 |

## 10. 提交前自查清单

- [ ] 改动只涉及本次需求，没有顺手重构无关代码
- [ ] 新增 / 修改的逻辑有对应测试，测试名以 US 编号开头
- [ ] `npm test`、`npm run lint`、`npm run build` 本地通过
- [ ] 没有提交 `node_modules`、`dist`、`server/data`、密钥
- [ ] 提交信息符合 Conventional Commits，粒度合适
- [ ] PR 描述填写了 AI 贡献比例与「没有做的事」
