# 外部条件准备指南（Windows 电脑 + 手机）

对应 PROJECT_PLAN “下一步” 1–3 项。每一步都按顺序做；卡住时把**出错的那一步编号 + 截图**发给我即可。
⚠️ 任何密钥（Gemini key、Supabase secret key、密码）**都不要粘贴到聊天里**，下面有安全的交付方式。

---

## 一、在手机上运行 App 并完成 Device checks（PoC-1 / 3 / 5，约 1 小时）

### 1. 电脑准备（只需做一次，约 15 分钟）
1. 安装 **Node.js 22 LTS**：打开 https://nodejs.org ，下载 “LTS” Windows 安装包（.msi），一路 Next。
2. 安装 **Git**：https://git-scm.com/download/win ，一路默认 Next。
3. 打开 **命令提示符**（开始菜单搜索 `cmd`），检查版本：
   ```
   node -v
   git --version
   ```
   看到 `v22.x.x` 和 git 版本号即成功。
4. 下载代码（放在 `C:\dev` 下）：
   ```
   mkdir C:\dev
   cd C:\dev
   git clone https://github.com/ZhangGe766/PantryMate.git
   cd PantryMate
   ```
5. 代码目前在 PR 1 里。二选一：
   - 推荐：先在 GitHub 上合并 [PR 1](https://github.com/ZhangGe766/PantryMate/pull/1)（Merge pull request → Confirm），然后执行 `git pull`。
   - 或者不合并，直接切到分支：`git checkout claude/project-thread-ru740n`

### 2. 手机准备
1. Android：Play 商店安装 **Expo Go**；iPhone：App Store 安装 **Expo Go**。打开后确认支持 **SDK 58**（首页或设置里能看到）。
2. 手机和电脑连接**同一个 Wi-Fi**（不要用手机热点给电脑上网以外的复杂网络；校园网有时会隔离设备，见第 6 步排错）。

### 3. 启动后端 API（窗口 A，保持开着）
```
cd C:\dev\PantryMate\apps\api
npm install
copy .env.example .env
npm run dev
```
看到 `PantryMate API on :4000 (ai=mock/mock-v1, auth=dev)` 即成功。
如果 Windows 弹出“防火墙已阻止此应用的部分功能”，勾选 **专用网络**，点“允许访问”。

### 4. 查电脑的局域网 IP
新开一个 cmd，输入 `ipconfig`，找到 **无线局域网适配器 WLAN** 下的 **IPv4 地址**，例如 `192.168.1.20`。
用手机浏览器打开 `http://192.168.1.20:4000/health`（换成你的 IP），能看到 `{"status":"ok"...}` 说明手机能连到电脑。

### 5. 启动 App（窗口 B）
```
cd C:\dev\PantryMate\apps\mobile
npm install
copy .env.example .env
notepad .env
```
记事本里把内容改为（换成你的 IP），保存关闭：
```
EXPO_PUBLIC_API_URL=http://192.168.1.20:4000
```
然后：
```
npx expo start
```
屏幕出现二维码后：Android 用 Expo Go 里的 “Scan QR code” 扫；iPhone 用系统相机扫，再点弹出的 Expo Go 提示。第一次打开要等 1–2 分钟打包。

### 6. 常见问题
| 现象 | 处理 |
|---|---|
| 手机打不开 `/health` | Windows 设置 → 网络和 Internet → WLAN → 当前网络 → 网络配置文件改为 **专用**；再检查防火墙允许 Node.js |
| Expo Go 一直转圈 / 连不上 | 校园网可能隔离设备：换家里 Wi-Fi，或用手机热点让电脑和手机都连它 |
| App 内显示 “Cannot reach the PantryMate server” | `.env` 里的 IP 写错或 API 窗口关了；改完 `.env` 后在窗口 B 按 `Ctrl+C`，重新 `npx expo start -c` |
| Expo Go 提示 SDK 版本不匹配 | 把 Expo Go 更新到最新版，并截图发我 |

### 7. 在 App 里做检查（每项做完截图）
先在 App 里点 **Get started** 注册（开发模式，随便填邮箱和 8 位以上密码），进入后：

**PoC-1 启动与导航**
- 依次点底部 5 个标签 Home / Inventory / Add / Recipes / Profile，都能打开即通过。
- 打开 **Profile → Device checks**，截图最上面 “Environment” 四行（机型、系统版本、Expo SDK、API 地址），点 **Ping API**，日志出现 `API health ok`。

**PoC-3 相机压缩**
- 点 **Take photo and compress** 拍 3 张：近距离单个食材、远距离多个食材、较暗光线。
- 每张日志行末尾应为 `PASS <1MB`，并显示压缩前后大小。截图日志。

**PoC-3 条码**
- 点 **Barcode decode test**，逐个扫 5 件以上不同的零售食品条码。
- 屏幕下方列表会出现每个条码的类型和数字；与包装上印的数字逐个核对。截图列表，并告诉我哪件扫不出来（如有）。

**PoC-5 本地通知**
1. 回到 Device checks，点 **Schedule test in 15 s**，系统询问通知权限时选“允许”。
2. 立刻按手机 Home 键让 App 进入后台，等 15 秒，看是否弹出 “PantryMate test reminder”。截图通知。
3. 再点 **Schedule test in 60 s**，接着点 **Cancel last scheduled test**，日志应为 `still scheduled: no (PASS)`；再等 60 秒确认**没有**弹出。
4. 点 **List scheduled notifications** 截图。
5. 告诉我：是否开着省电模式。

### 8. 把结果发给我
在本对话里发：手机型号、Android/iOS 版本、Expo Go 版本，加上上面的截图。我会据此写 `docs/test-records/poc/` 的记录并更新门禁结论（截图里没有密钥，可以放心发）。

---

## 二、获取 Gemini API key 并安全交付（PoC-4）

### 1. 申请（约 5 分钟，免费）
1. 用 Google 账号登录 https://aistudio.google.com 。
2. 左侧或右上角点 **Get API key** → **Create API key** → 选择或新建一个 Google Cloud 项目 → 复制生成的 key（以 `AIza` 开头）。
3. 注意：免费层的输入内容可能被 Google 用于改进产品，所以测试照片里**不要有人脸、门牌、证件等个人信息**。

### 2. 交付方式（二选一，都不要发到聊天里）
- **方式 A（推荐，我可以直接帮你跑）**：把 key 加到本项目的云端环境里。打开 [Project settings](#project-settings/environment) → Cloud environment 菜单 → 当前环境旁边的齿轮 → 在 **Network secrets**（旧版叫 API credentials；没有该栏就用环境变量）中新增，名字写 **`GEMINI_API_KEY`**，值粘贴 key，保存。之后新开的会话就能读到，我来运行 PoC-4。
- **方式 B（你自己在电脑上跑）**：
  1. 用记事本打开 `C:\dev\PantryMate\apps\api\.env`，改两行并保存：
     ```
     AI_PROVIDER=gemini
     GEMINI_API_KEY=你的key
     ```
     `.env` 已在 `.gitignore` 中，不会被提交。
  2. 把照片放进 `C:\dev\PantryMate\apps\api\poc-photos\`（见第三部分；该文件夹也不会被提交）。
  3. 在 cmd 运行：
     ```
     cd C:\dev\PantryMate\apps\api
     npx tsx scripts/poc-gemini.ts ./poc-photos 5
     ```
  4. 把屏幕上打印的 JSON 摘要截图，并把 `apps\api\data\` 里新生成的 `poc4-xxxx.json` 文件上传到本对话。
- 如果 key 不小心泄露：回到 AI Studio 删除该 key，重新创建。

---

## 三、准备照片和条码商品

### 照片（5–10 张，PoC-4 用；以后评估需要 50–60 张，可先从这批开始）
| 编号建议 | 内容 |
|---|---|
| 1–3 | 单个食材：番茄、鸡蛋、一盒牛奶等 |
| 4–6 | 多个食材放一起（3–5 种）：蔬菜 + 肉 + 包装食品 |
| 7–8 | 不同光线：白天窗边、晚上灯光 |
| 9–10 | 不同角度：俯拍、侧拍；冰箱内部一层 |

要求：手机正常拍摄的 JPG 即可；不要有人脸、个人信息；文件名用 `p01.jpg`、`p02.jpg`……
另外建一个记事本文件 `labels.txt`，每行写一张照片里**实际有的食材**，例如：
```
p01.jpg: tomato
p04.jpg: carrot, chicken breast, milk, egg
```
这是“人工标注真值”，评估时用来计算准确率，请在跑 AI 之前写好。

交付：方式 A（key 放云端）→ 把照片和 `labels.txt` 直接上传到本对话；方式 B → 放进 `apps\api\poc-photos\` 自己跑。照片只存在项目文件中，**不会提交到公开的 GitHub 仓库**。

### 条码商品（5 件以上）
- 选 5 件以上不同的包装食品：牛奶、饮料、零食、方便面、罐头等。泰国本地商品条码多以 `885` 开头（EAN-13）；如果家里有进口商品（12 位 UPC），加一件更好。
- 每件拍一张条码特写，并在记事本里抄下包装上印的数字，用于和扫描结果核对。
- 用第一部分第 7 步的 Barcode decode test 扫描。

---

## 四、Supabase 安全部分的交付（PoC-2）

**什么时候交付**：我这边不知道具体时间，需要你去问负责安全的同学/老师，并把答复告诉我。按计划，它应尽早在第 4 周（12-22 起）之内到位，否则会阻塞真实登录和云端数据保存。

**需要交付的内容（可以把下面这张清单直接发给对方）**：
1. 一个 Supabase 项目（免费层即可），开启 **Email 登录**。
2. 给前端用的公开值：**Project URL**（`https://<项目ID>.supabase.co`）和 **Publishable key**（`sb_publishable_` 开头）——这两个可以公开放进 App。
3. 后端 JWT 校验方式：建议使用 Supabase 的**非对称签名密钥（JWT Signing Keys）**，后端通过 JWKS 地址 `https://<项目ID>.supabase.co/auth/v1/.well-known/jwks.json` 验证 token。请对方提供一个实现了我们接口的校验模块（TypeScript）：
   ```ts
   // apps/api/src/auth/index.ts 中的接口
   interface AuthVerifier {
     readonly name: string;
     verify(token: string): Promise<{ userId: string } | null>; // 无效返回 null → API 返回 401
   }
   ```
   以及对应测试：无 token / 伪造 token / 过期 token → 401；有效 token → 放行。
4. **RLS 策略 SQL**：针对 `supabase/migrations/0001_business_tables.sql` 中的 `profiles`、`inventory_items`、`saved_recipes`（仅本人可读写）、`barcode_cache`（只读或仅后端写入）。
5. **Storage**：一个私有 bucket `ingredient-photos`，路径 `{user_id}/{uuid}.jpg`，仅本人可读写。
6. **Secret key**（`sb_secret_` 开头，后端专用）：**不要发给我，也不要发到任何聊天**。它只放在部署平台（Render）的环境变量里，或者按第二部分方式 A 存到云端环境的 secrets 中（名字建议 `SUPABASE_SECRET_KEY`）。
7. 2 个测试账号（邮箱即可，密码由对方/你保管），用于 PoC-2 的“有效 token 放行”测试。

**交付形式**：最好是对方向 GitHub 仓库提交一个 PR（包含校验模块、RLS SQL、测试），我来接入 `AUTH_MODE=external` 和 Supabase 数据层，然后一起跑 PoC-2 并写记录。

参考：[Supabase JWT Signing Keys](https://supabase.com/docs/guides/auth/signing-keys) · [Supabase JWT](https://supabase.com/docs/guides/auth/jwts)
