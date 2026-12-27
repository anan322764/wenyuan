# 问源 · 提交要求对照表

依据《软件工程课程个人大作业要求》，逐项列出对应的过程性文件与成果，便于核对。

## 1. 过程性文件

| 课程要求 | 对应材料 | 位置 |
| --- | --- | --- |
| 工作流程图及各阶段说明 | 工作流图 + 六阶段表（输入 / 操作 / 输出 / 验收条件、人机分工、工具衔接） | [README「工作流与架构」](../README.md)、[ai-workflow.jpg](ai-workflow.jpg)、[WORKFLOW.md](WORKFLOW.md) |
| 工具链、插件清单和环境配置说明 | 工具链表、插件 / 扩展清单、环境变量、端口、启动步骤、自动化表 | [WORKFLOW.md](WORKFLOW.md) 第 2–4 节 |
| 需求规格说明书及验收标准 | 范围 / 边界、角色、功能与非功能需求、变更记录；US-1 ~ US-8 的 Given-When-Then | [SPEC.md](SPEC.md)、[README 需求契约](../README.md) |
| 软件设计文档和架构图（含设计原型） | 架构图、界面原型（10 张截图）、模块职责、接口、数据模型、关键流程、设计取舍 | [DESIGN.md](DESIGN.md)、[architecture.png](architecture.png)、[screens/](screens/) |
| 编码规范；AI 如何参与开发、由谁审核代码 | 编码规范、AI 协作规范、审查人记录 | [CODING-STANDARD.md](CODING-STANDARD.md)、[prompt_contract.md](../prompt_contract.md)、[REVIEW.md](REVIEW.md) |
| AI 协作规范、关键提示词和交互记录 | 关键提示词 P1–P9、交互时间线、翻车与修正 | [prompt_contract.md](../prompt_contract.md)、[AI-INTERACTION.md](AI-INTERACTION.md) |
| 项目实践总结与个人反思 | 每位同学一份，结尾含「对未来 AI 支持下的软件开发及软件工程发展的基本判断」 | [Reflection-组内成员.md](Reflection-组内成员.md)、[Reflection-组内成员.md](Reflection-组内成员.md) |
| 个人贡献说明（每位同学独立提交） | 每位同学一份；另附 Word 版 | [个人贡献说明-组内成员.md](个人贡献说明-组内成员.md)、[个人贡献说明-组内成员.md](个人贡献说明-组内成员.md)、[个人材料（Word）](个人材料/) |
| Git 提交、分支与合并请求（PR）记录 | 提交历史（Conventional Commits）、特性分支、PR #1 / #5 / #6、`main` 分支保护 | GitHub 仓库的 Commits / Pull requests 页 |
| 代码审查意见及处理结果 | 3 次审查的意见、级别、处理与验证，问题跟踪汇总 | [REVIEW.md](REVIEW.md)（另见 PR 评论） |
| 测试用例 | 30 个单元测试；内容校验与接口冒烟脚本 | [test/](../test/)、[scripts/smoke-test.mjs](../scripts/smoke-test.mjs) |
| 测试报告 | 用例清单、执行结果、CI 运行记录、缺陷记录、已知限制 | [TEST-REPORT.md](TEST-REPORT.md) |
| 持续集成（CI）运行记录 | GitHub Actions：单元测试 → 静态检查 → 构建 → 功能测试（接口冒烟） | [Actions](https://github.com/anan322764/wenyuan/actions) |
| 缺陷跟踪与修复验证 | Issue #2（CI 误执行 smoke 脚本）、#3（报告统计逻辑内联）、#4（分支保护） | [Issues](https://github.com/anan322764/wenyuan/issues) |

## 2. 最终软件成果

| 课程要求 | 对应材料 | 位置 |
| --- | --- | --- |
| 可运行的软件（或可访问的部署地址） | 本地运行：`npm install && npm run dev`（前端 5173 / 后端 8787）；生产：`npm run build && npm run serve` | [README 快速开始](../README.md) |
| 安装、部署和使用说明 | 快速开始、生产模式、`启动问源.bat`、`scripts/doctor.mjs` 自检、功能与按键说明 | [README](../README.md)、[scripts/README.md](../scripts/README.md)、[问源功能与按键说明.md](../问源功能与按键说明.md) |

## 3. 其他要点

| 要求 | 对应材料 |
| --- | --- |
| 先确认需求规格和验收标准，再设计、编码和测试；需求变化时更新规格 | [SPEC.md](SPEC.md) 的需求范围与变更记录（US-8 由 PR #1 引入） |
| 说明工具和插件如何衔接、自动执行任务 | [WORKFLOW.md](WORKFLOW.md) 第 4 节「自动化与工具衔接」、`.github/workflows/ci.yml` |
| 评分侧重流程执行与软件质量 | [REVIEW.md](REVIEW.md)、[TEST-REPORT.md](TEST-REPORT.md)、Issue 与 PR 记录 |
| 每位同学的作业总结结尾写一句基本判断 | [Reflection-组内成员.md](Reflection-组内成员.md)、[Reflection-组内成员.md](Reflection-组内成员.md) 的最后一节 |
