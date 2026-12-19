# PantryMate 项目计划与进度

- 周期：2026-12-01 至 2027-03-22（16 周）
- 最后更新：2026-12-18（第 4–7 周已验证，开始第 8–10 周任务）
- 状态标记：`[ ]` 未开始 · `[~]` 进行中 · `[x]` 已完成（必须附证据）· `[!]` 阻塞 · `[?]` 状态未知，需确认

> 规则：只有附带真实证据（提交哈希或 `docs/test-records/` 中的记录）的任务才能标记为 `[x]`。

## 验收标准（2026-12-18 起）

项目说明更新：任务以答辩幻灯片 `PantryMate_Proposal_Defense.pptx` **第 9 页**为准。文件中的第 9 张幻灯片是 “08 · Evaluation Plan（页码 09/11）”，即四轨评估指标，与提案 §3.9 一致；因此本计划在每个工作包标题后注明对应的验收轨道（Track 1–4）。
如你指的是标题编号为 “09 · Schedule & Limits” 的那一页（文件第 10 张），请告诉我，我再调整。
另：第 8 页（PoC 计划）的门禁规则——五项 PoC 必须在真机通过后才开始第 4 周功能开发——继续适用。

## 当前状态快照（2026-12-18，第 3 周）

- 代码：`apps/api`（Express 5 + Zod 4）与 `apps/mobile`（Expo SDK 58 + Expo Router + NativeWind）已实现 F1–F6 的业务代码，提交 `594dbbe`。
- 自动测试：后端 55/55 通过，行覆盖率 98.25 %；移动端类型检查通过、提醒规划 5/5；Android JS 包可编译；Web 预览主流程 16/16（模拟 AI）。见 [docs/TEST_RECORD.md](docs/TEST_RECORD.md)。
- **2026-12-18：PoC 门禁通过（5/5）。** PoC-1、PoC-3、PoC-5 真机通过（HONOR REA-AN00 / Android 15 / Expo Go SDK 58）；PoC-4 真实 Gemini 调用通过；PoC-2 真实 Supabase 项目 29/29 通过。见 [docs/POC_REPORT.md](docs/POC_REPORT.md)。限制：未测 iOS；PoC-4 用网络样图；PoC-2 手机步骤为口头确认、无截图。
- **2026-12-18 变更：Supabase 账号与数据安全改为本项目自行实现**（原计划由安全负责人交付，用户已取消该安排；ADR-027/028）。代码、RLS 迁移、私有照片桶和实测脚本已完成，自动测试与本地 RLS 预检通过；PoC-2 已在你创建的免费项目上实测通过（[PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md)）。
- 门禁已通过：第 4 周起的功能可在真机与真实服务上逐项验证；此前基于替身编写的 `[~]` 项需各自补真实记录后才能标 `[x]`。

## 下一步（按顺序执行）

**界面三语（2026-12-18，分支 `claude/project-thread-f615d5`，叠在 PR 4 上）——用户批准的范围变更**
- 用户要求界面增加中文、泰文、英文三种语言；提案 v0.3.0 原为“UI 仅英文”，已记为 ADR-034，SRS §2.2 已改（0.4）。
- [~] 已实现：所有页面、错误、空状态、食品安全提示、日期格式、本地通知文字；首次跟随手机语言；底部第五个标签改为“设置”（齿轮图标），语言切换在设置页最上方（另有欢迎页切换）；AI 食谱内容保持英文（过敏/饮食规则按英文关键词检查）。自动检查通过：App 45/45、Android 包可编译、网页预览三语流程 36/36（[记录](docs/test-records/unit/2026-12-18-i18n-three-languages.md)）。
- 待你：审阅中文/泰文文案（[文案对照表](docs/i18n/STRINGS_REVIEW.md)）；真机检查 NOT RUN——手机语言设为中文/泰文时首次启动的语言、切换语言后已有提醒的文字（可用“设备检测 → 15 秒测试”之外的真实物品提醒确认）。

**可切换 AI 提供方：Claude 作为 Gemini 的备用（2026-12-18，分支 `claude/project-thread-q3ha1c`，叠在 PR 5 上）——偏离提案，ADR-036**
- 原因：`gemini-3.5-flash-lite` 频繁 503/超时，Track 2 两次运行未完成。用户开通 Anthropic 付费 key；Gemini 仍为主与默认。
- [~] 已实现：`AI_PROVIDER=gemini|claude|mock`（识别与食谱共用），Claude 用官方 SDK、默认 `claude-haiku-5-5`、`CLAUDE_EFFORT=low`，可改 `CLAUDE_MODEL=claude-sonnet-5-5`；同一提示词、Zod 校验、规则检查、超时与重试。`bench:recognition`/`bench:recipes` 加 `--provider claude [--model …]`，结果写单独文件并记录 token 用量；新增 `npm run smoke:ai`（1 次调用的首检）。自动检查：API 117/117、App 45/45（[记录](docs/test-records/unit/2026-12-18-claude-provider.md)）。
- 待你（在自己电脑上，key 只放 `apps/api/.env` 的 `ANTHROPIC_API_KEY`）：`npm run smoke:ai -- --provider claude`；之后经你同意再跑 Claude 版 Track 1/Track 2 基准，与 Gemini 结果分开记录。真实 Claude 调用 NOT RUN。

**第 10–12 周（2026-12-18 起，分支 `claude/project-thread-29nwwr`，PR 5，叠在 PR 4 上，已合并三语分支）**
- 对照 docx F6 / Flow C 补齐 6 处缺口（照片入口合并临期库存、服务端落地判定、标题/步骤规则检查、全部违规重问一次、冲突食材排除、App 超时 40 s）；ADR-035、SRS 0.5。
- 食谱基准 `npm run bench:recipes`（28 个场景，指标运行前固定）。真实 Gemini 两次运行均因 503 过载未完成（15/28、7/28），记录已写；第 1 次暴露的步骤误判已修复。
- 2026-12-19 第 3 次真实运行：28/28 答出，六项自动指标全部达标（[记录](docs/test-records/ai-benchmark/2026-12-19-recipes-run3.md)）。
- 剩余：你对 82 个食谱做 1–5 分人工评分与违规检查（评分表含完整食谱）；真机食谱流程与收藏 NOT RUN；W13–14 在最终代码上正式重跑。

**第 8–10 周（2026-12-18 起，分支 `claude/project-thread-tv06nx`，叠在 PR 3 上）**
- 审计 F4/F5 对照 SRS，修复 4 处缺陷：设置页保存后用旧提前天数重排；通知权限只在设置页询问（FR-F4-01）；系统丢失的提醒不会补回；确认页未用 FoodKeeper 名称匹配、换存储区不清参考日期、部分失败后重试会重复入库（ADR-032）。
- 自动测试通过：App 32/32（新增 19 项提醒调度测试）、API 82/82、Android 包可编译。[记录](docs/test-records/unit/2026-12-18-w8-10-unit-and-api.md)
- 新增 `npm run e2e:recognition`（真实 Gemini + Supabase：照片 → Storage → 识别 → 确认入库）。
- 2026-12-18 第二轮（按提案 docx 对齐）：确认页按 Flow B 加入每项存储区、数量/单位、可编辑的 USDA FoodKeeper 保存天数与来源说明、低置信度提示；Track 1 识别基准评分工具 `bench:recognition`（ADR-033，可复算）；Postman 契约集合 34 请求/66 断言通过（本地内存 + 模拟 AI）并进入 CI；Render Blueprint、EAS APK 配置。App 38/38、API 87/87。[记录](docs/test-records/unit/2026-12-18-w8-10-round2-proposal-alignment.md)
- 2026-12-18 真实 `e2e:recognition` 3 次：FAIL 12/13、12/13、10/13（Gemini 超时/503；脚本缺陷已修 `7721f81`；失败时残留照片的产品缺陷已修 `450c9bb`）。[记录](docs/test-records/api/2026-12-18-w8-10-recognition-real.md)
- 第 4 次运行（修复后）FAIL 13/14：残留照片修复已验证；唯一失败是 Gemini 503 高负载。
- 剩余（NOT RUN）：对比 `GEMINI_THINKING_LEVEL=MINIMAL` 延迟；真机拍照识别确认流程；真机提醒检查。[步骤](docs/test-records/notifications/2026-12-18-w8-10-phone-and-real-ai-plan.md)

**第 4–7 周（2026-12-18 起，分支 `claude/project-thread-w11kld`，叠在 PR 2 上）**
- 已完成：条码三级查询（ADR-029）、FoodKeeper 官方数据（ADR-030）、业务流程脚本 `npm run e2e:inventory`（内存库 + 实时 OFF 41/41）。
- 2026-12-18 实测：真实 Supabase 上 `e2e:inventory` 41/41 通过；真机手动添加、储存参考通过（截图）；扫码首次误读 → 再扫失败，加两帧确认修复（ADR-031）后复测通过（测试者口头确认 + 数据库核对条码正确）。[记录](docs/test-records/api/2026-12-18-w4-7-inventory-flow-real-supabase.md)
- 剩余：饮食档案设置页真机检查、注册+邮箱确认 NOT RUN；下一阶段 WP5（相机识别）与 WP6（通知联动）。


1. ~~你：用 Expo Go 在手机上完成 PoC-1、PoC-3、PoC-5~~ 已完成 2026-12-18，[真机记录](docs/test-records/poc/2026-12-18-poc-1-3-5-device.md)。
2. ~~提供 Gemini API key → 完成 PoC-4~~ 已完成 2026-12-18（[PoC-4 记录](docs/test-records/poc/2026-12-18-poc-4-gemini.md)）。正式 AI 评估仍需 50–60 张你自己拍摄并标注的真实照片。
3. ~~创建 Supabase 项目并运行 PoC-2~~ 已完成 2026-12-18（[PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md)）。
4. 每项 PoC 写入 `docs/test-records/poc/`，更新本表与门禁结论。
5. SRS/SDD 定稿（12-28）；Postman 契约套件；Maestro 5 条流程脚本（testID 已在 App 中）。

## 技术栈对照（提案 §2.2、表 3.5；2026-12-18）

用户要求：提案中的技术栈能用即用；暂未使用的写明原因。

| 技术 | 状态 | 说明 |
|---|---|---|
| React Native + Expo SDK + TypeScript | 使用中 | Expo SDK 58，`apps/mobile` |
| Expo Router | 使用中 | `apps/mobile/app/` 文件路由 |
| NativeWind | 使用中 | 所有页面用 `className` 样式 |
| expo-camera / expo-image-picker | 使用中 | 扫码、拍照、相册 |
| expo-notifications | 使用中 | 本地提醒（ADR-032） |
| Node.js + Express + TypeScript | 使用中 | `apps/api` |
| Multer + Sharp + Zod | 使用中 | 上传、压缩、输入与 AI 输出校验 |
| Supabase PostgreSQL + RLS / Auth / Storage | 使用中 | PoC-2 实测；照片私有桶 |
| Google Gemini Multimodal API | 使用中 | gemini-3.5-flash-lite（ADR-024），仅后端 |
| Open Food Facts | 使用中 | 条码三级查询（ADR-029） |
| USDA FoodKeeper | 使用中（偏差） | 提案表 3.5 写“基准存于 Supabase”；实际作为带 SHA-256 校验的版本化 JSON 随 API 部署（ADR-030），因为只读、无需按用户隔离，放代码里可追溯且少一次网络查询 |
| GitHub Actions | 使用中（部分） | 类型检查、单元测试、Android 打包、Postman 契约；提案提到的 lint（ESLint）尚未加，暂以 TypeScript 严格检查代替，计划 W13 集成阶段补上 |
| Vitest + Supertest | 使用中 | API 87、App 38 项 |
| Postman | 使用中 | `postman/` 集合，newman 在 CI 运行 |
| Render | 已配置，未部署 | `render.yaml`；部署需你的账号（WP9） |
| Expo EAS | 已配置，未构建 | `apps/mobile/eas.json`；构建需你的 Expo 账号（WP9）。专用通知频道需 dev build 复核（PoC-5 限制） |
| Maestro | 未使用 | 需要安装了 App 的模拟器或真机（EAS dev build）才能运行；`testID` 已在页面中。计划 WP8（W13–14）编写并运行 5 条核心流程，不提前写无法验证的脚本 |
| Figma | 未知 | 线框图由你确认（WP2 `[?]`） |
| Visual Studio Code / Git / GitHub | 使用中 | — |

## WP1 学习与 PoC（W1–W3，2026-12-01 — 2026-12-21）　验收（第 8 页门禁）

| 任务 | 状态 | 证据 |
|---|---|---|
| 学习 React Native / Expo、Supabase | [?] | 由你确认 |
| 仓库骨架与 CI（GitHub Actions：类型检查、测试、Android 打包） | [x] | `594dbbe`，`.github/workflows/ci.yml`（首次 CI 结果见 PR） |
| PoC-1 RN + Expo：真机启动、多 Tab 导航 | [x] 2026-12-18 真机通过（Android 15；iOS 未测） | [真机记录](docs/test-records/poc/2026-12-18-poc-1-3-5-device.md) |
| PoC-2 Supabase：JWT 401/放行、RLS CRUD、Storage 上传 JPEG | [x] 2026-12-18 真实项目 29/29 通过；手机登录/会话持久化/切换账号为口头确认（无截图） | [PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md) |
| PoC-3 相机与条码：照片 < 1 MB、≥ 5 个真实条码 | [x] 2026-12-18 真机通过：3/3 照片 65–82 KB，6/6 EAN-13 | [真机记录](docs/test-records/poc/2026-12-18-poc-1-3-5-device.md) |
| PoC-4 Gemini：结构化 JSON < 10 s、畸形输出降级 | [x] 2026-12-18 真实调用通过：11/11 合法，最长 9.1 s，降级 502（网络样图；模型改 gemini-3.5-flash-lite，ADR-024） | [PoC-4 记录](docs/test-records/poc/2026-12-18-poc-4-gemini.md) |
| PoC-5 本地通知：后台触发、按 ID 取消 | [x] 2026-12-18 真机通过：后台触发 2/2、取消 1/1（Expo Go 默认频道回退；专用频道待 EAS dev build 复核） | [真机记录](docs/test-records/poc/2026-12-18-poc-1-3-5-device.md) |
| PoC 验证报告汇总 | [~] | [docs/POC_REPORT.md](docs/POC_REPORT.md) |

## WP2 需求与设计（W2–W4，2026-12-08 — 2026-12-28）

| 任务 | 状态 | 证据 |
|---|---|---|
| CLAUDE.md / SRS v0.1 / SDD v0.1 / PROJECT_PLAN 初稿 | [x] | 本次提交 |
| SRS 定稿（导师审阅 Proposal v0.3.1 后同步） | [ ] | — |
| SDD 定稿：PG schema、RLS 策略、OpenAPI/REST 规范 | [~] ADR-015–028、API 规范、表结构与 RLS 策略已写；RLS 待真实项目验证 | [SDD](docs/SDD.md)、[API_SPEC](docs/API_SPEC.md)、`supabase/migrations/` |
| 项目分析（目标、F1–F6、流程、实体、风险、外部条件） | [x] | [PROJECT_ANALYSIS](docs/PROJECT_ANALYSIS.md) |
| 测试计划（对齐第 9 页四轨）与追踪矩阵 | [x] 计划已写（结果另记） | [TEST_PLAN](docs/TEST_PLAN.md)、[TRACEABILITY](docs/TRACEABILITY.md) |
| Figma MVP 线框图 | [?] | — |

## WP3 认证与后端（W4–W5，2026-12-22 — 2027-01-04）　验收：第 9 页 Track 3

| 任务 | 状态 | 证据 |
|---|---|---|
| Express + TS 服务器、错误格式、健康检查 | [x] | `594dbbe`，单元记录 |
| Supabase JWT 中间件（401 测试） | [x] 单元测试 + 真实令牌实测（无令牌/篡改/错误令牌 401，有效 200） | [PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md) |
| 数据库迁移与 RLS 策略 | [x] `0001` + `0002` 已在真实项目运行；跨账号隔离（API + 直连）8/8、Storage 7/7 | `supabase/migrations/`，[PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md) |
| 饮食档案接口 + 移动端设置页（F1） | [~] 自动测试 + Web 预览 + 流程脚本（保存/重读/400）通过；真实 Supabase 流程脚本通过（保存/重读/400）；真机设置页 NOT RUN | [单元记录 W4–7](docs/test-records/unit/2026-12-18-w4-7-unit-and-api.md)、[流程冒烟（内存库 + 实时 OFF）](docs/test-records/api/2026-12-18-w4-7-inventory-flow-memory-live-off.md) |
| 移动端注册/登录/会话持久化（F1） | [~] Supabase Auth 适配器完成；2026-12-18 真机登录、会话持久化、切换账号测试者口头确认通过（无截图）；注册+邮箱确认 NOT RUN | [PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md) |

## WP4 库存管理（W5–W7，2026-12-29 — 2027-01-18）　验收：第 9 页 Track 3 / 4

| 任务 | 状态 | 证据 |
|---|---|---|
| 库存 CRUD、存储区、数量、consumed/discarded（F2） | [x] 2026-12-18 自动测试 + 流程脚本 41/41（内存库）通过；真实 Supabase 41/41 通过；真机手动添加通过（截图） | [单元记录 W4–7](docs/test-records/unit/2026-12-18-w4-7-unit-and-api.md)、[流程冒烟（内存库 + 实时 OFF）](docs/test-records/api/2026-12-18-w4-7-inventory-flow-memory-live-off.md)、[真实 Supabase + 真机记录](docs/test-records/api/2026-12-18-w4-7-inventory-flow-real-supabase.md) |
| 紧急程度分组与排序看板（F3） | [x] 2026-12-18 过期/当天/+3/+4 分组、排序、计数、存储区筛选、食用/丢弃移出看板均已在流程脚本中通过；真实 Supabase 通过；真机 Expiring Soon/Fresh 分组显示正确（截图） | [流程冒烟（内存库 + 实时 OFF）](docs/test-records/api/2026-12-18-w4-7-inventory-flow-memory-live-off.md)、[真实 Supabase + 真机记录](docs/test-records/api/2026-12-18-w4-7-inventory-flow-real-supabase.md) |
| 条码扫描 + 自己的历史 → 缓存 → Open Food Facts（F2，ADR-029） | [x] 2026-12-18 实时 OFF 通过（7 个真实条码；泰国条码 OFF 仅收录 1/6）；未收录 → 手动录入 → 再扫命中自己的记录；真实 Supabase 通过；真机 2026-12-18 首次扫码误读 → 再扫失败，两帧确认修复（ADR-031）后真机复测通过（口头确认，数据库核对条码 8858223030586） | [流程冒烟（内存库 + 实时 OFF）](docs/test-records/api/2026-12-18-w4-7-inventory-flow-memory-live-off.md)、[真实 Supabase + 真机记录](docs/test-records/api/2026-12-18-w4-7-inventory-flow-real-supabase.md) |
| USDA 基准数据导入与建议接口（F3，ADR-030） | [x] 2026-12-18 导入 USDA FSIS FoodKeeper v128 官方数据（661 产品，SHA-256 与原文件提取结果一致），按名称匹配、取较短天数，无匹配退回标注“非 FoodKeeper”的类别估计；真机 App 内建议通过（Greek yogurt → 7–14 天，填 7 天后，截图） | [数据来源与校验](docs/reference-data/foodkeeper/README.md)、[单元记录 W4–7](docs/test-records/unit/2026-12-18-w4-7-unit-and-api.md) |

## WP5 相机与 AI 识别（W8–W9，2027-01-19 — 2027-02-01）　验收：第 9 页 Track 1

| 任务 | 状态 | 证据 |
|---|---|---|
| 拍照/相册、压缩、上传、Storage（F5） | [~] 压缩真机通过（PoC-3）；Storage 私有桶实测通过（PoC-2）；上传修复 `8392132` 已在分支；真机拍照 → 识别 → 审核 → 保存通过（B1–B4 口头确认，B5 数据库核对）；相册入口真机 NOT RUN（与拍照共用代码） | [PoC-2 实测记录](docs/test-records/poc/2026-12-18-poc-2-supabase-real.md)、[W8–10 步骤](docs/test-records/notifications/2026-12-18-w8-10-phone-and-real-ai-plan.md)、[W8–10 真机结果](docs/test-records/notifications/2026-12-18-w8-10-phone-results.md) |
| Gemini Vision 识别 + Zod + 降级（F5） | [~] 2026-12-18 真实 Gemini + Supabase 跑 3 次（12/13、12/13、10/13）：流程、401/400/415、Storage、不写库存均通过；18 次调用 14 次可用（3 次 15 s 超时、1 次 503），可用答案 mean 5.6 s / p95 9.3 s，延迟目标有风险；发现失败时残留照片，已修复（`450c9bb`），第 4 次运行 13/14 验证修复通过（唯一失败为 Gemini 503） | [PoC-4 记录](docs/test-records/poc/2026-12-18-poc-4-gemini.md)、[W8–10 单元记录](docs/test-records/unit/2026-12-18-w8-10-unit-and-api.md) |
| 审核确认 UI（HITL）（F5） | [~] 页面完成；2026-12-18 修复名称匹配参考、换区清日期、重试不重复入库，并按 Flow B 加可编辑保存天数/数量；真机 B1–B4 通过（测试者口头确认 + 服务器 AI 日志，4 次识别 2.9–7.2 s 均合法）；B5 保存后每项一条（数据库核对）、B6 相册真机 NOT RUN；每张照片只返回 1 个候选，照片里实际有几样未记录，需补查 | [W8–10 单元记录](docs/test-records/unit/2026-12-18-w8-10-unit-and-api.md)、[W8–10 真机结果](docs/test-records/notifications/2026-12-18-w8-10-phone-results.md) |

## WP6 到期通知（W9–W10，2027-01-26 — 2027-02-08）　验收：第 9 页 Track 3（通知 100 %）

| 任务 | 状态 | 证据 |
|---|---|---|
| 调度 / 编辑时重排 / 食用时取消（F4） | [~] 规划 5/5 + 调度器 19/19（替身，含与系统日程对账、并发、首次询问权限，ADR-032）；真机 NOT RUN | [W8–10 单元记录](docs/test-records/unit/2026-12-18-w8-10-unit-and-api.md) |
| 提前天数设置与全量重排（F4） | [~] 修复保存后用旧设置重排的缺陷；全量重排、新设备重建、退出清除已测（替身）；真机 NOT RUN | [W8–10 单元记录](docs/test-records/unit/2026-12-18-w8-10-unit-and-api.md) |
| 真机通知测试记录 | [ ] 2026-12-18 你选择不手动做 C1–C8；调度逻辑单元测试 38/38 通过（替身），真机 NOT RUN（PoC-5 已证明真机能触发与取消） | [W8–10 真机结果](docs/test-records/notifications/2026-12-18-w8-10-phone-results.md) |

## WP7 食谱推荐（W10–W12，2027-02-02 — 2027-02-22）　验收：第 9 页 Track 2

| 任务 | 状态 | 证据 |
|---|---|---|
| 临期优先选择 UI 与照片转食谱（F6） | [~] 2026-12-18 按 Flow C 补齐：照片入口自动加入用户的临期库存并提示；冲突食材不发给模型并提示；自动测试通过（API 107、App 45）；真机 NOT RUN | [W10–12 单元记录](docs/test-records/unit/2026-12-18-w10-12-recipes-unit-and-api.md) |
| 提示词、Zod schema、饮食规则后检查（F6） | [~] 服务端判定库存/临期使用（ADR-035）；标题与步骤也检查；全部违规时重问一次；真实 Gemini 两次基准运行中答出的 22 个场景 0 违规，但第 1 次发现步骤检查误判 7 例（mince、noodles），已修复（`447ff20`） | [第 1 次](docs/test-records/ai-benchmark/2026-12-18-recipes-run1.md)、[第 2 次](docs/test-records/ai-benchmark/2026-12-18-recipes-run2.md) |
| 替代建议、步骤、推荐理由、库存映射展示（F6） | [~] 详情页显示来自库存/临期的食材（三语）；真实输出含全部必需字段（JSON 100 % 有效）；真机 NOT RUN | 同上 |
| 收藏（F6） | [~] 保存/查看/取消：自动测试 + Postman 66/66（本地）；真实 Supabase 与真机 NOT RUN | [W10–12 单元记录](docs/test-records/unit/2026-12-18-w10-12-recipes-unit-and-api.md) |

## WP8 集成与测试（W13–W14，2027-02-23 — 2027-03-08）　验收：第 9 页 Track 1–3

| 任务 | 状态 | 证据 |
|---|---|---|
| 后端单元/API 测试覆盖率 ≥ 80% | [~] 当前 98.25 % 行覆盖（需在最终代码上复测） | 单元记录 |
| Postman 契约测试 100%（含 401/400） | [~] 集合已建（34 请求，含识别 400/415/401），2026-12-18 本地内存 + 模拟 AI 通过 66/66，CI 每次运行；真实 Supabase + Gemini NOT RUN | [记录](docs/test-records/unit/2026-12-18-w8-10-round2-proposal-alignment.md)、`postman/` |
| 5 条 Maestro E2E 流程 100% 通过 | [ ] | — |
| AI 识别基准（50–60 张照片） | [ ] 评分工具与标注指南已备（ADR-033）；需要你拍摄并标注照片 | [指南](docs/test-records/ai-benchmark/README.md) |
| AI 食谱基准（25–30 个场景） | [~] 2026-12-19 第 3 次真实运行自动指标全部通过（28/28 答出，利用率 100 %，自动检查 0 违规，落地 100 %，JSON 100 %，mean 2.6 s / p95 3.2 s）；人工实用性评分与人工违规检查 NOT RUN；12-18 三次运行因 Gemini 503/超时未完成（可用性风险） | [指南](docs/test-records/ai-benchmark/RECIPES.md)、[第 1 次](docs/test-records/ai-benchmark/2026-12-18-recipes-run1.md)、[第 2 次](docs/test-records/ai-benchmark/2026-12-18-recipes-run2.md)、[第 3 次](docs/test-records/ai-benchmark/2026-12-19-recipes-run3.md) |

## WP9 可用性与部署（W14–W15，2027-03-02 — 2027-03-15）　验收：第 9 页 Track 4

| 任务 | 状态 | 证据 |
|---|---|---|
| 后端部署到 Render | [ ] `render.yaml` 已加，生产构建本地启动通过；部署需你的 Render 账号，NOT RUN | `render.yaml` |
| EAS 构建 Android APK | [ ] `apps/mobile/eas.json`（development / preview APK）已加；需你的 Expo 账号，NOT RUN | `apps/mobile/eas.json` |
| 可用性测试（12–15 名用户，SUS + 4 项任务） | [ ] | — |
| 修复可用性缺陷 | [ ] | — |

## WP10 最终报告与缓冲（W15–W16，2027-03-09 — 2027-03-22）

| 任务 | 状态 | 证据 |
|---|---|---|
| 回归修复与重测 | [ ] | — |
| 最终报告、用户手册 | [ ] | — |
| 海报、演示视频（3–5 分钟）、答辩幻灯片 | [ ] | — |

## 阻塞与风险

| 日期 | 问题 | 影响 | 处理 |
|---|---|---|---|
| 2026-12-18 | PoC 完成情况在仓库中无证据，距 PoC 截止（12-21）仅剩 3 天 | 可能推迟 W4 开发 | 已建 Device checks 页面；等你用真机运行 |
| 2026-12-18 | 账号与数据访问安全（Supabase Auth/JWT/RLS/Storage）原由安全负责人独立交付，时间未知 | PoC-2、真实登录、云端持久化受阻 | 已变更 2026-12-18：改为自行实现（ADR-027/028），代码已完成；已解决：PoC-2 实测通过 |
| 2026-12-18 | 云端开发容器不能访问 `*.supabase.co` | 无法在云端代跑 PoC-2 | 实测脚本在你电脑上运行（`npm run poc:supabase`），结果文件上传后记录 |
| 2026-12-18 | Supabase 免费项目 7 天无访问会暂停；免费邮件服务每小时只能发少量确认邮件 | 答辩/可用性测试时登录失败 | 测试前一天打开控制台；可用性测试账号用 Add user（Auto Confirm）批量创建 |
| 2026-12-18 | 无 Gemini API key | PoC-4、AI 指标无法测量 | 已解决 2026-12-18：key 已配置（仅本机 .env），PoC-4 通过；Flash 模型高负载，改用 flash-lite（ADR-024） |
| 2026-12-18 | 本开发容器无法访问 Open Food Facts 与 Expo 服务（网络白名单） | 无法在云端做实时 OFF 测试或 EAS 构建 | 已部分解决：2026-12-18 已允许 world.openfoodfacts.org，实时 OFF 已测；EAS 构建仍需你的 Expo 账号 |
| 2026-12-18 | Open Food Facts 对泰国商品收录少（实测 1/6） | 多数扫码要手动录入，影响“记录物品 ≤ 45 s” | ADR-029：再次扫码命中自己的记录；可用性测试时记录扫码命中率 |

## 变更日志

| 日期 | 变更 |
|---|---|
| 2026-12-19 | 食谱基准第 3 次真实运行：自动指标全部达标；评分表加入完整食谱文本（`--sheet`）；人工评分待做 |
| 2026-12-18 | 第 10–12 周：F6 补齐（ADR-035，SRS 0.5，SDD 0.10）、食谱基准工具与 28 个场景；真实运行 2 次 FAIL（Gemini 503），修复步骤误判与 503 退避 |
| 2026-12-18 | 用户批准的范围变更：界面英文/简体中文/泰文（ADR-034，SRS 0.4，SDD 0.9）；App 45/45，网页预览三语 36/36；真机与文案审阅待完成 |
| 2026-12-18 | 第 8–10 周第二轮（按提案 docx）：确认页可编辑 USDA 天数/数量、识别基准评分工具（ADR-033）、Postman 契约入 CI、render.yaml、eas.json、技术栈对照表；SDD 0.8 |
| 2026-12-18 | 第 8–10 周：F4/F5 审计修复 4 处缺陷、提醒对账（ADR-032，SDD 0.7）、`e2e:recognition` 脚本；自动测试 App 32/32、API 82/82 |
| 2026-12-18 | 第 4–7 周：条码三级查询（ADR-029）、FoodKeeper v128 官方数据（ADR-030）、e2e:inventory 流程脚本；SRS 0.3、SDD 0.5 |
| 2026-12-18 | 第 4–7 周真实 Supabase 实测 41/41 + 真机 3 项（1 项失败）；扫码两帧确认修复（ADR-031，SDD 0.6） |
| 2026-12-18 | 创建 CLAUDE.md、docs/SRS.md、docs/SDD.md、PROJECT_PLAN.md |
| 2026-12-18 | Supabase 安全改为自行实现：JWKS 校验器、Supabase repository、RLS 迁移 0002、私有照片桶、PoC-2 实测脚本、App Supabase 登录、中文设置指南；CLAUDE.md 与 SDD（ADR-027/028）同步 |
| 2026-12-18 | 新增 apps/api、apps/mobile、CI、草稿表结构；POC_REPORT、API_SPEC、TEST_PLAN、TEST_RECORD、TRACEABILITY、PROJECT_ANALYSIS；按答辩第 9 页对齐验收；SRS 0.2、SDD 0.2 |
