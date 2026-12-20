/* 文章详情页：Markdown 渲染 / 目录 / 阅读进度 / 上下篇 / 媒体灯箱 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  function countWords(md) {
    var text = String(md || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`_\-\[\]\(\)!]/g, ' ');
    var cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
    return cjk;
  }

  function notFound(root, msg) {
    root.innerHTML = '<div class="error-state" style="margin-top:40px"><b>' + esc(msg) + '</b><p>这篇文章可能已被移动或删除。</p><p style="margin-top:18px"><a class="btn btn-ink" href="blog.html">' + icon('arrow-left', 15) + ' 返回博客列表</a></p></div>';
  }

  function bindTocAndProgress() {
    var bar = document.getElementById('readingBar');
    var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
    var main = document.querySelector('.post-main');
    var ticking = false;
    function update() {
      ticking = false;
      var rect = main ? main.getBoundingClientRect() : null;
      var total = rect ? rect.height - window.innerHeight : 0;
      var p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
      if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
      if (tocLinks.length) {
        var current = null;
        tocLinks.forEach(function (a) {
          var el = document.getElementById(a.getAttribute('href').slice(1));
          if (el && el.getBoundingClientRect().top <= 110) current = a;
        });
        tocLinks.forEach(function (a) { a.classList.toggle('is-active', a === current); });
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  function render(post, body, all) {
    var root = document.getElementById('postRoot');
    var rendered = MD.render(body);
    var url = location.href.split('#')[0];
    document.title = post.title + ' · 博客 · Ai Hao';

    var tags = (post.tags || []).map(function (t) {
      return '<a class="chip chip-accent" href="blog.html">' + esc(t) + '</a>';
    }).join('');
    var tocHtml = rendered.toc.length ? '<nav class="toc" aria-label="文章目录"><div class="toc-title">目录</div>' + rendered.toc.map(function (t) {
      return '<a href="#' + esc(t.id) + '" class="' + (t.level === 3 ? 'lv3' : '') + '">' + esc(t.text) + '</a>';
    }).join('') + '</nav>' : '';

    var words = countWords(body);

    root.innerHTML =
      '<article>' +
        '<header class="post-hero">' +
          '<div class="post-kicker">' + (post.draft ? '<span class="chip chip-mono">草稿预览</span>' : '') + (post.pinned ? '<span class="chip chip-mono">' + icon('star', 12) + ' 置顶</span>' : '') + tags + '</div>' +
          '<h1>' + esc(post.title) + '</h1>' +
          (post.excerpt ? '<p class="post-sub">' + esc(post.excerpt) + '</p>' : '') +
          '<div class="post-meta-row">' +
            '<span>' + icon('calendar', 14) + Site.fmtDate(post.date, 'cn') + '</span>' +
            '<span>' + icon('clock', 14) + (post.readingTime || MD.readingTime(body)) + ' 分钟阅读</span>' +
            '<span>' + icon('edit', 14) + '约 ' + words + ' 字</span>' +
            (post.updated ? '<span>' + icon('spark', 14) + '更新于 ' + Site.fmtDate(post.updated, 'dot') + '</span>' : '') +
          '</div>' +
        '</header>' +
        (post.cover ? '<div class="post-cover-wrap"><img src="' + esc(post.cover) + '" alt="' + esc(post.title) + '"></div>' : '') +
        '<div class="post-layout">' +
          '<div class="post-main"><div class="prose">' + rendered.html + '</div></div>' +
          '<aside class="post-aside">' +
            tocHtml +
            '<div class="share-card">' +
              '<button type="button" id="copyLinkBtn">' + icon('copy', 15) + ' 复制文章链接</button>' +
              '<button type="button" id="shareBlogBtn">' + icon('arrow-left', 15) + ' 返回博客列表</button>' +
              '<button type="button" id="shareTopBtn">' + icon('arrow-up-right', 15) + ' 回到顶部</button>' +
            '</div>' +
          '</aside>' +
        '</div>' +
      '</article>';

    // 上 / 下一篇
    var list = (all || []).filter(function (p) { return !p.draft; }).sort(function (a, b) { return new Date(b.date || 0) - new Date(a.date || 0); });
    var idx = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].slug === post.slug) { idx = i; break; } }
    if (idx >= 0) {
      var prev = list[idx - 1], next = list[idx + 1];
      if (prev || next) {
        var nav = document.createElement('div');
        nav.className = 'post-nav';
        nav.innerHTML =
          (prev ? '<a class="prev" href="post.html?slug=' + encodeURIComponent(prev.slug) + '"><span>← 上一篇</span><b>' + esc(prev.title) + '</b></a>' : '<span class="placeholder"></span><a></a>') +
          (next ? '<a class="next" href="post.html?slug=' + encodeURIComponent(next.slug) + '"><span>下一篇 →</span><b>' + esc(next.title) + '</b></a>' : '');
        if (!prev) nav.firstElementChild.remove();
        if (!next) nav.lastElementChild.remove();
        root.appendChild(nav);
      }
    }

    bindTocAndProgress();

    var copyBtn = document.getElementById('copyLinkBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var done = function () {
          copyBtn.innerHTML = icon('check', 15) + ' 已复制链接';
          setTimeout(function () { copyBtn.innerHTML = icon('copy', 15) + ' 复制文章链接'; }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(done);
        else done();
      });
    }
    var backBtn = document.getElementById('shareBlogBtn');
    if (backBtn) backBtn.addEventListener('click', function () { location.href = 'blog.html'; });
    var topBtn = document.getElementById('shareTopBtn');
    if (topBtn) topBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

    // 正文里的内链 tag 芯片跳转到对应标签
    root.querySelectorAll('.post-kicker a.chip').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        location.href = 'blog.html?tag=' + encodeURIComponent(a.textContent.trim());
      });
    });
  }

  Site.ready.then(function () {
    var root = document.getElementById('postRoot');
    var slug = Site.query('slug');
    if (!slug) { notFound(root, '缺少文章参数'); return; }
    Promise.all([
      Site.fetchText('content/posts/' + encodeURIComponent(slug) + '.md', ''),
      Site.fetchJSON('content/posts/index.json', [])
    ]).then(function (arr) {
      var raw = arr[0], all = arr[1] || [];
      if (!raw) { notFound(root, '没有找到这篇文章'); return; }
      var parsed = MD.parseFrontmatter(raw);
      var data = parsed.data || {};
      if (!data.title) { notFound(root, '文章数据不完整'); return; }
      if (data.draft && Site.query('preview') !== '1') { notFound(root, '这篇文章还是草稿，尚未发布'); return; }
      var post = {
        slug: slug,
        title: data.title,
        date: data.date || '',
        updated: data.updated || '',
        tags: Array.isArray(data.tags) ? data.tags : (data.tags ? [data.tags] : []),
        cover: data.cover || '',
        excerpt: data.excerpt || '',
        pinned: !!data.pinned,
        draft: !!data.draft,
        readingTime: MD.readingTime(parsed.body)
      };
      render(post, parsed.body, all);
    });
  });
})();
