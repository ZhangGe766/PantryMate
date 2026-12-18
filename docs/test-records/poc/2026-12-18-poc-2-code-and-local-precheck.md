# PoC-2 Supabase — code ready, local pre-check; real-project run NOT RUN

- 日期：2026-12-18
- 提交：`fa53a18`（代码）；记录随后续提交加入
- 环境：云端开发容器（Linux x86_64），Node v22.23.5，PostgreSQL 16.15（仅本地预检），Expo SDK 58（Android JS 打包）；**无** Supabase 项目、无手机
- 关联：PoC-2，FR-F1-01/02（认证、会话），NFR-SEC，ADR-027/028

## 结论

| 子项 | 通过标准 | 结果 |
|---|---|---|
| JWT 中间件：无效 → 401，有效 → 放行 | 真实 Supabase 令牌 | 单元测试 PASS（本地生成 ES256 密钥代替 JWKS）；**真实项目 NOT RUN** |
| RLS 保护的 CRUD + 跨账号隔离 | 真实 Supabase 项目、两个账号 | 本地 Postgres 模拟 PASS（见下）；**真实项目 NOT RUN** |
| JPEG 存入私有 Storage | 真实 Supabase Storage | **NOT RUN** |
| App 真实登录 / 会话持久化 | 真机 | **NOT RUN**（Android JS 包可编译） |

**PoC-2 状态：未通过（NOT RUN）。** 需要用户按 [SUPABASE_SETUP_ZH.md](../../SUPABASE_SETUP_ZH.md) 创建免费 Supabase 项目并运行 `npm run poc:supabase`；云端容器的网络策略不允许访问 `*.supabase.co`，因此这里无法代跑。

## 1. 自动测试（真实运行）

命令：`cd apps/api && npx tsc --noEmit && npx vitest run --coverage`；`cd apps/mobile && npx tsc --noEmit && npx vitest run`

- API：类型检查 OK；**73/73** 通过（新增 `test/supabaseAuth.test.ts` 12 项、`test/supabaseRepo.test.ts` 3 项、config 2 项）。行覆盖率 **89.64 %**（之前 98.25 %；下降来自 `repo/supabase.ts` 的网络查询部分 21 % —— 只能对真实项目测，由 `scripts/poc-supabase.ts` 覆盖）。
- Verifier 测试覆盖：有效令牌放行；伪造签名、未知 kid、过期、其他项目 issuer、错误 audience、anon 角色、无 sub、HS256、乱码 → 全部拒绝；API 层无令牌/伪造/过期/Basic → 401 `UNAUTHENTICATED`；有效令牌 → 200 且数据按 `sub` 隔离。
- Mobile：类型检查 OK；**7/7** 通过（新增 `authErrors.test.ts` 2 项）。
- Android JS 打包（`expo export --platform android`，带占位 Supabase 配置）：成功，4.7 MB。

原始输出：[api-typecheck.txt](../raw/2026-12-18/poc2/api-typecheck.txt)、[api-vitest-coverage.txt](../raw/2026-12-18/poc2/api-vitest-coverage.txt)、[mobile-typecheck-vitest.txt](../raw/2026-12-18/poc2/mobile-typecheck-vitest.txt)

## 2. 本地 RLS 预检（模拟，不能代替真实项目）

目的：在交给用户前确认 `0001` + `0002` SQL 能执行、可重复执行，策略逻辑正确。
方法：本地 PostgreSQL 16 中用 [stub.sql](../raw/2026-12-18/poc2/local-rls-precheck/stub.sql) 模拟 Supabase 的 `anon` / `authenticated` / `service_role` 角色、`auth.uid()`（读 `request.jwt.claim.sub`）和 `storage` 表，然后运行两次迁移和 [rls_test.sql](../raw/2026-12-18/poc2/local-rls-precheck/rls_test.sql)。
局限：Supabase 真实的 `storage` 实现、PostgREST、JWT 解析、桶的大小/类型限制都**没有**被测试。

| 检查 | 期望 | 实际 |
|---|---|---|
| 迁移连续执行两次 | 无错误 | OK（`MIGRATIONS_OK_TWICE`） |
| A 读自己的物品 | 1 | 1 |
| B 读 A 的物品 / 资料 / 收藏 / 照片 | 0 | 0 / 0 / 0 / 0 |
| B 更新 / 删除 A 的物品 | 0 行 | 0 / 0 |
| B 以 A 的 user_id 插入物品 | RLS 错误 | `new row violates row-level security policy` |
| B 上传到 A 的照片文件夹 | RLS 错误 | `new row violates row-level security policy for table "objects"` |
| B 写条码缓存 | 权限错误 | `permission denied for table barcode_cache` |
| anon 读物品 | 权限错误 | `permission denied for table inventory_items` |
| service_role 写条码缓存，B 读 | 1 | 1 |
| A 的物品在 B 尝试后不变 | milk | milk |

原始输出：[output.txt](../raw/2026-12-18/poc2/local-rls-precheck/output.txt)。结果：**PASS（仅限本地模拟）**。

## 后续动作

1. 用户：按 [SUPABASE_SETUP_ZH.md](../../SUPABASE_SETUP_ZH.md) 第 1–6 步创建项目、运行 SQL、建 2 个测试账号、运行 `npm run poc:supabase`，上传 `data/poc2-*.json` 与截图。
2. 用户：第 7 步在真机上用真实账号登录、重启 App 验证会话、切换账号验证隔离。
3. 依据真实结果另建 `docs/test-records/poc/<日期>-poc-2-supabase.md`，全部 PASS 后才在 PROJECT_PLAN 标记 PoC-2 完成。
