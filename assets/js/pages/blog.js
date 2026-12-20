/* 博客列表页：置顶大卡 + 标签筛选 + 关键词搜索 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;
  var state = { tag: '全部', q: '' };
  var posts = [];

  function sortPosts(list) {
    return list.slice().sort(function (a, b) {
      if (!!b.pinned !== !!a.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      return new Date(b.date || 0) - new Date(a.date || 0);
    });
  }

  function featuredCard(p) {
    var url = 'post.html?slug=' + encodeURIComponent(p.slug);
    var tags = (p.tags || []).slice(0, 3).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    return '<article class="featured-post" data-reveal>' +
      '<a class="fp-cover" href="' + url + '" aria-label="' + esc(p.title) + '">' +
        '<img src="' + esc(p.cover || 'assets/img/covers/default.svg') + '" alt="' + esc(p.title) + '">' +
        '<span class="pin" style="position:absolute;top:16px;left:16px;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:650;background:rgba(12,14,18,.66);color:#fff;display:inline-flex;align-items:center;gap:5px">' + icon('star', 12) + ' 置顶文章</span>' +
      '</a>' +
      '<div class="fp-body">' +
        '<div class="post-meta">' +
          '<span>' + icon('calendar', 13) + Site.fmtDate(p.date, 'dot') + '</span>' +
          '<span>' + icon('clock', 13) + (p.readingTime || 1) + ' 分钟阅读</span>' +
        '</div>' +
        '<h2 class="post-title"><a href="' + url + '">' + esc(p.title) + '</a></h2>' +
        '<p class="post-excerpt">' + esc(p.excerpt || '') + '</p>' +
        '<div class="post-foot">' +
          '<span class="post-tags-inline">' + tags + '</span>' +
          '<a class="btn btn-ink btn-sm" href="' + url + '">阅读全文 ' + icon('arrow-right', 14) + '</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function paint() {
    var host = document.getElementById('blogContent');
    var q = state.q.trim().toLowerCase();
    var filtered = posts.filter(function (p) {
      var okTag = state.tag === '全部' || (p.tags || []).indexOf(state.tag) >= 0;
      var hay = [p.title, p.excerpt, (p.tags || []).join(' ')].join(' ').toLowerCase();
      var okQ = !q || hay.indexOf(q) >= 0;
      return okTag && okQ;
    });
    var countEl = document.getElementById('postCount');
    countEl.textContent = (filtered.length === posts.length ? posts.length : filtered.length + ' / ' + posts.length) + ' 篇文章';

    if (!posts.length) {
      host.innerHTML = '<div class="empty-state"><b>还没有文章</b><p>打开本地编辑器（editor.html），写下的第一篇文章会出现在这里。</p></div>';
      return;
    }
    if (!filtered.length) {
      host.innerHTML = '<div class="empty-state"><b>没有找到匹配的文章</b><p>换个关键词，或者点击「全部」查看所有文章。</p></div>';
      return;
    }
    var showFeatured = state.tag === '全部' && !q && filtered[0] && filtered[0].pinned;
    if (showFeatured && filtered.length > 1) {
      host.innerHTML = featuredCard(filtered[0]) + '<div class="blog-grid">' + filtered.slice(1).map(function (p) { return Site.postCard(p, { reveal: true }); }).join('') + '</div>';
    } else {
      host.innerHTML = '<div class="blog-grid">' + filtered.map(function (p) { return Site.postCard(p, { reveal: true }); }).join('') + '</div>';
    }
    Site.observeReveal(host);
  }

  Site.ready.then(function () {
    Site.fetchJSON('content/posts/index.json', []).then(function (list) {
      posts = sortPosts((list || []).filter(function (p) { return !p.draft; }));
      var tags = [];
      posts.forEach(function (p) { (p.tags || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
      var filters = document.getElementById('blogFilters');
      var initialTag = Site.query('tag');
      if (initialTag && tags.indexOf(initialTag) >= 0) state.tag = initialTag;
      filters.innerHTML = ['全部'].concat(tags).map(function (t, i) {
        return '<button class="filter-chip' + (t === state.tag ? ' is-active' : '') + '" type="button" data-tag="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('');
      filters.addEventListener('click', function (e) {
        var btn = e.target.closest('.filter-chip');
        if (!btn) return;
        state.tag = btn.getAttribute('data-tag');
        filters.querySelectorAll('.filter-chip').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        paint();
      });
      var input = document.getElementById('blogSearch');
      var timer = null;
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () { state.q = input.value; paint(); }, 140);
      });
      paint();
    });
  });
})();
