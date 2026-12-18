# CLAUDE.md — PantryMate

本文件只保留每次工作都必须知道的规则。详细需求见 `docs/SRS.md`，设计决策见 `docs/SDD.md`，进度见 `PROJECT_PLAN.md`。

## 开始任何任务前（必读）

1. 阅读本文件。
2. 阅读 `PROJECT_PLAN.md`：当前周次、已完成项、进行中项、阻塞项、下一步。
3. 按任务需要阅读 `docs/SRS.md`（需求 ID）和 `docs/SDD.md`（设计决策 ID）。
4. 查看 `docs/test-records/` 中最新的测试记录，并用 `git log` 确认实际代码状态。
5. 继续 `PROJECT_PLAN.md` 中第一个未完成的任务；完成后更新 `PROJECT_PLAN.md`（状态、日期、证据链接）。

文档与代码不一致时，以代码和真实测试记录为准，并修正文档。

## 项目目标

PantryMate 是面向大学生和家庭厨师的跨平台移动应用（Android/iOS），16 周单人毕业项目（2026-12-01 至 2027-03-22，导师 Asst. Prof. Pathathai Na Lumpoon）。
核心价值闭环：**记录库存 → 本地临期提醒 → AI 相机识别食材（人工确认） → 临期优先 AI 食谱**。目标是交付一个完整、可靠、经过实测评估的 MVP，而不是功能堆砌。

## 技术栈

| 层 | 技术 |
|---|---|
| 移动端 | React Native + Expo SDK + TypeScript, Expo Router, NativeWind, expo-camera, expo-image-picker, expo-notifications |
| 后端 | Node.js + Express + TypeScript, Multer + Sharp, Zod |
| 数据 | Supabase（PostgreSQL + RLS, Auth/JWT, Storage） |
| 外部服务 | Google Gemini Multimodal API（仅后端调用）, Open Food Facts API, USDA FoodKeeper 基准保质期 |
| 部署/测试 | Render, Expo EAS（Android APK）, GitHub Actions, Vitest/Jest + Supertest, Maestro, Postman |

## MVP 范围（Phase 1，仅限 F1–F6）

- **F1 认证与饮食档案**：注册/登录/会话持久化（Supabase Auth）；过敏与饮食类型作为食谱的硬约束。
- **F2 库存与条码**：手动 CRUD、存储区（Fridge/Freezer/Pantry）、数量、已食用/已丢弃；EAN/UPC 扫码经 Open Food Facts 自动填充。
- **F3 保质期看板**：用户确认的到期日（可参考可编辑的 USDA 基准）；Fresh / Expiring Soon（≤3 天）/ Expired 分组，按最近到期排序。
- **F4 本地到期通知**：expo-notifications 在设备端调度；编辑时重排、食用/删除时取消；提前天数可配置。
- **F5 AI 食材识别**：拍照 → 后端 Gemini Vision → 候选名称与类别 → 用户必须审核确认后才入库或用于搜索食谱。
- **F6 AI 食谱推荐与收藏**：临期优先，遵守过敏/饮食约束，Zod 校验的结构化 JSON（食材、缺失项、替代建议、步骤、推荐理由），可收藏。

## Phase 2+ 排除功能（不要实现）

高级膳食计划（周历、菜系/难度筛选、分步计时器）；职业个性化与运动员营养规划；智能购物清单；Web 管理后台；远程推送（FCM/APNs）与服务端 cron；多人实时家庭同步；小票 OCR；语音输入；IoT 冰箱；离线 AI 推理。
如需求触及上述功能，停止并在 `PROJECT_PLAN.md` 中记录为 Phase 2+ 待办。

## 三层架构

1. **移动展示层**：RN + Expo；相机/条码；本地通知调度器（通知 ID 存本地）。
2. **后端应用层**：Express REST API；验证 Supabase JWT；持有 Gemini 密钥；限流；Zod 校验输入与 AI 输出；图片压缩。
3. **数据与外部云 API 层**：Supabase（Postgres+RLS / Auth / Storage）、Gemini、Open Food Facts。

规则：AI 密钥绝不进入移动端；移动端不直接调用 Gemini；所有 AI 输出先经 Zod 校验，失败时优雅降级。

账号与数据安全（2026-12-18 起由本项目自行实现，取代原“安全负责人交付”安排；ADR-027/028）：
- 移动端只用 Supabase Auth（公开的 Project URL + publishable key）登录，再把 access token 交给自建 API。
- API 用项目公开 JWKS 验签（`apps/api/src/auth/supabaseVerifier.ts`），无效/过期/伪造令牌一律 401。
- API 以**该用户的令牌**访问 Supabase，数据隔离由 RLS（`supabase/migrations/0002_rls_and_storage.sql`）最终保证；照片存私有桶 `ingredient-photos/<user_id>/`。
- Secret key（`sb_secret_`）只可选用于后端写条码缓存，绝不进入 App、仓库或聊天；不得为“修复报错”关闭 RLS。
- 修改表结构必须同步更新 RLS 策略，并重跑 `npm run poc:supabase` 的跨账号检查。

## 五项 PoC（第 1–3 周，第 4 周开发前必须在真机上通过）

| PoC | 通过标准 |
|---|---|
| PoC-1 RN + Expo | 真机（Dev Client/Expo Go）启动正常，多 Tab 导航可用 |
| PoC-2 Supabase | Express 中间件拒绝无效 JWT（401）、放行有效 JWT；RLS 保护的 CRUD 可用；JPEG 存入 Storage |
| PoC-3 相机与条码 | 真机拍照并压缩到 < 1 MB；稳定解码 ≥ 5 个真实零售食品条码 |
| PoC-4 Gemini | 后端返回合法结构化 JSON（食材/类别/食谱）< 10 s；畸形输出有降级处理 |
| PoC-5 本地通知 | App 在后台时定时通知可靠触发；可按通知 ID 干净取消 |

每项 PoC 的结果写入 `docs/test-records/poc/`（格式见下）。

## 核心测试与评估指标

验收标准以答辩幻灯片 `PantryMate_Proposal_Defense.pptx` 第 9 页（08 · Evaluation Plan，四轨指标）为准（项目说明 2026-12-18 更新）；第 8 页 PoC 门禁继续适用。


- **AI 识别**（50–60 张标注照片）：Precision ≥ 85%，Recall ≥ 80%，F1 ≥ 82%，类别准确率 ≥ 90%，JSON 有效率 100%，延迟 mean ≤ 5 s / p95 ≤ 10 s。
- **AI 食谱**（25–30 个场景）：临期食材利用率 ≥ 85%，饮食/过敏合规 100%（0 违规），库存食材落地率 ≥ 85%，JSON 有效率 100%，延迟 mean ≤ 8 s / p95 ≤ 12 s，实用性评分 ≥ 4.0/5。
- **系统**：核心后端单元/API 覆盖率 ≥ 80%；API 与认证契约测试 100% 通过（含 401/400）；本地通知触发/取消 100% 正确；5 条核心 Maestro E2E 流程 100% 通过。
- **可用性**（12–15 名目标用户）：无协助任务完成率 ≥ 90%；记录物品 ≤ 45 s、获取食谱 ≤ 60 s；SUS 均值 ≥ 70；有用性评分 ≥ 4.0/5。

## 食品安全与 AI 输出边界

- 系统**不**判定食物是否安全可食，**不**根据外观预测到期日。AI 只辅助识别食材名称与类别。
- 到期日必须由用户确认（包装印刷日期或可编辑的 USDA 基准）。AI 结果必须经用户审核才能保存。
- 食谱中的过敏/饮食约束是硬约束：后端在 Zod 校验后再做一次规则检查，违规的食谱不得返回给用户。
- UI 文案不得出现 “safe to eat / 可安全食用” 等安全背书；相关界面显示“请自行检查食物状态”的提示。

## 真实测试记录要求

- 所有测试结果、PoC 结论、基准数据和可用性数据必须来自**真实运行**。不得编造、估算或“预期”数据；未运行的测试标记为 `NOT RUN`。
- 每条记录存于 `docs/test-records/<类别>/YYYY-MM-DD-<主题>.md`，包含：日期、提交哈希、环境（设备型号/OS/Expo SDK/Node 版本）、执行命令或步骤、原始输出或截图路径、通过/失败、失败原因与后续动作。
- AI 基准保留原始输入（照片/场景）、原始模型输出、标注真值和计算脚本，以便复算。
- 失败结果同样记录，不得删除或覆盖；修复后另建新记录。
- 未经真实记录支持的项目，不得在 `PROJECT_PLAN.md` 中标记为完成。

## 文档位置

| 文档 | 路径 |
|---|---|
| 项目提案 v0.3.0（原始来源，含个人信息，不提交到公开仓库） | `local-docs/proposal/PantryMate_Project_Proposal_v0.3.0.docx`（`local-docs/` 已被 .gitignore 忽略） |
| 答辩幻灯片（第 9 页为验收标准，不提交） | `local-docs/defense/PantryMate_Proposal_Defense.pptx`（v2 与答辩讲稿同目录） |
| 旧文档快照与旧建表 SQL（仅存档，以仓库内 `docs/`、`supabase/migrations/` 为准） | `local-docs/archive/` |
| 项目分析 | `docs/PROJECT_ANALYSIS.md` |
| 软件需求规格 | `docs/SRS.md` |
| 软件设计文档 | `docs/SDD.md` |
| Supabase 设置与 PoC-2 实测（中文） | `docs/SUPABASE_SETUP_ZH.md` |
| 任务进度 | `PROJECT_PLAN.md` |
| API 规范 | `docs/API_SPEC.md` |
| PoC 报告 | `docs/POC_REPORT.md` |
| 外部条件准备指南（中文） | `docs/SETUP_GUIDE_ZH.md` |
| 测试计划 / 记录索引 / 追踪矩阵 | `docs/TEST_PLAN.md` · `docs/TEST_RECORD.md` · `docs/TRACEABILITY.md` |
| 测试与 PoC 记录 | `docs/test-records/` |

## 代码结构

`apps/api`（Express，`npm test`）· `apps/mobile`（Expo，`npm run typecheck && npm test`）· `supabase/migrations`。认证用 `AuthVerifier` 插槽（开发令牌仅限开发），AI 用 `AiProvider`（mock 必须标注），数据用 `Repository` 接口。

## 工作约定

- 全部使用 TypeScript；密钥只放 `.env`（不提交），提供 `.env.example`。
- 新增或变更需求先改 `docs/SRS.md`；新增或变更设计决策先在 `docs/SDD.md` 中追加 ADR。
- 每完成一个任务，更新 `PROJECT_PLAN.md` 并附证据（提交、测试记录）。
