/* 项目列表页：分类筛选 + 卡片网格 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  Site.ready.then(function () {
    var grid = document.getElementById('projectsGrid');
    var filters = document.getElementById('projectFilters');
    var countEl = document.getElementById('projectCount');

    Site.fetchJSON('content/projects/index.json', []).then(function (list) {
      var projects = (list || []).slice();
      if (!projects.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><b>还没有项目</b>打开本地编辑器（editor.html）创建第一个项目展示。</div>';
        return;
      }
      countEl.textContent = projects.length + ' 个项目';
      var cats = ['全部'];
      projects.forEach(function (p) { if (p.category && cats.indexOf(p.category) < 0) cats.push(p.category); });

      filters.innerHTML = cats.map(function (c, i) {
        return '<button class="filter-chip' + (i === 0 ? ' is-active' : '') + '" type="button" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('');

      function card(p, i) {
        var url = 'project.html?slug=' + encodeURIComponent(p.slug);
        var tags = (p.tags || []).slice(0, 4).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
        return '<article class="pcard" data-cat="' + esc(p.category || '') + '" data-reveal>' +
          '<a class="pcard-cover" href="' + url + '" aria-label="' + esc(p.title) + '">' +
            '<img src="' + esc(p.cover || 'assets/img/covers/default.svg') + '" alt="' + esc(p.title) + '" loading="lazy">' +
            '<span class="chip chip-accent pcard-badge">' + esc(p.category || '项目') + '</span>' +
          '</a>' +
          '<div class="pcard-body">' +
            '<h3><a href="' + url + '">' + esc(p.title) + '</a></h3>' +
            '<p class="pcard-sub">' + esc(p.subtitle || '') + '</p>' +
            '<div class="pcard-tags">' + tags + '</div>' +
            '<div class="pcard-foot">' +
              '<span class="pcard-year">' + esc(p.period || p.year || '') + '</span>' +
              '<a class="link-arrow" href="' + url + '">查看案例 ' + icon('arrow-up-right', 15) + '</a>' +
            '</div>' +
          '</div>' +
        '</article>';
      }

      function paint(cat) {
        var shown = cat === '全部' ? projects : projects.filter(function (p) { return p.category === cat; });
        grid.innerHTML = shown.map(card).join('');
        Site.observeReveal(grid);
      }
      paint('全部');

      filters.addEventListener('click', function (e) {
        var btn = e.target.closest('.filter-chip');
        if (!btn) return;
        filters.querySelectorAll('.filter-chip').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        paint(btn.getAttribute('data-cat'));
      });
    });
  });
})();
