# Musings

Capture · Revisit · Apply

一个简洁的个人电子随想本。Web/PWA 版本，可在 iPhone/iPad、Android、Mac 和 Windows 的浏览器或主屏幕上使用。

## 先试用

直接双击 index.html 可以使用 local 模式；推荐通过 HTTP/HTTPS 打开。无云配置时，数据保存在当前浏览器。独立预览 HTML 也可试用，但预览和正式项目的本地存储分开。

### 如何使用

- New musing：随手写下想法。Ctrl/⌘ + Enter 保存；非输入状态按 N 新建。
- 自动编号：本地日期 YYMMDD、每日四位编号 0001–9999；修改或删除不重排。保存才分配编号（云端使用事务）。
- Notebook：按日期和编号浏览；支持搜索中英文、日期及四位编号。
- Revisit：主动点某一条笔记的 Revisit，或者打开 Revisit 页签 / Another musing。每次主动回看加 1；普通列表浏览、搜索、编辑不计数。优先带回较少、较久没有回看的记录。不自动提醒。
- Apply：实际用到该条想法之后，手动点击 Apply +1。复制不会自动增加计数。
- Copy：复制原文，用于写作、工作、学习。
- Edit / Delete：保留原始编号；删除须确认。
- Export Markdown / Settings → Export JSON：备份；JSON 可导入。导入以内部 ID 去重、跳过已有条目，保留原始日期、文本和计数；新增条目的序号会按目标笔记本当天的编号重新分配，不保证与源编号相同。

## 已连接 Firebase：上线步骤

此版本已填入 Musings 的 Web 客户端配置，项目为 `musings-e5db9`。不需要 npm 或 Firebase Hosting。

1. 确认在 Firebase Authentication 中已启用 Email/Password，且已通过 Firebase Console 创建你的私人账户。
2. 确认 Firestore 的 `(default)` 数据库已建好，并发布只允许你的真实 UID 读写的规则。项目内的 `data/firestore.rules` 是完整校验的**模板**，真实 UID 只能在 Firebase Console 中填写，绝不能随公开仓库上传；如果已经发布了私有简化规则，不需要重复发布。
3. Firebase Authentication → Settings → Authorized domains（授权域名），添加 `xskong0o0.github.io`（如已经存在无需重复）。
4. GitHub 新建 public repo `musings`，将 ZIP 解压后的目录和文件上传到仓库根目录，保留文件层级，确保 index.html 位于根目录。
5. GitHub 仓库 → Settings → Pages → Deploy from a branch → main / (root)，保存。
6. 打开 `https://xskong0o0.github.io/musings/`（发布后可访问）。输入已在 Firebase Console 创建的邮箱和密码登录。不提供公众注册入口；后端真正的访问限制来自 Firestore 私人规则。
7. 在手机、平板、电脑使用相同账户登录。先写一条测试笔记，观察其它端同步；再测试编辑、Revisit、Apply、退出及无登录访问。

### 隐私
- 正式页面在获得 Firebase 的服务器授权前仅显示登录界面，不加载或显示本地旧笔记及云端缓存内容。
- 前端 Web 配置是客户端公开配置，绝不包含真实 UID、密码或管理员服务账号密钥。
- 只有 Firestore 规则许可的账号可以访问远端数据。未进行端到端加密；浏览器中的草稿仍为本地数据。备份、旧预览文件和包含真实 UID 的规则文件都不得上传 GitHub。
- 本版尚未使用你的真实账户登录验证，因此第一次部署后必须测试允许与拒绝访问。

### 安装
- iOS/iPadOS：Safari 打开站点，分享 → 添加到主屏幕。
- Android：Chrome 菜单 → 安装应用/添加到主屏幕。
- macOS：Safari → 文件 → 添加到程序坞；或 Chrome/Edge 安装站点。
- Windows：Chrome/Edge 安装站点。

### 数据与离线说明
- 正式云同步只发生在登录之后；本地笔记不会隐式上传。若已经在旧本地版本记录，先在旧版 Settings → Export JSON，再登录此版云账户，最后 Import JSON。
- 登录后监听 Firestore 实时变更，增量计数与日编号都使用事务，避免并行覆盖。
- 云端保存、计数及删除需要网络。网络中断时可以在已打开页面写草稿，草稿仅保存在当前浏览器；恢复后手动保存。冷启动需要联网授权，不能依赖该模式作为云笔记离线阅读。将配置设为 null 的本地模式可离线读写。
- 同一账户跨端编辑同一笔记时检测正文版本冲突；保留当前输入的草稿，重新打开后可选择将旧草稿文本取回并手动合并。
- 草稿与本地模式数据保存在浏览器，不是端到端加密；共享设备请注意、导出备份。云笔记只在登录状态下访问，云端数据权限由安全规则限制。清除浏览器数据会删除本地数据。
- Firebase 运行受项目用量及账户方案约束。真实云端账户与三设备联机尚待部署后验证。

## 项目结构

```
Musings/
├── index.html             页面入口
├── styles/
│   └── style.css          全局视觉样式
├── scripts/
│   ├── app.js             页面渲染、事件、编辑器和业务流程
│   └── core.js            日期编号、计数、排序与搜索
├── data/
│   ├── local.js           本地笔记读写
│   ├── firebase.js        云端认证与实时同步
│   ├── config.js          Firebase 项目配置
│   └── firestore.rules    云端访问权限（必须发布到 Firebase）
├── assets/                应用图标
├── tests/                 核心逻辑及本地数据测试
├── manifest.webmanifest   PWA 安装清单
├── sw.js                 Service Worker（根目录保证应用作用域）
└── README.md
```

无需 npm、打包工具或前端框架。运行 `node tests/core.test.cjs`、`node tests/local.test.cjs` 和 `node tests/auth-gate.test.cjs` 测试。

### 从平铺版升级

- 保持同一个站点地址、同一个 Firebase 项目，存储键和云端数据路径均未变，已有数据无需迁移。升级前建议导出 JSON 备份。
- 本版已配置项目，无需复制老的配置；直接用此次 ZIP 结构替换旧前端文件，避免继续引用老路径。
- 不要将独立的私人预览 HTML 或 JSON 备份上传到公共仓库。正式项目不包含你的示例笔记。
- 保持 manifest.webmanifest 和 sw.js 在仓库根目录；缓存版本已经升级。

官方资料：
- https://firebase.google.com/docs/web/alt-setup
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://firebase.google.com/docs/auth/web/password-auth
