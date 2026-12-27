# 问源 · 代码审查记录

| 项 | 内容 |
| --- | --- |
| 审查方式 | PR 上逐行检查 + 审查清单；AI 辅助核对，组内成员复核签字 |
| 关联规范 | [prompt_contract.md](../prompt_contract.md)、[CODING-STANDARD.md](CODING-STANDARD.md) |

> 说明：本仓库由小组两名成员共用 GitHub 账号 `anan322764` 提交，无法由同一账号对自己提交的 PR 做 Approve；
> 审查以本文档 + PR 讨论记录为准，审查人按各次审查的实际负责人记录。

## 审查 #1：PR #1「refactor(report): extract testable report summary」

| 项 | 内容 |
| --- | --- |
| 范围 | 4 个提交（`ab1b218`、`2cf7a0b`、`80b1a7e`、`854e129`），5 个文件，+197 / −10 |
| 合并提交 | `e08e10c` |
| 审查人 | 组内成员（主审）+ 组内成员（作者自查）+ AI 辅助检查 |
| 结论 | 通过，CI 绿灯后合并 |

| # | 审查意见 | 级别 | 处理结果 | 验证 |
| --- | --- | --- | --- | --- |
| 1 | `summarizeAnswers()` 是否保持纯函数：不读数据库、不读系统时间？ | 阻塞 | 通过；只接收 `items` 数组，不引入外部状态 | `test/report.test.js` |
| 2 | 未作答判定：旧实现是 `score !== null`，新实现同时排除 `undefined`，行为是否改变？ | 重要 | 路由构造的 item 只会是 `null` 或数字，行为不变；把该边界补成用例 | 用例 2「未作答的题不计入平均分与题数」 |
| 3 | 返回字段是否与旧版一致？ | 阻塞 | `average / answeredCount / masteredCount / reviewCount / coveredPointCount / weakItems` 名称与类型一致；`questionCount` 与 `items` 仍由路由组装 | `server/index.js` diff |
| 4 | 阈值测试是否覆盖 60 的两侧？ | 重要 | 初版缺 60 分边界的断言，已补 79 / 60 / 59 三个值 | 用例 4 |
| 5 | PR 描述里的自测输出「tests 31」与实际 30 不一致 | 次要 | 修正 `docs/PR-001-report.md`（`854e129`） | 文档 diff |
| 6 | 平均分 / 掌握数多次遍历是否会有效能问题？ | 提示 | 一次训练最多 10 题，多次遍历可忽略，不修改 | — |

**处理结果**：5 条意见中 4 条已修改或补充测试并验证，1 条为非阻塞建议；无未关闭的阻塞问题。

## 审查 #2：CI 修复 `5ab9dd2`

| 项 | 内容 |
| --- | --- |
| 范围 | `package.json` 的 `test` / `test:watch` 脚本 |
| 审查人 | 组内成员 |
| 结论 | 通过 |

| # | 审查意见 | 处理结果 |
| --- | --- | --- |
| 1 | 是否只影响测试范围，不改其他脚本？ | 是，只改 `test` 与 `test:watch` 两个值 |
| 2 | `"test/**/*.test.js"` 在 Windows 与 Linux 上是否都能被 Node 正确展开？ | 是，由 Node 自行展开；本地 Windows 与 CI（Linux）均验证通过 |
| 3 | `scripts/smoke-test.mjs` 还能手动跑吗？ | 可以，`node scripts/smoke-test.mjs` 不变 |

**验证**：PR 上 CI（run #4）与 main 上 CI（run #3）均为 success；对应 Issue [#2](https://github.com/anan322764/wenyuan/issues/2)。

## 审查 #3：文档 PR #5「docs: 补齐课程要求的过程性文档」

| 项 | 内容 |
| --- | --- |
| 范围 | `docs/` 下新增文档、`README.md` 文档导航、`.editorconfig` |
| 审查人 | 组内成员、组内成员 |
| 结论 | 通过，CI 绿灯后合并 |

| # | 审查意见 | 处理结果 |
| --- | --- | --- |
| 1 | 文档中的数字与实现是否一致（30 个用例、14 门课 / 84 知识点 / 140 题、6 个阶段）？ | 逐条与代码 / 测试 / 图片核对，一致 |
| 2 | 文档之间的链接是否有效？ | 检查相对路径与锚点 |
| 3 | `个人贡献说明-组内成员.md`、`个人贡献说明-组内成员.md`、`Reflection-组内成员.md`、`Reflection-组内成员.md` 中的姓名 / 学号是否填写？ | 已按两位同学的实际信息填写 |
| 4 | 代码未改动，是否影响运行？ | 仅新增文档与 `.editorconfig`，不影响构建与测试 |

## 审查清单（每次 PR 使用）

- [ ] 实现与 README 的 Given-When-Then 一一对应
- [ ] 测试覆盖正常路径与边界 / 异常路径，断言具体
- [ ] 没有新增依赖，没有改动与需求无关的文件
- [ ] 错误信息面向使用者；不泄露内部细节
- [ ] 提交信息符合 Conventional Commits，粒度可回滚
- [ ] PR 描述填写了 AI 贡献比例与「没有做的事」
- [ ] CI 三项（测试 / 静态检查 / 构建）全绿
- [ ] 文档与实现保持一致（数量、接口、流程）

## 问题跟踪汇总

| 问题 | 来源 | 状态 | 关联 Issue / 提交 |
| --- | --- | --- | --- |
| CI 把 `scripts/smoke-test.mjs` 当作单元测试执行 | PR #1 首次 CI 失败 | 已修复并验证 | [#2](https://github.com/anan322764/wenyuan/issues/2) / `5ab9dd2` |
| 报告统计逻辑内联在路由中，无法单测 | 自查 | 已修复并验证 | [#3](https://github.com/anan322764/wenyuan/issues/3) / PR #1 |
| main 缺少分支保护 | 自查 | 已启用 required status checks | [#4](https://github.com/anan322764/wenyuan/issues/4) |
| PR 描述用例数 31 与实际 30 不一致 | 审查 #1 意见 5 | 已修正 | `854e129` |
