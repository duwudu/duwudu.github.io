---
title: 零依赖静态博客：我是怎么做本地编辑器与一键发布的
slug: zero-dependency-blog-editor
date: 2026-12-18
updated: 2026-12-18
tags: ["Node.js", "开源", "工具"]
cover: assets/img/covers/post-editor.svg
excerpt: GitHub Pages 只有静态文件，但写作体验不该将就。这个站点用 0 个 npm 依赖：浏览器里编辑 Markdown、拖拽上传图片视频，Node 本地服务负责落盘、重建索引并一键 git push。
pinned: false
draft: false
---

GitHub Pages 有个天然的限制：它只认静态文件，没有后台，也不能在网页上写文章。常见的解法是 Hexo / Hugo 之类的静态站点生成器，或者干脆用 Issues 当草稿箱。但这次我想要的更简单一点：

> **一个能长期待在本地、打开浏览器就能写文章和项目文档、写完点一下按钮就推上线的编辑器，并且整站零依赖。**

于是有了现在这个站点：前端是原生 HTML / CSS / JS 的多页静态站，外加一个 `server.mjs` 本地服务和一个 `/editor.html` 编辑器。

## 设计目标

动手前先划了四条线：

1. **线上零后端**：推上去的只有 HTML / CSS / JS / JSON / Markdown / 媒体文件，任何静态托管都能直接跑；
2. **本地零依赖**：只用 Node.js 内置模块，`node server.mjs` 就能启动，不需要 `npm install`；
3. **内容即文件**：文章是带 front matter 的 `.md`，项目、简历、荣誉是结构化 JSON，随时可以用别的工具编辑，也方便 Git 管理；
4. **一个按钮发布**：保存只写文件，发布才 `git add / commit / push`，把「改内容」和「上线」分开。

## 整体结构

```text
duwudu.github.io/
├── index.html / blog.html / post.html / project.html / ...   # 纯静态页面
├── editor.html                # 本地写作编辑器（由 server.mjs 提供）
├── assets/
│   ├── css/style.css          # 全站设计系统
│   ├── css/editor.css         # 编辑器样式
│   ├── js/markdown.js         # 自研 Markdown 渲染器（站点与编辑器共用）
│   ├── js/site.js             # 导航 / 主题 / 灯箱 / 卡片组件
│   ├── js/editor.js           # 编辑器逻辑
│   └── media/                 # 上传的图片、视频
├── content/
│   ├── posts/<slug>.md        # 文章（front matter + Markdown 正文）
│   ├── posts/index.json       # 文章索引（由服务自动重建）
│   ├── projects/<slug>.json   # 项目：元信息 + 概览 / 使用介绍 / 技术文档 / 案例
│   └── profile.json resume.json awards.json site.json
├── server.mjs                 # 本地服务：静态托管 + 内容 API + 发布
└── tools/                     # 生成封面、演示视频等一次性脚本
```

关键点在于**前后端共用同一个 `markdown.js`**：文章页用它渲染正文，编辑器右侧的实时预览也用它。预览和线上看到的效果完全一致，不会出现「编辑器里好好的，发出去乱了」。

## 内容即文件

文章就是普通的 Markdown 文件，开头一段 front matter：

```markdown
---
title: 为什么我要做一个「不能下单」的外卖小程序
slug: why-jiechan-guantou
date: 2026-12-10
tags: ["产品思考", "微信小程序"]
cover: assets/img/covers/post-why.svg
excerpt: 深夜想点外卖的时候，真正难的不是省钱，而是熬过那十分钟。
pinned: true
draft: false
---

正文……
```

列表页不会去读每篇文章，而是读 `content/posts/index.json`。这个索引**不需要手动维护**——本地服务每次保存或删除文章后，都会扫描 `content/posts/*.md`、解析 front matter、按日期倒序重建它。项目索引也是同样的机制。

这样即使哪天离开编辑器，手动改 Markdown 文件也没问题：打开编辑器保存一次，索引就回来了。

## 自研 Markdown 渲染器

没有引入 marked / markdown-it，一是为了零依赖，二是因为我需要一些「站点专属」的能力：

- **媒体识别**：`![说明](xxx.mp4 "封面.jpg")` 自动渲染成带封面的 `<video controls>`；`.mp3 / .wav` 渲染成 `<audio>`；图片自动套灯箱链接与 lazy loading；
- **代码块高亮**：内置一个轻量的词法扫描器，覆盖 JS / TS / JSON / CSS / WXSS / HTML / Bash / Python；
- **标题目录**：渲染时同步产出 `toc` 数组，文章页右侧目录、项目技术文档的悬浮目录直接用它；
- **白名单原始 HTML**：允许 `<video>`、`<iframe>`、`<details>` 等少数标签透传，其余全部转义，避免手滑写出破坏布局的标签；
- **Callout**：`> [!TIP]`、`> [!WARNING]` 这类写法渲染成带颜色的提示块。

核心 API 只有两个：

```js
const parsed = MD.parseFrontmatter(rawMarkdown);   // { data, body }
const { html, toc } = MD.render(parsed.body);      // 渲染结果 + 目录
```

## 本地服务做了哪些事

`server.mjs` 只监听 `127.0.0.1`，不对外开放。它同时是静态服务器、内容 API 和发布工具：

| 接口 | 作用 |
| --- | --- |
| `GET /api/state` | 当前分支、变更文件列表、最近提交、远端地址 |
| `POST /api/save` | 按类型保存文章 / 项目 / 资料 / 简历 / 荣誉 / 站点配置，并重建索引 |
| `POST /api/delete` | 删除文章或项目 |
| `POST /api/upload?name=xxx` | 接收原始二进制流，落盘到 `assets/media/YYYY/` |
| `GET /api/media` | 媒体库列表（名称、大小、类型、路径） |
| `POST /api/publish` | `git add -A` → `git commit -m <消息>` → `git push`，返回完整日志 |
| `GET /api/git-log` | 最近的提交记录 |

上传走的是最朴素的方式：前端 `fetch('/api/upload?name=' + encodeURIComponent(file.name), { method: 'POST', body: file })`，服务端把 `req` 流直接 pipe 到文件。没有 multipart 解析，也不依赖中间件，视频文件照样能传：

```js
const type = mimeOf(name);                       // image / video / audio / other
const dir = `assets/media/${yearMonth}`;
const finalName = uniqueName(dir, safeName(name)); // 重名自动追加时间戳
const ws = fs.createWriteStream(path.join(dir, finalName));
req.pipe(ws);
```

## 一键推送，以及一个 Windows 小坑

「发布」按钮背后其实就是三行 git 命令：

```js
run('git', ['add', '-A']);
run('git', ['commit', '-m', message]);   // 没有变更时跳过
run('git', ['push']);                    // 推送失败时返回日志，不吞错误
```

但在这台 Windows 电脑上，`git push` 一开始必然失败：

```text
fatal: unable to access 'https://github.com/...': schannel: next InitializeSecurityContext
failed: CRYPT_E_NO_REVOCATION_CHECK (0x80092012) - 吊销功能无法检查证书是否吊销。
```

原因是系统吊销列表服务不可达，而 Git for Windows 默认用 schannel 校验证书吊销状态。解决办法是给 git 子进程加上环境变量 `GIT_SSL_NO_VERIFY=true`（只对这次子进程生效，不改全局配置）。所以 `server.mjs` 的推送逻辑是：先用默认环境推送，**如果错误信息里出现 `CRYPT_E_NO_REVOCATION_CHECK` 或 `schannel`，自动带上该环境变量重试一次**，并把重试说明写进返回日志。

## 编辑器长什么样

打开 `http://127.0.0.1:4173/editor.html`，左边是工作区导航，右边是对应的编辑面板：

- **文章**：元信息表单 + Markdown 工具栏 + 左右分栏实时预览；支持从媒体库插入图片/视频、直接拖拽或粘贴上传；可设置顶、草稿；
- **项目**：在一个页面里编辑概览、使用介绍、技术文档三个 Markdown 字段，以及案例列表（每个案例可放多张图片或视频，支持排序与删除）；
- **资料与简历**：Hero 文案、关于我、技能、经历、教育、语言、荣誉奖项，全部表单化；
- **媒体库**：缩略图网格、复制 Markdown 引用、删除；
- **发布**：看到所有未提交的改动文件，填写提交信息，点「提交并推送」，下方实时打印 git 日志。

每次保存成功，顶栏会显示「有 N 项改动待推送」；推送成功后变成「工作区干净」。写文章和上线之间，只隔一次点击。

## 怎么用到你自己的站点

整套东西没有一行代码绑定在我的名字上：

1. 克隆仓库，把 `content/` 里的示例内容换成你的；
2. 改 `content/site.json` 里的 `githubUser`、`name` 等字段；
3. 如果需要用 GitHub Pages，把仓库改名为 `<你的用户名>.github.io`，默认分支设为 `main`；
4. 本地写作：`node server.mjs`，打开编辑器；推送后等 Pages 自动构建即可。

> [!TIP]
> 不启动本地服务时，站点本身依然完整可用——`editor.html` 只是本地工具，不会被线上访问到任何敏感接口（接口只监听本机回环地址）。

从结果看，这个方案最大的好处不是省了几个依赖，而是**整站都是可读的文件**：没有黑盒构建、没有数据库、没有需要维护的后台。想改哪里就改哪里，改完 `git push`，剩下的交给 GitHub Pages。
