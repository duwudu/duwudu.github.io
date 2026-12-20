/* 代码仓库页：GitHub 实时数据 + 本地快照兜底 + 语言筛选 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  Site.ready.then(function (ctx) {
    var site = ctx.site || {}, profile = ctx.profile || {};
    var user = site.githubUser || profile.handle || 'duwudu';
    var colors = GH.LANG_COLORS;
    var profileHost = document.getElementById('repoProfile');
    var statsHost = document.getElementById('repoStats');
    var filtersHost = document.getElementById('repoFilters');
    var grid = document.getElementById('repoGrid');
    var sourceEl = document.getElementById('repoSource');

    profileHost.innerHTML =
      '<div class="repo-avatar"><img src="' + esc(profile.avatar || 'assets/img/avatar.svg') + '" alt="' + esc(profile.name || user) + '"></div>' +
      '<div style="flex:1">' +
        '<h2>' + esc(profile.name || 'Ai Hao') + '</h2>' +
        '<div class="handle">@' + esc(user) + ' · ' + esc(profile.role || '独立开发者') + '</div>' +
        '<p>' + esc(profile.introShort || '把想法做成能被使用的小产品。这里是我在 GitHub 上的公开仓库，持续更新中。') + '</p>' +
        '<div class="pd-links" style="margin-top:16px">' +
          '<a class="btn btn-ink btn-sm" href="https://github.com/' + esc(user) + '" target="_blank" rel="noopener">' + icon('github', 15) + ' 访问 GitHub 主页</a>' +
        '</div>' +
      '</div>';

    GH.fetchRepos(user, site.repoOrder).then(function (res) {
      var repos = res.repos;
      if (!repos.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><b>没有获取到仓库</b><p>请检查 site.json 中的 githubUser 或网络连接。</p></div>';
        return;
      }
      // 统计
      var totalStars = repos.reduce(function (s, r) { return s + r.stargazers_count; }, 0);
      var langCount = {};
      repos.forEach(function (r) { if (r.language) langCount[r.language] = (langCount[r.language] || 0) + 1; });
      var langs = Object.keys(langCount).sort(function (a, b) { return langCount[b] - langCount[a]; });
      var latest = repos.slice().sort(function (a, b) { return new Date(b.pushed_at || 0) - new Date(a.pushed_at || 0); })[0];

      statsHost.innerHTML =
        '<div><b>' + repos.length + '</b><span>公开仓库</span></div>' +
        '<div><b>' + totalStars + '</b><span>累计 Star</span></div>' +
        '<div><b style="font-size:20px">' + esc(langs[0] || '—') + '</b><span>主要语言</span></div>' +
        '<div><b style="font-size:20px">' + esc(GH.timeAgo(latest && latest.pushed_at) || '—') + '</b><span>最近更新</span></div>';

      sourceEl.innerHTML = '<span class="lang-dot" style="background:' + (res.live ? '#2fbf71' : '#f0a020') + '"></span>' +
        (res.live ? '实时数据 · GitHub API' : '本地快照 · content/repos.json（GitHub 接口暂不可用）') +
        ' · 更新于 ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });

      // 语言条
      var total = repos.length;
      var barHtml = langs.map(function (l) {
        var pct = (langCount[l] / total * 100).toFixed(1);
        return '<i style="width:' + pct + '%;background:' + (colors[l] || colors.Other) + '" title="' + esc(l) + ' ' + pct + '%"></i>';
      }).join('');
      var legendHtml = langs.map(function (l) {
        return '<span><i class="lang-dot" style="background:' + (colors[l] || colors.Other) + '"></i>' + esc(l) + ' · ' + langCount[l] + '</span>';
      }).join('');

      var cats = ['全部'].concat(langs);
      filtersHost.innerHTML = cats.map(function (c, i) {
        return '<button class="filter-chip' + (i === 0 ? ' is-active' : '') + '" type="button" data-lang="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('');

      function paint(lang) {
        var shown = lang === '全部' ? repos : repos.filter(function (r) { return (r.language || '') === lang; });
        grid.innerHTML =
          '<div style="grid-column:1/-1;padding:20px 24px;border:1px solid var(--line);border-radius:20px;background:var(--card)">' +
            '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:13px;color:var(--ink-2)"><b style="color:var(--ink)">语言分布</b><span class="mono" style="font-size:12px;color:var(--ink-3)">按仓库数量</span></div>' +
            '<div class="lang-bar">' + barHtml + '</div>' +
            '<div class="lang-legend">' + legendHtml + '</div>' +
          '</div>' +
          shown.map(function (r) { return GH.repoCard(r, { large: true }); }).join('');
        Site.observeReveal(grid);
      }
      paint('全部');
      filtersHost.addEventListener('click', function (e) {
        var btn = e.target.closest('.filter-chip');
        if (!btn) return;
        filtersHost.querySelectorAll('.filter-chip').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        paint(btn.getAttribute('data-lang'));
      });
    });
  });
})();
