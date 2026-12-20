/* 首页逻辑：Hero / 精选项目 / 关于与技能 / 最新文章 / 荣誉 / 仓库 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  function renderHero(profile) {
    var copyHost = document.getElementById('heroCopy');
    var cardHost = document.getElementById('heroCard');
    if (!copyHost) return;

    var lines = profile.heroLines && profile.heroLines.length ? profile.heroLines : ['把想法，做成', '能被使用', '的小产品。'];
    var titleHtml = lines.map(function (ln, i) {
      return '<span class="line"><span' + (i === 1 ? ' class="hl"' : '') + '>' + esc(ln) + '</span></span>';
    }).join('');

    var stats = profile.stats && profile.stats.length ? profile.stats : [
      { num: '3', label: '开源代码仓库' }, { num: '5', label: '篇技术文章' }, { num: '6', label: '轮产品迭代' }
    ];
    var statsHtml = stats.map(function (s) {
      var num = String(s.num == null ? '' : s.num);
      var suffix = '';
      if (s.suffix) suffix = s.suffix;
      return '<div class="stat"><div class="stat-num"><span>' + esc(num) + '</span>' + (suffix ? '<i>' + esc(suffix) + '</i>' : '') + '</div><div class="stat-label">' + esc(s.label || '') + '</div></div>';
    }).join('');

    copyHost.innerHTML =
      '<span class="eyebrow hero-eyebrow">Hello, I\'m ' + esc(profile.name || 'Ai Hao') + '</span>' +
      '<h1 class="hero-title">' + titleHtml + '</h1>' +
      '<p class="hero-lead">' + (profile.heroLead || '') + '</p>' +
      '<div class="hero-actions">' +
        '<a class="btn btn-ink btn-lg" href="projects.html">看看我的项目</a>' +
        '<a class="btn btn-line btn-lg" href="blog.html">阅读技术博客</a>' +
        '<a class="btn btn-ghost" href="resume.html">查看简历 →</a>' +
      '</div>' +
      '<div class="hero-stats">' + statsHtml + '</div>';

    var work = profile.workingOn || {};
    cardHost.innerHTML =
      '<div class="hero-deco">✦</div>' +
      '<div class="hero-portrait">' +
        '<span class="hero-status"><i class="pulse-dot"></i>' + esc(profile.status || '开放合作') + '</span>' +
        '<img src="' + esc(profile.avatar || 'assets/img/avatar.svg') + '" alt="' + esc(profile.name || 'Ai Hao') + '">' +
      '</div>' +
      '<div class="hero-float">' +
        '<div class="fi">' + icon('spark', 18) + '</div>' +
        '<div><b>' + esc(work.title || '解馋罐头 · v6') + '</b><span>' + esc(work.note || '最近在打磨的微信小程序') + '</span></div>' +
      '</div>';

    var track = document.getElementById('marqueeTrack');
    if (track && profile.marquee && profile.marquee.length) {
      var one = profile.marquee.map(function (t) { return '<span class="marquee-item">' + esc(t) + '</span>'; }).join('');
      track.innerHTML = one + one;
    }
  }

  function renderFeatured(projects) {
    var host = document.getElementById('featuredProjects');
    if (!host) return;
    var list = projects.filter(function (p) { return p.featured !== false; }).slice(0, 3);
    if (!list.length) { host.innerHTML = '<div class="empty-state"><b>还没有项目</b>打开本地编辑器即可添加你的第一个项目。</div>'; return; }
    host.innerHTML = list.map(function (p, i) {
      var url = 'project.html?slug=' + encodeURIComponent(p.slug);
      var metrics = (p.metrics || []).slice(0, 3).map(function (m) {
        return '<div class="metric"><b>' + esc(m.value) + '</b><span>' + esc(m.label) + '</span></div>';
      }).join('');
      var tags = (p.tags || []).slice(0, 4).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
      return '<article class="project-row" data-reveal>' +
        '<a class="project-cover" href="' + url + '" aria-label="' + esc(p.title) + '">' +
          '<img src="' + esc(p.cover || 'assets/img/covers/default.svg') + '" alt="' + esc(p.title) + '" loading="lazy">' +
          '<span class="cover-num">' + String(i + 1).padStart(2, '0') + ' / ' + esc(p.category || '项目') + '</span>' +
        '</a>' +
        '<div class="project-info">' +
          '<div class="project-info-top">' +
            '<span class="chip chip-accent">' + esc(p.category || '项目') + '</span>' +
            (p.period ? '<span class="chip chip-mono">' + esc(p.period) + '</span>' : '') +
            (p.status ? '<span class="chip chip-green">' + esc(p.status) + '</span>' : '') +
          '</div>' +
          '<h3 class="project-title"><a href="' + url + '">' + esc(p.title) + '</a></h3>' +
          '<p class="project-sub">' + esc(p.subtitle || '') + '</p>' +
          (metrics ? '<div class="project-metrics">' + metrics + '</div>' : '') +
          '<div class="project-foot">' +
            '<div class="project-tags">' + tags + '</div>' +
            '<a class="link-arrow" href="' + url + '">查看项目 ' + icon('arrow-up-right', 16) + '</a>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
    Site.observeReveal(host);
  }

  function renderAbout(profile) {
    var grid = document.getElementById('aboutGrid');
    if (!grid) return;
    var left = grid.children[0];
    if (left) {
      left.innerHTML =
        '<p class="about-lead">' + (profile.aboutLead || '好的产品不必宏大，但一定要<em>解决一个真实的小问题</em>。') + '</p>' +
        (profile.aboutBody || []).map(function (p) { return '<p class="about-body">' + esc(p) + '</p>'; }).join('') +
        '<div class="about-facts">' + (profile.facts || []).map(function (f) {
          return '<div class="fact"><span>' + esc(f.label) + '</span><b>' + esc(f.value) + '</b></div>';
        }).join('') + '</div>';
    }
    var skills = document.getElementById('skillsBox');
    if (skills) {
      skills.innerHTML = (profile.skills || []).map(function (g) {
        return '<div class="skill-group"><h3>' + esc(g.group) + '</h3><div class="skill-items">' +
          (g.items || []).map(function (it) { return '<span class="skill-pill"><i></i>' + esc(typeof it === 'string' ? it : it.name) + '</span>'; }).join('') +
        '</div></div>';
      }).join('');
    }
  }

  function renderPosts(posts) {
    var host = document.getElementById('latestPosts');
    if (!host) return;
    var list = posts.filter(function (p) { return !p.draft; }).slice(0, 3);
    if (!list.length) { host.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><b>还没有文章</b>打开本地编辑器写下第一篇博客吧。</div>'; return; }
    host.innerHTML = list.map(function (p) { return Site.postCard(p, { reveal: true }); }).join('');
    Site.observeReveal(host);
  }

  function renderAwards(awards) {
    var host = document.getElementById('awardsPreview');
    if (!host) return;
    if (!awards.length) { host.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><b>还没有记录</b>在本地编辑器的「荣誉」中添加奖项或里程碑。</div>'; return; }
    host.innerHTML = awards.slice(0, 3).map(Site.awardMini).join('');
    Site.observeReveal(host);
  }

  function renderRepos(site, profile) {
    var host = document.getElementById('reposPreview');
    if (!host || !window.GH) return;
    var user = site.githubUser || profile.handle || 'duwudu';
    GH.fetchRepos(user, site.repoOrder).then(function (res) {
      var list = res.repos.slice(0, 3);
      if (!list.length) { host.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><b>暂无仓库</b>请检查 GitHub 用户名或网络。</div>'; return; }
      host.innerHTML = list.map(function (r) { return GH.repoCard(r); }).join('');
      Site.observeReveal(host);
    });
  }

  Site.ready.then(function (ctx) {
    var profile = ctx.profile || {};
    renderHero(profile);
    Promise.all([
      Site.fetchJSON('content/posts/index.json', []),
      Site.fetchJSON('content/projects/index.json', []),
      Site.fetchJSON('content/awards.json', [])
    ]).then(function (arr) {
      renderFeatured(arr[1] || []);
      renderAbout(profile);
      renderPosts(arr[0] || []);
      renderAwards(arr[2] || []);
      renderRepos(ctx.site || {}, profile);
    });
  });
})();
