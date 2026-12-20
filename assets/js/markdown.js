/*!
 * markdown.js — 零依赖 Markdown 渲染器（站点与本地编辑器共用）
 * 支持：标题 / 段落 / 列表(嵌套、任务) / 引用与 Callout / 表格 / 代码块高亮 /
 *       图片与视频（按扩展名自动识别）/ 行内代码 / 粗斜体 / 删除线 / 高亮 / 链接 / 目录
 * 用法：const { html, toc } = MD.render(markdown, { headingOffset: 0 })
 */
(function (global) {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }
  function unesc(s) {
    return String(s == null ? '' : s)
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }

  var VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;
  var AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac|flac)(\?|#|$)/i;

  /* ------------------------------------------------------------------ *
   * 代码高亮（轻量词法扫描，零依赖）
   * ------------------------------------------------------------------ */
  var KEYWORDS = {
    js: 'const let var function return if else for while do switch case break continue new class extends super this async await try catch finally throw typeof instanceof in of delete void yield import export from default static get set true false null undefined',
    json: 'true false null',
    css: 'important media supports keyframes import charset font-face from to',
    bash: 'cd echo ls cat npm npx node git curl cp mv rm mkdir if then fi for do done export sudo',
    py: 'def class return if elif else for while in not and or import from as with try except finally raise lambda None True False pass break continue yield async await'
  };
  function langKind(lang) {
    var l = String(lang || '').toLowerCase();
    if (l === 'js' || l === 'javascript' || l === 'mjs' || l === 'jsx' || l === 'ts' || l === 'typescript' || l === 'tsx') return 'js';
    if (l === 'json' || l === 'jsonc') return 'json';
    if (l === 'css' || l === 'scss' || l === 'wxss' || l === 'less') return 'css';
    if (l === 'html' || l === 'xml' || l === 'svg' || l === 'vue' || l === 'wxml') return 'html';
    if (l === 'sh' || l === 'bash' || l === 'shell' || l === 'zsh') return 'bash';
    if (l === 'py' || l === 'python') return 'py';
    return '';
  }
  function highlightHtml(src) {
    var out = '';
    var re = /(<!--[\s\S]*?-->)|(<\/?)([A-Za-z][\w:-]*)((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?>)|([^<]+)/g;
    var last = 0;
    var m;
    while ((m = re.exec(src))) {
      if (m.index > last) out += esc(src.slice(last, m.index));
      if (m[1]) {
        out += '<span class="tok-com">' + esc(m[1]) + '</span>';
      } else if (m[3]) {
        var attrs = m[4].replace(/([\w:@.\-]+)(\s*=\s*)("[^"]*"|'[^']*')/g, function (_, k, eq, v) {
          return '<span class="tok-attr">' + esc(k) + '</span>' + esc(eq) + '<span class="tok-str">' + esc(v) + '</span>';
        });
        out += '<span class="tok-punc">&lt;' + m[2] + '</span><span class="tok-tag">' + esc(m[3]) + '</span>' + attrs + '<span class="tok-punc">' + esc(m[5]) + '</span>';
      } else {
        out += esc(m[0]);
      }
      last = re.lastIndex;
    }
    if (last < src.length) out += esc(src.slice(last));
    return out;
  }
  function highlight(code, lang) {
    var kind = langKind(lang);
    if (!kind) return esc(code);
    var src = String(code);
    if (kind === 'html') return highlightHtml(src);
    var kw = (KEYWORDS[kind] || '').split(' ');
    var kwSet = {};
    kw.forEach(function (k) { if (k) kwSet[k] = true; });
    var out = '';
    var i = 0;
    var n = src.length;
    while (i < n) {
      var rest = src.slice(i);
      var m;
      if (kind === 'css' && (m = rest.match(/^\/\*[\s\S]*?(?:\*\/|$)/))) {
        out += '<span class="tok-com">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if ((kind === 'js' || kind === 'bash') && (m = rest.match(/^\/\/[^\n]*/))) {
        out += '<span class="tok-com">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if ((kind === 'js' || kind === 'json') && (m = rest.match(/^\/\*[\s\S]*?(?:\*\/|$)/))) {
        out += '<span class="tok-com">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if (kind === 'bash' && (m = rest.match(/^#[^\n]*/))) {
        out += '<span class="tok-com">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if (kind !== 'bash' && (m = rest.match(/^("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)/))) {
        out += '<span class="tok-str">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if (kind === 'bash' && (rest[0] === '"' || rest[0] === "'")) {
        var q = rest[0];
        var j = 1;
        while (j < rest.length && rest[j] !== q) { if (rest[j] === '\\') j++; j++; }
        out += '<span class="tok-str">' + esc(rest.slice(0, j + 1)) + '</span>'; i += j + 1; continue;
      }
      if (!/[\w$]/.test(src[i - 1] || '') && (m = rest.match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:px|rpx|rem|em|vh|vw|s|ms|%)?)/))) {
        out += '<span class="tok-num">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if (kind === 'css' && (m = rest.match(/^(?:--[\w-]+|[a-z-]+)(?=\s*:)/))) {
        out += '<span class="tok-attr">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if (kind === 'css' && (m = rest.match(/^#[0-9a-fA-F]{3,8}\b/))) {
        out += '<span class="tok-num">' + esc(m[0]) + '</span>'; i += m[0].length; continue;
      }
      if (/[A-Za-z_$]/.test(rest[0])) {
        var wm = rest.match(/^[A-Za-z_$][\w$]*/)[0];
        var after = rest.slice(wm.length);
        var isProp = /^\s*:/.test(after);
        if (kind === 'json' && isProp) out += '<span class="tok-attr">' + esc(wm) + '</span>';
        else if (kwSet[wm] && !isProp) out += '<span class="tok-key">' + esc(wm) + '</span>';
        else out += esc(wm);
        i += wm.length; continue;
      }
      out += esc(src[i]); i++;
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 工具：标题 id / 阅读时间 / front matter
   * ------------------------------------------------------------------ */
  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/<[^>]+>/g, '')
      .replace(/[^\w\u4e00-\u9fa5\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'section';
  }
  function readingTime(md) {
    var text = String(md || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`_\-\[\]\(\)!]/g, ' ');
    var cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
    var words = (text.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 350 + words / 200));
  }
  function parseScalar(raw) {
    var v = String(raw == null ? '' : raw).trim();
    if (v === '') return '';
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v === 'null' || v === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if (/^\[/.test(v) || /^\{/.test(v)) {
      try { return JSON.parse(v); } catch (e) { /* 按字符串处理 */ }
    }
    if (v.charAt(0) === '"' && v.slice(-1) === '"') {
      try { return JSON.parse(v); } catch (e) { return v.slice(1, -1); }
    }
    if (v.charAt(0) === "'" && v.slice(-1) === "'") return v.slice(1, -1).replace(/''/g, "'");
    return v;
  }
  function parseFrontmatter(text) {
    var src = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    var m = src.match(/^---\n([\s\S]*?)\n---\s*\n?/);
    if (!m) return { data: {}, body: src };
    var data = {};
    var lines = m[1].split('\n');
    var lastKey = null;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.trim() || /^\s*#/.test(line)) continue;
      var item = line.match(/^\s*-\s+(.*)$/);
      if (item && lastKey) {
        if (!Array.isArray(data[lastKey])) data[lastKey] = [];
        data[lastKey].push(parseScalar(item[1]));
        continue;
      }
      var kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (!kv) continue;
      lastKey = kv[1];
      if (kv[2].trim() === '') data[lastKey] = [];
      else data[lastKey] = parseScalar(kv[2]);
    }
    return { data: data, body: src.slice(m[0].length) };
  }

  /* ------------------------------------------------------------------ *
   * 列表解析（返回 html 与下一行索引）
   * ------------------------------------------------------------------ */
  function parseListBlock(lines, start, inline) {
    var root = { indent: -1, ordered: false, children: [] };
    var stack = [root];
    var i = start;
    var firstIndent = lines[start].match(/^(\s*)/)[1].length;
    var topType = null;

    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) {
        var nxt = lines[i + 1] || '';
        var nm = nxt.match(/^(\s*)([-*+]|\d+[.)])\s+/);
        if (nm && nm[1].length >= firstIndent) { i++; continue; }
        break;
      }
      var m = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
      if (m) {
        var indent = m[1].length;
        if (indent < firstIndent) break;
        var isOrdered = /\d/.test(m[2]);
        if (indent === firstIndent) {
          if (topType === null) topType = isOrdered ? 'ol' : 'ul';
          else if ((isOrdered ? 'ol' : 'ul') !== topType && root.children.length) break;
        }
        while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
        var parent = stack[stack.length - 1];
        if (indent > parent.indent && parent !== root) {
          // 挂到最近项的子列表
        }
        var body = m[3];
        var taskMark = null;
        var tm = body.match(/^\[([ xX])\]\s+(.*)$/);
        if (tm) { taskMark = tm[1].toLowerCase() === 'x'; body = tm[2]; }
        var node = { indent: indent, ordered: isOrdered, task: taskMark, text: body, lines: [], children: [] };
        parent.children.push(node);
        stack.push(node);
        i++;
        continue;
      }
      var cont = line.match(/^\s+(.*)$/);
      var cur = stack[stack.length - 1];
      if (cont && cur !== root) { cur.lines.push(cont[1]); i++; continue; }
      break;
    }

    function itemHtml(node) {
      var prefix = '';
      if (node.task !== null) prefix = '<span class="task-box' + (node.task ? ' done' : '') + '" aria-hidden="true"></span>';
      var text = inline([node.text].concat(node.lines).join('\n'));
      var groups = [];
      for (var c = 0; c < node.children.length; c++) {
        var kid = node.children[c];
        var g = kid.ordered ? 'ol' : 'ul';
        if (!groups.length || groups[groups.length - 1].tag !== g) groups.push({ tag: g, items: [kid] });
        else groups[groups.length - 1].items.push(kid);
      }
      var sub = groups.map(function (grp) {
        return '<' + grp.tag + '>' + grp.items.map(itemHtml).join('') + '</' + grp.tag + '>';
      }).join('');
      var cls = node.task !== null ? ' class="task-item' + (node.task ? ' is-done' : '') + '"' : '';
      return '<li' + cls + '>' + prefix + text + sub + '</li>';
    }

    var groups = [];
    for (var k = 0; k < root.children.length; k++) {
      var ch = root.children[k];
      var g2 = ch.ordered ? 'ol' : 'ul';
      if (!groups.length || groups[groups.length - 1].tag !== g2) groups.push({ tag: g2, items: [ch] });
      else groups[groups.length - 1].items.push(ch);
    }
    var html = groups.map(function (grp) {
      return '<' + grp.tag + '>' + grp.items.map(itemHtml).join('') + '</' + grp.tag + '>';
    }).join('');
    return { html: html, next: i };
  }

  function splitRow(line) {
    var t = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    var cells = [];
    var cur = '';
    var inCode = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (ch === '\\' && t[i + 1] === '|') { cur += '|'; i++; continue; }
      if (ch === '`') inCode = !inCode;
      if (ch === '|' && !inCode) { cells.push(cur); cur = ''; continue; }
      cur += ch;
    }
    cells.push(cur);
    return cells;
  }
  function isCJK(ch) { return /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/.test(ch); }

  /* ------------------------------------------------------------------ *
   * 主渲染
   * ------------------------------------------------------------------ */
  function render(markdown, options) {
    var opts = options || {};
    var toc = [];
    var usedIds = {};
    var src = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');

    // 1) 抽取围栏代码块
    var codeBlocks = [];
    function stashCode(lang, code) {
      var idx = codeBlocks.length;
      codeBlocks.push({ lang: String(lang || '').trim(), code: String(code).replace(/\n$/, '') });
      return '\n\n\u0001CODE' + idx + '\u0001\n\n';
    }
    src = src.replace(/^[ \t]*```([^\n`]*)\n([\s\S]*?)^[ \t]*```[ \t]*$/gm, function (_, lang, code) { return stashCode(lang, code); });
    src = src.replace(/^[ \t]*```([^\n`]*)\n([\s\S]*)$/m, function (_, lang, code) { return stashCode(lang, code); });

    // 2) 抽取白名单原始 HTML（video / iframe / details 等）
    var rawBlocks = [];
    function stashRaw(html) {
      var idx = rawBlocks.length;
      rawBlocks.push(html);
      return '\u0002RAW' + idx + '\u0002';
    }
    src = src.replace(/<(video|audio|iframe|figure|details|picture)\b[\s\S]*?<\/\1>/gi, function (m) { return '\n\n' + stashRaw(m) + '\n\n'; });
    src = src.replace(/<(?:br|hr|img|source|input)\b[^>]*\/?>/gi, function (m) { return stashRaw(m); });
    src = src.replace(/<\/?(?:mark|kbd|sup|sub|small|abbr|del|ins)\b[^>]*>/gi, function (m) { return stashRaw(m); });

    var lines = src.split('\n');
    var out = [];
    var i = 0;

    function linkHtml(label, url, title, ctx) {
      var u = unesc(url);
      var external = /^https?:\/\//i.test(u) && !(ctx && ctx.origin && u.indexOf(ctx.origin) === 0);
      var attrs = ' href="' + esc(u) + '"';
      if (title) attrs += ' title="' + esc(title) + '"';
      if (external) attrs += ' target="_blank" rel="noopener noreferrer"';
      return '<a' + attrs + '>' + esc(unesc(label)).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') + '</a>';
    }

    function inline(text, ctx) {
      var tokens = [];
      function tok(html) { var k = '\u0003T' + tokens.length + '\u0003'; tokens.push(html); return k; }

      var s = String(text);
      // 行内代码
      s = s.replace(/(`+)([\s\S]*?)\1/g, function (_, tick, code) {
        return tok('<code>' + esc(code.replace(/^ | $/g, '')) + '</code>');
      });
      // 图片 / 视频 / 音频
      s = s.replace(/!\[([^\]]*)\]\(\s*([^\s)]+)(?:\s+["']([^"']*)["'])?\s*\)/g, function (_, alt, url, title) {
        var u = esc(unesc(url));
        if (VIDEO_EXT.test(url)) {
          // 视频：第 3 个参数（title）作为封面 poster，alt 作为说明文字
          return tok('<figure class="md-figure md-video"><div class="media-frame"><video controls playsinline preload="metadata"' +
            (title ? ' poster="' + esc(unesc(title)) + '"' : '') + '><source src="' + u + '" type="video/' + (url.split('.').pop().split(/[?#]/)[0].replace('mov', 'mp4')) + '"></video></div>' +
            (alt ? '<figcaption>' + esc(alt) + '</figcaption>' : '') + '</figure>');
        }
        if (AUDIO_EXT.test(url)) {
          return tok('<figure class="md-figure md-audio"><audio controls preload="metadata" src="' + u + '"></audio>' +
            (alt ? '<figcaption>' + esc(alt) + '</figcaption>' : '') + '</figure>');
        }
        var cap = title ? esc(title) : esc(alt);
        return tok('<figure class="md-figure md-image"><a class="lightbox-link" href="' + u + '" data-caption="' + cap + '"><img src="' + u + '" alt="' + esc(alt) + '" loading="lazy" decoding="async"></a>' +
          (cap ? '<figcaption>' + cap + '</figcaption>' : '') + '</figure>');
      });
      // 链接
      s = s.replace(/\[([^\]]+)\]\(\s*([^\s)]+)(?:\s+["']([^"']*)["'])?\s*\)/g, function (_, label, url, title) {
        return tok(linkHtml(label, url, title, ctx));
      });
      // 自动链接
      s = s.replace(/&lt;((?:https?:\/\/|mailto:)[^\s&]+)&gt;/g, function (_, url) {
        return tok(linkHtml(url, url, '', ctx));
      });
      // 反斜杠转义
      s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~])/g, function (_, ch) { return tok(esc(ch)); });
      // 软换行硬断行标记
      s = esc(s).replace(/\u0004BR\u0004/g, '<br>');

      // 强调
      s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_]+)__/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
        .replace(/~~([^~]+)~~/g, '<del>$1</del>')
        .replace(/==([^=]+)==/g, '<mark>$1</mark>');

      for (var pass = 0; pass < 4; pass++) {
        s = s.replace(/\u0003T(\d+)\u0003/g, function (_, idx) { return tokens[Number(idx)]; });
      }
      return s;
    }

    function headingId(text) {
      var base = slugify(text);
      var id = base;
      var k = 2;
      while (usedIds[id]) { id = base + '-' + k; k++; }
      usedIds[id] = true;
      return id;
    }

    function isBlockStart(line, next) {
      if (!line.trim()) return true;
      if (/^\u0001CODE\d+\u0001$/.test(line.trim()) || /^\u0002RAW\d+\u0002$/.test(line.trim())) return true;
      if (/^#{1,6}\s+/.test(line)) return true;
      if (/^\s{0,3}(?:-\s*){3,}$|^\s{0,3}(?:\*\s*){3,}$|^\s{0,3}(?:_\s*){3,}$/.test(line)) return true;
      if (/^\s{0,3}>/.test(line)) return true;
      if (/^\s{0,3}([-*+]|\d+[.)])\s+/.test(line)) return true;
      if (/^\s{0,3}\|/.test(line) && next && /^\s{0,3}\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(next)) return true;
      return false;
    }

    function joinParaLines(para) {
      var acc = '';
      for (var k = 0; k < para.length; k++) {
        var ln = para[k];
        if (k === 0) { acc = ln; continue; }
        var prev = acc.slice(-1);
        var nextCh = ln.charAt(0);
        var hard = / {2,}$/.test(acc) || /\\$/.test(acc);
        acc = acc.replace(/ {2,}$/, '').replace(/\\$/, '');
        if (hard) acc += '\u0004BR\u0004' + ln;
        else if (isCJK(prev) || isCJK(nextCh)) acc += ln;
        else acc += ' ' + ln;
      }
      return acc;
    }

    while (i < lines.length) {
      var line = lines[i];

      if (!line.trim()) { i++; continue; }

      // 代码块
      var cm = line.trim().match(/^\u0001CODE(\d+)\u0001$/);
      if (cm) {
        var cb = codeBlocks[Number(cm[1])];
        var langLabel = cb.lang || 'text';
        var langCls = langKind(cb.lang) || 'plain';
        out.push('<div class="code-block" data-lang="' + esc(langLabel) + '">' +
          '<div class="code-head"><span class="code-lang">' + esc(langLabel) + '</span>' +
          '<button type="button" class="code-copy" data-copy-code aria-label="复制代码">复制</button></div>' +
          '<pre class="code-body"><code class="lang-' + esc(langCls) + '">' + highlight(cb.code, cb.lang) + '</code></pre></div>');
        i++; continue;
      }
      // 独立原始 HTML 块
      var rm = line.trim().match(/^\u0002RAW(\d+)\u0002$/);
      if (rm) {
        out.push('<div class="md-raw">' + rawBlocks[Number(rm[1])] + '</div>');
        i++; continue;
      }

      // 标题
      var hm = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (hm) {
        var level = Math.max(1, Math.min(6, hm[1].length + (opts.headingOffset || 0)));
        var rawText = hm[2];
        var id = headingId(rawText);
        if (hm[1].length <= 3) toc.push({ id: id, text: unesc(rawText.replace(/[*_`~=]/g, '')), level: hm[1].length });
        out.push('<h' + level + ' id="' + esc(id) + '">' + inline(rawText) + '<a class="heading-anchor" href="#' + esc(id) + '" aria-hidden="true">#</a></h' + level + '>');
        i++; continue;
      }

      // 分割线
      if (/^\s{0,3}(?:-\s*){3,}$|^\s{0,3}(?:\*\s*){3,}$|^\s{0,3}(?:_\s*){3,}$/.test(line)) {
        out.push('<hr>'); i++; continue;
      }

      // 引用 / Callout
      if (/^\s{0,3}>\s?/.test(line)) {
        var qLines = [];
        while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
          i++;
        }
        var callout = null;
        var first = (qLines[0] || '').match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if (first) {
          callout = first[1].toUpperCase();
          qLines[0] = first[2] || '';
          if (!qLines[0].trim()) qLines.shift();
        }
        var inner = render(qLines.join('\n'), { origin: opts.origin }).html;
        if (callout) out.push('<div class="callout callout-' + callout.toLowerCase() + '"><div class="callout-title">' + callout + '</div>' + inner + '</div>');
        else out.push('<blockquote>' + inner + '</blockquote>');
        continue;
      }

      // 表格
      if (/^\s{0,3}\|/.test(line) && i + 1 < lines.length && /^\s{0,3}\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        var headerCells = splitRow(line);
        var aligns = splitRow(lines[i + 1]).map(function (c) {
          var t = c.trim();
          if (/^:.*:$/.test(t)) return 'center';
          if (/:$/.test(t)) return 'right';
          if (/^:/.test(t)) return 'left';
          return '';
        });
        i += 2;
        var rows = [];
        while (i < lines.length && /^\s{0,3}\|/.test(lines[i]) && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        var thead = '<thead><tr>' + headerCells.map(function (c, k) {
          return '<th' + (aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '') + '>' + inline(c.trim()) + '</th>';
        }).join('') + '</tr></thead>';
        var tbody = '<tbody>' + rows.map(function (r) {
          var cells = [];
          for (var k = 0; k < headerCells.length; k++) cells.push('<td' + (aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '') + '>' + inline((r[k] || '').trim()) + '</td>');
          return '<tr>' + cells.join('') + '</tr>';
        }).join('') + '</tbody>';
        out.push('<div class="table-wrap"><table>' + thead + tbody + '</table></div>');
        continue;
      }

      // 列表
      if (/^\s{0,3}([-*+]|\d+[.)])\s+/.test(line)) {
        var listRes = parseListBlock(lines, i, inline);
        out.push(listRes.html);
        i = listRes.next;
        continue;
      }

      // 段落
      var para = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1] || '')) { para.push(lines[i]); i++; }
      var joined = joinParaLines(para);
      var html = inline(joined, opts);
      var trimmed = html.trim();
      if (/^(?:<figure class="md-figure[\s\S]*?<\/figure>)+$/.test(trimmed)) {
        out.push('<div class="md-media-row">' + trimmed + '</div>');
      } else {
        out.push('<p>' + html + '</p>');
      }
    }

    var finalHtml = out.join('\n').replace(/\u0002RAW(\d+)\u0002/g, function (_, idx) { return rawBlocks[Number(idx)]; });
    return { html: finalHtml, toc: toc };
  }

  global.MD = {
    render: render,
    parseFrontmatter: parseFrontmatter,
    esc: esc,
    unesc: unesc,
    slugify: slugify,
    readingTime: readingTime,
    highlight: highlight
  };
})(typeof window !== 'undefined' ? window : globalThis);
