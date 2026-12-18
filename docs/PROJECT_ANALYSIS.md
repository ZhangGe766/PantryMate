# 项目分析（第 3 周，2026-12-18）

依据：Proposal v0.3.0（含图 3.2 架构图）、答辩幻灯片（第 8 页 PoC 计划、第 9 页 Evaluation Plan 为验收标准、第 10 页进度）、仓库现状（本日之前仅有文档，无代码、无 PoC 记录）。

## 1. 项目目标与 MVP 范围
交付一个可在 Android/iOS 运行、经过真实评估的 MVP：**记录库存 → 本地临期提醒 → AI 识别食材（人工确认）→ 临期优先 AI 食谱**。范围仅限 F1–F6；第 3.7.2 节与幻灯片第 5 页的 Phase 2+ 功能（膳食日历、高级筛选、计时器、职业/运动员个性化、购物清单、Web 后台、远程推送、多人同步、小票 OCR、语音、IoT、离线 AI）不开发。

## 2. F1–F6 功能清单（实现位置）
| 功能 | 移动端 | 后端 |
|---|---|---|
| F1 账号与饮食档案 | welcome / login / register / settings/diet | `/profile`，Supabase Auth + JWKS 校验（ADR-027，自行实现） |
| F2 库存与条码 | inventory、item/new、item/[id]、scan/barcode | `/items` CRUD、`/barcodes/:code`（缓存→OFF） |
| F3 临期看板 | Home（0 次点击可见）、inventory 分组/筛选 | 时区感知 urgency、`/references/shelf-life` |
| F4 本地通知 | `notifications/plan.ts` + `scheduler.ts`、settings/notifications | 只保存提前天数等设置（不做推送） |
| F5 AI 识别 | scan/photo（压缩）、scan/confirm（人工审核） | `/recognitions`（Sharp + Gemini + Zod） |
| F6 AI 食谱与收藏 | recipes、recipes/results、detail、favorites | `/recipes/generate`（临期优先 + 规则检查）、`/recipes/saved` |

## 3. 三个核心用户流程
- **A 条码入库**：扫码 → 缓存/Open Food Facts → 未命中保留条码手动填写 → 用户确认到期日（印刷日期或可编辑参考）→ 保存 → 本机安排提醒。
- **B 拍照识别（HITL）**：拍照/选图 → 压缩 → 后端 Gemini → Zod 校验 → 用户编辑/删除/补充 → 设置存储区与到期日 → 保存或直接查食谱。
- **C 临期优先食谱**：选择库存（临期项预选）或确认的照片食材 → 后端读取饮食档案 → Gemini → Zod + 规则检查 → 展示理由/缺失项/替代/步骤 → 收藏。

## 4. 业务实体
Profile（过敏、饮食、时区、提醒设置）· InventoryItem（名称、类别、数量、单位、存储区、确认到期日与来源、状态、品牌/条码）· BarcodeProduct（缓存）· ShelfLifeReference（类别×存储区）· Recipe / SavedRecipe · 本机 ReminderMap（itemId → 通知 ID）· AI 调用日志。

## 5. PoC 计划与当前状态
见 [POC_REPORT.md](POC_REPORT.md)：PoC-1/3/5 代码与“Device checks”页面已就绪，**真机未运行**；PoC-4 缺 Gemini 密钥；PoC-2 已改为自行实现，代码完成，待真实项目运行。**第 4 周门禁未通过**。

## 6. 最重要的五项风险
| # | 风险 | 影响 | 应对 |
|---|---|---|---|
| 1 | PoC 真机验证尚未开始，截止 12-21 | 第 4 周门禁失败，进度推迟 | 本周末用 Expo Go 跑 Device checks（约 1 小时），逐项写记录 |
| 2 | Supabase Auth/RLS/Storage 需真实项目验证（2026-12-18 起自行实现） | PoC-2 与真实账号、数据持久化受阻 | 业务层已用接口隔离；交付后只替换 verifier 与 repository |
| 3 | Gemini 免费额度、延迟与模型更替（当前 `gemini-3.5-flash-lite`，ADR-024） | AI 指标与可用性 | 模型名可配置；超时 15 s + 1 次重试；限流 10 次/分钟；所有调用记日志 |
| 4 | 饮食规则关键词表存在漏判 | 合规目标 100 % | 违规删除 + 不确定项标记核实；Track 2 由人工复核每个食谱 |
| 5 | FoodKeeper 参考值尚未与官方数据逐项核对；OFF 在泰国本地商品覆盖率可能低 | 参考日期偏差、条码未命中 | 参考值标注 `verified:false` 且始终可编辑；未命中走手动流程并保留条码 |

## 7. 需要你提供的外部条件
1. 一台 Android 手机（如有 iPhone 也可）安装 Expo Go，按 README 运行 Device checks，并把结果发给我或写入记录。
2. Gemini API key（Google AI Studio 免费层即可）：本地 `.env`，或加入本环境的 secrets 让我直接跑 PoC-4。
3. 5–10 张自己拍的厨房食材照片（PoC-4），以及 5 个零售食品条码包装（PoC-3）。
4. ~~安全负责人的交付~~ 已取消：由你创建免费 Supabase 项目（见 SUPABASE_SETUP_ZH.md），用于 PoC-2。
5. 确认幻灯片第 9 页的理解（见 PROJECT_PLAN 顶部说明）。

## 根据实际进度调整的安排
- 第 3 周剩余（至 12-21）：真机 PoC-1/3/5，拿到密钥后 PoC-4；按记录更新门禁。
- 第 4 周（12-22 起）：PoC 通过项对应模块进入“真机验证”；SRS/SDD 定稿（12-28）；Postman 契约套件。
- Supabase 项目创建后：运行 `npm run poc:supabase` 与真机登录检查，完成 PoC-2。
- 其余按原 16 周计划（WP3–WP10），评估阶段以幻灯片第 9 页四轨指标为验收标准。
