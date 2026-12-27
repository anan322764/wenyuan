# 问源 · 测试报告

| 项 | 内容 |
| --- | --- |
| 测试对象 | `main` 分支（`166e237` 及之后的过程文档提交不影响功能） |
| 测试框架 | Node 内置 `node:test` + `node:assert/strict` |
| 运行命令 | `npm test`（CI 相同） |
| 最近结果 | 30 个用例，30 通过 / 0 失败 |
| CI | GitHub Actions，`.github/workflows/ci.yml` |

## 1. 测试策略

| 层次 | 范围 | 工具 | 是否自动化 |
| --- | --- | --- | --- |
| 单元测试 | 评分算法、混淆检测、口令哈希、JWT 与鉴权中间件、内容数据完整性、报告汇总 | `node:test` | 是（CI 运行） |
| 静态检查 | 代码规范与常见错误（React / TypeScript / oxc 规则） | oxlint | 是（CI 运行） |
| 构建检查 | 类型检查与前端打包 | `tsc -b` + `vite build` | 是（CI 运行） |
| 内容校验 | 结构、id 唯一、引用关系、答案覆盖 | `scripts/validate-content.mjs`、`audit-content.mjs` | 手动 / 可按需接入 |
| 接口冒烟 | 注册 → 登录 → 选方向 → 取课 → 建会话 → 答题 → 评分 → 结束 → 报告 | `scripts/smoke-test.mjs`（CI 中先启动后端，再执行） | 是（CI 运行） |
| 界面巡检 | 10 个页面截图（登录、方向、课程、知识点、图谱、设置、答题、反馈、报告、报告详情） | `scripts/ui-shots.mjs` | 手动，产物在 `docs/screens/` |

## 2. 单元测试用例

### 2.1 `test/scoring.test.js`（8 个）

| # | 用例 |
| --- | --- |
| 1 | US-1 评分：要素全覆盖时得高分并判定为掌握扎实 |
| 2 | US-1 评分：空答案拿到下限分并给出引导式反馈 |
| 3 | US-1 评分：部分命中时列出缺失要素，反馈里点名已答出的要素 |
| 4 | US-1 评分：忽略空格与中英文标点，比较前统一小写 |
| 5 | US-1 评分：分数被限制在 6–96 之间，不会出现 0 分或满分 |
| 6 | US-2 混淆检测：命中误区触发提醒，同时答出正确要素则不提醒 |
| 7 | US-2 混淆检测：题目没有配置误区时永远不提醒 |
| 8 | US-1 评分：返回结构稳定，matched 与 missing 都是要素名称数组 |

### 2.2 `test/auth.test.js`（8 个）

| # | 用例 |
| --- | --- |
| 1 | US-3 口令：同一密码两次哈希结果不同（盐随机），但都能校验通过 |
| 2 | US-3 口令：错误密码与损坏的哈希记录一律拒绝 |
| 3 | US-4 令牌：签发后能被验证，负载里带上 sub 与过期时间 |
| 4 | US-4 令牌：篡改负载或签名后验证失败 |
| 5 | US-4 令牌：格式非法或缺失时返回 null，而不是抛异常 |
| 6 | US-4 中间件：没有 Bearer 头时返回 401，不把请求放行 |
| 7 | US-4 中间件：令牌有效时写入 req.userId 并放行 |
| 8 | US-4 中间件：令牌无效时返回 401 |

### 2.3 `test/content.test.js`（7 个）

| # | 用例 |
| --- | --- |
| 1 | US-5 内容：共 14 门课，三个方向分别是 4 / 5 / 5 门 |
| 2 | US-5 内容：每门课都是 6 个知识点、10 道题，合计 84 / 140 |
| 3 | US-5 内容：课程、知识点、题目的 id 全局唯一 |
| 4 | US-5 内容：每道题的知识点与章节引用都能在课程内找到 |
| 5 | US-6 评分要素：每道题至少 1 条要素，每条要素都有名称与别名 |
| 6 | US-6 评分要素：配置了误区的题目必须同时给出触发词与正确要素 |
| 7 | US-7 电子书：只有配置了正版链接的高中课程可以跳转 |

### 2.4 `test/report.test.js`（7 个，PR #1 新增）

| # | 用例 |
| --- | --- |
| 1 | US-8 汇总：空数据返回全 0，不会除零得到 NaN |
| 2 | US-8 汇总：未作答的题不计入平均分与题数 |
| 3 | US-8 汇总：平均分四舍五入到整数 |
| 4 | US-8 汇总：80 分算掌握，60 分不算需复习，59 分才算 |
| 5 | US-8 汇总：覆盖知识点按 pointId 去重 |
| 6 | US-8 汇总：弱项保持原顺序，且不修改入参 |
| 7 | US-8 汇总：全部满分时掌握数等于作答数，弱项为空 |

## 3. 执行结果

### 3.1 本地（Windows，Node v24.22.0）

```text
$ npm test
ℹ tests 30
ℹ pass 30
ℹ fail 0

$ npm run lint
Found 0 warnings and 0 errors.

$ npm run build
✓ built in 2.01s
```

### 3.2 CI 运行记录（GitHub Actions）

| # | 触发 | 提交 | 结果 | 链接 |
| --- | --- | --- | --- | --- |
| 1 | push main | `6acf394` | ❌ failure | https://github.com/anan322764/wenyuan/actions/runs/47740484986 |
| 2 | PR #1 | `1d6a505` | ❌ failure | https://github.com/anan322764/wenyuan/actions/runs/47740751588 |
| 3 | push main | `5ab9dd2` | ✅ success | https://github.com/anan322764/wenyuan/actions/runs/47753443301 |
| 4 | PR #1 | `854e129` | ✅ success | https://github.com/anan322764/wenyuan/actions/runs/47753460237 |
| 5 | 合并后的 main | `e08e10c` | ✅ success | https://github.com/anan322764/wenyuan/actions/runs/47753709122 |

- 前两次失败的原因与修复见 [Issue #2](https://github.com/anan322764/wenyuan/issues/2)：`node --test` 把 `scripts/smoke-test.mjs` 当成测试文件执行，而它需要手工启动的后端服务；
- 修复提交 `5ab9dd2` 将测试脚本收窄为 `node --test "test/**/*.test.js"`；
- CI 配置：Node 24、`npm ci`、`npm test`、`npm run lint`、`npm run build`，以及「功能测试（接口冒烟）」步骤（启动后端 → 等待 `/api/health` → 执行 `node scripts/smoke-test.mjs`）。

> 后续的过程文档 PR 与功能改动 PR 同样会触发 CI，结果可在对应 PR 的 Checks 中查看。

## 4. 功能验收（手工走查）

按以下路径逐项验收，截图见 `docs/screens/`：

| 步骤 | 验收点 | 截图 |
| --- | --- | --- |
| 注册 / 登录 | 用户名 2–20 字符、密码 ≥ 6 位；错误提示可见 | `01-login.png` |
| 选择方向 | 首次登录必须选择；之后可切换 | `02-track.png` |
| 课程中心 | 只显示当前方向课程，统计数字来自数据库 | `03-dashboard.png` |
| 知识点预览 | 勾选范围、全选、清空、一键选薄弱点 | `04-knowledge.png` |
| 知识图谱 | 三级下钻、搜索、缩放、状态过滤 | `05-graph.png` |
| 训练设置 | 四种模式（逐字背诵 / 理解复述 / 随机抽查 / 连续追问）、题量 4–10、难度三档 | `06-setup.png` |
| 闭卷答题 | 提交前隐藏原文；作答输入正常 | `07-quiz.png` |
| 要素批改 | 分数、matched / missing、反馈、混淆提醒、原文依据、追问 | `08-feedback.png` |
| 训练报告 | 平均分、掌握 / 待复习、用时、逐题诊断、下一轮建议 | `09-report.png`、`10-report-detail.png` |

接口冒烟（本地 8787 端口；CI 中会启动后端自动执行）：

```text
$ node scripts/smoke-test.mjs
注册 → 登录 → 选方向 → 取课 → 建会话 → 提交答案 → 评分 → 结束 → 报告 → 切换方向 → 未登录 401
```

## 5. 缺陷记录

| Issue | 现象 | 根因 | 修复 | 验证 |
| --- | --- | --- | --- | --- |
| [#2](https://github.com/anan322764/wenyuan/issues/2) | CI 的「单元测试」步骤失败，日志指向 `scripts/smoke-test.mjs` | `node --test` 默认把 `-test.mjs` 结尾的脚本也当测试，而该脚本需要本机服务 | `5ab9dd2` 收窄 `npm test` 范围 | run #3、#4、#5 均为 success |
| [#3](https://github.com/anan322764/wenyuan/issues/3) | 报告统计逻辑内联在路由中，无法单测 | `buildReport()` 直接计算平均分 / 掌握数 / 弱项 | PR #1 抽出 `summarizeAnswers()`，新增 7 个用例 | `npm test` 30/30（`e08e10c` 之后） |
| [#4](https://github.com/anan322764/wenyuan/issues/4) | main 无分支保护，CI 红灯仍可合并 | 未配置分支保护 | 为 main 启用 required status checks | PowerShell / API 查询 `protected: true` |

## 6. 已知限制

- 题目与知识点为教材口径的示例内容，正式题库仍需教研审核；
- 电子书仅外链，页码范围按教材结构估算，可能与具体版本略有偏差；
- 部分课程存在「单元没有知识点」的情况，阅读器会跳过这些单元，因此每本书 8–9 页不等；
- 尚未实现错题本、间隔重复调度、教师端与多设备同步；
- 前端缺少组件级自动化测试，界面回归依赖截图脚本与手工走查。

## 7. 结论

- 核心逻辑（评分、鉴权、内容完整性、报告汇总）均有单元测试覆盖，30/30 通过；
- 静态检查与构建均通过，CI 在 main 与 PR 上为绿灯；
- 接口冒烟（功能测试）在 CI 中自动执行：启动后端 → 等待 `/api/health` → 运行 `scripts/smoke-test.mjs`；
- 发现的缺陷均已在 Issue 中记录并验证修复。
