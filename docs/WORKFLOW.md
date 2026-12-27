# 问源 · 工作流、工具链与环境配置说明

本文件对应课程要求中的「工作流程图及各阶段说明，工具链、插件清单和环境配置说明」。

工作流总图见 README 的「工作流与架构」一节（`docs/ai-workflow.jpg`）。

## 1. 工作流六个阶段

| 阶段 | 输入 | 操作（AI / 人） | 输出 | 验收条件 | 工具衔接 |
| --- | --- | --- | --- | --- | --- |
| 1. 自然语言需求 | 小组讨论确定的项目目标与使用场景 | **人**：小组讨论确定需求；**AI**：辅助梳理、提出疑问、整理成条目 | 原始需求记录 | 需求条目覆盖目标功能，无明显遗漏 | 讨论记录 → 文档 |
| 2. 需求契约化 | 原始需求 | **AI**：提炼需求，生成结构化契约与 Given-When-Then 验收标准；**人**：审核需求范围、验收标准、功能边界 | 需求契约（README「需求契约」）+ AI 协作规范 `prompt_contract.md` | 验收标准清晰、可测试，能对应到测试文件 | README / Issue 模板（`.github/ISSUE_TEMPLATE/feature.yml`） |
| 3. 原型与设计 | 需求契约 | **AI**：辅助画页面草图、给出接口设计、数据表结构方案；**人**：确认页面流程、数据结构、技术栈（前端 + 后端） | 页面草图、接口说明、数据库设计（`docs/DESIGN.md`、`docs/architecture.png`） | 整体方案小组确认完毕 | 设计文档 + 架构图 |
| 4. 本地协同开发 | 设计文档 + 契约 | **AI**：辅助编写前端页面、后端接口、代码补全、报错调试；**人**：核对业务逻辑、抽查功能、代码规范 | 可运行的问源 Web 代码、本地自测记录 | 本地可以正常运行、基础功能可用 | VS Code + Git 本地仓库；`npm run dev`；`scripts/doctor.mjs` 自检 |
| 5. 版本协作 & PR | 可运行代码 | **AI**：辅助编写符合 Conventional Commits 的提交信息与 PR 描述；**人**：在特性分支开发、提交 PR、小组代码评审、决定合并 | commit 记录、PR 评审记录（`docs/REVIEW.md`、PR #1） | 评审通过，等待 CI 检查 | Git 分支 + GitHub PR；Issue 模板 / PR 模板 |
| 6. 测试 + CI 自动化 | PR / 代码变更 | **AI**：辅助编写单元测试、生成测试用例、分析报错日志；**人**：检查测试结果、排查 CI 流水线报错、确认测试是否达标 | 单元测试代码（`test/`）、接口冒烟结果、CI 运行结果（Actions） | 测试通过，CI 绿灯 | `npm test`、`npm run lint`、`npm run build`、`scripts/smoke-test.mjs`；GitHub Actions；缺陷跟踪用 GitHub Issues |

> 说明：图中的顺序是「先契约、再实现、后测试 + CI」；实际执行时 CI 从 PR 创建起就会运行，测试与实现通过 PR 反复迭代，这属于同一流程内的反馈循环。

## 2. 工具链清单

| 环节 | 工具 | 用途 / 约束 |
| --- | --- | --- |
| 编辑器 | VS Code | 本地开发、调试、Git 面板、集成终端 |
| AI 编程助手 | VS Code 内的对话式 AI 助手（课程环境使用 Codex 扩展） | 按契约生成代码与测试、分析报错；产出必须人工审阅 |
| 版本控制 | Git + GitHub | 分支、提交、PR；Conventional Commits |
| 需求 / 缺陷管理 | GitHub Issues（+ 仓库内 Issue 模板） | 需求 Issue 强制写 Given-When-Then；缺陷 Issue 记录现象、原因、修复与验证（见 Issue #2、#3、#4） |
| 运行时 | Node.js 22+（CI 与本地开发用 24） | ESM；内置 `node:sqlite` |
| 前端 | React 19、Vite 8、TypeScript、lucide-react | 构建与开发服务器 |
| 后端 | Express 5、`node:sqlite` | REST API 与数据持久化 |
| 测试 | Node 内置 `node:test` + `node:assert/strict` | 零依赖；`npm test` |
| 静态检查 | oxlint（`.oxlintrc.json`，react/typescript/oxc 插件） | `npm run lint`，当前 0 警告 |
| 构建 | `tsc -b` + `vite build` | `npm run build` |
| 持续集成 | GitHub Actions（`.github/workflows/ci.yml`） | push 到 main 与 PR 触发；Node 24；npm 缓存 |
| 质量约束 | 分支保护（required status checks） | main 合并前必须通过 CI 检查「测试 / 静态检查 / 构建」 |
| 辅助脚本 | `scripts/`（dev / doctor / validate-content / audit-* / smoke-test / ui-shots） | 启动、自检、内容审计、接口冒烟、截图 |

### 2.1 插件 / 扩展清单

| 名称 | 类型 | 是否必需 | 用途 |
| --- | --- | --- | --- |
| Codex（VS Code 扩展） | 编辑器扩展 | 使用 AI 协作时必需 | 在 VS Code 内对话式改代码、生成测试、分析错误 |
| VS Code 内置「源代码管理」与终端 | 编辑器内置 | 是 | 查看 diff、提交、推送、运行命令 |
| GitHub | 平台 / 仓库协作 | 是 | 仓库托管、PR、Actions、Issues |
| CC Switch（可选） | 桌面配置工具 | 否 | 按课程环境管理 AI 助手的模型供应商配置 |
| I Code Easy（可选） | API 网关 / 用量面板 | 否 | 按课程环境提供 API Key 与用量统计 |
| Microsoft Edge（无头模式） | 系统浏览器 | 否 | `scripts/ui-shots.mjs` 走 CDP 截图，无需安装额外插件 |

> 说明：Codex / CC Switch / I Code Easy 属于课程提供的 AI 接入方式；仓库本身的运行、测试与构建不依赖它们，只依赖 Node.js、npm、Git 与 GitHub。

## 3. 环境配置说明

### 3.1 前置条件

| 软件 | 版本 | 检查命令 |
| --- | --- | --- |
| Node.js | ≥ 22，推荐 24 | `node -v` |
| npm | 随 Node 安装 | `npm -v` |
| Git | 任意近期版本 | `git --version` |
| 浏览器 | 近两年的 Chrome / Edge / Firefox / Safari | — |
| 操作系统 | Windows 10/11 或 macOS 12+ | — |

### 3.2 启动步骤

```bash
git clone https://github.com/anan322764/wenyuan.git
cd wenyuan
npm install
npm run dev
```

`npm run dev` 会同时启动后端（`http://127.0.0.1:8787`）与前端（`http://127.0.0.1:5173`），两个服务就绪后自动打开浏览器。Windows 也可直接双击 `启动问源.bat`（纯 ASCII，避免 GBK 控制台拆行）。

生产模式：

```bash
npm run build
npm run serve      # http://127.0.0.1:8787
```

环境自检：

```bash
node scripts/doctor.mjs
```

### 3.3 环境变量

| 变量 | 默认值 | 作用 |
| --- | --- | --- |
| `WENYUAN_SECRET` | `wenyuan-dev-secret-please-change` | JWT 签名密钥；**正式部署必须覆盖** |
| `WENYUAN_DB` | `server/data/wenyuan.db` | SQLite 数据文件路径 |
| `WENYUAN_PORT` / `PORT` | `8787` | 后端监听端口 |
| Vite 开发端口 | `5173`（`strictPort`） | 前端开发服务器，`/api` 代理到 8787 |

### 3.4 目录与数据

- 首次启动自动创建 `server/data/` 与数据库文件（已 gitignore，不随仓库分发）；
- 内容表（`courses`、`chapters`、`units`、`knowledge_points`、`edges`、`questions`）每次启动清空重建，保证数据库与 `server/content/` 一致；
- 用户、会话、答题记录不受重建影响。

## 4. 自动化与工具衔接

| 触发 | 自动动作 | 配置位置 |
| --- | --- | --- |
| `npm run dev` | 检查端口与 Node 版本 → 拉起后端与前端 → 就绪后自动打开浏览器 → 任一退出即一起停止 | `scripts/dev.mjs` |
| `npm test` | 运行 `test/**/*.test.js` 下 30 个用例 | `package.json` |
| `npm run lint` | oxlint 检查（React / TypeScript / oxc 规则） | `.oxlintrc.json` |
| `npm run build` | `tsc -b` 类型检查 → `vite build` 产出 `dist/` | `package.json`、`vite.config.ts` |
| push 到 main / 任意 PR | 安装依赖 → 单元测试 → 静态检查 → 构建 → 功能测试（启动后端后执行 `scripts/smoke-test.mjs`），任一失败即红灯 | `.github/workflows/ci.yml` |
| 合并到 main 前 | 必须通过 CI 检查「测试 / 静态检查 / 构建」 | GitHub 分支保护 |
| 内容变更后 | `node scripts/validate-content.mjs` / `audit-content.mjs` 校验结构、id 唯一、引用关系 | `scripts/` |
| 接口验收 | `node scripts/smoke-test.mjs`（本地需先启动后端；CI 中自动启动后端执行） | `scripts/smoke-test.mjs` |
| 缺陷 | GitHub Issue 记录现象 / 原因 / 修复，修复提交与 PR 关联后关闭 | GitHub Issues |

## 5. 人机分工

| 活动 | AI 负责 | 人负责 |
| --- | --- | --- |
| 需求 | 把口语需求整理成 US / Given-When-Then，指出边界条件 | 确认业务意图，删掉臆造需求，决定范围 |
| 设计 | 给出模块划分、接口与表结构草案 | 确认技术栈与设计取舍 |
| 实现 | 生成代码、补全、解释报错 | 判断是否越权改动、是否符合编码规范 |
| 测试 | 生成正常 / 边界 / 异常用例 | 判断测试是否真的测到核心逻辑 |
| 协作 | 起草 commit message 与 PR 描述 | 拆分提交粒度、评审、决定合并 |
| CI | 生成 workflow、分析失败日志 | 判断失败是代码问题还是配置问题 |
| 质量 | 指出可疑点、给出修复建议 | 最终把关；红线：不让未审查代码进入 main |

## 6. 工作流的不足与改进

- 分支保护是在项目后期才补上的，早期 PR 的唯一一次 CI 红灯是在合并前人工拦下的；现在 main 已配置 required status checks；
- 代码审查以「自查 + 组内复核」为主，尚无第二人独立 review 的 GitHub 记录，后续应要求每个 PR 至少一名组员留下审查意见；
- 需求契约目前写在 README，规模变大后可迁移到 Issues / Projects 看板。
