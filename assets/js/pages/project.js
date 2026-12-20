/* 项目详情页：概览 / 使用介绍 / 技术文档 / 案例展示 + 目录 + 滚动高亮 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  function mediaBlock(media) {
    var imgs = [], vids = [];
    (media || []).forEach(function (m) {
      if (!m || !m.src) return;
      if (m.type === 'video') vids.push(m); else imgs.push(m);
    });
    var html = '';
    if (imgs.length === 1) {
      var im = imgs[0];
      html += '<div class="case-media"><img src="' + esc(im.src) + '" alt="' + esc(im.caption || '案例图片') + '" loading="lazy" data-open-media="' + esc(im.src) + '" data-caption="' + esc(im.caption || '') + '" style="cursor:zoom-in"></div>';
    } else if (imgs.length > 1) {
      html += '<div class="case-media"><div class="case-gallery">' + imgs.map(function (im) {
        return '<figure data-open-media="' + esc(im.src) + '" data-caption="' + esc(im.caption || '') + '">' +
          '<img src="' + esc(im.src) + '" alt="' + esc(im.caption || '') + '" loading="lazy">' +
          (im.caption ? '<figcaption>' + esc(im.caption) + '</figcaption>' : '') +
        '</figure>';
      }).join('') + '</div></div>';
    }
    vids.forEach(function (v) {
      html += '<div class="case-media case-video"><video controls playsinline preload="metadata"' + (v.poster ? ' poster="' + esc(v.poster) + '"' : '') + '><source src="' + esc(v.src) + '" type="video/' + (v.src.split('.').pop().split(/[?#]/)[0].replace('mov', 'mp4')) + '"></video></div>';
    });
    return html;
  }

  function render(project, all) {
    var root = document.getElementById('pdRoot');
    var p = project;
    document.title = p.title + ' · 项目 · Ai Hao';

    // 顶部
    var metaRows = [
      { k: '角色', v: p.role }, { k: '周期', v: p.period }, { k: '分类', v: p.category }, { k: '状态', v: p.status }
    ].filter(function (r) { return r.v; });
    var links = (p.links || []).filter(function (l) { return l && l.url; });
    var linksHtml = links.map(function (l, i) {
      var primary = i === 0;
      return '<a class="btn ' + (primary ? 'btn-ink' : 'btn-line') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label || '打开链接') + ' ' + icon('arrow-up-right', 15) + '</a>';
    }).join('');
    var metricsHtml = (p.metrics || []).map(function (m) {
      return '<div class="pd-metric"><b>' + esc(m.value) + '</b><span>' + esc(m.label || '') + '</span></div>';
    }).join('');

    var heroHtml =
      '<div class="pd-hero">' +
        '<div class="pd-cover"><img src="' + esc(p.cover || 'assets/img/covers/default.svg') + '" alt="' + esc(p.title) + '"></div>' +
        '<div class="pd-info">' +
          '<span class="eyebrow">' + esc(p.category || 'Project') + (p.year ? ' · ' + esc(p.year) : '') + '</span>' +
          '<h1 class="pd-title">' + esc(p.title) + '</h1>' +
          '<p class="pd-sub">' + esc(p.subtitle || '') + '</p>' +
          (metaRows.length ? '<div class="pd-meta">' + metaRows.map(function (r) { return '<div><span>' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>'; }).join('') + '</div>' : '') +
          (linksHtml ? '<div class="pd-links">' + linksHtml + '</div>' : '') +
        '</div>' +
      '</div>' +
      (metricsHtml ? '<div class="pd-metrics">' + metricsHtml + '</div>' : '');

    // 章节
    var sections = [];
    if (p.overview) sections.push({ id: 'overview', n: '01', label: '概览', en: 'Overview', title: '关于这个<em>项目</em>', desc: p.overviewDesc || '' });
    if (p.usage) sections.push({ id: 'usage', n: '02', label: '使用介绍', en: 'How to use', title: '怎么<em>用起来</em>', desc: p.usageDesc || '从零开始的上手步骤、注意事项与常见问题。' });
    if (p.tech) sections.push({ id: 'tech', n: '03', label: '技术文档', en: 'Tech Docs', title: '它是怎么<em>实现</em>的', desc: p.techDesc || '架构设计、关键实现与工程化取舍。' });
    if (p.cases && p.cases.length) sections.push({ id: 'cases', n: '04', label: '案例展示', en: 'Showcase', title: '实际效果与<em>案例</em>', desc: p.casesDesc || '界面、演示视频与可验证的结果。' });

    var subnav = '<nav class="pd-subnav" id="pdNav" aria-label="项目内容导航">' + sections.map(function (s) {
      return '<a href="#sec-' + s.id + '" data-target="sec-' + s.id + '"><span class="n">' + s.n + '</span>' + s.label + '</a>';
    }).join('') + '</nav>';

    var bodyHtml = sections.map(function (s) {
      var md, rendered, inner;
      if (s.id === 'overview') {
        md = MD.render(p.overview);
        inner = '<div class="prose">' + md.html + '</div>';
      } else if (s.id === 'usage') {
        md = MD.render(p.usage);
        inner = '<div class="prose">' + md.html + '</div>';
      } else if (s.id === 'tech') {
        md = MD.render(p.tech);
        var tocHtml = md.toc.length ? '<aside class="pd-toc"><h4>本页目录</h4>' + md.toc.map(function (t) {
          return '<a href="#' + esc(t.id) + '" data-toc="' + esc(t.id) + '" class="' + (t.level === 3 ? 'lv3' : '') + '">' + esc(t.text) + '</a>';
        }).join('') + '</aside>' : '';
        inner = '<div class="' + (tocHtml ? 'pd-two-col' : '') + '"><div class="prose">' + md.html + '</div>' + tocHtml + '</div>';
      } else {
        var wide = p.cases.length === 1;
        inner = '<div class="cases-grid">' + p.cases.map(function (c, i) {
          var mHtml = mediaBlock(c.media);
          var desc = c.desc ? MD.render(c.desc).html : '';
          var isWide = wide || c.wide || /<video/i.test(mHtml);
          return '<article class="case-card' + (isWide ? ' is-wide' : '') + '">' +
            mHtml +
            '<div class="case-body">' +
              '<h3><span class="case-idx">' + String(i + 1).padStart(2, '0') + '</span>' + esc(c.title || '案例') + '</h3>' +
              (desc ? '<div class="case-desc prose" style="font-size:14.5px">' + desc + '</div>' : '') +
            '</div>' +
          '</article>';
        }).join('') + '</div>';
      }
      return '<section class="pd-block" id="sec-' + s.id + '">' +
        '<div class="pd-block-head">' +
          '<span class="eyebrow">' + s.n + ' · ' + s.en + '</span>' +
          '<h2>' + s.title + '</h2>' +
          (s.desc ? '<p>' + esc(s.desc) + '</p>' : '') +
        '</div>' +
        inner +
      '</section>';
    }).join('');

    // 上一个 / 下一个项目
    var idx = -1;
    for (var i = 0; i < all.length; i++) { if (all[i].slug === p.slug) { idx = i; break; } }
    var next = idx >= 0 && all.length > 1 ? all[(idx + 1) % all.length] : null;
    var endHtml = '<div class="pd-end">' +
      '<a class="btn btn-line" href="projects.html">' + icon('arrow-left', 15) + ' 返回全部项目</a>' +
      (next ? '<a class="pd-next" href="project.html?slug=' + encodeURIComponent(next.slug) + '"><span>下一个项目 →</span><b>' + esc(next.title) + '</b></a>' : '') +
    '</div>';

    root.innerHTML = heroHtml + (sections.length ? subnav + bodyHtml : '') + endHtml;
    bindSpy(sections);
  }

  function bindSpy(sections) {
    if (!sections.length) return;
    var navLinks = Array.prototype.slice.call(document.querySelectorAll('#pdNav a'));
    var blocks = sections.map(function (s) { return document.getElementById('sec-' + s.id); }).filter(Boolean);
    var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.pd-toc a'));
    var ticking = false;

    function update() {
      ticking = false;
      var offset = 70 + 90;
      var current = blocks[0];
      for (var i = 0; i < blocks.length; i++) {
        if (blocks[i].getBoundingClientRect().top <= offset) current = blocks[i];
      }
      navLinks.forEach(function (a) { a.classList.toggle('is-active', current && a.getAttribute('data-target') === current.id); });

      if (tocLinks.length) {
        var tocCurrent = null;
        tocLinks.forEach(function (a) {
          var el = document.getElementById(a.getAttribute('data-toc'));
          if (el && el.getBoundingClientRect().top <= offset + 20) tocCurrent = a;
        });
        tocLinks.forEach(function (a) { a.classList.toggle('is-active', a === tocCurrent); });
      }
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
  }

  Site.ready.then(function () {
    var root = document.getElementById('pdRoot');
    var slug = Site.query('slug');
    if (!slug) { renderNotFound(root, '缺少项目参数'); return; }
    Promise.all([
      Site.fetchJSON('content/projects/index.json', []),
      Site.fetchJSON('content/projects/' + encodeURIComponent(slug) + '.json', null)
    ]).then(function (arr) {
      var all = arr[0] || [], project = arr[1];
      if (!project || project.error) { renderNotFound(root, '没有找到这个项目'); return; }
      if (!project.slug) project.slug = slug;
      render(project, all);
    });
  });

  function renderNotFound(root, msg) {
    root.innerHTML = '<div class="error-state"><b>' + esc(msg) + '</b><p>它可能已被移动或删除。</p><p style="margin-top:18px"><a class="btn btn-ink" href="projects.html">返回项目列表</a></p></div>';
  }
})();
