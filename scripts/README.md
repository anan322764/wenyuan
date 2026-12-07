# scripts

| 文件 | 用途 | 运行前提 |
|---|---|---|
| `dev.mjs` | `npm run dev` 的实现：检查端口与 Node 版本 → 同时拉起后端（8787）与前端（5173）→ **两个服务就绪后再打开浏览器**；任一方退出即一起停止 | 已 `npm install` |
| `doctor.mjs` | 一键自检：Node 版本、依赖、内容文件、数据库、两个端口、两个服务是否就绪，并给出该做什么 | 无 |
| `find-textbooks.mjs` | 从国家中小学智慧教育平台目录下载教材清单，按学段/学科筛出书目并打印 contentId 与详情页地址 | 无 |
| `audit-content.mjs` | 内容深检：结构、id 唯一、题型白名单、题干/参考答案重复、页码顺序、中文标点、跨方向重合度、电子书覆盖 | 无 |
| `validate-content.mjs` | 校验 `server/content/` 里 13 门课的结构：每门 6 知识点 / 6 题、id 与章节单元对应、题与知识点一一对应、标准答案覆盖全部评分要素 | 无 |
| `audit-tracks.mjs` | 列出三个方向的课程与知识点，并检测跨方向同名课程及知识点重合度（判断内容是否重复用） | 无 |
| `audit-api.mjs` | 接口全量自检：39 个用例含鉴权、方向、会话、重复提交、报告字段、404 等异常输入 | 后端已启动 |
| `smoke-test.mjs` | 接口端到端自测：注册 → 登录 → 选方向 → 取课 → 建会话 → 提交答案 → 评分 → 结束 → 报告 → 切换方向 → 未登录 401 | 后端已启动 |
| `ui-shots.mjs` | 用无头 Edge + CDP 依次走完 10 个页面（含报告作答详情）并截图到 `docs/screens/` | 前后端均已启动 |
| `crop_ppt_images.py` | 从 `docs/screens/` 截图裁出 PPT 用的局部图 | 需要 Pillow |

## one-shot/

`one-shot/` 里的脚本都是**一次性**的历史工具，已经执行完毕，请勿重跑：

- `patch_*.py`：早期用「字符串替换 + 覆盖写文件」的方式把旧版界面改造成课程中心版。替换目标早已不存在，重跑会以 CRLF 覆盖 `src/App.tsx` 并破坏换行符统一。
- `make_annotated_guide.py`：为旧版截图画编号标注。对应的旧截图已删除，脚本不再可用。

保留它们只是为了留下改造过程的记录。当前界面以 `src/` 与 `docs/screens/` 为准。

## 常用命令

```powershell
node scripts/validate-content.mjs   # 内容结构自检
node scripts/smoke-test.mjs         # 接口自测（需 npm run server）
node scripts/ui-shots.mjs           # 重拍截图（需 npm run dev）
```
