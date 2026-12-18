# Supabase 设置与 PoC-2 实测指南（Windows 电脑）

这份指南让你**自己**创建 Supabase 项目，把数据库安全规则（RLS）装进去，然后跑一条命令完成 PoC-2 实测。全程约 40 分钟，**只用免费版**。

> ⚠️ 三条规则
> 1. **全程免费。** 任何页面要求填写信用卡、升级 Pro、或出现 “Upgrade / Add payment method / Billing” 才能继续时，**立刻停下**，截图发给我，不要付款。
> 2. **Secret key（`sb_secret_` 开头）和数据库密码不要发给任何人**，也不要粘贴到聊天里。本指南根本用不到 secret key。
> 3. 可以放进 App 和发给我的只有两个公开值：**Project URL** 和 **Publishable key（`sb_publishable_` 开头）**。测试账号的密码也只写在你电脑的 `.env` 里。

卡住时，把**步骤编号 + 截图**发给我。

---

## 第 0 步：拿到最新代码（5 分钟）

在 cmd 中：
```
cd C:\dev\PantryMate
git fetch origin
git checkout claude/project-thread-zzfw8s-poc2
git pull
cd apps\api
npm install
```
（如果你还没有 `C:\dev\PantryMate`，先按 `docs/SETUP_GUIDE_ZH.md` 第一部分第 1 步装 Node 和 Git、克隆代码。）

---

## 第 1 步：创建 Supabase 项目（10 分钟，免费）

1. 打开 https://supabase.com ，点 **Start your project**，用 GitHub 账号登录（最省事）。
2. 如果让你创建 **Organization**：名字随意（如 `pantrymate`），类型选 **Personal**，**Plan 选 Free（$0/month）**。
3. 点 **New project**：
   - **Project name**：`pantrymate`
   - **Database Password**：点 **Generate a password**，然后把它存到你自己的密码管理器或记事本里（App 不需要它，但以后管理数据库可能用到）。**不要发给我。**
   - **Region**：选 **Southeast Asia (Singapore)**（离泰国最近）。
   - 如果看到 “Enable Data API” 选项保持勾选；如果看到 “Automatically expose new tables” 之类的选项，**不勾也没关系**，我们的 SQL 会自己授权。
   - 底部的计划/价格应显示 **Free** 或 **$0**。如果显示要收费，停下来发截图给我。
4. 点 **Create new project**，等 1–2 分钟直到页面显示项目已就绪。

> 免费项目说明：连续 7 天没有任何访问时，Supabase 会**暂停**项目（数据不会丢）。之后打开控制台点 **Restore** 即可恢复。答辩/测试前一天记得打开一次。

---

## 第 2 步：创建数据表和安全规则（5 分钟）

1. 左侧菜单点 **SQL Editor** → **New query**（或 “+”）。
2. 用记事本打开 `C:\dev\PantryMate\supabase\migrations\0001_business_tables.sql`，**全选复制**，粘贴到 SQL Editor，点右下角 **Run**。应显示 `Success. No rows returned`。
3. 再点 **New query**，同样复制粘贴 `0002_rls_and_storage.sql`，点 **Run**。应显示 `Success`。
   - 如果弹出 “This query has destructive operations / 有破坏性操作” 的确认框：这是因为文件里有 `drop policy if exists`（重建自己的规则），点 **Run this query** 确认即可。
4. 检查：
   - 左侧 **Table Editor**：能看到 `profiles`、`inventory_items`、`saved_recipes`、`barcode_cache` 四张表，每张表名旁**没有**红色 “Unrestricted / RLS disabled” 标记。
   - 左侧 **Storage**：能看到桶 `ingredient-photos`，**没有** “Public” 标记。

出错时把红色报错截图发我。**不要**为了消除报错去关掉 RLS。

---

## 第 3 步：确认 JWT 使用非对称签名密钥（2 分钟）

我们的后端用 Supabase 公布的**公钥**验证登录令牌，不需要任何密钥。

1. 左下角齿轮 **Project Settings** → **JWT Keys**（有时在 Authentication 菜单下，名为 **JWT Signing Keys**）。
2. 看 **Current key** 那一行的类型：
   - 显示 **ECC (P-256)** 或 **RSA** → 正确，直接进入第 4 步。
   - 显示 **Legacy HS256 (Shared Secret)** → 点 **Migrate JWT secret**，再点 **Rotate keys**，让新的 ECC 密钥成为 Current key。（我们的代码从未使用旧的共享密钥，所以轮换是安全的。）

---

## 第 4 步：创建 2 个测试账号（3 分钟）

1. 左侧 **Authentication** → **Users** → 右上角 **Add user** → **Create new user**。
2. 填写：
   - Email：可以用你自己邮箱的“+”别名，例如 `你的名字+poca@gmail.com`（邮件仍会进你的收件箱，但其实这里不会发邮件）。
   - Password：自己设一个 **12 位以上**的新密码（不要用你其他网站的密码）。
   - 勾选 **Auto Confirm User**。
   - 点 **Create user**。
3. 重复一次创建账号 B（如 `你的名字+pocb@gmail.com`，另一个密码）。
4. 两个账号的邮箱和密码**只**写进下一步的 `.env`，不要发到聊天里。

---

## 第 5 步：填写后端 `.env`（3 分钟）

1. 打开 **Project Settings** → **API Keys**：
   - 复制 **Publishable key**（`sb_publishable_...`）。
   - **不要**点开或复制 secret key。
2. 打开 **Project Settings** → **Data API**（或 General / API），复制 **Project URL**（`https://xxxx.supabase.co`）。
3. 在 cmd：
   ```
   cd C:\dev\PantryMate\apps\api
   notepad .env
   ```
   （如果提示文件不存在，先 `copy .env.example .env`。）在文件末尾加入或修改这些行，保存：
   ```
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
   POC_USER_A_EMAIL=账号A邮箱
   POC_USER_A_PASSWORD=账号A密码
   POC_USER_B_EMAIL=账号B邮箱
   POC_USER_B_PASSWORD=账号B密码
   ```
   `.env` 在 `.gitignore` 中，不会被提交到 GitHub。

---

## 第 6 步：运行 PoC-2 实测（2 分钟）

```
cd C:\dev\PantryMate\apps\api
npm run poc:supabase
```
脚本会真实连接你的 Supabase 项目，逐项打印 `PASS` / `FAIL`（约 25 项），包括：
- 后端拒绝：无令牌、篡改签名的令牌、把 publishable key 冒充令牌 → 都应是 401；有效令牌 → 200。
- 账号 A 通过 API 增删改查库存。
- **跨账号**：账号 B 读取/修改/删除 A 的数据（经 API 和直接连数据库两种方式）都应失败；B 不能冒充 A 写入；未登录访问被拒；B 不能写共享条码缓存。
- **Storage**：A 上传 JPEG 到自己的文件夹并能下载；B 读不到、也不能往 A 的文件夹上传；公开链接打不开；App 的识别接口会把照片存到 A 的文件夹。
- 脚本最后会删除它创建的测试数据。

**把结果交给我：**
1. 截图整个输出（重点是最后一行 `xx/xx checks passed`）。
2. 把 `C:\dev\PantryMate\apps\api\data\` 里新生成的 `poc2-日期.json` 上传到本对话（里面没有密码和令牌，邮箱已打码）。
3. 告诉我你的 Node 版本（`node -v`）。

有 `FAIL` 也照样发给我，失败结果同样会被记录，然后我们修复后再跑一次。

---

## 第 7 步：在手机 App 上用真实账号（PoC-2 的 App 部分，15 分钟）

1. 后端改用 Supabase：`notepad C:\dev\PantryMate\apps\api\.env`，把这两行改成：
   ```
   AUTH_MODE=supabase
   DATA_BACKEND=supabase
   ```
   保存后在窗口 A 重新运行 `npm run dev`，应看到 `auth=supabase, data=supabase`。
2. App 填公开值：`notepad C:\dev\PantryMate\apps\mobile\.env`，加入（换成你的值）：
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
   ```
   在窗口 B：`npx expo start -c`，手机重新扫码。
3. 在 App 里：
   1. 登录页面**不应再出现**黄色的 “Development sign-in” 提示。
   2. 用**测试账号 A** 登录 → 添加一个库存物品（例如 Milk）。
   3. 完全关闭 App 再打开 → 应**仍是登录状态**（会话持久化）。
   4. Profile → Sign out → 用**测试账号 B** 登录 → Inventory 里**看不到** A 的 Milk。
   5. （可选）点 Create account 用一个真实邮箱注册：会提示去邮箱点确认链接；确认后再登录。
4. 回到 Supabase 控制台 **Table Editor → inventory_items**，能看到 A 添加的那一行（`user_id` 是 A 的 id）。
5. 截图第 3 步每一小步和第 4 步，发给我。

> 注册邮件说明：免费版自带的邮件服务每小时只能发很少几封确认邮件。可用性测试前如需批量建账号，请用第 4 步的 **Add user**（Auto Confirm）方式创建，不要关闭邮箱确认。

---

## 常见问题

| 现象 | 处理 |
|---|---|
| 脚本提示 `Missing SUPABASE_URL ...` | `.env` 没保存、写在了 `apps\mobile\.env` 里，或行首有空格 |
| `Sign-in failed for account A: Invalid login credentials` | 邮箱/密码与第 4 步不一致，或没有勾 Auto Confirm User（到 Users 列表里看该用户是否 “Waiting for verification”） |
| `jwks-published` FAIL，显示 `keys: []` | 第 3 步没做：项目还在用 Legacy HS256，迁移并轮换到 ECC |
| 很多项报 `permission denied for table ...` | 第 2 步的 0002 没运行成功；重新运行 0002 |
| 报 `relation "public.inventory_items" does not exist` | 0001 没运行；先运行 0001，再运行 0002 |
| App 登录后各页面提示 401 | 后端 `.env` 的 `SUPABASE_URL` 与 App 的不是同一个项目，或后端没有重启 |
| 页面要求付费 / 升级 | 停下，截图发我 |
