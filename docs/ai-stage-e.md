# 阶段 E 交付说明

本页保留阶段 E 初版记录；2026-12-01 的新版布局、精简提示词、思考开关及真机键盘验证见 [AI 对话体验更新](ai-chat-ux.md)。

## 实现与边界

- 五层消息固定顺序：系统规则、完整命盘、本次参考资料、可选历史、当前关注与问题。默认总字符预算 48,000，参考资料预算 6,000，最多 8 条；历史按设置中的消息数上限成对保留，超预算删除最早整轮。即使固定数据超过预算，也完整保留命盘与当前问题。
- 命盘直接使用 `generateSettingsChart` 的四化替换结果；当前宫位和运限放入最后的 user 消息。手机入口携带当前关注。思考过程、失败和停止的回答不会进入历史。
- 构建时从天纪 entries、古籍、格局规则、合盘知识、康奈尔笔记生成 4,343 条静态资料。笔记按章节与约 1,000 字切块，出处保留文件行号/标题及正文中的时间码；天纪保留集数、时间码。检索在本机执行，无向量服务。
- 引用检查覆盖缺少引用、部分段落缺少引用、引用不在本次资料内，红色提示待核查；不能证明语义得到资料支持，也不能杜绝模型通识。古籍整理、汇编和笔记保留来源类别。
- IndexedDB 从 v1 升至 v2，保留 persons/meta，新增按人物索引的 conversations。删除人物同时删除其对话。API Key 不写入对话或上下文。
- 2026-12-01 按[官方模型文档](https://api-docs.deepseek.com/quick_start/pricing/)更新：默认 `deepseek-flash`（当前为 DeepSeek-V4.1-Flash-1017），可选 `deepseek-v4-pro` 或自定义模型。官方地址下保存的 `deepseek-chat`、`deepseek-reasoner` 及旧 Flash ID 在读取时迁移到 `deepseek-flash`，保存后写入新 ID；第三方地址及自定义模型保持原值。应用默认快速回答，用户可开启深度思考，思考过程折叠展示。

## 测试清单

本次模型更新验证：`npm run typecheck`、`npx tsx scripts/regression/settings.test.ts`、`npx tsx scripts/regression/ai.test.ts`、`npm run test:ai-ui` 通过。覆盖旧设置迁移及保存、第三方地址保留、两处模型选项和 Flash/Pro 实际请求 ID；接口由 mock 拦截，未使用真实 Key。

2026-12-01 实跑结果：`npm run typecheck`、`npm test`（31 个回归脚本）、`npm run build`、`npm run format`、`npm run test:ai-ui` 均通过。全量回归中曾发现组件 CSS 直接导入造成 Node 渲染测试失败，已改为应用 layout 加载样式并完整重跑通过。

- `npm run typecheck`：TypeScript 检查。
- `npm test`：原有回归及 AI 回归；未修改引擎与引擎测试。
- `npm run build`：先重建离线索引，再生成静态页面，包括 `/ai/`。
- `npm run format`：包含全部新增源码、索引、脚本与本文档。
- `scripts/regression/ai.test.ts`：确定性命盘、庚年替换、事件、十二宫、任意预算保留命盘、前缀稳定、单问/历史/成对裁剪、五类资料/预算/引用、UTF-8 分片/CRLF/CR/[DONE]/reasoning、无 Key/401/429/500/CORS/坏 JSON/提前断流/请求中止、v1 数据迁移、人物隔离、删除与已删除人物保存失败。
- `npm run test:ai-ui`：隔离浏览器上下文中运行，全部网络响应为 mock；验证桌面/手机、浅深色、发送/实际消息抽屉、单问/历史、前缀稳定、reasoning 不回填、持久化/新建/切换/删除、无 Key/停止、无横向溢出与页面异常。

UI 测试先启动 `npm run dev -- --hostname 127.0.0.1 --port 3001`。默认使用本机 Edge，可通过 `AI_TEST_URL` 和 `AI_TEST_BROWSER` 指定服务地址与浏览器可执行文件。截图输出在 `.next/ai-verification/`，不提交生成物。

## D1/M2 自查与差异

- 已有：模型选择、单问/带记录、固定命盘标签、查看上下文、问答气泡、Markdown、快捷问题、输入与发送、停止；M2 有返回、人物/出生信息、三方四正宫位入口、生年四化、当前本命说明。
- 增加：新建/切换/删除对话、可折叠思考过程、参考资料及引用警示、每轮实际消息检查。
- 三方四正与四化放在消息区内的独立折叠卡，默认展开；没有把稿中的固定示例分析硬写进模型回答。模型列表显示实际 model ID。文字、数据和四化以真实命盘与当前设置为准。
- 继续使用已有浅深色 token 和字体；桌面 1600×1000、手机 390×844 已截图检查。手机隐藏底部主导航，输入区保持可见，回答区滚动。

## 真实 Key 手测

1. 在设置填写自己的 Key/baseUrl/model 并保存；回到命盘的 AI 页，询问命宫，确认真实流式回答及资料编号。
2. 带记录连续追问，再切单问发送；查看每轮实际上下文，确认前两条相同，单问没有历史，庚年四化与当前命盘一致。
3. 使用 `deepseek-flash` 并切换 `deepseek-v4-pro`，展开思考过程；中途停止，再追问，确认思考与停止回答没有回填历史。在手机/实际 Tauri 运行环境各检查一次网络与键盘行为。

本轮未使用真实 Key，未调用真实 DeepSeek 接口；真实服务的 CORS、计费、模型输出质量及设备键盘行为留待以上手测。

## 提交权限

本轮沙箱将 `.git` 设为只读，`git add` 创建 `.git/index.lock` 被拒绝，因而没有完成提交。在有写权限的终端执行 `node scripts/commit-stage-e.mjs`：脚本校验当前分支与暂存范围，只提交本轮显式文件，使用默认作者与指定中文提交信息/Co-Authored-By，不 push。
