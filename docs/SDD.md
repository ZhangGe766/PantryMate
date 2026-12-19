# PantryMate 软件设计文档（SDD）

- 版本：0.1（依据 Project Proposal v0.3.0 整理）
- 日期：2026-12-18
- 状态：草稿。第 3 节的决策来自提案（已定）；第 4–6 节的数据模型、API、目录结构为初稿（**Proposed**），需在 PoC 后确认。

## 1. 架构概览

三层解耦移动架构：

```
┌──────────────────────────────────────────────┐
│ 1. 移动展示层  React Native + Expo + TS        │
│    Expo Router / NativeWind                    │
│    expo-camera / expo-image-picker（拍照、条码）│
│    expo-notifications（本地到期提醒调度）       │
└───────────────┬──────────────────────────────┘
                │ HTTPS + Supabase JWT
┌───────────────▼──────────────────────────────┐
│ 2. 后端应用层  Node.js + Express + TS (Render) │
│    JWT 中间件 / Zod 校验 / Multer + Sharp      │
│    Gemini 客户端 / OFF 客户端 / 限流           │
└───────┬─────────────────┬──────────────┬─────┘
        │                 │              │
┌───────▼──────┐  ┌───────▼──────┐  ┌────▼────────────┐
│ Supabase     │  │ Gemini       │  │ Open Food Facts │
│ PG+RLS/Auth/ │  │ Multimodal   │  │ API             │
│ Storage      │  │ API          │  │                 │
└──────────────┘  └──────────────┘  └─────────────────┘
        3. 数据与外部云 API 层
```

已移出 MVP 架构：远程推送服务器（FCM/APNs）、后台 cron、Web 管理后台、多维膳食计划引擎。

## 2. 核心数据流

- **Flow A 条码扫描与到期登记**：扫码 → 后端查缓存/Open Food Facts → 用户确认到期日（或接受基准） → 保存到 PG → 客户端调度本地通知。
- **Flow B AI 食材识别（HITL）**：拍照压缩 → 上传后端 → 存入 Storage 并调用 Gemini Vision → Zod 校验候选列表 → 用户审核并设置存储区和到期日 → 保存并调度通知。
- **Flow C 临期优先食谱**：选择物品或照片 → 后端读取饮食档案与临期库存 → 结构化提示词 → Gemini → Zod 校验 + 饮食规则检查 → 展示 → 可收藏。

## 3. 设计决策记录（ADR）

格式：ID / 决策 / 理由 / 状态。新增决策追加在表末，不改写历史决策；被替代时标记 Superseded 并指向新 ADR。

| ID | 决策 | 理由 | 状态 |
|---|---|---|---|
| ADR-001 | 使用 React Native + Expo（TS）构建单一代码库的 Android/iOS 应用 | 单人开发；Expo 提供相机、条码、通知原生模块 | Accepted（提案 v0.3.0） |
| ADR-002 | 采用三层解耦架构，移动端只调用自建 Express API 与 Supabase Auth | 保护 AI 密钥，集中业务逻辑与限流 | Accepted |
| ADR-003 | Gemini 只在后端调用 | 密钥安全，统一 Zod 校验与配额控制 | Accepted |
| ADR-004 | 使用 Supabase（PG + RLS + Auth + Storage） | 免基础设施运维；关系完整性；行级安全 | Accepted |
| ADR-005 | 到期提醒使用 expo-notifications 本地通知，不使用 FCM/APNs | 降低运维复杂度；导师建议（v0.2.2） | Accepted |
| ADR-006 | 移除基于外观的食品安全/到期判断；AI 仅识别名称与类别，到期日由用户确认 | 视觉无法检测内部腐败与储存温度史；科学上不可靠 | Accepted |
| ADR-007 | 所有 AI 识别结果必须经用户确认（HITL）才入库或用于食谱 | 识别误差不可避免；保持用户责任 | Accepted |
| ADR-008 | 所有 API 输入与 AI 输出使用 Zod 校验；失败时优雅降级 | 保证 100% 结构化有效率，避免崩溃 | Accepted |
| ADR-009 | 过敏/饮食约束为硬约束：提示词注入 + Zod 后的规则检查双重保障 | 合规目标 100%，不能只依赖模型 | Accepted |
| ADR-010 | 条码查询先查 PG 缓存再查 Open Food Facts | 降低外部依赖与延迟 | Accepted |
| ADR-011 | 到期日缺失时使用可编辑的 USDA FoodKeeper 基准天数 | 降低录入摩擦，同时保留用户确认 | Accepted |
| ADR-012 | 紧急程度阈值：Expiring Soon = 距到期 ≤ 3 天 | 提案定义 | Accepted |
| ADR-013 | 通知 ID 存储在设备本地（按 item id 映射），由客户端负责调度/重排/取消 | 本地通知只存在于设备上 | Proposed（PoC-5 后确认） |
| ADR-014 | 紧急程度在后端计算并返回，同时客户端可按本地日期重算显示 | 一致的排序与测试；避免时区偏差 | Proposed |
| ADR-015 | 仓库采用单仓库（monorepo）：`apps/mobile`、`apps/api`、`supabase/`，两个应用各自独立 `package.json`（不用 npm workspaces） | 单人开发便于同步文档；独立依赖让 EAS 构建和 Render 部署互不影响 | Accepted（2026-12-18） |
| ADR-016 | ~~共享 Zod schema 包 `packages/shared`~~ → 移动端在 `src/lib/types.ts` 手写镜像类型，以 `docs/API_SPEC.md` 为契约 | 共享包需要 workspace 与 Metro 配置，增加复杂度；类型数量少，手工同步成本低 | Rejected（2026-12-18），由本条说明替代 |
| ADR-017 | 认证做成可插拔 `AuthVerifier` 接口；仅开发环境使用 `dev.<userId>` 令牌，生产环境拒绝启动 | 业务模块可先开发和测试 | Accepted；“由安全负责人交付”部分被 ADR-027 取代（2026-12-18） |
| ADR-018 | AI 通过 `AiProvider` 接口调用；无密钥时使用 `MockProvider`，所有响应带 `source:"mock"`，App 显示 “Demo AI data” 横幅 | 外部依赖未就绪时推进独立模块，同时避免模拟数据被误当成真实结果 | Accepted |
| ADR-019 | AI 输出分两级校验：严格 schema（用于统计有效率）与宽松 schema（未知类别映射为 other，用于可用结果）；每次调用写入 JSONL 日志（含失败） | 评估时分别报告“原始有效率”和“校验后可用率”，不丢弃失败 | Accepted |
| ADR-020 | 数据访问经 `Repository` 接口；开发使用内存实现（可选 JSON 文件持久化），生产使用 `SupabaseRepository`（ADR-028） | 解耦业务与存储；单元测试无需数据库 | Accepted |
| ADR-021 | 到期日为纯日历日期；“今天”按用户资料中的 IANA 时区计算（App 登录时同步设备时区） | 避免 UTC 与本地日期差一天的问题 | Accepted |
| ADR-022 | 饮食/过敏规则检查采用关键词表，分 violation（删除）与 uncertain（标记需核实）两级 | 可解释、可测试；明确其局限，不作安全保证 | Accepted |
| ADR-023 | 表单 UI 使用 NativeWind（Tailwind 3.4）样式；日期输入用 YYYY-MM-DD 文本框 + 快捷按钮，不引入额外日期选择器依赖 | 保持依赖最少、Expo Go 可直接运行 | Accepted |
| ADR-024 | 默认 Gemini 模型改为 `gemini-3.5-flash-lite`（仍可用 `GEMINI_MODEL` 配置；可选 `GEMINI_THINKING_LEVEL`） | 2026-12-18 PoC-4：`gemini-3.6-flash`/`3.5-flash`/`flash-latest` 高负载（503 或 >90 s 无响应），flash-lite 简单请求 1–2 s，11/11 调用合法且 < 10 s。见 [PoC-4 记录](test-records/poc/2026-12-18-poc-4-gemini.md) | Accepted（2026-12-18）；正式 AI 评估时再比较 flash 与 flash-lite 的准确率 |
| ADR-025 | 发给模型的 JSON schema 去掉长度/数量/数值范围约束（`toModelSchema`），完整 Zod schema 仍在服务器端校验 | 完整食谱 schema 被 flash-lite 以 “too many states” 拒绝（400）；约束仍由 Zod 保证，ADR-008/019 不变 | Accepted（2026-12-18） |
| ADR-026 | Android 通知频道创建失败时回退到默认频道，不阻塞提醒调度 | Expo Go（SDK 58，HONOR Android 15）中 `setNotificationChannelAsync` 抛出原生空指针；专用频道待 EAS dev build 复核 | Accepted（2026-12-18） |
| ADR-027 | 账号安全由本项目自行实现：App 用 Supabase Auth（邮箱+密码，supabase-js + AsyncStorage 持久化、自动刷新）；API 用 `jose` 按项目 JWKS 验证 ES256/RS256 令牌，校验 `iss`=`<URL>/auth/v1`、`aud`=`role`=`authenticated`、`exp`、`sub`；任何失败 → 401 | 非对称签名只需公钥，后端不持有 JWT 密钥；Supabase 官方不推荐用共享密钥验证。用户要求自行完成，原安全负责人安排取消 | Accepted（2026-12-18），实测见 PoC-2 记录 |
| ADR-028 | 用户数据访问“以用户身份”进行：API 把请求者的 access token（经 AsyncLocalStorage 传递）连同 publishable key 发给 Supabase，RLS 策略 `auth.uid() = user_id` 决定可见行；代码中的 `user_id` 过滤只是第二道防线。所有用户表开启 RLS、显式 GRANT（anon 无权限）；`barcode_cache` 登录用户只读，仅可选 secret key 可写；照片放私有桶 `ingredient-photos/<user_id>/<uuid>.jpg`（≤ 1 MB JPEG） | 即使 API 有缺陷也无法越权读写他人数据；后端无需 secret key 即可运行；规则集中在一个 SQL 文件，便于讲解和审查 | Accepted（2026-12-18），实测见 PoC-2 记录 |
| ADR-029 | 条码查询三级：① 当前用户自己以前保存过的同条码物品（任何状态，最新一条；RLS 下只看自己的）→ ② 共享 `barcode_cache` → ③ Open Food Facts。响应增加 `source: my_items|cache|openfoodfacts`；`my_items` 还带回上次的存储区与单位 | 原设计（ADR-010）的共享缓存只有配置 secret key 才能写入，默认部署下“先查已有商品记录”实际不生效；用户自己的记录无需额外权限，且包含用户修正过的名称/类别，OFF 未收录的商品手动录入一次后再次扫码即可命中 | Accepted（2026-12-18） |
| ADR-030 | 储存参考改为 USDA FSIS FoodKeeper 官方数据（v128，661 个产品）：按物品英文名称匹配产品（产品名的每个词都必须出现在物品名中，只在兼容类别内匹配，副标题词用于区分如“鸡腿”→“Chicken parts, legs or thighs”），建议天数取范围较短一端；FoodKeeper 的文字说明（use-by / 成熟前 / 无限期 / 不建议）原样返回、不给日期；无匹配或该存储区无数据时退回类别估计，并标注“非 FoodKeeper”。数据表由文档化规则从官方文件生成并以 SHA-256 校验（`docs/reference-data/foodkeeper/`） | 原类别表是开发者估计、未核对官方数据（PROJECT_PLAN WP4 未完成项）；按产品给参考更准确，且每个数字可追溯到官方行号；仍然只是参考，最终日期由用户确认（ADR-011 不变） | Accepted（2026-12-18） |
| ADR-031 | 扫码需两帧确认：同一个通过 GS1 校验位的条码须在 1.5 秒内被解码 2 次才去查询（`apps/mobile/src/lib/barcode.ts`）；代价是识别多等约一帧 | 2026-12-18 真机上一个倾斜的 EAN-13（8858223030586）被单帧误读为另一个校验位恰好合法的 UPC-A（818003030586），手动保存后用正确条码再扫自然查不到。校验位本身挡不住这种误读 | Accepted（2026-12-18） |
| ADR-032 | 本地提醒与系统日程对账：通知映射（物品 → 通知 ID + 触发时间）的读改写串行执行；同步时若签名未变但应在未来触发的通知已不在系统日程中则重排（已过触发时间的不算丢失）；系统中带 `itemId` 却不在映射里的 PantryMate 通知视为孤儿并取消；取消物品时也按 `itemId` 清理映射外的通知。通知权限在第一次保存物品时询问一次 | 原实现只比对本地签名：系统清掉通知后不会补回；启动重同步与保存同时进行时一方会覆盖另一方的 ID，导致无法取消。设置页保存后用旧档案重排（缺陷已修复） | Accepted（2026-12-18） |
| ADR-033 | 识别基准（Track 1）评分规则固定在代码里（`apps/api/src/eval/recognitionScore.ts`）：名称规范化（小写、去标点、简单复数）+ 标注者给出的同义词即“语义匹配”，一对一贪心匹配，微平均 P/R/F1，类别准确率按已匹配项计，JSON 有效率按严格 Zod 计，失败调用计 0 预测；运行时保存原始模型文本、标注和结果，可 `--rescore` 复算 | 提案要求“exact/semantic match”但未定义规则；由代码而不是人工逐张判断，结果可复算、不受模型输出影响（先标注后运行） | Accepted（2026-12-18） |
| ADR-034 | 界面三语：英文（默认与回退）、简体中文、泰文。实现为带类型的字典（`apps/mobile/src/i18n/{en,zh,th}.ts`，zh/th 必须与 en 结构一致，缺键即类型错误）+ `expo-localization` 取手机语言；首次启动跟随手机（zh-*→中文、th-*→泰文、其余→英文），用户在欢迎页或“我的 → 语言”中的选择存于本机 AsyncStorage。日期手工格式化（en “18 Dec 2026”、zh “2026年12月18日”、th “18 ธ.ค. 2026”，泰文用公历以与 YYYY-MM-DD 输入一致）；API 错误按错误码在 App 端翻译，未知码显示服务器原文；储存参考说明由 API 的结构化字段在 App 端生成；本地通知文字随语言，语言属于提醒签名，切换语言会重排提醒。**AI 食谱内容与 USDA FoodKeeper 产品名保持英文**；PoC 设备检测页的日志保持英文 | 用户 2026-12-18 要求增加中、泰、英三种语言（提案 v0.3.0 原定“UI 仅英文”，属用户批准的范围变更）。不引入 i18next 等库：三种语言、约 320 条文本，带类型的字典更轻、可解释、可单测；Hermes 各设备 Intl 数据不一致且 th-TH 默认佛历。食谱保持英文是安全取舍：过敏/饮食规则检查（ADR-009）按英文关键词匹配，生成中文/泰文食谱会让 100 % 合规的硬约束失效 | Accepted（2026-12-18） |
| ADR-035 | 食谱（F6）的落地与评估规则：① 食材 ↔ 库存名称匹配统一用 `apps/api/src/domain/ingredientMatch.ts`（小写、去标点、简单复数、去掉 fresh/chopped 等修饰词，一方的全部词都出现在另一方即匹配；整词匹配，所以 eggplant ≠ egg）；后端据此重算 `fromInventory`、`usesInventory`、`usesExpiring`、`inventoryMatches`（含对应的 recipe 食材），声称来自库存却匹配不上的食材移入缺失项（盐、胡椒、水、食用油除外）；排序为使用临期物品多者在前、缺失少者在前。② 规则检查覆盖食材、缺失项、替代品，标题和步骤只看“明确违规”，且步骤中的动词（mince）和指向已按全名检查过的食材的词（rice noodles → “Add the noodles”）不算（2026-12-18 第 1 次真实运行发现的误判）；全部违规时带原因重问一次（FR-F6-05）。③ 与档案明显冲突的所选物品不发给模型。④ Track 2 基准指标在运行前固定于 `apps/api/src/eval/recipeScore.ts`：临期利用率 = 至少用到 1 个临期（0–3 天）物品的展示食谱 / 展示食谱；合规率 = 自动检查（全文）和人工评分都没发现违规的展示食谱 / 展示食谱；落地率 = 模型原始回答中标为 fromInventory 的食材能匹配到场景可用食材的比例；JSON 有效率 = 收到的每次模型回答按严格 Zod 解析成功的比例（调用失败单独统计，不算有效）；延迟 = 每个场景服务端总耗时（含重试/重问）的 mean 与最近秩 p95；实用性 = 人工 1–5 分均值（未评分为 NOT RUN）。场景集 `apps/api/bench/recipe-scenarios.json`（28 个） | 提案 Track 2 只给了指标名与目标，未定义计算方法；先固定定义和场景再跑真实模型，避免看结果调规则。原实现直接采信模型自述的 usesExpiring/fromInventory，而模型可能声称使用了用户没有的食材；原子串匹配还会把 eggplant 匹配成 egg。改为服务端判定后，App 与基准使用同一规则；名称匹配是可解释的简化，不能识别同义词（如 scallion/spring onion），会低估而不是高估利用率 | Accepted（2026-12-18） |
| ADR-036 | 可切换的 AI 提供方：`AI_PROVIDER=gemini\|claude\|mock`，识别与食谱共用。Claude 走官方 `@anthropic-ai/sdk`（`apps/api/src/ai/claudeProvider.ts`），默认 `claude-haiku-5-5`、`CLAUDE_EFFORT=low`，可用 `CLAUDE_MODEL=claude-sonnet-5-5` 等配置。与 Gemini 相同：同一提示词、同一模型 JSON schema（Claude 用 structured outputs `output_config.format`）、服务端 Zod 严格/宽松校验、规则检查、`aiCall.ts` 的超时与一次重试；SDK 自带重试关闭（`maxRetries: 0`），过载判断增加 Claude 的 529/overloaded；拒答（`stop_reason: refusal`）按调用失败处理。不发送 temperature（当前 Claude 模型拒绝非默认采样参数）。`ANTHROPIC_API_KEY` 只放 `apps/api/.env`/Render 环境变量。两个基准脚本加 `--provider gemini\|claude [--model <id>]`，Claude 结果写入单独文件（`bench-*-claude-<时间>.json`），并记录 token 用量，以便如实报告 Gemini 与 Claude 的对比。Gemini 仍是默认和主提供方 | **偏离提案**：提案 v0.3.0 指定 Google Gemini。2026-12-18 两次 Track 2 真实运行与识别实测中 `gemini-3.5-flash-lite` 频繁 503 过载与超时（食谱基准仅完成 15/28、7/28），评估无法按计划完成。用户决定开通 Anthropic 付费 key，把 Claude 作为可切换的备用提供方；选 Haiku 是因成本与延迟最低。保留 Gemini 为主，以便评估同时报告提案指定的模型；Claude 的任何结果须注明提供方与模型，不能当作 Gemini 的结果 | Accepted（2026-12-18） |

## 4. 数据模型（实现见 `apps/api/src/repo/types.ts`，草稿 SQL 见 `supabase/migrations/0001_business_tables.sql`）

| 表 | 主要字段 | 说明 |
|---|---|---|
| `profiles` | `id`(=auth.users.id), `display_name`, `allergies text[]`, `diet_types text[]`, `notify_lead_days int default 3`, `created_at` | RLS：仅本人 |
| `inventory_items` | `id`, `user_id`, `name`, `category`, `quantity numeric`, `unit`, `storage_zone enum(fridge,freezer,pantry)`, `expiry_date date`, `expiry_source enum(printed,baseline,manual)`, `status enum(active,consumed,discarded)`, `barcode`, `photo_path`, `created_at`, `updated_at` | RLS：仅本人 |
| `barcode_cache` | `barcode pk`, `name`, `brand`, `category`, `raw jsonb`, `fetched_at` | 全局只读缓存，后端写入 |
| `shelf_life_baselines` | `id`, `category`, `storage_zone`, `days int`, `source` | 来自 USDA FoodKeeper，只读 |
| `saved_recipes` | `id`, `user_id`, `recipe jsonb`, `created_at` | RLS：仅本人 |
| `ai_requests`（可选） | `id`, `user_id`, `kind`, `latency_ms`, `valid bool`, `created_at` | 用于限流与评估统计 |

Storage bucket：`ingredient-photos/{user_id}/{uuid}.jpg`（私有）。

## 5. REST API（已实现，完整契约见 `docs/API_SPEC.md`；下表为初稿，以 API_SPEC 为准）

所有接口前缀 `/api/v1`，除 `/health` 外均需 `Authorization: Bearer <Supabase JWT>`。

| 方法 | 路径 | 功能 | 需求 |
|---|---|---|---|
| GET | `/health` | 健康检查 | — |
| GET/PUT | `/profile` | 读取/更新饮食档案与通知提前天数 | F1 |
| GET | `/items?status=&zone=` | 列表（含 urgency，按到期排序） | F2, F3 |
| POST | `/items` | 新建物品 | F2 |
| PATCH | `/items/:id` | 编辑、调整数量、标记 consumed/discarded | F2 |
| DELETE | `/items/:id` | 删除 | F2 |
| GET | `/barcodes/:code` | 缓存 → Open Food Facts 查询 | F2 |
| GET | `/baselines?category=&zone=` | 基准保质期建议 | F3 |
| POST | `/recognitions` | multipart 照片 → 候选食材列表 | F5 |
| POST | `/recipes/generate` | 物品 ID 或已确认食材 → 食谱列表 | F6 |
| GET/POST/DELETE | `/recipes/saved[/:id]` | 收藏管理 | F6 |

错误格式：`{ error: { code, message, details? } }`；400 校验失败，401 认证失败，404 不存在，429 限流，502 上游 AI/OFF 失败。

## 6. AI 输出 Schema（Proposed）

识别：
```ts
RecognitionResult = { items: { name: string; category: string; confidence?: number }[] }
```
食谱：
```ts
Recipe = {
  title: string;
  rationale: string;          // 如 "uses your expiring tomatoes"
  usesInventory: string[];    // 库存食材名
  usesExpiring: string[];     // 其中的临期食材
  missingIngredients: string[];
  substitutions: { ingredient: string; substitute: string }[];
  steps: string[];
  estimatedMinutes: number;
}
RecipeResponse = { recipes: Recipe[] }
```
降级：Zod 失败时最多重试 1 次；仍失败返回 502 与可读消息，移动端提供手动输入/重试。

## 7. 目录结构（Proposed）

```
/
├── CLAUDE.md
├── PROJECT_PLAN.md
├── docs/
│   ├── SRS.md
│   ├── SDD.md
│   └── test-records/{poc,unit,api,e2e,notifications,ai-benchmark,usability}/
├── apps/
│   ├── mobile/      # Expo app
│   └── api/         # Express API
├── packages/shared/ # Zod schemas & types
└── supabase/        # migrations, RLS policies, seed (USDA baselines)
```

## 8. 修订记录
| 版本 | 日期 | 修改 |
|---|---|---|
| 0.1 | 2026-12-18 | 依据 Proposal v0.3.0 初次整理；ADR-001–012 已定，ADR-013–016 待确认 |
| 0.2 | 2026-12-18 | ADR-015 接受、ADR-016 否决；新增 ADR-017–023；数据模型与 API 指向实际实现 |
| 0.3 | 2026-12-18 | 真机 PoC 与 PoC-4 后新增 ADR-024–026 |
| 0.4 | 2026-12-18 | Supabase 安全改为自行实现：新增 ADR-027/028，修订 ADR-017/020 |
| 0.5 | 2026-12-18 | 第 4–7 周：新增 ADR-029（条码三级查询）、ADR-030（FoodKeeper 官方数据） |
| 0.6 | 2026-12-18 | 真机扫码误读后新增 ADR-031（两帧确认） |
| 0.7 | 2026-12-18 | 第 8–10 周：新增 ADR-032（提醒与系统日程对账、首次保存时询问权限） |
| 0.8 | 2026-12-18 | 对照提案 docx：新增 ADR-033（识别基准评分规则）；Render Blueprint、EAS 配置、Postman 契约集合进入 CI |
| 0.9 | 2026-12-18 | 用户要求界面增加中文、泰文：新增 ADR-034（三语字典、跟随手机语言、食谱内容保持英文） |
| 0.10 | 2026-12-18 | 第 10–12 周：新增 ADR-035（食谱落地判定、规则检查范围、重问一次、Track 2 指标定义） |
| 0.11 | 2026-12-18 | Gemini 过载后新增 ADR-036（可切换 AI 提供方，Claude 为备用；偏离提案的说明） |
