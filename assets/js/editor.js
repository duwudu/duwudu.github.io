/*!
 * editor.js — Studio 本地写作与发布工具的前端逻辑（无框架）
 * 读取静态内容文件；写入统一走 /api/*（由 server.mjs 提供，仅本机可访问）
 */
(function () {
  'use strict';

  /* ================================================================== *
   * 基础工具
   * ================================================================== */
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o == null ? null : o)); };
  var today = function () { return new Date().toISOString().slice(0, 10); };
  var pad2 = function (n) { return String(n).padStart(2, '0'); };
  var fmtSize = function (b) {
    b = Number(b || 0);
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  };
  var fmtTime = function (ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  };
  var debounce = function (fn, wait) {
    var t = null;
    return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, wait); };
  };

  var ICON = {
    edit: '✎', trash: '✕', up: '↑', down: '↓', plus: '+', eye: '◉', copy: '⧉', save: '✓', back: '←', link: '↗', image: '▣', video: '▶'
  };

  var state = {
    view: 'dashboard',
    posts: [], projects: [], media: [],
    data: { profile: {}, resume: {}, awards: [], site: {}, repos: [] },
    git: { branch: '', changes: [], remote: '', lastCommit: null, counts: {} },
    commits: [],
    editing: null,        // 当前编辑的文章 / 项目草稿
    editingNew: false,
    editingDirty: false,
    formData: null,       // 表单视图的工作副本
    formDirty: false,
    ui: { postQuery: '', mediaFilter: 'all', pTab: 'basic', profileTab: 'profile', projectQuery: '', lastLog: '' }
  };

  /* ================================================================== *
   * 与本地服务通信
   * ================================================================== */
  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || 'GET', cache: 'no-store' };
    if (opts.raw) {
      init.body = opts.raw;
      init.headers = { 'Content-Type': opts.contentType || 'application/octet-stream' };
    } else if (opts.body !== undefined) {
      init.body = JSON.stringify(opts.body);
      init.headers = { 'Content-Type': 'application/json' };
    }
    return fetch('api/' + path, init).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: '服务返回了无法解析的内容（HTTP ' + res.status + '）' }; })
        .then(function (data) {
          if (!res.ok || data.ok === false) {
            var err = new Error(data.error || ('HTTP ' + res.status));
            err.data = data;
            throw err;
          }
          return data;
        });
    }, function () {
      var err = new Error('无法连接本地服务，请在项目目录运行 node server.mjs');
      err.offline = true;
      throw err;
    });
  }
  function fetchStatic(path) {
    return fetch(path, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + path);
      return r.json();
    });
  }

  /* ================================================================== *
   * Toast / Modal
   * ================================================================== */
  function toast(msg, type) {
    var box = $('#edToasts');
    var el = document.createElement('div');
    el.className = 'ed-toast' + (type ? ' is-' + type : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(function () { el.remove(); }, 320);
    }, type === 'err' ? 4200 : 2400);
  }

  var modalState = { onClose: null };
  function openModal(html, opts) {
    opts = opts || {};
    var modal = $('#edModal');
    modal.innerHTML = html;
    modal.hidden = false;
    modalState.onClose = opts.onClose || null;
    modal.onclick = function (e) {
      if (e.target === modal) closeModal();
      if (e.target.closest('[data-modal-close]')) closeModal();
    };
  }
  function closeModal() {
    var modal = $('#edModal');
    modal.hidden = true;
    modal.innerHTML = '';
    var cb = modalState.onClose;
    modalState.onClose = null;
    if (cb) cb();
  }
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      openModal(
        '<div class="ed-modal-card is-sm" role="dialog" aria-modal="true">' +
          '<div class="ed-modal-head"><h3>' + esc(opts.title || '确认操作') + '</h3></div>' +
          '<div class="ed-modal-body"><p style="color:var(--ink-2);font-size:14px;line-height:1.75">' + (opts.html || esc(opts.message || '')) + '</p></div>' +
          '<div class="ed-modal-foot">' +
            '<button type="button" class="ed-btn" id="cfCancel">取消</button>' +
            '<button type="button" class="ed-btn ' + (opts.danger ? 'ed-btn-danger' : 'ed-btn-primary') + '" id="cfOk">' + esc(opts.okText || '确定') + '</button>' +
          '</div>' +
        '</div>', { onClose: function () { resolve(false); } });
      $('#cfCancel').onclick = function () { closeModal(); };
      $('#cfOk').onclick = function () { modalState.onClose = null; closeModal(); resolve(true); };
    });
  }

  /* 媒体选择器：返回 Promise<string[] | null> */
  function openMediaPicker(opts) {
    opts = opts || {};
    var kind = opts.type || 'any';
    var multi = !!opts.multiple;
    return new Promise(function (resolve) {
      var files = state.media.filter(function (f) {
        if (kind === 'any') return true;
        return f.type === kind;
      });
      var selected = [];
      var body = files.length
        ? '<div class="ed-pick-grid">' + files.map(function (f) {
            var thumb = f.type === 'image'
              ? '<img src="' + esc(f.path) + '" alt="" loading="lazy">'
              : f.type === 'video'
                ? '<video src="' + esc(f.path) + '" muted preload="metadata"></video>'
                : '<span style="font-size:26px">♪</span>';
            return '<button type="button" class="ed-pick" data-path="' + esc(f.path) + '">' +
              '<span class="ph">' + thumb + '</span>' +
              '<span class="nm"><i>' + (f.type === 'image' ? '图片' : f.type === 'video' ? '视频' : '音频') + '</i> · ' + esc(f.name) + '</span>' +
            '</button>';
          }).join('') + '</div>'
        : '<div class="ed-list-empty" style="padding:34px">还没有' + (kind === 'image' ? '图片' : kind === 'video' ? '视频' : '媒体') + '文件，先到「媒体库」上传，或直接在这里上传。</div>';

      openModal(
        '<div class="ed-modal-card" role="dialog" aria-modal="true">' +
          '<div class="ed-modal-head"><h3>' + esc(opts.title || '从媒体库选择') + '</h3>' +
            '<button type="button" class="ed-btn ed-btn-sm" data-modal-close>关闭</button></div>' +
          '<div class="ed-modal-body">' + body + '</div>' +
          (multi ? '<div class="ed-modal-foot"><button type="button" class="ed-btn" data-modal-close>取消</button><button type="button" class="ed-btn ed-btn-primary" id="pickOk" disabled>插入所选（0）</button></div>' : '') +
        '</div>', { onClose: function () { resolve(null); } });

      var modal = $('#edModal');
      var okBtn = $('#pickOk');
      modal.onclick = function (e) {
        if (e.target === modal || e.target.closest('[data-modal-close]')) { closeModal(); return; }
        var pick = e.target.closest('.ed-pick');
        if (!pick) return;
        var p = pick.getAttribute('data-path');
        if (!multi) {
          modalState.onClose = null;
          closeModal();
          resolve([p]);
          return;
        }
        var idx = selected.indexOf(p);
        if (idx >= 0) { selected.splice(idx, 1); pick.style.borderColor = ''; pick.style.boxShadow = ''; }
        else { selected.push(p); pick.style.borderColor = 'var(--accent)'; pick.style.boxShadow = '0 0 0 2px var(--accent-soft)'; }
        if (okBtn) { okBtn.disabled = !selected.length; okBtn.textContent = '插入所选（' + selected.length + '）'; }
      };
      if (okBtn) {
        okBtn.onclick = function () {
          modalState.onClose = null;
          closeModal();
          resolve(selected.slice());
        };
      }
    });
  }

  /* ================================================================== *
   * 数据加载
   * ================================================================== */
  function loadContent() {
    return Promise.all([
      fetchStatic('content/posts/index.json').catch(function () { return []; }),
      fetchStatic('content/projects/index.json').catch(function () { return []; }),
      fetchStatic('content/profile.json').catch(function () { return {}; }),
      fetchStatic('content/resume.json').catch(function () { return {}; }),
      fetchStatic('content/awards.json').catch(function () { return []; }),
      fetchStatic('content/site.json').catch(function () { return {}; }),
      fetchStatic('content/repos.json').catch(function () { return []; })
    ]).then(function (arr) {
      state.posts = arr[0] || [];
      state.projects = arr[1] || [];
      state.data.profile = arr[2] || {};
      state.data.resume = arr[3] || {};
      state.data.awards = arr[4] || [];
      state.data.site = arr[5] || {};
      state.data.repos = arr[6] || [];
      updateNavCounts();
    });
  }
  function refreshGit() {
    return api('state').then(function (st) {
      state.git = st;
      updateTopStatus();
      updateNavCounts();
      return st;
    });
  }
  function refreshMedia() {
    return api('media').then(function (res) { state.media = res.files || []; return state.media; });
  }
  function refreshPosts() {
    return fetchStatic('content/posts/index.json').then(function (list) { state.posts = list || []; updateNavCounts(); return state.posts; });
  }
  function refreshProjects() {
    return fetchStatic('content/projects/index.json').then(function (list) { state.projects = list || []; updateNavCounts(); return state.projects; });
  }
  function updateNavCounts() {
    var np = $('#navPostCount'), npr = $('#navProjectCount'), nc = $('#navChangeCount');
    if (np) np.textContent = state.posts.length || '';
    if (npr) npr.textContent = state.projects.length || '';
    if (nc) {
      var n = (state.git.changes || []).length;
      nc.textContent = n || '';
      nc.classList.toggle('is-warn', n > 0);
    }
  }
  function updateTopStatus() {
    var el = $('#edDirty');
    if (!el) return;
    var n = (state.git.changes || []).length;
    if (n > 0) { el.textContent = '有 ' + n + ' 项改动待推送'; el.className = 'ed-dirty is-warn'; }
    else { el.textContent = '工作区干净'; el.className = 'ed-dirty is-ok'; }
  }

  /* ================================================================== *
   * 路径读写（供表单引擎使用）
   * ================================================================== */
  function getPath(obj, path) {
    if (!path) return obj;
    return path.split('.').reduce(function (acc, k) { return acc == null ? undefined : acc[k]; }, obj);
  }
  function setPath(obj, path, value) {
    var keys = path.split('.');
    var cur = obj;
    for (var i = 0; i < keys.length - 1; i++) {
      var k = keys[i];
      if (cur[k] == null) cur[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      cur = cur[k];
    }
    cur[keys[keys.length - 1]] = value;
  }

  /* ================================================================== *
   * 导航 / 视图调度
   * ================================================================== */
  var TITLES = {
    dashboard: '总览', posts: '文章', 'post-edit': '文章编辑', projects: '项目', 'project-edit': '项目编辑',
    profile: '资料与简历', awards: '荣誉与里程碑', site: '站点设置', media: '媒体库', publish: '发布'
  };

  function leaveGuard() {
    if ((state.view === 'post-edit' || state.view === 'project-edit') && state.editingDirty) {
      return confirmDialog({ title: '放弃未保存的修改？', message: '当前编辑内容还没有保存，离开后修改会丢失。', okText: '放弃修改', danger: true }).then(function (ok) { return ok; });
    }
    if ((state.view === 'profile' || state.view === 'awards' || state.view === 'site') && state.formDirty) {
      return confirmDialog({ title: '放弃未保存的修改？', message: '表单内容还没有保存，离开后修改会丢失。', okText: '放弃修改', danger: true }).then(function (ok) { return ok; });
    }
    return Promise.resolve(true);
  }

  var FORM_KINDS = { profile: true, awards: true, site: true };
  function go(view) {
    leaveGuard().then(function (ok) {
      if (!ok) return;
      state.view = view;
      state.editingDirty = false;
      state.formDirty = false;
      state.editing = null;
      // 进入表单类视图时重置工作副本，避免带上其他表单的数据
      if (view === 'profile') openProfileView();
      else if (view === 'awards') state.formData = { list: clone(state.data.awards || []) };
      else if (view === 'site') state.formData = clone(state.data.site || {});
      $$('#edNav button').forEach(function (b) {
        var v = b.getAttribute('data-view');
        b.classList.toggle('is-active', v === view || (view === 'post-edit' && v === 'posts') || (view === 'project-edit' && v === 'projects'));
      });
      render();
    });
  }

  function render() {
    var body = $('#edBody');
    var title = $('#edTopTitle');
    if (title) title.textContent = TITLES[state.view] || 'Studio';
    var html = '';
    switch (state.view) {
      case 'dashboard': html = viewDashboard(); break;
      case 'posts': html = viewPosts(); break;
      case 'post-edit': html = viewPostEdit(); break;
      case 'projects': html = viewProjects(); break;
      case 'project-edit': html = viewProjectEdit(); break;
      case 'profile': html = viewProfile(); break;
      case 'awards': html = viewAwards(); break;
      case 'site': html = viewSite(); break;
      case 'media': html = viewMedia(); break;
      case 'publish': html = viewPublish(); break;
      default: html = '<div class="ed-card">未知视图</div>';
    }
    body.innerHTML = html;
    body.scrollTop = 0;
    afterRender();
  }

  function afterRender() {
    // 渲染每个 markdown 预览
    $$('.ed-md textarea[data-bind]').forEach(function (ta) { updateMdPreview(ta); });
    $$('.ed-preview[data-preview]').forEach(function (pv) { /* 已由 updateMdPreview 处理 */ });
  }

  /* ================================================================== *
   * Markdown 编辑器：预览与工具栏
   * ================================================================== */
  function bindTarget() {
    if (state.view === 'post-edit' || state.view === 'project-edit') return state.editing;
    return state.formData;
  }
  function previewKey(path) { return 'pv:' + path; }

  function updateMdPreview(ta) {
    var pv = $('.ed-preview[data-preview="' + ta.getAttribute('data-bind') + '"]', ta.closest('.ed-md'));
    if (!pv) return;
    var md = ta.value || '';
    var status = $('.ed-md-status', ta.closest('.ed-md'));
    if (status) status.textContent = md.trim() ? ('约 ' + MD.readingTime(md) + ' 分钟阅读 · ' + md.length + ' 字符') : '空白';
    if (!md.trim()) { pv.innerHTML = '<div class="ed-preview-empty">预览会实时显示在这里 —— 支持标题、列表、表格、代码高亮、图片与视频。</div>'; return; }
    try {
      pv.innerHTML = MD.render(md).html;
    } catch (e) {
      pv.innerHTML = '<div class="ed-preview-empty">渲染出错：' + esc(e.message) + '</div>';
    }
  }
  var schedulePreview = function (ta) { clearTimeout(ta._pvTimer); ta._pvTimer = setTimeout(function () { updateMdPreview(ta); }, 140); };

  function toolbarHtml() {
    var b = function (md, label, title) { return '<button type="button" data-md="' + md + '" title="' + esc(title || label) + '">' + label + '</button>'; };
    return '<div class="ed-md-bar">' +
      b('h2', 'H2', '二级标题') + b('h3', 'H3', '三级标题') + '<span class="sep"></span>' +
      b('bold', '<b>B</b>', '粗体') + b('italic', '<i>I</i>', '斜体') + b('quote', '❝', '引用') + b('code', '</>', '代码块') + b('callout', '提示', '提示块 [!TIP]') + '<span class="sep"></span>' +
      b('ul', '列表', '无序列表') + b('ol', '有序', '有序列表') + b('table', '表格', '插入表格') + b('link', '链接', '插入链接') + b('hr', '分割线', '分割线') + '<span class="sep"></span>' +
      '<button type="button" data-md="upload-image" title="上传图片并插入">▣ 图片</button>' +
      '<button type="button" data-md="upload-video" title="上传视频并插入">▶ 视频</button>' +
      '<button type="button" data-md="pick-media" title="从媒体库选择">媒体库</button>' +
      '<span class="grow"></span><span class="ed-md-status"></span>' +
    '</div>';
  }
  function mdEditorHtml(path, opts) {
    opts = opts || {};
    var val = getPath(bindTarget(), path) || '';
    return '<div class="ed-md">' + toolbarHtml() +
      '<div class="ed-md-split">' +
        '<textarea class="ed-textarea is-md" data-bind="' + esc(path) + '" data-btype="md" spellcheck="false" placeholder="' + esc(opts.placeholder || '在这里写 Markdown… 支持直接拖入图片 / 视频上传') + '">' + esc(val) + '</textarea>' +
        '<div class="ed-preview prose" data-preview="' + esc(path) + '"></div>' +
      '</div>' +
    '</div>';
  }

  function insertText(ta, text, selectOffset) {
    var start = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    var end = ta.selectionEnd == null ? ta.value.length : ta.selectionEnd;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    var pos = start + (selectOffset == null ? text.length : selectOffset);
    ta.selectionStart = ta.selectionEnd = pos;
    ta.focus();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function wrapSelection(ta, before, after, placeholder) {
    var start = ta.selectionStart, end = ta.selectionEnd;
    var sel = ta.value.slice(start, end) || placeholder || '';
    insertText(ta, before + sel + after, before.length + sel.length);
  }
  function insertBlock(ta, text) {
    var v = ta.value, start = ta.selectionStart, end = ta.selectionEnd;
    var before = v.slice(0, start), after = v.slice(end);
    var pre = !before ? '' : (/\n\n$/.test(before) ? '' : (/\n$/.test(before) ? '\n' : '\n\n'));
    var post = after ? (after.charAt(0) === '\n' ? '\n' : '\n\n') : '\n';
    var ins = pre + text + post;
    insertText(ta, ins, pre.length + text.length);
  }

  function handleMdAction(btn) {
    var pane = btn.closest('.ed-md');
    var ta = $('textarea', pane);
    if (!ta) return;
    var act = btn.getAttribute('data-md');
    switch (act) {
      case 'h2': insertBlock(ta, '## ' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '小标题')); break;
      case 'h3': insertBlock(ta, '### ' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '小节标题')); break;
      case 'bold': wrapSelection(ta, '**', '**', '加粗文字'); break;
      case 'italic': wrapSelection(ta, '*', '*', '斜体文字'); break;
      case 'quote': insertBlock(ta, '> ' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '引用内容')); break;
      case 'code': insertBlock(ta, '```js\n' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '// 在这里写代码') + '\n```'); break;
      case 'callout': insertBlock(ta, '> [!TIP]\n> ' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '一句提示')); break;
      case 'ul': insertBlock(ta, '- ' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '列表项')); break;
      case 'ol': insertBlock(ta, '1. ' + (ta.value.slice(ta.selectionStart, ta.selectionEnd) || '列表项')); break;
      case 'table': insertBlock(ta, '| 列 A | 列 B |\n| --- | --- |\n| 内容 | 内容 |'); break;
      case 'link': wrapSelection(ta, '[', '](https://)', '链接文字'); break;
      case 'hr': insertBlock(ta, '---'); break;
      case 'upload-image': pickAndUpload(ta, 'image'); break;
      case 'upload-video': pickAndUpload(ta, 'video'); break;
      case 'pick-media':
        openMediaPicker({ type: 'any', multiple: true, title: '从媒体库插入媒体' }).then(function (paths) {
          if (!paths || !paths.length) return;
          var bundle = paths.map(function (p) {
            var f = state.media.filter(function (m) { return m.path === p; })[0];
            var name = f ? f.name.replace(/\.[^.]+$/, '') : '媒体';
            return '![' + name + '](' + p + (f && f.type === 'video' ? ' "' + p.replace(/\.[^.]+$/, '-poster.jpg') + '"' : '') + ')';
          }).join('\n');
          insertBlock(ta, bundle);
          toast('已插入 ' + paths.length + ' 个媒体文件', 'ok');
        });
        break;
    }
  }

  /* 上传文件（原始二进制流） */
  function uploadFile(file) {
    return api('upload?name=' + encodeURIComponent(file.name), { method: 'POST', raw: file }).then(function (res) {
      // 等媒体列表刷新完成再返回，保证随后的 render() 能展示新文件
      return refreshMedia().catch(function () { return []; }).then(function () { return res; });
    });
  }
  var uploadMultiple = function (files, onDone) {
    files = Array.prototype.slice.call(files || []);
    if (!files.length) return;
    var i = 0;
    var results = [];
    (function next() {
      if (i >= files.length) { onDone(results); return; }
      var f = files[i++];
      toast('正在上传 ' + f.name + '（' + fmtSize(f.size) + '）…');
      uploadFile(f).then(function (res) {
        results.push(res);
        next();
      }).catch(function (err) { toast('上传失败：' + err.message, 'err'); next(); });
    })();
  };

  var filePickCallback = null;
  function pickFile(accept, cb) {
    var input = $('#edFileInput');
    input.value = '';
    input.accept = accept || input.accept;
    filePickCallback = cb;
    input.click();
  }
  function pickAndUpload(ta, kind) {
    pickFile(kind === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', function (files) {
      uploadMultiple(files, function (results) {
        if (!results.length) return;
        var md = results.map(function (r) {
          var name = (r.name || '媒体').replace(/\.[^.]+$/, '');
          return '![' + name + '](' + r.path + ')';
        }).join('\n');
        insertBlock(ta, md);
        toast('已上传并插入 ' + results.length + ' 个文件', 'ok');
      });
    });
  }

  /* ================================================================== *
   * 视图：总览
   * ================================================================== */
  function viewDashboard() {
    var c = state.git.changes || [];
    var posts = state.posts.slice(0, 5);
    return '' +
      '<div class="ed-stats">' +
        '<div class="ed-stat"><b>' + state.posts.length + '</b><span>篇文章（含草稿）</span></div>' +
        '<div class="ed-stat"><b>' + state.projects.length + '</b><span>个项目展示</span></div>' +
        '<div class="ed-stat"><b>' + state.media.length + '</b><span>个媒体文件</span></div>' +
        '<div class="ed-stat' + (c.length ? ' accent' : '') + '"><b>' + c.length + '</b><span>项改动待推送</span></div>' +
      '</div>' +
      '<div class="ed-card" style="margin-bottom:16px">' +
        '<div class="ed-sec-head"><div><h2>快速开始</h2><p>写文章、管项目、传素材，然后一键提交到 GitHub Pages。</p></div>' +
          '<div class="ed-actions">' +
            '<button type="button" class="ed-btn ed-btn-primary" data-act="new-post">＋ 写新文章</button>' +
            '<button type="button" class="ed-btn" data-act="new-project">＋ 新建项目</button>' +
            '<button type="button" class="ed-btn" data-act="go" data-view="media">上传媒体</button>' +
            '<button type="button" class="ed-btn ed-btn-ink" data-act="go" data-view="publish">去发布</button>' +
          '</div>' +
        '</div>' +
        '<div class="ed-form-grid cols-4">' +
          '<div class="ed-list-item"><b style="display:block;font-size:13.5px;margin-bottom:4px">① 写文章</b><span class="ed-hint" style="margin:0">左侧「文章」→ 新建文章，表单 + Markdown 左右分栏，右侧实时预览。</span></div>' +
          '<div class="ed-list-item"><b style="display:block;font-size:13.5px;margin-bottom:4px">② 插媒体</b><span class="ed-hint" style="margin:0">把图片或视频直接拖进正文，自动上传并插入 Markdown。</span></div>' +
          '<div class="ed-list-item"><b style="display:block;font-size:13.5px;margin-bottom:4px">③ 管项目</b><span class="ed-hint" style="margin:0">一个项目含概览、使用介绍、技术文档、案例展示四个模块。</span></div>' +
          '<div class="ed-list-item"><b style="display:block;font-size:13.5px;margin-bottom:4px">④ 一键发布</b><span class="ed-hint" style="margin:0">「发布」里填写提交信息，点「提交并推送」，约 1 分钟线上生效。</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="ed-two-col">' +
        '<div class="ed-card">' +
          '<div class="ed-sec-head"><div><h2>最近文章</h2></div><button type="button" class="ed-btn ed-btn-sm" data-act="go" data-view="posts">全部文章 →</button></div>' +
          (posts.length ? '<div class="ed-rows">' + posts.map(function (p) {
            return '<div class="ed-row"><div class="ed-row-main"><div class="ed-row-title">' + esc(p.title) + '</div>' +
              '<div class="ed-row-sub"><span>' + esc(p.date || '未设日期') + '</span>' + (p.draft ? '<span class="ed-chip">草稿</span>' : '') + (p.pinned ? '<span class="ed-chip ed-chip-accent">置顶</span>' : '') + '</div></div>' +
              '<div class="ed-row-actions"><button type="button" class="ed-btn ed-btn-sm" data-act="edit-post" data-slug="' + esc(p.slug) + '">编辑</button></div></div>';
          }).join('') + '</div>' : '<div class="ed-list-empty">还没有文章，点击上方「写新文章」开始吧。</div>') +
        '</div>' +
        '<div>' +
          '<div class="ed-card">' +
            '<div class="ed-sec-head"><div><h2>最近提交</h2><p>' + esc(state.git.branch || '') + (state.git.remote ? ' · ' + esc(String(state.git.remote).replace(/^https?:\/\//, '')) : '') + '</p></div></div>' +
            '<div class="ed-commits" id="dashCommits"><div class="ed-hint">加载中…</div></div>' +
          '</div>' +
          '<div class="ed-card">' +
            '<div class="ed-sec-head"><div><h2>Markdown 速查</h2></div></div>' +
            '<div class="ed-hint" style="line-height:1.9">' +
              '<code>![说明](assets/media/xx.png)</code> 图片，点击可灯箱放大<br>' +
              '<code>![说明](assets/media/demo.mp4 "封面.jpg")</code> 视频（第三项是封面）<br>' +
              '<code>&gt; [!TIP]</code> 提示块，支持 NOTE / TIP / WARNING<br>' +
              '<code>```js</code> 代码块，自带高亮与复制按钮<br>' +
              '正文中的 <code>## 标题</code> 会自动生成文章目录。' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }
  function loadDashCommits() {
    if (state.view !== 'dashboard') return;
    var host = $('#dashCommits');
    if (!host) return;
    api('git-log').then(function (res) {
      var commits = res.commits || [];
      state.commits = commits;
      host.innerHTML = commits.length ? commits.slice(0, 6).map(function (c) {
        return '<div class="ed-commit"><code>' + esc(c.hash) + '</code><span>' + esc(c.message) + '</span><time>' + esc(c.date) + '</time></div>';
      }).join('') : '<div class="ed-hint">还没有提交记录。</div>';
    }).catch(function (err) {
      host.innerHTML = '<div class="ed-hint">' + esc(err.message) + '</div>';
    });
  }

  /* ================================================================== *
   * 视图：文章列表
   * ================================================================== */
  function viewPosts() {
    var q = state.ui.postQuery.trim().toLowerCase();
    var list = state.posts.filter(function (p) {
      if (!q) return true;
      return (p.title + ' ' + p.slug + ' ' + (p.tags || []).join(' ')).toLowerCase().indexOf(q) >= 0;
    });
    return '' +
      '<div class="ed-sec-head">' +
        '<div><h2>文章管理</h2><p>共 ' + state.posts.length + ' 篇（含草稿）。保存后索引自动重建，推送后出现在博客列表。</p></div>' +
        '<div class="ed-actions">' +
          '<input class="ed-input" id="postSearch" style="width:220px" placeholder="搜索标题 / 标签 / slug" value="' + esc(state.ui.postQuery) + '">' +
          '<button type="button" class="ed-btn ed-btn-primary" data-act="new-post">＋ 新建文章</button>' +
        '</div>' +
      '</div>' +
      '<div class="ed-card">' +
        (list.length ? '<div class="ed-rows">' + list.map(function (p) {
          var url = 'post.html?slug=' + encodeURIComponent(p.slug) + (p.draft ? '&preview=1' : '');
          return '<div class="ed-row">' +
            '<img class="ed-thumb" src="' + esc(p.cover || 'assets/img/covers/default.svg') + '" alt="">' +
            '<div class="ed-row-main">' +
              '<div class="ed-row-title">' + esc(p.title) + (p.pinned ? ' <span class="ed-chip ed-chip-accent">置顶</span>' : '') + (p.draft ? ' <span class="ed-chip">草稿</span>' : '') + '</div>' +
              '<div class="ed-row-sub"><span>' + esc(p.date || '—') + '</span><span>' + esc(p.slug) + '</span><span>' + (p.readingTime || 1) + ' 分钟</span>' + (p.tags || []).map(function (t) { return '<span class="ed-chip ed-chip-mono">' + esc(t) + '</span>'; }).join('') + '</div>' +
            '</div>' +
            '<div class="ed-row-actions">' +
              '<button type="button" class="ed-btn ed-btn-sm" data-act="edit-post" data-slug="' + esc(p.slug) + '">编辑</button>' +
              '<a class="ed-btn ed-btn-sm" href="' + url + '" target="_blank" rel="noopener">查看</a>' +
              '<button type="button" class="ed-btn ed-btn-sm ed-btn-danger" data-act="del-post" data-slug="' + esc(p.slug) + '">删除</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>' : '<div class="ed-list-empty" style="padding:36px">' + (state.posts.length ? '没有匹配「' + esc(state.ui.postQuery) + '」的文章。' : '还没有文章。点击右上角「新建文章」，写下第一篇。') + '</div>') +
      '</div>';
  }

  function newPost() {
    var d = new Date();
    state.editing = {
      slug: '', title: '', date: today(), updated: '', tags: [], cover: '', excerpt: '',
      pinned: false, draft: true, content: ''
    };
    state.editingNew = true;
    state.editingDirty = false;
    state.view = 'post-edit';
    $$('#edNav button').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-view') === 'posts'); });
    render();
  }
  function editPost(slug) {
    fetch('content/posts/' + encodeURIComponent(slug) + '.md', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('文章不存在');
      return r.text();
    }).then(function (raw) {
      var parsed = MD.parseFrontmatter(raw);
      var d = parsed.data || {};
      state.editing = {
        slug: d.slug || slug, title: d.title || '', date: d.date || today(), updated: d.updated || '',
        tags: Array.isArray(d.tags) ? d.tags : [], cover: d.cover || '', excerpt: d.excerpt || '',
        pinned: !!d.pinned, draft: !!d.draft, content: parsed.body || ''
      };
      state.editingNew = false;
      state.editingDirty = false;
      state.view = 'post-edit';
      $$('#edNav button').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-view') === 'posts'); });
      render();
    }).catch(function (err) { toast('打开失败：' + err.message, 'err'); });
  }

  function viewPostEdit() {
    var p = state.editing;
    if (!p) return '<div class="ed-card">没有正在编辑的文章</div>';
    return '' +
      '<div class="ed-sec-head">' +
        '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="back-posts">← 文章列表</button>' +
          '<h2>' + (state.editingNew ? '新建文章' : '编辑文章') + '</h2>' +
        '</div>' +
        '<div class="ed-actions">' +
          '<button type="button" class="ed-btn" data-act="save-view-post">保存并查看</button>' +
          '<button type="button" class="ed-btn ed-btn-primary" data-act="save-post">保存文章</button>' +
        '</div>' +
      '</div>' +
      '<div class="ed-card" style="margin-bottom:16px">' +
        '<div class="ed-form-grid">' +
          '<div class="ed-field span-2"><label>标题</label><input class="ed-input" data-bind="title" data-btype="text" value="' + esc(p.title) + '" placeholder="例如：为什么我要做一个「不能下单」的外卖小程序"></div>' +
          '<div class="ed-field"><label>链接 slug <span class="ed-muted" style="font-weight:400">（小写字母 / 数字 / 连字符）</span></label><input class="ed-input is-mono" data-bind="slug" data-btype="slug" value="' + esc(p.slug) + '" placeholder="留空则保存时自动生成"></div>' +
          '<div class="ed-field"><label>标签 <span class="ed-muted" style="font-weight:400">（用逗号分隔）</span></label><input class="ed-input" data-bind="tags" data-btype="tags" value="' + esc((p.tags || []).join(', ')) + '" placeholder="微信小程序, 踩坑"></div>' +
          '<div class="ed-field"><label>发布日期</label><input class="ed-input" type="date" data-bind="date" data-btype="text" value="' + esc(p.date) + '"></div>' +
          '<div class="ed-field"><label>更新日期 <span class="ed-muted" style="font-weight:400">（可留空）</span></label><input class="ed-input" type="date" data-bind="updated" data-btype="text" value="' + esc(p.updated) + '"></div>' +
          '<div class="ed-field span-2"><label>摘要 <span class="ed-muted" style="font-weight:400">（显示在列表卡片与文章头部）</span></label><textarea class="ed-textarea" data-bind="excerpt" data-btype="text" style="min-height:70px" placeholder="一两句话概括这篇文章">' + esc(p.excerpt) + '</textarea></div>' +
          '<div class="ed-field span-2"><label>封面图</label>' + mediaFieldHtml('cover', p.cover, 'image') + '</div>' +
          '<div class="span-2" style="display:flex;gap:22px;flex-wrap:wrap">' +
            '<label class="ed-check"><input type="checkbox" data-bind="pinned" data-btype="bool"' + (p.pinned ? ' checked' : '') + '> 置顶到博客首页</label>' +
            '<label class="ed-check"><input type="checkbox" data-bind="draft" data-btype="bool"' + (p.draft ? ' checked' : '') + '> 存为草稿（不在博客列表展示）</label>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ed-card">' +
        '<div class="ed-sec-head"><div><h2>正文</h2><p>支持直接拖入 / 粘贴图片与视频；按 Ctrl/⌘ + S 快速保存。</p></div></div>' +
        mdEditorHtml('content', { placeholder: '开始写正文… Markdown 语法，支持标题、列表、表格、代码块、图片与视频。' }) +
      '</div>';
  }

  function mediaFieldHtml(path, value, kind) {
    var isVideo = /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(value || '');
    var isAudio = /\.(mp3|wav|ogg|m4a)(\?|#|$)/i.test(value || '');
    var preview = !value ? '<span class="ed-hint" style="padding:14px;display:block;text-align:center">未选择</span>'
      : isVideo ? '<video src="' + esc(value) + '" muted preload="metadata"></video>'
      : isAudio ? '<span class="ed-hint" style="padding:14px;display:block;text-align:center">音频文件</span>'
      : '<img src="' + esc(value) + '" alt="" onerror="this.style.display=\'none\'">';
    return '<div class="ed-media-field">' +
      '<div class="ed-cover-preview" data-media-preview="' + esc(path) + '">' + preview + '</div>' +
      '<div>' +
        '<input class="ed-input is-mono" data-bind="' + esc(path) + '" data-btype="media" value="' + esc(value || '') + '" placeholder="assets/img/covers/xxx.svg 或留空">' +
        '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="media-pick" data-path="' + esc(path) + '" data-kind="' + esc(kind || 'image') + '">从媒体库选择</button>' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="media-upload" data-path="' + esc(path) + '" data-kind="' + esc(kind || 'image') + '">上传新文件</button>' +
          '<button type="button" class="ed-btn ed-btn-sm ed-btn-ghost" data-act="media-clear" data-path="' + esc(path) + '">清除</button>' +
        '</div>' +
        '<div class="ed-hint">也可以直接填写路径：封面可用 assets/img/covers/ 下的 SVG，媒体库文件在 assets/media/ 下。</div>' +
      '</div>' +
    '</div>';
  }
  function updateMediaPreview(path) {
    var input = $('[data-bind="' + path + '"][data-btype="media"]');
    if (!input) return;
    var wrap = input.closest('.ed-media-field');
    if (!wrap) return;
    var pv = $('[data-media-preview]', wrap);
    if (!pv) return;
    var v = input.value.trim();
    pv.innerHTML = !v ? '<span class="ed-hint" style="padding:14px;display:block;text-align:center">未选择</span>'
      : /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(v) ? '<video src="' + esc(v) + '" muted preload="metadata"></video>'
      : '<img src="' + esc(v) + '" alt="">';
  }

  function collectPost() {
    var p = state.editing;
    var payload = {
      slug: (p.slug || '').trim(), title: (p.title || '').trim(), date: p.date || today(), updated: p.updated || '',
      tags: (p.tags || []).map(function (t) { return String(t).trim(); }).filter(Boolean),
      cover: (p.cover || '').trim(), excerpt: (p.excerpt || '').trim(), pinned: !!p.pinned, draft: !!p.draft
    };
    if (!payload.slug) {
      var d = payload.date.replace(/[^\d]/g, '').slice(0, 8);
      payload.slug = 'post-' + d + '-' + Math.random().toString(36).slice(2, 6);
    }
    return { type: 'post', data: payload, content: p.content || '' };
  }
  function savePost(openAfter) {
    var body = collectPost();
    if (!body.data.title) { toast('请先填写文章标题', 'err'); return Promise.resolve(false); }
    return api('save', { method: 'POST', body: body }).then(function (res) {
      state.editing.slug = res.slug;
      state.editingNew = false;
      state.editingDirty = false;
      return Promise.all([refreshPosts(), refreshGit()]).then(function () {
        toast('文章已保存：content/posts/' + res.slug + '.md', 'ok');
        var url = 'post.html?slug=' + encodeURIComponent(res.slug) + (body.data.draft ? '&preview=1' : '');
        if (openAfter) window.open(url, '_blank', 'noopener');
        if (state.view === 'post-edit') render();
        return true;
      });
    }).catch(function (err) { toast('保存失败：' + err.message, 'err'); return false; });
  }
  function deletePost(slug) {
    var post = state.posts.filter(function (p) { return p.slug === slug; })[0];
    confirmDialog({
      title: '删除这篇文章？', danger: true, okText: '删除文章',
      html: '将删除 <code>content/posts/' + esc(slug) + '.md</code>' + (post ? '（' + esc(post.title) + '）' : '') + '并重建索引。<br>此操作会体现在 Git 改动里，推送前仍可从工作区恢复。'
    }).then(function (ok) {
      if (!ok) return;
      return api('delete', { method: 'POST', body: { type: 'post', slug: slug } }).then(function () {
        return Promise.all([refreshPosts(), refreshGit()]);
      }).then(function () {
        toast('已删除 ' + slug, 'ok');
        if (state.view === 'posts') render();
      }).catch(function (err) { toast('删除失败：' + err.message, 'err'); });
    });
  }

  /* ================================================================== *
   * 视图：项目列表与项目编辑
   * ================================================================== */
  function viewProjects() {
    var q = state.ui.projectQuery.trim().toLowerCase();
    var list = state.projects.filter(function (p) { return !q || (p.title + ' ' + p.slug + ' ' + p.category).toLowerCase().indexOf(q) >= 0; });
    return '' +
      '<div class="ed-sec-head">' +
        '<div><h2>项目展示</h2><p>每个项目包含「概览 / 使用介绍 / 技术文档 / 案例展示」四个模块，可混合图片与视频。</p></div>' +
        '<div class="ed-actions">' +
          '<input class="ed-input" id="projectSearch" style="width:200px" placeholder="搜索项目" value="' + esc(state.ui.projectQuery) + '">' +
          '<button type="button" class="ed-btn ed-btn-primary" data-act="new-project">＋ 新建项目</button>' +
        '</div>' +
      '</div>' +
      '<div class="ed-card">' +
        (list.length ? '<div class="ed-rows">' + list.map(function (p) {
          return '<div class="ed-row">' +
            '<img class="ed-thumb" src="' + esc(p.cover || 'assets/img/covers/default.svg') + '" alt="">' +
            '<div class="ed-row-main">' +
              '<div class="ed-row-title">' + esc(p.title) + ' <span class="ed-chip ed-chip-accent">' + esc(p.category || '项目') + '</span>' + (p.featured === false ? '' : ' <span class="ed-chip ed-chip-green">首页精选</span>') + '</div>' +
              '<div class="ed-row-sub"><span>' + esc(p.slug) + '</span><span>' + esc(p.period || p.year || '') + '</span><span>排序 ' + esc(p.order) + '</span>' + (p.tags || []).slice(0, 4).map(function (t) { return '<span class="ed-chip ed-chip-mono">' + esc(t) + '</span>'; }).join('') + '</div>' +
            '</div>' +
            '<div class="ed-row-actions">' +
              '<button type="button" class="ed-btn ed-btn-sm" data-act="edit-project" data-slug="' + esc(p.slug) + '">编辑</button>' +
              '<a class="ed-btn ed-btn-sm" href="project.html?slug=' + encodeURIComponent(p.slug) + '" target="_blank" rel="noopener">查看</a>' +
              '<button type="button" class="ed-btn ed-btn-sm ed-btn-danger" data-act="del-project" data-slug="' + esc(p.slug) + '">删除</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>' : '<div class="ed-list-empty" style="padding:36px">' + (state.projects.length ? '没有匹配的项目。' : '还没有项目，点击「新建项目」添加第一个案例。') + '</div>') +
      '</div>';
  }

  function newProject() {
    state.editing = {
      slug: '', title: '', subtitle: '', category: '微信小程序', year: String(new Date().getFullYear()), period: '',
      role: '', status: '', featured: true, order: state.projects.length + 1, cover: '',
      tags: [], stack: [], metrics: [{ value: '', label: '' }], links: [{ label: 'GitHub 仓库', url: '' }],
      overviewDesc: '', overview: '', usageDesc: '', usage: '', techDesc: '', tech: '', casesDesc: '', cases: []
    };
    state.editingNew = true;
    state.editingDirty = false;
    state.ui.pTab = 'basic';
    state.view = 'project-edit';
    $$('#edNav button').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-view') === 'projects'); });
    render();
  }
  function editProject(slug) {
    fetchStatic('content/projects/' + encodeURIComponent(slug) + '.json').then(function (p) {
      // 补齐字段，避免旧项目缺字段时报错
      var base = {
        slug: slug, title: '', subtitle: '', category: '', year: '', period: '', role: '', status: '', featured: true,
        order: 99, cover: '', tags: [], stack: [], metrics: [], links: [], overviewDesc: '', overview: '',
        usageDesc: '', usage: '', techDesc: '', tech: '', casesDesc: '', cases: []
      };
      state.editing = Object.assign(base, p);
      state.editingNew = false;
      state.editingDirty = false;
      state.ui.pTab = 'basic';
      state.view = 'project-edit';
      $$('#edNav button').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-view') === 'projects'); });
      render();
    }).catch(function (err) { toast('打开失败：' + err.message, 'err'); });
  }

  function viewProjectEdit() {
    var p = state.editing;
    if (!p) return '<div class="ed-card">没有正在编辑的项目</div>';
    var tabs = [['basic', '基本信息'], ['overview', '概览'], ['usage', '使用介绍'], ['tech', '技术文档'], ['cases', '案例展示']];
    var tab = state.ui.pTab || 'basic';
    return '' +
      '<div class="ed-sec-head">' +
        '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="back-projects">← 项目列表</button>' +
          '<h2>' + (state.editingNew ? '新建项目' : '编辑项目 · ' + esc(p.title || p.slug)) + '</h2>' +
        '</div>' +
        '<div class="ed-actions">' +
          '<button type="button" class="ed-btn" data-act="save-view-project">保存并查看</button>' +
          '<button type="button" class="ed-btn ed-btn-primary" data-act="save-project">保存项目</button>' +
        '</div>' +
      '</div>' +
      '<div class="ed-tabs" role="tablist">' + tabs.map(function (t) {
        return '<button type="button" class="' + (tab === t[0] ? 'is-active' : '') + '" data-act="pj-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<div id="pjPane">' + projectPaneHtml(tab) + '</div>';
  }

  function projectPaneHtml(tab) {
    var p = state.editing;
    if (tab === 'basic') {
      return '<div class="ed-card" style="margin-bottom:16px">' +
        '<div class="ed-sec-head"><div><h2>基本信息</h2><p>展示在项目列表、首页精选卡片与详情页顶部。</p></div></div>' +
        '<div class="ed-form-grid">' +
          '<div class="ed-field"><label>项目名称</label><input class="ed-input" data-bind="title" data-btype="text" value="' + esc(p.title) + '"></div>' +
          '<div class="ed-field"><label>链接 slug</label><input class="ed-input is-mono" data-bind="slug" data-btype="slug" value="' + esc(p.slug) + '" placeholder="英文短横线，如 my-project"></div>' +
          '<div class="ed-field span-2"><label>一句话介绍</label><textarea class="ed-textarea" data-bind="subtitle" data-btype="text" style="min-height:64px">' + esc(p.subtitle) + '</textarea></div>' +
          '<div class="ed-field"><label>分类</label><input class="ed-input" data-bind="category" data-btype="text" value="' + esc(p.category) + '" placeholder="微信小程序 / 开源工具 / 个人站点"></div>' +
          '<div class="ed-field"><label>状态</label><input class="ed-input" data-bind="status" data-btype="text" value="' + esc(p.status) + '" placeholder="v6 · 已开源 / 在线运行"></div>' +
          '<div class="ed-field"><label>周期</label><input class="ed-input" data-bind="period" data-btype="text" value="' + esc(p.period) + '" placeholder="2026.04 — 2026.11"></div>' +
          '<div class="ed-field"><label>年份</label><input class="ed-input" data-bind="year" data-btype="text" value="' + esc(p.year) + '" placeholder="2026"></div>' +
          '<div class="ed-field span-2"><label>我的角色</label><input class="ed-input" data-bind="role" data-btype="text" value="' + esc(p.role) + '" placeholder="独立开发 · 产品 / 前端 / 测试"></div>' +
          '<div class="ed-field"><label>排序权重 <span class="ed-muted" style="font-weight:400">（越小越靠前）</span></label><input class="ed-input" type="number" data-bind="order" data-btype="number" value="' + esc(p.order) + '"></div>' +
          '<div class="ed-field" style="justify-content:flex-end"><label class="ed-check"><input type="checkbox" data-bind="featured" data-btype="bool"' + (p.featured !== false ? ' checked' : '') + '> 在首页「精选项目」展示</label></div>' +
          '<div class="ed-field span-2"><label>封面图</label>' + mediaFieldHtml('cover', p.cover, 'image') + '</div>' +
          '<div class="ed-field"><label>标签 <span class="ed-muted" style="font-weight:400">（逗号分隔）</span></label><input class="ed-input" data-bind="tags" data-btype="tags" value="' + esc((p.tags || []).join(', ')) + '"></div>' +
          '<div class="ed-field"><label>技术栈 <span class="ed-muted" style="font-weight:400">（逗号分隔）</span></label><input class="ed-input" data-bind="stack" data-btype="tags" value="' + esc((p.stack || []).join(', ')) + '"></div>' +
        '</div>' +
        '<div class="ed-form-grid" style="margin-top:18px">' +
          '<div class="ed-field"><div class="ed-label">关键指标 <button type="button" class="ed-btn ed-btn-xs" data-act="list-add" data-path="metrics">＋ 添加</button></div>' + listHtml({ key: 'metrics', itemTitle: 'label', itemFields: [{ key: 'value', type: 'text', label: '数值', ph: 'v6 / 138' }, { key: 'label', type: 'text', label: '说明', ph: '完成 6 轮迭代' }] }, p.metrics || [], 'metrics') + '</div>' +
          '<div class="ed-field"><div class="ed-label">外部链接 <button type="button" class="ed-btn ed-btn-xs" data-act="list-add" data-path="links">＋ 添加</button></div>' + listHtml({ key: 'links', itemTitle: 'label', itemFields: [{ key: 'label', type: 'text', label: '名称', ph: 'GitHub 仓库' }, { key: 'url', type: 'text', label: '地址', ph: 'https://…' }] }, p.links || [], 'links') + '</div>' +
        '</div>' +
      '</div>';
    }
    if (tab === 'overview' || tab === 'usage' || tab === 'tech') {
      var info = {
        overview: { title: '概览', desc: '项目是什么、解决什么问题、包含哪些模块与关键数字。', field: 'overview', descField: 'overviewDesc', ph: '## 项目定位\n\n用 Markdown 描述这个项目…' },
        usage: { title: '使用介绍', desc: '面向体验者与开发者的上手步骤、注意事项、常见问题。', field: 'usage', descField: 'usageDesc', ph: '## 快速开始\n\n1. 第一步…\n2. 第二步…' },
        tech: { title: '技术文档', desc: '架构、目录结构、关键实现与取舍。## 标题会自动生成右侧悬浮目录。', field: 'tech', descField: 'techDesc', ph: '## 技术选型\n\n```js\n// 代码块自动高亮\n```' }
      }[tab];
      return '<div class="ed-card" style="margin-bottom:16px">' +
        '<div class="ed-sec-head"><div><h2>' + info.title + '</h2><p>' + info.desc + '</p></div></div>' +
        '<div class="ed-field" style="margin-bottom:16px"><label>模块导语 <span class="ed-muted" style="font-weight:400">（区块标题下方的一句话说明，可留空）</span></label>' +
          '<input class="ed-input" data-bind="' + info.descField + '" data-btype="text" value="' + esc(p[info.descField] || '') + '"></div>' +
        mdEditorHtml(info.field, { placeholder: info.ph }) +
      '</div>';
    }
    if (tab === 'cases') {
      return '<div class="ed-card" style="margin-bottom:16px">' +
        '<div class="ed-sec-head"><div><h2>案例展示</h2><p>每个案例可以放多张图片或视频；带视频的案例会自动占满整行。</p></div>' +
          '<div class="ed-actions"><button type="button" class="ed-btn ed-btn-primary" data-act="pj-add-case">＋ 添加案例</button></div></div>' +
        '<div class="ed-field" style="margin-bottom:16px"><label>模块导语</label><input class="ed-input" data-bind="casesDesc" data-btype="text" value="' + esc(p.casesDesc || '') + '"></div>' +
        '<div id="pjCases">' + casesHtml(p.cases || []) + '</div>' +
      '</div>';
    }
    return '';
  }

  function casesHtml(cases) {
    if (!cases.length) return '<div class="ed-list-empty">还没有案例。点击右上角「添加案例」，为项目添加界面截图、演示视频或规则说明。</div>';
    return cases.map(function (c, i) {
      var media = (c.media || []).map(function (m, j) {
        var isVideo = m.type === 'video';
        var thumb = isVideo
          ? (m.poster ? '<img src="' + esc(m.poster) + '" alt="">' : '<span style="font-size:22px">▶</span>')
          : '<img src="' + esc(m.src) + '" alt="">';
        return '<div class="ed-case-media-item">' +
          '<div class="pv">' + thumb + '</div>' +
          '<div style="display:flex;flex-direction:column;gap:6px;min-width:0">' +
            '<span class="ed-chip ' + (isVideo ? 'ed-chip-blue' : '') + '" style="width:fit-content">' + (isVideo ? '视频' : '图片') + '</span>' +
            '<input class="ed-input is-mono" style="padding:5px 8px;font-size:11.5px" data-bind="cases.' + i + '.media.' + j + '.caption" data-btype="text" value="' + esc(m.caption || '') + '" placeholder="说明文字（可选）">' +
            (isVideo ? '<input class="ed-input is-mono" style="padding:5px 8px;font-size:11.5px" data-bind="cases.' + i + '.media.' + j + '.poster" data-btype="text" value="' + esc(m.poster || '') + '" placeholder="视频封面图路径（可选）">' : '') +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:4px">' +
            '<button type="button" class="ed-btn ed-btn-xs" data-act="pj-media-up" data-i="' + i + '" data-j="' + j + '" title="上移">↑</button>' +
            '<button type="button" class="ed-btn ed-btn-xs" data-act="pj-media-down" data-i="' + i + '" data-j="' + j + '" title="下移">↓</button>' +
            '<button type="button" class="ed-btn ed-btn-xs ed-btn-danger" data-act="pj-media-del" data-i="' + i + '" data-j="' + j + '" title="移除">✕</button>' +
          '</div>' +
        '</div>';
      }).join('');
      return '<div class="ed-case">' +
        '<div class="ed-case-head">' +
          '<span class="ed-chip ed-chip-mono">案例 ' + pad2(i + 1) + '</span>' +
          '<b>案例 ' + (i + 1) + '</b>' +
          '<label class="ed-check" style="font-size:12.5px"><input type="checkbox" data-bind="cases.' + i + '.wide" data-btype="bool"' + (c.wide ? ' checked' : '') + '> 占满整行</label>' +
          '<button type="button" class="ed-btn ed-btn-xs" data-act="pj-case-up" data-i="' + i + '" title="上移">↑</button>' +
          '<button type="button" class="ed-btn ed-btn-xs" data-act="pj-case-down" data-i="' + i + '" title="下移">↓</button>' +
          '<button type="button" class="ed-btn ed-btn-xs ed-btn-danger" data-act="pj-case-del" data-i="' + i + '">删除案例</button>' +
        '</div>' +
        '<div class="ed-form-grid">' +
          '<div class="ed-field"><label>案例标题</label><input class="ed-input" data-bind="cases.' + i + '.title" data-btype="text" value="' + esc(c.title || '') + '" placeholder="例如：界面示意 / 功能演示短片"></div>' +
          '<div class="ed-field"><label>说明 <span class="ed-muted" style="font-weight:400">（支持 Markdown：表格、代码、列表）</span></label><textarea class="ed-textarea" data-bind="cases.' + i + '.desc" data-btype="text" style="min-height:74px">' + esc(c.desc || '') + '</textarea></div>' +
        '</div>' +
        '<div class="ed-case-media">' + (media || '<div class="ed-list-empty" style="padding:10px">这个案例还没有媒体文件（纯文字案例也可以）。</div>') + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="pj-add-media" data-i="' + i + '" data-kind="image">＋ 上传图片</button>' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="pj-add-media" data-i="' + i + '" data-kind="video">▶ 上传视频</button>' +
          '<button type="button" class="ed-btn ed-btn-sm" data-act="pj-pick-media" data-i="' + i + '" data-kind="any">从媒体库选择</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }
  function rerenderCases() {
    var host = $('#pjCases');
    if (host) host.innerHTML = casesHtml(state.editing.cases || []);
  }

  function collectProject() {
    var p = state.editing;
    var data = clone(p);
    data.slug = String(data.slug || '').trim();
    if (!data.slug) {
      data.slug = 'project-' + Date.now().toString(36);
    }
    data.title = String(data.title || '').trim();
    data.order = Number(data.order) || 99;
    data.tags = (data.tags || []).map(String).filter(Boolean);
    data.stack = (data.stack || []).map(String).filter(Boolean);
    data.metrics = (data.metrics || []).filter(function (m) { return m && (m.value || m.label); });
    data.links = (data.links || []).filter(function (l) { return l && (l.label || l.url); });
    data.cases = (data.cases || []).map(function (c) {
      c.media = (c.media || []).filter(function (m) { return m && m.src; });
      return c;
    });
    return { type: 'project', data: data };
  }
  function saveProject(openAfter) {
    var body = collectProject();
    if (!body.data.title) { toast('请先填写项目名称', 'err'); return Promise.resolve(false); }
    return api('save', { method: 'POST', body: body }).then(function (res) {
      state.editing.slug = res.slug;
      state.editingNew = false;
      state.editingDirty = false;
      return Promise.all([refreshProjects(), refreshGit()]).then(function () {
        toast('项目已保存：content/projects/' + res.slug + '.json', 'ok');
        if (openAfter) window.open('project.html?slug=' + encodeURIComponent(res.slug), '_blank', 'noopener');
        if (state.view === 'project-edit') render();
        return true;
      });
    }).catch(function (err) { toast('保存失败：' + err.message, 'err'); return false; });
  }
  function deleteProject(slug) {
    var pr = state.projects.filter(function (p) { return p.slug === slug; })[0];
    confirmDialog({
      title: '删除这个项目？', danger: true, okText: '删除项目',
      html: '将删除 <code>content/projects/' + esc(slug) + '.json</code>' + (pr ? '（' + esc(pr.title) + '）' : '') + '并重建项目索引。'
    }).then(function (ok) {
      if (!ok) return;
      return api('delete', { method: 'POST', body: { type: 'project', slug: slug } }).then(function () {
        return Promise.all([refreshProjects(), refreshGit()]);
      }).then(function () {
        toast('已删除项目 ' + slug, 'ok');
        if (state.view === 'projects') render();
      }).catch(function (err) { toast('删除失败：' + err.message, 'err'); });
    });
  }
  function rerenderProjectPane() {
    var pane = $('#pjPane');
    if (!pane) return;
    pane.innerHTML = projectPaneHtml(state.ui.pTab || 'basic');
    afterRender();
  }

  /* ================================================================== *
   * 表单引擎（资料 / 简历 / 荣誉 / 站点设置）
   * ================================================================== */
  function fieldHtml(f, val, path) {
    var label = f.label || '';
    var hint = f.hint ? '<div class="ed-hint">' + esc(f.hint) + '</div>' : '';
    var ph = f.ph ? ' placeholder="' + esc(f.ph) + '"' : '';
    var cls = 'ed-field' + (f.span === 2 ? ' span-2' : '');
    var v = val == null ? '' : val;
    switch (f.type) {
      case 'textarea':
        return '<div class="' + cls + '"><label>' + esc(label) + '</label><textarea class="ed-textarea' + (f.mono ? ' is-mono' : '') + '" data-bind="' + esc(path) + '" data-btype="text"' + ph + ' style="min-height:' + (f.rows || 3) * 24 + 'px">' + esc(v) + '</textarea>' + hint + '</div>';
      case 'lines':
        return '<div class="' + cls + '"><label>' + esc(label) + '</label><textarea class="ed-textarea" data-bind="' + esc(path) + '" data-btype="lines"' + ph + ' style="min-height:' + Math.max(3, (f.rows || 4)) * 24 + 'px">' + esc((v || []).join('\n')) + '</textarea>' + (hint || '<div class="ed-hint">每行一条。</div>') + '</div>';
      case 'tags':
        return '<div class="' + cls + '"><label>' + esc(label) + '</label><input class="ed-input" data-bind="' + esc(path) + '" data-btype="tags"' + ph + ' value="' + esc((v || []).join(', ')) + '">' + (hint || '<div class="ed-hint">用逗号分隔多个值。</div>') + '</div>';
      case 'number':
        return '<div class="' + cls + '"><label>' + esc(label) + '</label><input class="ed-input" type="number" data-bind="' + esc(path) + '" data-btype="number"' + ph + ' value="' + esc(v) + '">' + hint + '</div>';
      case 'bool':
        return '<div class="' + cls + '" style="justify-content:flex-end"><label class="ed-check"><input type="checkbox" data-bind="' + esc(path) + '" data-btype="bool"' + (v ? ' checked' : '') + '> ' + esc(label) + '</label>' + hint + '</div>';
      case 'select':
        return '<div class="' + cls + '"><label>' + esc(label) + '</label><select class="ed-select" data-bind="' + esc(path) + '" data-btype="text">' + (f.options || []).map(function (o) { return '<option value="' + esc(o) + '"' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + hint + '</div>';
      case 'media':
        return '<div class="' + cls + '"><div class="ed-label">' + esc(label) + '</div>' + mediaFieldHtml(path, v, f.kind || 'image') + hint + '</div>';
      case 'list':
        return '<div class="' + cls + '"><div class="ed-label">' + esc(label) +
          '<span class="ed-label-actions"><button type="button" class="ed-btn ed-btn-xs" data-act="list-add" data-path="' + esc(path) + '">＋ 添加</button></span></div>' +
          (f.hint ? '<div class="ed-hint" style="margin:0 0 4px">' + esc(f.hint) + '</div>' : '') +
          '<div class="' + (f.nested ? 'ed-nested' : '') + '">' + listHtml(f, v || [], path) + '</div></div>';
      default:
        return '<div class="' + cls + '"><label>' + esc(label) + '</label><input class="ed-input' + (f.mono ? ' is-mono' : '') + '" data-bind="' + esc(path) + '" data-btype="text"' + ph + ' value="' + esc(v) + '">' + hint + '</div>';
    }
  }

  /* 列表：f.itemFields 定义每一项的字段 */
  function listHtml(f, arr, path) {
    var items = (arr || []).map(function (item, i) {
      var title = f.itemTitle ? String(getPath(item, f.itemTitle) || '') : '';
      var idx = path ? path + '.' + i : String(i);
      return '<div class="ed-list-item">' +
        '<div class="ed-list-item-head"><b>' + esc(title || ('第 ' + (i + 1) + ' 项')) + '</b><div class="ed-item-actions">' +
          '<button type="button" class="ed-btn ed-btn-xs" data-act="list-up" data-path="' + esc(path) + '" data-idx="' + i + '" title="上移">↑</button>' +
          '<button type="button" class="ed-btn ed-btn-xs" data-act="list-down" data-path="' + esc(path) + '" data-idx="' + i + '" title="下移">↓</button>' +
          '<button type="button" class="ed-btn ed-btn-xs ed-btn-danger" data-act="list-del" data-path="' + esc(path) + '" data-idx="' + i + '" title="删除">✕</button>' +
        '</div></div>' +
        '<div class="ed-form-grid' + ((f.itemFields || []).every(function (x) { return x.type !== 'textarea' && x.type !== 'lines' && x.type !== 'list' && x.type !== 'md'; }) ? ' cols-2' : '') + '">' +
          (f.itemFields || []).map(function (sub) {
            var subVal = getPath(item, sub.key);
            var subPath = idx + '.' + sub.key;
            if (sub.type === 'list') {
              var innerF = Object.assign({}, sub, { nested: true });
              return fieldHtml(innerF, subVal, subPath);
            }
            return fieldHtml(Object.assign({ span: (sub.span || 1) }, sub), subVal, subPath);
          }).join('') +
        '</div>' +
      '</div>';
    }).join('');
    return '<div class="ed-list">' + (items || '<div class="ed-list-empty">暂无条目，点击「添加」新增一项。</div>') + '</div>';
  }

  function formFieldHtml(f, data, pathPrefix) {
    var path = pathPrefix ? pathPrefix + '.' + f.key : f.key;
    var val = getPath(data, path);
    if (f.type === 'list') return fieldHtml(f, val, path);
    var cls = f.span === 2 ? 'ed-field span-2' : 'ed-field';
    var html = fieldHtml(f, val, path);
    return html;
  }
  function formSectionsHtml(sections, data, opts) {
    opts = opts || {};
    return sections.map(function (sec) {
      return '<div class="ed-card" style="margin-bottom:16px">' +
        '<div class="ed-sec-head"><div><h2>' + esc(sec.title) + '</h2>' + (sec.desc ? '<p>' + esc(sec.desc) + '</p>' : '') + '</div></div>' +
        '<div class="ed-form-grid' + (sec.cols ? ' cols-' + sec.cols : '') + '">' +
          sec.fields.map(function (f) { return formFieldHtml(f, data, opts.prefix || ''); }).join('') +
        '</div>' +
      '</div>';
    }).join('');
  }
  function formHeaderHtml(title, desc, saveAct, tabs) {
    return '<div class="ed-sec-head">' +
      '<div><h2>' + esc(title) + '</h2><p>' + esc(desc) + '</p></div>' +
      '<div class="ed-actions">' + (tabs || '') + '<button type="button" class="ed-btn ed-btn-primary" data-act="' + saveAct + '">保存修改</button></div>' +
    '</div>';
  }

  /* ---- 资料与简历 ---- */
  function openProfileView() {
    var tab = state.ui.profileTab;
    state.formData = tab === 'resume' ? clone(state.data.resume) : clone(state.data.profile);
    state.formDirty = false;
  }
  function profileSchema() {
    return [
      {
        title: '基本资料', desc: '显示在导航、页脚与简历名片中。', cols: 2,
        fields: [
          { key: 'name', label: '显示名称', type: 'text' },
          { key: 'handle', label: 'GitHub 用户名', type: 'text', ph: 'duwudu' },
          { key: 'role', label: '一句话身份', type: 'text', span: 2, ph: '独立开发者 · 微信小程序 / Web' },
          { key: 'status', label: '当前状态', type: 'text', ph: '开放合作 · Open to work' },
          { key: 'location', label: '所在城市', type: 'text' },
          { key: 'email', label: '邮箱', type: 'text' },
          { key: 'github', label: 'GitHub 链接', type: 'text' },
          { key: 'avatar', label: '头像', type: 'media', kind: 'image', span: 2, hint: '建议使用正方形或 4:5 的图片；也可以替换 assets/img/avatar.svg。' }
        ]
      },
      {
        title: '首页 Hero', desc: '网站首屏的标题、导语、状态卡片与滚动关键词。', cols: 2,
        fields: [
          { key: 'heroLines', label: '三行大标题', type: 'lines', span: 2, hint: '每行一句，共 3 行；第 2 行会以强调色衬线斜体展示。' },
          { key: 'heroLead', label: '导语', type: 'textarea', span: 2, hint: '支持简单 HTML，例如 <strong>名字</strong>。' },
          { key: 'workingOn.title', label: '浮动卡片标题', type: 'text' },
          { key: 'workingOn.note', label: '浮动卡片小字', type: 'text' },
          { key: 'marquee', label: '滚动关键词', type: 'tags', span: 2, hint: '用逗号分隔，在首屏下方循环滚动。' },
          { key: 'stats', label: '数据统计', type: 'list', span: 2, itemTitle: 'label', hint: '首屏的三项数字，显示在标题下方。',
            itemFields: [{ key: 'num', type: 'text', label: '数字', ph: '3' }, { key: 'suffix', type: 'text', label: '后缀', ph: '+' }, { key: 'label', type: 'text', label: '说明', ph: '开源代码仓库', span: 2 }] }
        ]
      },
      {
        title: '关于我', desc: '首页「关于我」区块与仓库页的简介。', cols: 2,
        fields: [
          { key: 'aboutLead', label: '关于我 · 大字标题', type: 'textarea', span: 2, hint: '支持 <em>强调</em> 标签。' },
          { key: 'aboutBody', label: '关于我 · 正文段落', type: 'lines', span: 2, hint: '每行一段。' },
          { key: 'introShort', label: '仓库页简介', type: 'textarea', span: 2 },
          { key: 'facts', label: '事实卡片', type: 'list', span: 2, itemTitle: 'label',
            itemFields: [{ key: 'label', type: 'text', label: '小标题', ph: '所在城市' }, { key: 'value', type: 'text', label: '内容', ph: '北京 · 中国' }] }
        ]
      },
      {
        title: '技能', desc: '首页技能标签与简历中的熟练度条。', cols: 2,
        fields: [
          { key: 'skills', label: '技能分组', type: 'list', span: 2, itemTitle: 'group', hint: '每个分组包含若干技能项，level 为 0–100 的熟练度。',
            itemFields: [
              { key: 'group', type: 'text', label: '分组名称', ph: '前端 & 小程序', span: 2 },
              { key: 'items', type: 'list', label: '技能项', itemTitle: 'name',
                itemFields: [{ key: 'name', type: 'text', label: '技能', ph: '微信小程序原生开发' }, { key: 'level', type: 'number', label: '熟练度', ph: '90' }] }
            ] }
        ]
      }
    ];
  }
  function resumeSchema() {
    return [
      {
        title: '简历说明与简介', desc: '显示在简历页顶部与「个人简介」板块。', cols: 2,
        fields: [
          { key: 'note', label: '页面说明', type: 'textarea', span: 2 },
          { key: 'summary', label: '个人简介', type: 'textarea', span: 2, rows: 5 }
        ]
      },
      {
        title: '工作 / 项目经历', desc: '按时间倒序排列，每条包含时间、标题、组织、概述与要点。', cols: 2,
        fields: [
          { key: 'experiences', label: '经历条目', type: 'list', span: 2, itemTitle: 'title',
            itemFields: [
              { key: 'period', type: 'text', label: '时间', ph: '2026.04 — 至今' },
              { key: 'title', type: 'text', label: '标题', ph: '独立开发者 ·「解馋罐头」' },
              { key: 'org', type: 'text', label: '组织 / 项目', ph: '个人项目 · 微信小程序' },
              { key: 'location', type: 'text', label: '地点', ph: '远程 / 北京' },
              { key: 'summary', type: 'textarea', label: '概述', ph: '一两句话说明这段经历' },
              { key: 'points', type: 'lines', label: '要点', ph: '每行一条要点' }
            ] }
        ]
      },
      {
        title: '教育背景', cols: 2,
        fields: [
          { key: 'education', label: '教育条目', type: 'list', span: 2, itemTitle: 'title',
            itemFields: [
              { key: 'period', type: 'text', label: '时间', ph: '本科在读 / 2023 — 2027' },
              { key: 'title', type: 'text', label: '学校', ph: '中国地质大学（北京）' },
              { key: 'org', type: 'text', label: '学历 / 专业', ph: '本科 · 专业' },
              { key: 'location', type: 'text', label: '城市', ph: '北京' },
              { key: 'summary', type: 'textarea', label: '概述' },
              { key: 'points', type: 'lines', label: '要点', ph: '每行一条' }
            ] }
        ]
      },
      {
        title: '语言能力', cols: 2,
        fields: [
          { key: 'languages', label: '语言', type: 'list', span: 2, itemTitle: 'name',
            itemFields: [{ key: 'name', type: 'text', label: '语言', ph: '中文' }, { key: 'level', type: 'text', label: '程度', ph: '母语' }] }
        ]
      }
    ];
  }
  function viewProfile() {
    if (!state.formData) openProfileView();
    var isResume = state.ui.profileTab === 'resume';
    var tabs = '<button type="button" class="ed-btn" data-act="form-tab" data-tab="profile">个人资料</button>' +
      '<button type="button" class="ed-btn" data-act="form-tab" data-tab="resume">简历内容</button>';
    // 切换按钮用 ed-tabs 风格更清晰
    var tabBar = '<div class="ed-tabs" style="margin-bottom:18px">' +
      '<button type="button" class="' + (!isResume ? 'is-active' : '') + '" data-act="form-tab" data-tab="profile">个人资料（首页 / 关于我 / 技能）</button>' +
      '<button type="button" class="' + (isResume ? 'is-active' : '') + '" data-act="form-tab" data-tab="resume">简历内容（简介 / 经历 / 教育 / 语言）</button>' +
    '</div>';
    var body = isResume ? formSectionsHtml(resumeSchema(), state.formData) : formSectionsHtml(profileSchema(), state.formData);
    return tabBar +
      '<div class="ed-sec-head">' +
        '<div><h2>' + (isResume ? '简历内容 · resume.json' : '个人资料 · profile.json') + '</h2><p>' + (isResume ? '修改简历页的文字与时间线；荣誉部分来自「荣誉」页面。' : '修改后会同步到首页 Hero、关于我、技能与全站页脚。') + '</p></div>' +
        '<div class="ed-actions"><button type="button" class="ed-btn ed-btn-primary" data-act="' + (isResume ? 'save-resume' : 'save-profile') + '">保存修改</button></div>' +
      '</div>' + body;
  }
  function saveForm(kind) {
    var data = state.formData;
    return api('save', { method: 'POST', body: { type: kind, data: data } }).then(function (res) {
      if (kind === 'profile') state.data.profile = data; else if (kind === 'resume') state.data.resume = data;
      state.formDirty = false;
      return refreshGit().then(function () {
        toast(res.message || '已保存', 'ok');
        if (state.view === 'profile') render();
      });
    }).catch(function (err) { toast('保存失败：' + err.message, 'err'); });
  }

  /* ---- 荣誉 ---- */
  var AWARDS_SCHEMA = [{
    title: '荣誉与里程碑', desc: '按日期倒序展示在「荣誉」页面；可上传证书图片。', cols: 2,
    fields: [{
      key: 'list', label: '荣誉列表', type: 'list', span: 2, itemTitle: 'title', hint: '日期建议写成 YYYY-MM-DD 或 YYYY-MM，用于按年度分组。',
      itemFields: [
        { key: 'title', type: 'text', label: '名称', ph: '「解馋罐头」完成 v6 迭代并开源' },
        { key: 'issuer', type: 'text', label: '颁发方 / 来源', ph: '个人项目 · GitHub' },
        { key: 'date', type: 'text', label: '日期', ph: '2026-11-14' },
        { key: 'type', type: 'text', label: '类型', ph: '奖项 / 奖学金 / 证书 / 里程碑' },
        { key: 'level', type: 'text', label: '级别', ph: '国家级 / 省级 / 校级 / 项目' },
        { key: 'desc', type: 'textarea', label: '说明', ph: '做了什么事、取得了什么结果' },
        { key: 'tags', type: 'tags', label: '标签', ph: '开源, 微信小程序' },
        { key: 'image', type: 'media', label: '证书 / 图片', kind: 'image', span: 2, hint: '可选。上传证书扫描件或奖状照片。' }
      ]
    }]
  }];
  function viewAwards() {
    if (!state.formData || !state.formData.list) state.formData = { list: clone(state.data.awards || []) };
    return '<div class="ed-sec-head">' +
        '<div><h2>荣誉与里程碑 · awards.json</h2><p>竞赛奖项、奖学金、证书，以及项目的重要节点。当前共 ' + (state.formData.list || []).length + ' 项。</p></div>' +
        '<div class="ed-actions"><button type="button" class="ed-btn ed-btn-primary" data-act="save-awards">保存修改</button></div>' +
      '</div>' +
      formSectionsHtml(AWARDS_SCHEMA, state.formData);
  }
  function saveAwards() {
    var list = (state.formData && state.formData.list) || [];
    api('save', { method: 'POST', body: { type: 'awards', data: list } }).then(function (res) {
      state.data.awards = clone(list);
      state.formDirty = false;
      return refreshGit().then(function () {
        toast('荣誉已保存', 'ok');
        if (state.view === 'awards') render();
      });
    }).catch(function (err) { toast('保存失败：' + err.message, 'err'); });
  }

  /* ---- 站点设置 ---- */
  var SITE_SCHEMA = [{
    title: '站点信息', desc: '影响全站标题、页脚、GitHub 仓库读取与展示顺序。', cols: 2,
    fields: [
      { key: 'title', label: '站点标题', type: 'text', span: 2 },
      { key: 'name', label: '站点主名称', type: 'text' },
      { key: 'logoText', label: 'Logo 字母', type: 'text', ph: 'AH' },
      { key: 'slogan', label: '页脚标语', type: 'textarea', span: 2 },
      { key: 'description', label: '站点描述（SEO）', type: 'textarea', span: 2 },
      { key: 'githubUser', label: 'GitHub 用户名', type: 'text', hint: '仓库页会读取该用户的公开仓库，实时的。' },
      { key: 'email', label: '联系邮箱', type: 'text' },
      { key: 'location', label: '所在地', type: 'text' },
      { key: 'footerNote', label: '页脚版权说明', type: 'text' },
      { key: 'repoOrder', label: '仓库展示顺序', type: 'tags', span: 2, hint: '用逗号分隔仓库名，靠前的优先展示；未列出的按更新时间排列。' }
    ]
  }];
  function viewSite() {
    if (!state.formData || !('githubUser' in state.formData)) state.formData = clone(state.data.site);
    return '<div class="ed-sec-head">' +
        '<div><h2>站点设置 · site.json</h2><p>站点名、页脚、GitHub 用户名等全局配置。</p></div>' +
        '<div class="ed-actions"><button type="button" class="ed-btn ed-btn-primary" data-act="save-site">保存修改</button></div>' +
      '</div>' +
      formSectionsHtml(SITE_SCHEMA, state.formData);
  }
  function saveSite() {
    api('save', { method: 'POST', body: { type: 'site', data: state.formData } }).then(function (res) {
      state.data.site = clone(state.formData);
      state.formDirty = false;
      return refreshGit().then(function () {
        toast('站点设置已保存', 'ok');
        if (state.view === 'site') render();
      });
    }).catch(function (err) { toast('保存失败：' + err.message, 'err'); });
  }

  /* ================================================================== *
   * 视图：媒体库
   * ================================================================== */
  function viewMedia() {
    var filter = state.ui.mediaFilter;
    var list = state.media.filter(function (f) { return filter === 'all' || f.type === filter; });
    var counts = { all: state.media.length, image: 0, video: 0, audio: 0 };
    state.media.forEach(function (f) { if (counts[f.type] != null) counts[f.type]++; });
    return '' +
      '<div class="ed-sec-head">' +
        '<div><h2>媒体库</h2><p>上传的图片、视频与音频都保存在 <code>assets/media/YYYY-MM/</code>，可直接在文章与项目案例中引用与播放。</p></div>' +
        '<div class="ed-actions">' + ['all', 'image', 'video', 'audio'].map(function (k) {
          return '<button type="button" class="ed-btn ed-btn-sm' + (filter === k ? ' ed-btn-ink' : '') + '" data-act="media-filter" data-filter="' + k + '">' + ({ all: '全部', image: '图片', video: '视频', audio: '音频' })[k] + ' ' + (counts[k] || 0) + '</button>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="ed-upload-zone" id="mediaDrop" data-act="media-upload-any">' +
        '<b>点击选择文件，或把图片 / 视频拖到这里上传</b>' +
        '<span>支持 png · jpg · webp · gif · svg · mp4 · webm · mov · mp3 · wav · ogg，单个文件不超过 200MB</span>' +
      '</div>' +
      (list.length ? '<div class="ed-media-grid">' + list.map(function (f) {
        var thumb = f.type === 'image' ? '<img src="' + esc(f.path) + '" alt="" loading="lazy">'
          : f.type === 'video' ? '<video src="' + esc(f.path) + '" muted preload="metadata"></video>'
          : '<span style="font-size:32px">♪</span>';
        return '<div class="ed-media-card">' +
          '<div class="ed-media-thumb"><span class="ed-media-kind">' + ({ image: 'IMAGE', video: 'VIDEO', audio: 'AUDIO' }[f.type] || 'FILE') + '</span>' + thumb + '</div>' +
          '<div class="ed-media-info">' +
            '<div class="ed-media-name" title="' + esc(f.path) + '">' + esc(f.name) + '</div>' +
            '<div class="ed-media-meta"><span>' + fmtSize(f.size) + '</span><span>' + esc(fmtTime(f.mtime).slice(5)) + '</span></div>' +
            '<div class="ed-media-actions">' +
              '<button type="button" class="ed-btn ed-btn-xs" data-act="media-copy-md" data-path="' + esc(f.path) + '" data-kind="' + esc(f.type) + '" data-name="' + esc(f.name) + '">复制 Markdown</button>' +
              '<button type="button" class="ed-btn ed-btn-xs" data-act="media-copy-path" data-path="' + esc(f.path) + '">复制路径</button>' +
              '<button type="button" class="ed-btn ed-btn-xs ed-btn-danger" data-act="media-del" data-path="' + esc(f.path) + '">删除</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>' : '<div class="ed-list-empty" style="padding:36px">' + (state.media.length ? '该类型下还没有文件。' : '媒体库还是空的，先上传一张图片或一段视频吧。') + '</div>');
  }
  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || '已复制到剪贴板', 'ok'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    ta.remove();
  }

  /* ================================================================== *
   * 视图：发布
   * ================================================================== */
  function viewPublish() {
    var c = state.git.changes || [];
    function codeClass(code) {
      if (code.indexOf('?') >= 0 || code.indexOf('A') >= 0) return 'is-new';
      if (code.indexOf('D') >= 0) return 'is-del';
      return 'is-mod';
    }
    return '' +
      '<div class="ed-sec-head">' +
        '<div><h2>发布到 GitHub Pages</h2><p>把工作区的改动提交并推送到远端仓库。推送成功后 GitHub Pages 通常会在 1 分钟内自动部署。</p></div>' +
        '<div class="ed-actions"><button type="button" class="ed-btn" data-act="refresh-state">刷新状态</button></div>' +
      '</div>' +
      '<div class="ed-publish-grid">' +
        '<div class="ed-card">' +
          '<div class="ed-sec-head"><div><h2>待推送的改动</h2><p>' + esc(state.git.branch || '—') + (state.git.lastCommit ? ' · 最近提交 ' + esc(state.git.lastCommit.hash) + ' ' + esc(state.git.lastCommit.message) : '') + '</p></div></div>' +
          (c.length ? c.map(function (ch) {
            return '<div class="ed-change"><span class="code ' + codeClass(ch.code) + '">' + esc(ch.code) + '</span><span class="file">' + esc(ch.file) + '</span></div>';
          }).join('') : '<div class="ed-list-empty" style="padding:26px">工作区干净，没有需要推送的改动。<br>先去写一篇文章或改改资料吧。</div>') +
        '</div>' +
        '<div class="ed-card">' +
          '<div class="ed-sec-head"><div><h2>提交并推送</h2><p>将执行：<code>git add -A</code> → <code>git commit</code> → <code>git push</code></p></div></div>' +
          '<div class="ed-field"><label>提交信息</label><input class="ed-input" id="publishMsg" value="' + esc(document.getElementById('publishMsg') && document.getElementById('publishMsg').value || 'content: 更新文章与站点内容') + '" placeholder="content: 更新文章与站点内容"></div>' +
          '<div class="ed-hint">推送失败时会显示完整的 Git 输出；Windows 证书吊销检查失败（schannel）会自动带上 <code>GIT_SSL_NO_VERIFY=true</code> 重试一次。</div>' +
          '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
            '<button type="button" class="ed-btn ed-btn-primary" data-act="publish" id="publishBtn"' + (c.length ? '' : ' disabled') + '>⇪ 提交并推送' + (c.length ? '（' + c.length + ' 项改动）' : '') + '</button>' +
            '<a class="ed-btn" href="https://github.com/' + esc(state.data.site.githubUser || 'duwudu') + '/duwudu.github.io/actions" target="_blank" rel="noopener">查看 GitHub 仓库 ↗</a>' +
          '</div>' +
          '<div class="ed-log' + (state.ui.lastLog ? ' is-show' : '') + '" id="publishLog"><pre>' + esc(state.ui.lastLog || '') + '</pre></div>' +
        '</div>' +
      '</div>' +
      '<div class="ed-card" style="margin-top:16px">' +
        '<div class="ed-sec-head"><div><h2>最近提交</h2></div></div>' +
        '<div class="ed-commits" id="pubCommits"><span class="ed-hint">加载中…</span></div>' +
      '</div>';
  }
  function loadPublishExtras() {
    if (state.view !== 'publish') return;
    var host = $('#pubCommits');
    if (!host) return;
    api('git-log').then(function (res) {
      var commits = res.commits || [];
      host.innerHTML = commits.length ? commits.map(function (c) {
        return '<div class="ed-commit"><code>' + esc(c.hash) + '</code><span>' + esc(c.message) + '</span><time>' + esc(c.date) + '</time></div>';
      }).join('') : '<div class="ed-hint">还没有提交记录。</div>';
    }).catch(function () { host.textContent = '无法读取提交记录'; });
  }
  function doPublish() {
    var msgEl = $('#publishMsg');
    var msg = (msgEl ? msgEl.value : '').trim() || 'content: 更新文章与站点内容';
    var btn = $('#publishBtn');
    var logBox = $('#publishLog');
    if (btn) { btn.disabled = true; btn.textContent = '正在提交并推送…'; }
    if (logBox) { logBox.classList.add('is-show'); $('pre', logBox).textContent = '执行中，请稍候…'; }
    api('publish', { method: 'POST', body: { message: msg } }).then(function (res) {
      state.ui.lastLog = (res.log || []).join('\n');
      toast(res.committed ? (res.pushed ? '推送成功 ✓' : '已提交') : '没有需要提交的改动', 'ok');
      return Promise.all([refreshGit()]).then(function () { if (state.view === 'publish') render(); loadPublishExtras(); });
    }).catch(function (err) {
      var log = (err.data && err.data.log) ? err.data.log.join('\n') : err.message;
      state.ui.lastLog = log;
      if (logBox) { logBox.classList.add('is-show'); $('pre', logBox).textContent = log; }
      if (btn) { btn.disabled = false; btn.textContent = '⇪ 重新提交并推送'; }
      toast('发布失败：' + err.message, 'err');
      refreshGit().catch(function () {});
    });
  }

  /* ================================================================== *
   * 事件委托：输入
   * ================================================================== */
  function parseFieldValue(el) {
    var bt = el.getAttribute('data-btype') || 'text';
    switch (bt) {
      case 'bool': return !!el.checked;
      case 'number': return el.value === '' ? '' : Number(el.value);
      case 'tags': return el.value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
      case 'lines': return el.value.split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s !== ''; });
      case 'slug': return el.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      default: return el.value;
    }
  }
  function markDirty() {
    if (state.view === 'post-edit' || state.view === 'project-edit') state.editingDirty = true;
    else if (state.view === 'profile' || state.view === 'awards' || state.view === 'site') state.formDirty = true;
  }
  function onInput(e) {
    var el = e.target;
    if (el.id === 'postSearch') { state.ui.postQuery = el.value; clearTimeout(el._t); el._t = setTimeout(function () { var v = el.value; render(); var s = $('#postSearch'); if (s) { s.focus(); s.setSelectionRange(v.length, v.length); } }, 160); return; }
    if (el.id === 'projectSearch') { state.ui.projectQuery = el.value; clearTimeout(el._t); el._t = setTimeout(function () { var v = el.value; render(); var s = $('#projectSearch'); if (s) { s.focus(); s.setSelectionRange(v.length, v.length); } }, 160); return; }
    if (!el.hasAttribute || !el.hasAttribute('data-bind')) return;
    var target = bindTarget();
    if (!target) return;
    var path = el.getAttribute('data-bind');
    var bt = el.getAttribute('data-btype') || 'text';
    var val = parseFieldValue(el);
    if (bt === 'slug') { var pos = el.selectionStart; el.value = val; try { el.setSelectionRange(pos, pos); } catch (_) { /* ignore */ } }
    setPath(target, path, val);
    markDirty();
    if (bt === 'media') updateMediaPreview(path);
    if (bt === 'md') schedulePreview(el);
  }
  function onChange(e) {
    var el = e.target;
    if (el.id === 'edFileInput') {
      var files = Array.prototype.slice.call(el.files || []);
      el.value = '';
      if (filePickCallback) { var cb = filePickCallback; filePickCallback = null; cb(files); }
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-bind') && el.getAttribute('data-btype') === 'bool') onInput(e);
  }

  /* ================================================================== *
   * 事件委托：点击
   * ================================================================== */
  function onBodyClick(e) {
    var mdBtn = e.target.closest('[data-md]');
    if (mdBtn) { handleMdAction(mdBtn); return; }
    var actEl = e.target.closest('[data-act]');
    if (!actEl) return;
    var act = actEl.getAttribute('data-act');
    var d = actEl.dataset;

    switch (act) {
      case 'go': go(d.view); break;
      case 'new-post': newPost(); break;
      case 'edit-post': editPost(d.slug); break;
      case 'view-post': window.open('post.html?slug=' + encodeURIComponent(d.slug), '_blank', 'noopener'); break;
      case 'del-post': deletePost(d.slug); break;
      case 'back-posts': go('posts'); break;
      case 'save-post': savePost(false); break;
      case 'save-view-post': savePost(true); break;

      case 'new-project': newProject(); break;
      case 'edit-project': editProject(d.slug); break;
      case 'del-project': deleteProject(d.slug); break;
      case 'back-projects': go('projects'); break;
      case 'save-project': saveProject(false); break;
      case 'save-view-project': saveProject(true); break;
      case 'pj-tab': state.ui.pTab = d.tab; $$('.ed-tabs button[data-act="pj-tab"]').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-tab') === d.tab); }); rerenderProjectPane(); break;
      case 'pj-add-case': state.editing.cases = state.editing.cases || []; state.editing.cases.push({ title: '', desc: '', wide: false, media: [] }); state.editingDirty = true; rerenderCases(); break;
      case 'pj-case-del': state.editing.cases.splice(Number(d.i), 1); state.editingDirty = true; rerenderCases(); break;
      case 'pj-case-up': moveItem(state.editing.cases, Number(d.i), -1); rerenderCases(); break;
      case 'pj-case-down': moveItem(state.editing.cases, Number(d.i), 1); rerenderCases(); break;
      case 'pj-add-media': {
        var kind = d.kind;
        pickFile(kind === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/svg+xml', function (files) {
          uploadMultiple(files, function (results) {
            if (!results.length) return;
            var cs = state.editing.cases[Number(d.i)];
            cs.media = cs.media || [];
            results.forEach(function (r) {
              cs.media.push({ type: r.type === 'video' ? 'video' : 'image', src: r.path, caption: '', poster: '' });
            });
            state.editingDirty = true;
            rerenderCases();
            toast('已添加到案例 ' + (Number(d.i) + 1), 'ok');
          });
        });
        break;
      }
      case 'pj-pick-media': {
        var i = Number(d.i);
        openMediaPicker({ type: d.kind || 'any', multiple: true, title: '为案例 ' + (i + 1) + ' 选择媒体' }).then(function (paths) {
          if (!paths || !paths.length) return;
          var cs = state.editing.cases[i];
          cs.media = cs.media || [];
          paths.forEach(function (p) {
            var f = state.media.filter(function (m) { return m.path === p; })[0];
            cs.media.push({ type: f && f.type === 'video' ? 'video' : 'image', src: p, caption: '', poster: '' });
          });
          state.editingDirty = true;
          rerenderCases();
        });
        break;
      }
      case 'pj-media-del': { var ci = Number(d.i); state.editing.cases[ci].media.splice(Number(d.j), 1); state.editingDirty = true; rerenderCases(); break; }
      case 'pj-media-up': moveItem(state.editing.cases[Number(d.i)].media, Number(d.j), -1); rerenderCases(); break;
      case 'pj-media-down': moveItem(state.editing.cases[Number(d.i)].media, Number(d.j), 1); rerenderCases(); break;

      case 'form-tab': {
        if (state.formDirty) {
          confirmDialog({ title: '切换面板？', message: '当前表单有未保存的修改，切换后会丢失。', okText: '放弃并切换', danger: true }).then(function (ok) { if (!ok) return; state.ui.profileTab = d.tab; state.formDirty = false; openProfileView(); render(); });
        } else { state.ui.profileTab = d.tab; openProfileView(); render(); }
        break;
      }
      case 'save-profile': saveForm('profile'); break;
      case 'save-resume': saveForm('resume'); break;
      case 'save-awards': saveAwards(); break;
      case 'save-site': saveSite(); break;

      case 'list-add': {
        var path = d.path;
        var list = getPath(bindTarget(), path);
        if (!Array.isArray(list)) { list = []; setPath(bindTarget(), path, list); }
        var schemaF = findListSchema(path);
        var obj = {};
        (schemaF ? schemaF.itemFields || [] : []).forEach(function (sub) {
          if (sub.type === 'list') obj[sub.key] = [];
          else if (sub.type === 'number') obj[sub.key] = '';
          else if (sub.type === 'tags') obj[sub.key] = [];
          else if (sub.type === 'lines') obj[sub.key] = [];
          else if (sub.type === 'bool') obj[sub.key] = false;
          else obj[sub.key] = '';
        });
        list.push(obj);
        markDirty();
        refreshFormView();
        break;
      }
      case 'list-del': { var l1 = getPath(bindTarget(), d.path); l1.splice(Number(d.idx), 1); markDirty(); refreshFormView(); break; }
      case 'list-up': { var l2 = getPath(bindTarget(), d.path); var idx2 = Number(d.idx); if (idx2 > 0) { var t2 = l2[idx2 - 1]; l2[idx2 - 1] = l2[idx2]; l2[idx2] = t2; markDirty(); refreshFormView(); } break; }
      case 'list-down': { var l3 = getPath(bindTarget(), d.path); var idx3 = Number(d.idx); if (idx3 < l3.length - 1) { var t3 = l3[idx3 + 1]; l3[idx3 + 1] = l3[idx3]; l3[idx3] = t3; markDirty(); refreshFormView(); } break; }

      case 'media-pick': openMediaPicker({ type: d.kind || 'image' }).then(function (paths) { if (!paths || !paths.length) return; setMediaField(d.path, paths[0]); }); break;
      case 'media-upload': pickFile(d.kind === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', function (files) {
        uploadMultiple(files, function (results) { if (results.length) setMediaField(d.path, results[0].path); });
      }); break;
      case 'media-clear': setMediaField(d.path, ''); break;

      case 'media-filter': state.ui.mediaFilter = d.filter; render(); break;
      case 'media-upload-any': pickFile(null, function (files) {
        uploadMultiple(files, function (results) { if (results.length) { toast('已上传 ' + results.length + ' 个文件', 'ok'); render(); } });
      }); break;
      case 'media-copy-md': {
        var kind2 = d.kind === 'video' ? ' "' + String(d.path).replace(/\.[^.]+$/, '-poster.jpg') + '"' : '';
        copyText('![' + String(d.name || 'media').replace(/\.[^.]+$/, '') + '](' + d.path + kind2 + ')', '已复制 Markdown');
        break;
      }
      case 'media-copy-path': copyText(d.path, '已复制路径'); break;
      case 'media-del': {
        var pth = d.path;
        confirmDialog({ title: '删除媒体文件？', danger: true, okText: '删除文件', html: '将删除 <code>' + esc(pth) + '</code>。如果有文章仍引用该文件，图片或视频会无法显示。' }).then(function (ok) {
          if (!ok) return;
          api('media/delete', { method: 'POST', body: { path: pth } }).then(function () {
            return Promise.all([refreshMedia(), refreshGit()]);
          }).then(function () { toast('已删除文件', 'ok'); if (state.view === 'media') render(); }).catch(function (err) { toast('删除失败：' + err.message, 'err'); });
        });
        break;
      }

      case 'refresh-state': refreshGit().then(function () { toast('状态已刷新', 'ok'); if (state.view === 'publish') render(); loadPublishExtras(); }); break;
      case 'publish': doPublish(); break;
    }
  }

  /* 当前表单对应的 schema：找到 data-path 最长的字段（最具体的那一个） */
  function findListSchema(path) {
    var schemas = [];
    if (state.view === 'profile') schemas = state.ui.profileTab === 'resume' ? resumeSchema() : profileSchema();
    else if (state.view === 'awards') schemas = AWARDS_SCHEMA;
    else if (state.view === 'site') schemas = SITE_SCHEMA;
    else if (state.view === 'project-edit') {
      var map = {
        metrics: [{ key: 'value', type: 'text' }, { key: 'label', type: 'text' }],
        links: [{ key: 'label', type: 'text' }, { key: 'url', type: 'text' }]
      };
      return { itemFields: map[path] || [] };
    }
    var found = null;
    (function walk(fields, prefix) {
      (fields || []).forEach(function (f) {
        var fp = prefix ? prefix + '.' + f.key : f.key;
        if (f.type === 'list') {
          // 去掉末尾的数字索引比较
          var norm = path.replace(/\.\d+/g, '');
          if (fp === norm || fp === path.replace(/\.\d+(?=\.[a-zA-Z]+$)/g, '') || path.indexOf(fp + '.') === 0) {
            // 选择最贴近（最长）的匹配；如果路径在列表项内部，再向下找
            if (path === fp) found = f;
            else if (path.indexOf(fp + '.') === 0) {
              var rest = path.slice(fp.length + 1).replace(/^\d+\./, '');
              if (rest) {
                (f.itemFields || []).forEach(function (sub) {
                  if (sub.type === 'list' && (rest === sub.key || rest.indexOf(sub.key + '.') === 0)) {
                    if (rest === sub.key) found = sub;
                    else { /* 更深层暂不处理 */ }
                  }
                });
              }
            }
          }
        }
      });
    })(schemas, '');
    if (found) return found;
    // 回退：返回任意 list 字段（处理嵌套 list 的 add）
    var guess = null;
    (function walk2(fields, prefix) {
      (fields || []).forEach(function (f) {
        var fp = prefix ? prefix + '.' + f.key : f.key;
        if (f.type === 'list') {
          var norm = path.replace(/\.\d+/g, '');
          if (norm.endsWith(fp) || norm.indexOf(fp + '.') >= 0) guess = f;
          if (f.itemFields) walk2(f.itemFields, fp + '.0');
        }
      });
    })(schemas, '');
    return guess;
  }

  function refreshFormView() {
    if (state.view === 'profile') {
      render();
    } else if (state.view === 'awards' || state.view === 'site') {
      render();
    } else if (state.view === 'project-edit') {
      var hostM = $('#pjPane');
      // 项目编辑页的 metrics / links 列表在基本信息 tab 内：重绘整个 pane 或仅重绘对应列表容器
      if (state.ui.pTab === 'basic') rerenderProjectPane();
    }
  }

  function setMediaField(path, value) {
    var target = bindTarget();
    if (!target) return;
    setPath(target, path, value);
    var input = $('[data-bind="' + path + '"][data-btype="media"]');
    if (input) input.value = value;
    updateMediaPreview(path);
    markDirty();
  }

  function moveItem(arr, idx, dir) {
    var to = idx + dir;
    if (!arr || to < 0 || to >= arr.length) return;
    var t = arr[idx]; arr[idx] = arr[to]; arr[to] = t;
    state.editingDirty = true;
  }

  /* ================================================================== *
   * 键盘快捷键 / 拖拽上传 / 粘贴上传
   * ================================================================== */
  function onKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (state.view === 'post-edit') { e.preventDefault(); savePost(false); }
      else if (state.view === 'project-edit') { e.preventDefault(); saveProject(false); }
      else if (state.view === 'profile') { e.preventDefault(); saveForm(state.ui.profileTab === 'resume' ? 'resume' : 'profile'); }
      else if (state.view === 'awards') { e.preventDefault(); saveAwards(); }
      else if (state.view === 'site') { e.preventDefault(); saveSite(); }
    }
    if (e.key === 'Escape') {
      var modal = $('#edModal');
      if (modal && !modal.hidden) closeModal();
    }
  }

  function bindDragDrop() {
    var body = $('#edBody');
    var modal = $('#edModal');
    // 编辑器内文本域拖拽上传
    ['dragenter', 'dragover'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var ta = e.target.closest && e.target.closest('textarea[data-btype="md"]');
        if (ta) { e.preventDefault(); ta.classList.add('is-drop'); }
        var zone = e.target.closest && e.target.closest('#mediaDrop');
        if (zone) { e.preventDefault(); zone.classList.add('is-drag'); }
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var ta = e.target.closest && e.target.closest('textarea[data-btype="md"]');
        if (ta) ta.classList.remove('is-drop');
        var zone = e.target.closest && e.target.closest('#mediaDrop');
        if (zone) zone.classList.remove('is-drag');
      });
    });
    document.addEventListener('drop', function (e) {
      var ta = e.target.closest && e.target.closest('textarea[data-btype="md"]');
      var zone = e.target.closest && e.target.closest('#mediaDrop');
      if (!ta && !zone) return;
      e.preventDefault();
      var files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      if (ta) {
        uploadMultiple(files, function (results) {
          if (!results.length) return;
          insertBlock(ta, results.map(function (r) { return '![' + String(r.name || '媒体').replace(/\.[^.]+$/, '') + '](' + r.path + ')'; }).join('\n'));
          toast('已上传并插入 ' + results.length + ' 个文件', 'ok');
        });
      } else {
        uploadMultiple(files, function (results) { if (results.length) { toast('已上传 ' + results.length + ' 个文件', 'ok'); render(); } });
      }
    });
    // 粘贴图片 / 视频
    document.addEventListener('paste', function (e) {
      var ta = e.target.closest && e.target.closest('textarea[data-btype="md"]');
      if (!ta) return;
      var items = (e.clipboardData && e.clipboardData.files) || [];
      var files = Array.prototype.slice.call(items).filter(function (f) { return /^(image|video)\//.test(f.type); });
      if (!files.length) return;
      e.preventDefault();
      uploadMultiple(files, function (results) {
        if (!results.length) return;
        insertBlock(ta, results.map(function (r) { return '![' + String(r.name || '媒体').replace(/\.[^.]+$/, '') + '](' + r.path + ')'; }).join('\n'));
        toast('已粘贴上传并插入', 'ok');
      });
    });
  }

  /* ================================================================== *
   * 启动
   * ================================================================== */
  function renderOffline(msg) {
    $('#edBody').innerHTML =
      '<div class="ed-card ed-offline">' +
        '<div style="font-size:38px;margin-bottom:10px">⚡</div>' +
        '<h2>请先在本地启动服务</h2>' +
        '<p>Studio 编辑器依赖本机的 Node 服务来读写文件与推送 Git。' + (msg ? '<br><span class="ed-muted">当前错误：' + esc(msg) + '</span>' : '') + '</p>' +
        '<pre>cd duwudu.github.io\nnode server.mjs\n# 然后打开 http://127.0.0.1:4173/editor</pre>' +
        '<p class="ed-muted" style="font-size:13px">线上 GitHub Pages 只托管静态页面，不包含可写的后端接口；这是有意的安全设计。</p>' +
      '</div>';
    var conn = $('#edConnState');
    if (conn) { conn.textContent = '未连接本地服务'; conn.className = 'ed-conn is-err'; }
  }

  function boot() {
    // 主题
    var applyTheme = function (t) {
      document.documentElement.setAttribute('data-theme', t);
      try { localStorage.setItem('ah-theme', t); } catch (e) { /* ignore */ }
    };
    $('#edThemeBtn').addEventListener('click', function () {
      applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    $('#edNav').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-view]');
      if (b) go(b.getAttribute('data-view'));
    });
    $('#edPublishBtn').addEventListener('click', function () { go('publish'); });
    $('#edBody').addEventListener('input', onInput);
    $('#edBody').addEventListener('change', onChange);
    $('#edBody').addEventListener('click', onBodyClick);
    document.addEventListener('keydown', onKeyDown);
    $('#edFileInput').addEventListener('change', onChange);
    bindDragDrop();

    // 初始化：检查服务
    api('state').then(function (st) {
      state.git = st;
      var conn = $('#edConnState');
      if (conn) { conn.textContent = '本地服务已连接'; conn.className = 'ed-conn is-ok'; }
      return loadContent().then(function () {
        return refreshMedia().catch(function () { return []; });
      });
    }).then(function () {
      updateTopStatus();
      go(state.view);
      // 总览的提交记录 / 发布页的提交记录按需加载
      var origAfter = afterRender;
      hookDash();
    }).catch(function (err) {
      renderOffline(err.message);
    });

    function hookDash() {
      // 在 render 之后触发需要异步加载的区块
      var obs = new MutationObserver(function () {
        if (state.view === 'dashboard') loadDashCommits();
        if (state.view === 'publish') loadPublishExtras();
      });
      obs.observe($('#edBody'), { childList: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
