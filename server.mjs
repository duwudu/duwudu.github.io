#!/usr/bin/env node
/**
 * server.mjs — 本地预览 + 内容管理 API + 一键发布（零依赖，仅使用 Node 内置模块）
 *
 * 用法：
 *   node server.mjs                启动本地服务（默认 http://127.0.0.1:4173）
 *   node server.mjs --port 8080    指定端口
 *   node server.mjs --reindex      只重建文章 / 项目索引后退出
 *
 * 说明：服务只监听回环地址 127.0.0.1，不对公网开放；线上 GitHub Pages 只托管静态文件。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const PORT = Number(argValue('--port', process.env.PORT || 4173));
const HOST = argValue('--host', '127.0.0.1');
const MAX_UPLOAD = 200 * 1024 * 1024;
const JSON_LIMIT = 8 * 1024 * 1024;

/* ------------------------------------------------------------------ *
 * 复用前端的 Markdown 工具（front matter 解析 / 阅读时间 / slug）
 * ------------------------------------------------------------------ */
function loadMD() {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/markdown.js'), 'utf8');
  const box = {};
  new Function('window', src)(box);
  return box.MD;
}
const MD = loadMD();

/* ------------------------------------------------------------------ *
 * 基础工具
 * ------------------------------------------------------------------ */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.m4v': 'video/x-m4v', '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.flac': 'audio/flac',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.pdf': 'application/pdf', '.zip': 'application/zip'
};
const MEDIA_EXT = {
  image: ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif'],
  video: ['.mp4', '.webm', '.mov', '.m4v', '.ogv'],
  audio: ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac']
};
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

function send(res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': buf.length, ...headers });
  res.end(buf);
}
function json(res, status, data) {
  send(res, status, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
}
function readBody(req, limit = JSON_LIMIT) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('请求体过大')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJSON(req) {
  const buf = await readBody(req);
  if (!buf.length) return {};
  return JSON.parse(buf.toString('utf8'));
}
const safeJoin = (base, rel) => {
  const p = path.resolve(base, rel);
  if (p !== base && !p.startsWith(base + path.sep)) throw new Error('非法路径');
  return p;
};
const exists = (p) => fs.existsSync(p);
const ensureDir = (dir) => fs.mkdirSync(dir, { recursive: true });

/* ------------------------------------------------------------------ *
 * 内容读写：文章（Markdown + front matter）
 * ------------------------------------------------------------------ */
const POSTS_DIR = path.join(ROOT, 'content/posts');
const PROJECTS_DIR = path.join(ROOT, 'content/projects');

function yamlValue(v) {
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return JSON.stringify(v);
  const s = String(v == null ? '' : v).replace(/\r?\n/g, ' ');
  if (s === '' || /^[\s\-?:,\[\]{}#&*!|>'"%@`]/.test(s) || /: |\s#/.test(s) || /^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}
function serializePost(data, body) {
  const order = ['title', 'slug', 'date', 'updated', 'tags', 'cover', 'excerpt', 'pinned', 'draft'];
  const lines = ['---'];
  for (const k of order) {
    if (data[k] === undefined) continue;
    lines.push(`${k}: ${yamlValue(data[k])}${k === 'date' || k === 'updated' ? '' : ''}`);
  }
  lines.push('---', '');
  return lines.join('\n') + String(body || '').replace(/^\n+/, '').replace(/\s+$/, '') + '\n';
}
function scanPosts() {
  ensureDir(POSTS_DIR);
  const items = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md')).map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const { data, body } = MD.parseFrontmatter(raw);
    const slug = String(data.slug || file.replace(/\.md$/, ''));
    return {
      slug,
      file,
      title: String(data.title || slug),
      date: String(data.date || ''),
      updated: data.updated ? String(data.updated) : '',
      tags: Array.isArray(data.tags) ? data.tags.map(String) : (data.tags ? [String(data.tags)] : []),
      cover: String(data.cover || ''),
      excerpt: String(data.excerpt || ''),
      pinned: !!data.pinned,
      draft: !!data.draft,
      words: (String(body).match(/[\u4e00-\u9fa5]/g) || []).length,
      readingTime: MD.readingTime(body)
    };
  }).sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    return String(b.date).localeCompare(String(a.date));
  });
  return items;
}
function rebuildPostsIndex() {
  const items = scanPosts().map(({ file, words, ...rest }) => rest);
  fs.writeFileSync(path.join(POSTS_DIR, 'index.json'), JSON.stringify(items, null, 2) + '\n', 'utf8');
  return items;
}

/* ------------------------------------------------------------------ *
 * 项目（结构化 JSON）
 * ------------------------------------------------------------------ */
function scanProjects() {
  ensureDir(PROJECTS_DIR);
  const list = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.json') && f !== 'index.json').map((file) => {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(PROJECTS_DIR, file), 'utf8'));
      if (!p || !p.slug) return null;
      return {
        slug: p.slug, title: p.title || p.slug, subtitle: p.subtitle || '', category: p.category || '',
        year: p.year || '', period: p.period || '', role: p.role || '', status: p.status || '',
        featured: p.featured !== false, order: Number(p.order || 99), cover: p.cover || '',
        tags: Array.isArray(p.tags) ? p.tags : [], metrics: Array.isArray(p.metrics) ? p.metrics.slice(0, 4) : []
      };
    } catch (e) {
      console.warn('[project] 跳过无法解析的文件:', file, e.message);
      return null;
    }
  }).filter(Boolean).sort((a, b) => (a.order - b.order) || String(b.year).localeCompare(String(a.year)));
  return list;
}
function rebuildProjectsIndex() {
  const items = scanProjects();
  fs.writeFileSync(path.join(PROJECTS_DIR, 'index.json'), JSON.stringify(items, null, 2) + '\n', 'utf8');
  return items;
}

/* ------------------------------------------------------------------ *
 * 媒体
 * ------------------------------------------------------------------ */
const MEDIA_DIR = path.join(ROOT, 'assets/media');
function mediaType(ext) {
  for (const [k, list] of Object.entries(MEDIA_EXT)) if (list.includes(ext)) return k;
  return 'other';
}
function listMedia() {
  ensureDir(MEDIA_DIR);
  const out = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const abs = path.join(dir, name);
      const st = fs.statSync(abs);
      if (st.isDirectory()) { walk(abs); continue; }
      const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
      const ext = path.extname(name).toLowerCase();
      out.push({ path: rel, name, dir: path.relative(MEDIA_DIR, path.dirname(abs)).replace(/\\/g, '/'), ext, size: st.size, mtime: st.mtimeMs, type: mediaType(ext) });
    }
  };
  walk(MEDIA_DIR);
  return out.sort((a, b) => b.mtime - a.mtime);
}
function sanitizeFileName(name) {
  const base = path.basename(String(name || 'file')).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/\s+/g, '-');
  const ext = path.extname(base).toLowerCase();
  const stem = (base.slice(0, base.length - ext.length) || 'file').replace(/[^\w\u4e00-\u9fa5.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
  return { stem, ext };
}

/* ------------------------------------------------------------------ *
 * Git
 * ------------------------------------------------------------------ */
function runGit(argv, extraEnv = {}) {
  const r = spawnSync('git', argv, {
    cwd: ROOT, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...extraEnv }
  });
  return { ok: r.status === 0, code: r.status, out: `${r.stdout || ''}${r.stderr || ''}`.trim(), err: r.error ? String(r.error.message) : '' };
}
function gitState() {
  const branch = runGit(['rev-parse', '--abbrev-ref', 'HEAD']).out;
  const statusRaw = runGit(['status', '--porcelain']).out;
  const changes = statusRaw ? statusRaw.split('\n').filter(Boolean).map((line) => ({ code: line.slice(0, 2).trim(), file: line.slice(3) })) : [];
  const last = runGit(['log', '-1', '--pretty=format:%h|%ad|%s', '--date=format:%Y-%m-%d %H:%M']).out;
  const [hash, date, ...msg] = last.split('|');
  const remote = runGit(['remote', 'get-url', 'origin']).out;
  return {
    branch, changes, remote,
    lastCommit: hash ? { hash, date, message: msg.join('|') } : null
  };
}
function gitLog() {
  const out = runGit(['log', '-10', '--pretty=format:%h|%ad|%s', '--date=format:%Y-%m-%d %H:%M']).out;
  if (!out) return [];
  return out.split('\n').filter(Boolean).map((line) => {
    const [hash, date, ...msg] = line.split('|');
    return { hash, date, message: msg.join('|') };
  });
}
function publish(message) {
  const log = [];
  const push = (s) => log.push(s);
  const msg = String(message || '').trim() || 'content: update site';
  push(`[1/4] git add -A`);
  const add = runGit(['add', '-A']);
  if (!add.ok) { push(add.out); return { ok: false, stage: 'add', log }; }

  const staged = runGit(['diff', '--cached', '--name-only']);
  const files = staged.out ? staged.out.split('\n').filter(Boolean) : [];
  if (!files.length) {
    push('没有需要提交的改动。');
    return { ok: true, committed: false, pushed: false, files: [], log };
  }
  files.forEach((f) => push(`  + ${f}`));

  push(`[2/4] git commit -m ${JSON.stringify(msg)}`);
  const commit = runGit(['commit', '-m', msg]);
  push(commit.out.split('\n').slice(0, 4).join('\n'));
  if (!commit.ok) return { ok: false, stage: 'commit', log };

  push('[3/4] git push');
  let pushRes = runGit(['push']);
  if (!pushRes.ok && /CRYPT_E_NO_REVOCATION_CHECK|schannel|revocation/i.test(pushRes.out)) {
    push('检测到 Windows 证书吊销检查失败（schannel），自动带上 GIT_SSL_NO_VERIFY=true 重试…');
    pushRes = runGit(['push'], { GIT_SSL_NO_VERIFY: 'true' });
  }
  push(pushRes.out || '（无输出）');
  if (!pushRes.ok) return { ok: false, stage: 'push', log };

  push('[4/4] 推送成功 ✓  GitHub Pages 通常会在 1 分钟内完成部署');
  return { ok: true, committed: true, pushed: true, files, log };
}

/* ------------------------------------------------------------------ *
 * API 路由
 * ------------------------------------------------------------------ */
async function handleApi(req, res, url) {
  const route = url.pathname.replace(/^\/api\/?/, '');
  const method = req.method || 'GET';

  if (route === 'state' && method === 'GET') {
    return json(res, 200, { ok: true, ...gitState(), counts: { posts: scanPosts().length, projects: scanProjects().length, media: listMedia().length } });
  }
  if (route === 'git-log' && method === 'GET') {
    return json(res, 200, { ok: true, commits: gitLog() });
  }
  if (route === 'media' && method === 'GET') {
    return json(res, 200, { ok: true, files: listMedia() });
  }

  // 保存
  if (route === 'save' && method === 'POST') {
    const body = await readJSON(req);
    const type = body.type;
    const data = body.data || {};

    if (type === 'post') {
      const slug = String(data.slug || '').trim();
      if (!SLUG_RE.test(slug)) return json(res, 400, { ok: false, error: 'slug 只能包含小写字母、数字与连字符' });
      if (!String(data.title || '').trim()) return json(res, 400, { ok: false, error: '标题不能为空' });
      const meta = {
        title: data.title, slug, date: data.date || new Date().toISOString().slice(0, 10),
        updated: data.updated || '', tags: Array.isArray(data.tags) ? data.tags : [],
        cover: data.cover || '', excerpt: data.excerpt || '', pinned: !!data.pinned, draft: !!data.draft
      };
      fs.writeFileSync(path.join(POSTS_DIR, slug + '.md'), serializePost(meta, body.content || ''), 'utf8');
      rebuildPostsIndex();
      return json(res, 200, { ok: true, slug, message: '文章已保存' });
    }

    if (type === 'project') {
      const slug = String(data.slug || '').trim();
      if (!SLUG_RE.test(slug)) return json(res, 400, { ok: false, error: 'slug 只能包含小写字母、数字与连字符' });
      if (!String(data.title || '').trim()) return json(res, 400, { ok: false, error: '项目名称不能为空' });
      const clean = {
        slug, title: data.title, subtitle: data.subtitle || '', category: data.category || '',
        year: data.year || '', period: data.period || '', role: data.role || '', status: data.status || '',
        featured: data.featured !== false, order: Number(data.order || 99), cover: data.cover || '',
        tags: data.tags || [], stack: data.stack || [], metrics: data.metrics || [], links: data.links || [],
        overviewDesc: data.overviewDesc || '', overview: data.overview || '',
        usageDesc: data.usageDesc || '', usage: data.usage || '',
        techDesc: data.techDesc || '', tech: data.tech || '',
        casesDesc: data.casesDesc || '', cases: Array.isArray(data.cases) ? data.cases : []
      };
      fs.writeFileSync(path.join(PROJECTS_DIR, slug + '.json'), JSON.stringify(clean, null, 2) + '\n', 'utf8');
      rebuildProjectsIndex();
      return json(res, 200, { ok: true, slug, message: '项目已保存' });
    }

    const simple = {
      profile: { file: 'content/profile.json', test: (d) => d && typeof d === 'object' && !Array.isArray(d) },
      resume: { file: 'content/resume.json', test: (d) => d && typeof d === 'object' && !Array.isArray(d) },
      site: { file: 'content/site.json', test: (d) => d && typeof d === 'object' && !Array.isArray(d) },
      awards: { file: 'content/awards.json', test: (d) => Array.isArray(d) }
    }[type];
    if (simple) {
      if (!simple.test(data)) return json(res, 400, { ok: false, error: '数据格式不正确' });
      fs.writeFileSync(path.join(ROOT, simple.file), JSON.stringify(data, null, 2) + '\n', 'utf8');
      return json(res, 200, { ok: true, message: '已保存 ' + simple.file });
    }
    return json(res, 400, { ok: false, error: '未知的保存类型: ' + type });
  }

  // 删除文章 / 项目
  if (route === 'delete' && method === 'POST') {
    const body = await readJSON(req);
    const slug = String(body.slug || '');
    if (!SLUG_RE.test(slug)) return json(res, 400, { ok: false, error: '非法 slug' });
    if (body.type === 'post') {
      const f = path.join(POSTS_DIR, slug + '.md');
      if (!exists(f)) return json(res, 404, { ok: false, error: '文章不存在' });
      fs.unlinkSync(f);
      rebuildPostsIndex();
      return json(res, 200, { ok: true, message: '文章已删除' });
    }
    if (body.type === 'project') {
      const f = path.join(PROJECTS_DIR, slug + '.json');
      if (!exists(f)) return json(res, 404, { ok: false, error: '项目不存在' });
      fs.unlinkSync(f);
      rebuildProjectsIndex();
      return json(res, 200, { ok: true, message: '项目已删除' });
    }
    return json(res, 400, { ok: false, error: '未知的删除类型' });
  }

  // 上传媒体：原始二进制流
  if (route === 'upload' && method === 'POST') {
    const name = url.searchParams.get('name') || 'file';
    const { stem, ext } = sanitizeFileName(name);
    if (mediaType(ext) === 'other') return json(res, 400, { ok: false, error: `不支持的文件类型: ${ext || '(无扩展名)'}` });
    const now = new Date();
    const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const dir = path.join(MEDIA_DIR, ymd);
    ensureDir(dir);
    let fileName = `${stem}${ext}`;
    if (exists(path.join(dir, fileName))) fileName = `${stem}-${Date.now().toString(36)}${ext}`;
    const abs = path.join(dir, fileName);
    const rel = `assets/media/${ymd}/${fileName}`;

    let size = 0;
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(abs);
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_UPLOAD) { req.destroy(); ws.destroy(); reject(new Error('文件超过 200MB 上限')); }
      });
      req.on('error', reject);
      ws.on('error', reject);
      ws.on('finish', resolve);
      req.pipe(ws);
    }).catch((e) => {
      try { fs.existsSync(abs) && fs.unlinkSync(abs); } catch (_) { /* ignore */ }
      throw e;
    });
    if (!size) return json(res, 400, { ok: false, error: '空文件' });
    const type = mediaType(ext);
    const md = type === 'image' ? `![${stem}](${rel})` : type === 'video' ? `![${stem}](${rel})` : `![${stem}](${rel})`;
    return json(res, 200, { ok: true, path: rel, name: fileName, size, type, markdown: md });
  }

  // 删除媒体
  if (route === 'media/delete' && method === 'POST') {
    const body = await readJSON(req);
    const rel = String(body.path || '').replace(/\\/g, '/');
    if (!rel.startsWith('assets/media/')) return json(res, 400, { ok: false, error: '只能删除 assets/media/ 下的文件' });
    const abs = safeJoin(ROOT, rel);
    if (!exists(abs)) return json(res, 404, { ok: false, error: '文件不存在' });
    fs.unlinkSync(abs);
    return json(res, 200, { ok: true, message: '已删除 ' + rel });
  }

  // 提交并推送
  if (route === 'publish' && method === 'POST') {
    const body = await readJSON(req);
    const result = publish(body.message);
    return json(res, result.ok ? 200 : 500, result);
  }

  return json(res, 404, { ok: false, error: '未知接口: ' + route });
}

/* ------------------------------------------------------------------ *
 * 静态文件（支持 Range，便于视频拖动）
 * ------------------------------------------------------------------ */
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  if (rel === '/editor' || rel === '/editor/') rel = '/editor.html';
  if (rel === '/admin') rel = '/editor.html';

  // 禁止访问隐藏文件、依赖目录与后端源码
  const segments = rel.split('/').filter(Boolean);
  if (segments.some((s) => s.startsWith('.') || s === 'node_modules')) return send(res, 403, '403 Forbidden');
  if (segments[0] === 'server.mjs' || segments[0] === 'package.json' || segments[0] === 'package-lock.json') return send(res, 404, '404 Not Found');

  let abs;
  try { abs = path.resolve(ROOT, '.' + rel); } catch (e) { return send(res, 400, '400 Bad Request'); }
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return send(res, 403, '403 Forbidden');

  let st;
  try { st = fs.statSync(abs); } catch (e) { return send(res, 404, '404 Not Found'); }
  if (st.isDirectory()) {
    const idx = path.join(abs, 'index.html');
    if (exists(idx)) { abs = idx; st = fs.statSync(abs); } else return send(res, 404, '404 Not Found');
  }

  const ext = path.extname(abs).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=300',
    'X-Content-Type-Options': 'nosniff'
  };

  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      let start = m[1] === '' ? null : Number(m[1]);
      let end = m[2] === '' ? null : Number(m[2]);
      if (start === null && end !== null) { start = Math.max(0, st.size - end); end = st.size - 1; }
      if (start === null) start = 0;
      if (end === null || end >= st.size) end = st.size - 1;
      if (start > end || start >= st.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
        return res.end();
      }
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(abs, { start, end }).pipe(res);
    }
  }
  res.writeHead(200, { ...headers, 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(abs).pipe(res);
}

/* ------------------------------------------------------------------ *
 * 启动
 * ------------------------------------------------------------------ */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '405 Method Not Allowed');
    serveStatic(req, res, url);
  } catch (err) {
    console.error('[error]', req.method, url.pathname, err.message);
    if (!res.headersSent) json(res, 500, { ok: false, error: err.message || '服务器内部错误' });
    else try { res.end(); } catch (_) { /* ignore */ }
  }
});

if (args.includes('--reindex')) {
  const posts = rebuildPostsIndex();
  const projects = rebuildProjectsIndex();
  console.log(`已重建索引：${posts.length} 篇文章，${projects.length} 个项目`);
  process.exit(0);
}

server.listen(PORT, HOST, () => {
  // 启动时顺手重建一次索引，保证手动改过的文件也被收录
  try { rebuildPostsIndex(); rebuildProjectsIndex(); } catch (e) { console.warn('重建索引失败:', e.message); }
  console.log('');
  console.log('  ┌─────────────────────────────────────────────────┐');
  console.log('  │  Ai Hao · 本地预览与写作服务                     │');
  console.log('  ├─────────────────────────────────────────────────┤');
  console.log(`  │  网站     http://${HOST}:${PORT}/`.padEnd(52) + '│');
  console.log(`  │  编辑器   http://${HOST}:${PORT}/editor`.padEnd(52) + '│');
  console.log('  └─────────────────────────────────────────────────┘');
  console.log('  按 Ctrl+C 停止服务。仅监听本机，不对外网开放。');
  console.log('');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请换一个端口：node server.mjs --port ${PORT + 1}`);
  } else {
    console.error('服务启动失败:', err.message);
  }
  process.exit(1);
});
