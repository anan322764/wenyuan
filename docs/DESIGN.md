# 问源 · 软件设计文档

| 项 | 内容 |
| --- | --- |
| 关联需求 | [需求规格说明书](SPEC.md) |
| 架构图 | `docs/architecture.png`（见 README「系统架构」） |
| 工作流 | [WORKFLOW.md](WORKFLOW.md) |

## 1. 设计目标与约束

- **可测试**：评分、鉴权、内容完整性、报告汇总这些核心逻辑都写成纯函数或可注入依赖的模块，能用 `node:test` 覆盖；
- **无原生依赖**：数据库用 Node 内置 `node:sqlite`，不引入需要编译的扩展，`npm install` 在任何平台都能装成功；
- **前后端同源**：开发期由 Vite 代理 `/api` 到 8787，生产期由 Express 同时托管 `dist/` 与接口，避免跨域与鉴权细节；
- **内容以代码为准**：14 门课程存放在 `server/content/*.js`，服务启动时整表重建，数据库不会和代码漂移。

## 2. 总体架构

```
用户浏览器
   │  HTTP / JSON
   ▼
前端 SPA（React 19 + Vite 8，TypeScript）
   │  /api/*（开发期 Vite 代理 → 127.0.0.1:8787）
   ▼
后端 Node 24 + Express 5
   ├─ /api/auth/*    账号与令牌
   ├─ /api/courses*  课程与知识点
   ├─ /api/sessions* 训练、答题、报告
   └─ /api/me/*      个人方向与概览
   ▼
SQLite（node:sqlite，server/data/wenyuan.db）
   
GitHub Actions：push / PR → npm ci → npm test → npm run lint → npm run build → 功能测试
```

### 2.1 界面原型

原型以 10 张界面截图保存在 `docs/screens/`（可用 `node scripts/ui-shots.mjs` 重拍），覆盖从登录到报告的完整路径：

| # | 原型 | 截图 | 对应模块 / 接口 |
| --- | --- | --- | --- |
| 1 | 登录 / 注册 | [01-login.png](screens/01-login.png) | `src/App.tsx` 登录视图；`/api/auth/*` |
| 2 | 学习方向 | [02-track.png](screens/02-track.png) | 方向选择；`PATCH /api/me/track` |
| 3 | 课程中心 | [03-dashboard.png](screens/03-dashboard.png) | 课程卡片与统计；`GET /api/courses` |
| 4 | 知识点预览 | [04-knowledge.png](screens/04-knowledge.png) | 训练范围选择 |
| 5 | 知识图谱 | [05-graph.png](screens/05-graph.png) | `src/KnowledgeGraph.tsx`；图谱边 |
| 6 | 训练设置 | [06-setup.png](screens/06-setup.png) | 模式 / 题量 / 难度 |
| 7 | 闭卷答题 | [07-quiz.png](screens/07-quiz.png) | 会话与答题提交 |
| 8 | 要素反馈 | [08-feedback.png](screens/08-feedback.png) | `server/scoring.js` 的评分与反馈 |
| 9 | 训练报告 | [09-report.png](screens/09-report.png) | `summarizeAnswers()` 与 `buildReport()` |
| 10 | 报告详情 | [10-report-detail.png](screens/10-report-detail.png) | 逐题诊断、原文依据与追问 |

> 原型与当前实现保持一致；界面改动后重新运行 `scripts/ui-shots.mjs` 覆盖同一组截图，并在 `docs/REVIEW.md` 记录审查。

## 3. 模块职责

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 前端入口 | `src/main.tsx` | 挂载 React 应用 |
| 前端视图 | `src/App.tsx` | 登录/注册、方向选择、课程中心、训练设置、闭卷答题、报告等视图与状态 |
| 知识图谱 | `src/KnowledgeGraph.tsx` | 课程全景 / 章节 / 单元三级下钻、搜索、缩放、状态过滤 |
| 前端接口 | `src/api.ts` | `fetch` 封装、token 处理、请求类型定义 |
| 前端样式 | `src/App.css`、`src/index.css` | 页面样式与设计 token |
| 路由层 | `server/index.js` | REST 路由、鉴权中间件挂载、请求校验、错误码、生产静态资源托管 |
| 数据层 | `server/db.js` | 建表（`migrate`）、内容写入（`seedContent`）、启动引导（`bootstrap`），SQLite 连接与索引 |
| 鉴权 | `server/auth.js` | scrypt 口令哈希与校验、HS256 JWT 签发 / 校验、`requireAuth` 中间件 |
| 评分 | `server/scoring.js` | 要素匹配评分 `evaluate()`、混淆检测、报告汇总 `summarizeAnswers()`（纯函数） |
| 内容 | `server/content/*.js` | 14 门课程的结构化内容（章节、单元、知识点、图谱边、题目与评分要素） |
| 电子书 | `server/content/ebooks.js` | 按课程配置正版电子书外链，未配置返回 `null` |
| 脚本 | `scripts/dev.mjs`、`doctor.mjs`、`validate-content.mjs`、`audit-*.mjs`、`smoke-test.mjs` | 启动、自检、内容校验、接口冒烟、截图 |
| 测试 | `test/*.test.js` | 评分、鉴权、内容完整性、报告汇总 30 个用例 |

## 4. 数据模型

数据库共 9 张表，内容表启动时清空重建，用户数据不受影响。

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `users` | `id`、`username`(唯一)、`password`(salt:hash)、`track`、`created_at` | 账号；`track` 为空表示尚未选择方向 |
| `courses` | `id`、`track`、`title`、`subtitle`、`description`、`cover`、`sort_order` | 课程 |
| `chapters` | `id`、`course_id`、`name`、`short_name`、`page_range`、颜色、`sort_order` | 章节 |
| `units` | `id`、`chapter_id`、`name`、`short_name`、`sort_order` | 单元 |
| `knowledge_points` | `id`、`course_id`、`chapter_id`、`unit_id`、`name`、`summary`、`page`、`status`、`sort_order` | 知识点 |
| `edges` | `id`、`course_id`、`source`、`target`、`label`、`type` | 知识图谱关系（前后置、跨章等） |
| `questions` | `id`、`course_id`、`point_id`、`type`、`prompt`、`hint`、`reference`、`page`、`criteria_json`、`model_answer`、`follow_up`、`follow_up_answer`、`misconception_json` | 题目与评分要素（JSON 字段存数组） |
| `sessions` | `id`、`user_id`、`course_id`、`mode`、`difficulty`、`question_ids_json`、`elapsed_seconds`、`started_at`、`finished_at` | 一次训练会话 |
| `answers` | `id`、`session_id`、`question_id`、`answer`、`score`、`level`、`matched_json`、`missing_json`、`feedback`、`caution`、`created_at` | 逐题作答与评分；`UNIQUE(session_id, question_id)` 保证重复提交是更新 |

索引：`idx_points_course`、`idx_questions_point`、`idx_answers_session`、`idx_sessions_user`。

## 5. 接口设计

所有 `/api/*` 接口除注册 / 登录 / 健康检查外都需要 `Authorization: Bearer <token>`。

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 注册并返回 token 与用户 | 否 |
| POST | `/api/auth/login` | 登录 | 否 |
| GET | `/api/auth/me` | 当前用户 | 是 |
| PATCH | `/api/me/track` | 选择 / 切换学习方向 | 是 |
| GET | `/api/me/overview` | 训练次数、作答数、平均分 | 是 |
| GET | `/api/tracks` | 三个方向及课程数 | 否 |
| GET | `/api/courses?track=` | 某方向的课程列表 | 否 |
| GET | `/api/courses/:id` | 课程详情：章节、单元、知识点、图谱、电子书 | 否 |
| POST | `/api/sessions` | 创建训练会话并取题 | 是 |
| POST | `/api/sessions/:id/answers` | 提交单题答案，返回评分与原文 | 是 |
| POST | `/api/sessions/:id/finish` | 结束会话，返回报告 | 是 |
| GET | `/api/sessions/:id` | 读取某次会话的报告 | 是 |
| GET | `/api/reports/latest` | 最近一次报告 | 是 |
| GET | `/api/health` | 健康检查（课程数） | 否 |

### 5.1 关键接口契约：提交答案

请求：`POST /api/sessions/:id/answers`，body `{ questionId, answer }`。

响应中的评分对象即 `evaluate(question, answer)` 的返回值：

```json
{
  "score": 86,
  "level": "掌握扎实",
  "matched": ["生产力决定生产关系", "生产关系反作用于生产力"],
  "missing": ["上层建筑随之变革"],
  "feedback": "你已经说出了「……」，但还缺少对「……」的说明。补充这些条件后，答案会更完整。",
  "caution": null
}
```

### 5.2 错误约定

| 场景 | 状态码 | 示例 |
| --- | --- | --- |
| 未登录 / 令牌无效 | 401 | `{ "error": "未登录或登录已过期" }` |
| 参数校验失败 | 400 | 用户名长度、密码长度、方向非法 |
| 用户名重复 | 409 | 该用户名已被注册 |
| 资源不存在 | 404 | 课程 / 会话不存在 |
| 服务端异常 | 500 | `{ "error": "服务器内部错误" }` |

## 6. 关键流程

### 6.1 注册 / 登录 / 鉴权

1. 注册：校验用户名 2–20 字符、密码 ≥ 6 位 → 查重（409）→ `hashPassword()` 生成 `salt:hash` → 入库；
2. 登录：`verifyPassword()` 用 `timingSafeEqual` 比较 → `signToken({ sub, username })` 签发 HS256 JWT（7 天）；
3. 请求：`requireAuth` 解析 `Authorization: Bearer`，`verifyToken` 校验签名与过期时间，写入 `req.userId`。

### 6.2 答题与评分

1. `POST /api/sessions` 取题：按课程、模式和题量选知识点与题目，会话落库（`question_ids_json`）；
2. 提交答案：取出题目评分要素与误区配置 → `evaluate()`：
   - 归一化：小写、去空白与中英文标点；
   - 要素匹配：每个要素的任一别名命中即算命中；
   - 分数 = `round(覆盖率 × 82 + 完整度 × 14 + 命中奖励 4)`，并裁剪到 `[6, 96]`；
   - 等级：≥80 掌握扎实，≥50 基本掌握，其余需要复习；
   - 混淆提醒：命中触发词且未答出正确要素时返回 `caution`；
3. 评分结果写入 `answers`（同一会话同一题重复提交覆盖）。

### 6.3 报告汇总

`POST /api/sessions/:id/finish` 与 `GET /api/sessions/:id` 都通过 `buildReport()` 组装报告：路由负责查会话、题目与作答，统计部分交给 `summarizeAnswers(items)`（纯函数）：

- 只统计 `score` 非空的题（未作答不计入平均分）；
- 平均分四舍五入；掌握 = score ≥ 80；需复习 = score < 60；
- 覆盖知识点 = 已作答题目 `pointId` 去重计数；弱项 = score < 60 的题，保持原顺序。

## 7. 设计取舍

| 选择 | 理由 | 代价 |
| --- | --- | --- |
| 用 `node:sqlite` 而不是 better-sqlite3 | 零原生编译，跨平台安装稳定 | 依赖 Node ≥ 22 |
| 评分做成纯函数 | 可单测、可复现；反馈文案与分数分开验证 | 前端仍需读取题目原文用于展示 |
| 内容放代码而不是后台管理 | 版本可追溯、测试可校验、启动重建保证一致 | 改内容要改代码并发版 |
| Vite 代理 + 生产同源托管 | 开发简单、无 CORS、鉴权头不加跨域配置 | 生产需先 build |
| 大型单文件组件 `App.tsx` | 原型期迭代快，状态集中 | 视图多时维护成本上升，后续可拆视图与 hooks |
| 统计抽成 `summarizeAnswers` | 口径统一、可测试 | 额外一层函数调用 |

## 8. 可扩展点

- 新增课程 / 题目：只改 `server/content/`，测试会校验规模、id 唯一与引用完整性；
- 新增评分规则：修改 `server/scoring.js`，补充 `test/scoring.test.js` 用例；
- 新增报告指标：在 `summarizeAnswers()` 中扩展，路由无需改动；
- 新接口：沿用 `requireAuth` 与统一错误格式，并在 README「API」表登记。
