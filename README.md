# duwudu.github.io · 个人主页与本地写作工具

Ai Hao 的个人主页，纯静态多页站点，部署在 GitHub Pages。没有打包器、没有运行时框架、没有第三方依赖：原生 HTML / CSS / JavaScript 手写全站，附带一个只能在本地运行的零依赖 Node.js 写作编辑器，用来管理文章、项目案例、简历、荣誉、媒体素材，并一键提交推送到 GitHub Pages。

## 页面一览

| 页面 | 说明 |
| --- | --- |
| `index.html` | 首页：Hero、精选项目、关于我、最新文章、荣誉速览、开源仓库 |
| `projects.html` | 项目作品集：按分类筛选，入口通往项目详情 |
| `project.html?slug=xxx` | 项目案例页：概览 / 使用介绍 / 技术文档（带目录）/ 案例展示（图片、视频） |
| `blog.html` | 博客列表：CSDN 专栏入口横幅、置顶文章、标签筛选、关键词搜索 |
| `csdn.html` | CSDN 专栏入口：全部 CSDN 笔记按 5 个系列编排，每篇附内容概括、要点与原文链接 |
| `post.html?slug=xxx` | 文章页：Markdown 渲染、目录、阅读进度、图片灯箱、视频播放、上一篇/下一篇 |
| `awards.html` | 荣誉与里程碑：按年度分组，证书图片可点击放大 |
| `repos.html` | 开源仓库：实时读取 GitHub 公开仓库，接口不可用时回退本地快照 |
| `resume.html` | 在线简历：打印 / 导出 PDF 样式已适配 |
| `editor.html` | 本地写作编辑器（需先启动本地服务） |

站点支持浅色 / 深色主题（跟随系统，可手动切换并记忆），适配桌面与移动端，并带有打印样式。

## 本地预览

只需要 Node.js 18 及以上版本，不需要 `npm install`。

```bash
# 在仓库目录中运行
node server.mjs
# 打开 http://127.0.0.1:4173/
# 编辑器：http://127.0.0.1:4173/editor
```

`server.mjs` 只监听 `127.0.0.1`，不会暴露到局域网或公网。也可以直接用任意静态服务器预览站点页面，但编辑器依赖 `server.mjs` 提供的本地 API（所以线上 GitHub Pages 打开的编辑器会提示先在本地启动服务）。

## 本地编辑器

启动服务后打开 `/editor`，左侧栏包含：

- **总览**：文章 / 项目 / 媒体数量、待提交改动、最近提交与快速入口。
- **文章**：新建、编辑、删除文章；Markdown 左边写、右边实时预览；工具栏支持标题、加粗、列表、表格、代码块、图片、视频、提示块等；支持把图片 / 视频拖进正文或直接粘贴上传。
- **项目**：以「概览 · 使用介绍 · 技术文档 · 案例展示」四个模块编辑项目；案例展示支持图片与视频的排序、说明文字与宽屏展示。
- **资料与简历**：表单化编辑个人资料（Hero 文案、关于我、技能等）与简历内容。
- **荣誉**：增删改荣誉与里程碑，可上传证书图片。
- **站点设置**：站点标题、Logo 字母、标语、GitHub 用户名、邮箱、页脚说明、仓库展示顺序等。
- **媒体库**：点击、拖拽或粘贴上传图片 / 视频 / 音频，自动保存到 `assets/media/YYYY-MM/`，可复制 Markdown 引用、复制路径或删除。
- **发布**：查看工作区改动与最近提交，填写提交信息后点击「提交并推送」。服务端执行 `git add -A` → `git commit` → `git push`，并实时显示 Git 输出；在 Windows 上遇到证书吊销检查失败（schannel）时会自动带上 `GIT_SSL_NO_VERIFY=true` 重试一次。

保存文章或项目后，对应的 `index.json` 会自动重建，不需要手动维护索引。

## CSDN 专栏归档

`content/posts/` 中有 15 篇来自 [CSDN 专栏](https://blog.csdn.net/2601_96565402) 的原文归档（slug 为英文短名，front matter 带 `CSDN` 标签），每篇末尾保留原文出处链接；正文图片已下载到 `assets/media/csdn/<articleId>/`，不依赖 CSDN 图床防盗链。

`content/csdn.json` 是专栏入口页（`csdn.html`）的数据源：系列分组、每篇的概括（`summary`）、要点（`points`）、阅读数据与统计。想改写某篇的概括或调整系列归属，直接编辑这个 JSON 即可；调整后刷新 `csdn.html` 就能看到。CSDN 新写的文章按同样的方式转成 `content/posts/<slug>.md` 并在 `csdn.json` 登记即可。

## 内容与目录结构

```text
├── index.html  projects.html  project.html  blog.html  csdn.html  post.html
├── awards.html  repos.html  resume.html  editor.html
├── assets/
│   ├── css/{style.css, editor.css}
│   ├── js/{site.js, markdown.js, github.js, editor.js}
│   ├── js/pages/{home, projects, project, blog, csdn, post, awards, repos, resume}.js
│   ├── img/{avatar.svg, favicon.svg, covers/, cases/}
│   └── media/{…, csdn/<articleId>/}
├── content/
│   ├── site.json      站点信息
│   ├── profile.json   个人资料、Hero、技能
│   ├── resume.json    简历（简介、经历、教育、语言）
│   ├── awards.json    荣誉与里程碑
│   ├── repos.json     GitHub 仓库本地快照（接口失败时兜底）
│   ├── csdn.json      CSDN 专栏入口数据（系列、概括、要点、统计）
│   ├── posts/*.md     文章（YAML 风格 front matter + Markdown 正文）
│   ├── posts/index.json      自动生成的索引
│   ├── projects/*.json       项目完整内容
│   └── projects/index.json   自动生成的索引
├── server.mjs         本地服务 + 编辑器 API + 发布脚本
├── tools/
│   ├── gen-art.mjs    生成封面、头像等 SVG 插画
│   └── gen-demo-video.py  生成项目演示视频与封面（需要 Pillow + ffmpeg）
└── package.json
```

### Markdown 中的媒体

文章与项目正文共用 `assets/js/markdown.js` 渲染器，媒体写法：

```markdown
![图片说明](assets/media/2026-12/example.png)
![演示视频说明](assets/media/takeout-demo.mp4 "assets/media/takeout-demo-poster.jpg")
![音频说明](assets/media/example.mp3)
```

- 图片自动包一层灯箱链接，点击全屏查看，支持说明文字与 `Esc` 关闭；
- 视频输出原生 `<video controls playsinline preload="metadata">`，第三个参数（`"..."`）作为封面 poster；
- 音频输出 `<audio controls>`；
- 还支持代码高亮与复制按钮、表格横向滚动、`> [!TIP]` / `> [!WARNING]` 等提示块，以及自动生成的标题目录。

## 部署到 GitHub Pages

仓库本身已经是 Pages 站点根目录，推送到 `main` 即可。站点使用相对路径，保留 `.nojekyll` 以避免 Jekyll 处理。推送后通常 1 分钟内生效：

`https://duwudu.github.io/`

## 需要你确认或替换的内容

站点的项目经历、文章、技能与荣誉主要基于公开仓库 `takeout-craving-blocker` 与 `duwudu.github.io` 的真实内容整理，但仍建议你打开编辑器核对一遍：

- `资料与简历` 中的教育经历、工作 / 项目时间与技能熟练度百分比（目前为合理初稿）；
- `资料` 中的邮箱、所在地、身份描述与协作状态；
- `荣誉` 中是否要加入真实的竞赛、奖学金或证书（并可上传证书图片）；
- `项目` 中 `MyRepo` 等仓库的展示顺序可在站点设置的「仓库展示顺序」中调整。

## 说明

- 仓库页会实时请求 GitHub API 获取仓库信息，并补充本地快照中的描述与标签；接口限流或断网时自动完全使用 `content/repos.json`。
- 站点不加载任何外部字体、统计脚本或图标库，图标均为内联 SVG。
- 本地服务隐藏了 `.git`、`node_modules`、`server.mjs`、`package.json` 等文件，不会作为静态资源对外提供。
