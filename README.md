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

## GitHub Pages + Firebase 三端同步

这是完整前端及同步代码，但需要你拥有的 Firebase 项目才能实际开启云端同步。建议给 Musings 单独创建 Firebase 项目，避免改动 X Lexicon 的现有安全规则；也可重用项目并合并规则（不要覆盖其他应用的规则）。

1. 在 Firebase Console (https://console.firebase.google.com/) 新建项目，例如 Musings。
2. Project settings → General → Your apps → Web app（</>），注册 Web 应用。复制 SDK configuration 对象（不要使用 Admin SDK 或服务账号密钥）。
3. 将 data/config.js 中的 null 替换为完整的 Firebase Web 配置对象，例如：
   ```js
   window.MUSINGS_FIREBASE_CONFIG = {
     apiKey: "YOUR_WEB_API_KEY",
     authDomain: "YOUR_PROJECT.firebaseapp.com",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_PROJECT.firebasestorage.app",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```
   必须使用你自己项目的真实配置。Web 配置本来可以出现在客户端；请勿把任何 Admin/service-account 密钥、密码写入仓库。
4. Build → Authentication → Get started → Sign-in method → Email/Password → Enable。
5. Build → Firestore Database → Create database。在 Rules 中发布本项目 data/firestore.rules 的全文（仅限新建、专用项目）。规则将数据隔离在用户 UID 下；不要使用开放测试规则。
6. GitHub 新建 public repo `musings`，将 ZIP 解压后的所有目录与文件（保留层级）上传到仓库根目录，确保 index.html 位于根目录。Settings → Pages → Deploy from a branch → main / (root)，保存。
7. 如果需要，在 Firebase Authentication → Settings → Authorized domains 中加入 `xskong0o0.github.io`（或你的实际 GitHub Pages 域）。
8. 打开 `https://xskong0o0.github.io/musings/`（这是建议的部署地址；还没有发布），Settings → Create account。然后在手机、平板、电脑使用相同邮箱密码 Sign in。
9. 检查三端：A 添加，B/C 无需刷新观察同步；B 编辑；C 手动点击 Revisit 和 Apply；A 检查计数。并行新增同日笔记，确认不重复。再关闭网络测试草稿，恢复网络后主动 Save。

### 安装
- iOS/iPadOS：Safari 打开站点，分享 → 添加到主屏幕。
- Android：Chrome 菜单 → 安装应用/添加到主屏幕。
- macOS：Safari → 文件 → 添加到程序坞；或 Chrome/Edge 安装站点。
- Windows：Chrome/Edge 安装站点。

### 数据与离线说明
- 正式云同步只发生在登录之后；本地笔记不会隐式上传。若已经在本地记录，先 Settings → Export JSON，再登录云账户，最后 Import JSON。
- 登录后监听 Firestore 实时变更，增量计数与日编号都使用事务，避免并行覆盖。
- 云端保存、计数及删除需要网络。网络中断时可以在已打开页面写草稿，草稿仅保存在当前浏览器；恢复后手动保存。冷启动离线时云 SDK 可能不可用，不能依赖该模式作为云笔记离线阅读。普通本地模式可离线读写。
- 同一账户跨端编辑同一笔记时检测正文版本冲突；保留当前输入的草稿，重新打开后可选择将旧草稿文本取回并手动合并。
- 草稿与本地模式数据保存在浏览器，不是端到端加密；共享设备请注意、导出备份。云笔记只在登录状态下访问，云端数据权限由安全规则限制。清除浏览器数据会删除本地数据。
- Firebase 运行受项目用量及账户方案约束。这里未代你创建项目，也未验证真实云端账户与三设备联机。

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

无需 npm、打包工具或前端框架。运行 `node tests/core.test.cjs` 与 `node tests/local.test.cjs` 测试。

### 从平铺版升级

- 保持同一个站点地址、同一个 Firebase 项目，存储键和云端数据路径均未变，已有数据无需迁移。升级前建议导出 JSON 备份。
- 将旧 config.js 中的配置对象复制到新的 data/config.js，再用此次 ZIP 结构替换旧前端文件，避免继续引用老路径。
- 不要将独立的私人预览 HTML 或 JSON 备份上传到公共仓库。正式项目不包含你的示例笔记。
- 保持 manifest.webmanifest 和 sw.js 在仓库根目录；缓存版本已经升级。

官方资料：
- https://firebase.google.com/docs/web/alt-setup
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://firebase.google.com/docs/auth/web/password-auth
