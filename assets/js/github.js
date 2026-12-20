/*!
 * github.js — GitHub 仓库数据（实时 API + 本地快照兜底）与仓库卡片渲染
 */
(function () {
  'use strict';

  var LANG_COLORS = {
    JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', CSS: '#563d7c',
    Vue: '#41b883', Python: '#3572A5', Java: '#b07219', 'C++': '#f34b7d', C: '#555555',
    Shell: '#89e051', SCSS: '#c6538c', WXML: '#e34c26', WXSS: '#563d7c', Other: '#8b93a5'
  };

  function normalize(r) {
    return {
      name: r.name || '',
      full_name: r.full_name || r.name || '',
      description: r.description || '',
      html_url: r.html_url || ('https://github.com/' + (r.owner && r.owner.login ? r.owner.login : 'duwudu') + '/' + r.name),
      homepage: r.homepage || '',
      language: r.language || '',
      stargazers_count: Number(r.stargazers_count || 0),
      forks_count: Number(r.forks_count || 0),
      topics: Array.isArray(r.topics) ? r.topics : [],
      pushed_at: r.pushed_at || r.updated_at || '',
      updated_at: r.updated_at || r.pushed_at || '',
      size: Number(r.size || 0),
      archived: !!r.archived,
      fork: !!r.fork,
      default_branch: r.default_branch || 'main'
    };
  }

  function timeAgo(iso) {
    if (!iso) return '';
    var t = new Date(iso).getTime();
    if (isNaN(t)) return '';
    var diff = Math.max(0, Date.now() - t);
    var day = 86400000;
    if (diff < 3600000) return Math.max(1, Math.round(diff / 60000)) + ' 分钟前';
    if (diff < day) return Math.round(diff / 3600000) + ' 小时前';
    if (diff < day * 30) return Math.round(diff / day) + ' 天前';
    if (diff < day * 365) return Math.round(diff / (day * 30)) + ' 个月前';
    return Math.round(diff / (day * 365)) + ' 年前';
  }

  function orderRepos(repos, order) {
    var idx = {};
    (order || []).forEach(function (n, i) { idx[n] = i; });
    return repos.slice().sort(function (a, b) {
      var ia = idx[a.name] === undefined ? 99 : idx[a.name];
      var ib = idx[b.name] === undefined ? 99 : idx[b.name];
      if (ia !== ib) return ia - ib;
      return new Date(b.pushed_at || 0) - new Date(a.pushed_at || 0);
    });
  }

  // 实时接口 + 本地快照：实时优先；仓库缺简介 / 语言 / 标签时用快照补齐，接口不可用时整体回退快照
  function fetchRepos(user, order) {
    var api = 'https://api.github.com/users/' + encodeURIComponent(user) + '/repos?per_page=100&sort=pushed';
    var liveReq = fetch(api, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('GitHub API HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('unexpected payload');
        return data.filter(function (r) { return !r.fork; }).map(normalize);
      })
      .catch(function (err) {
        console.warn('[github] 实时接口不可用，使用本地快照：', err.message);
        return null;
      });

    return Promise.all([liveReq, Site.fetchJSON('content/repos.json', [])]).then(function (arr) {
      var live = arr[0];
      var snapList = (arr[1] || []).map(normalize);
      var snap = {};
      snapList.forEach(function (r) { snap[r.name] = r; });
      var repos, isLive;
      if (live && live.length) {
        repos = live.map(function (r) {
          var s = snap[r.name];
          if (s) {
            r.description = r.description || s.description;
            r.language = r.language || s.language;
            r.homepage = r.homepage || s.homepage;
            if (!r.topics || !r.topics.length) r.topics = s.topics || [];
          }
          return r;
        });
        isLive = true;
      } else {
        repos = snapList;
        isLive = false;
      }
      return { repos: orderRepos(repos, order), live: isLive };
    });
  }

  function repoCard(r, opts) {
    opts = opts || {};
    var color = LANG_COLORS[r.language] || LANG_COLORS.Other;
    var desc = r.description || '暂无简介';
    return '<a class="repo-card' + (opts.large ? ' lg' : '') + '" href="' + Site.esc(r.html_url) + '" target="_blank" rel="noopener">' +
      '<div class="repo-head">' +
        '<span class="repo-name">' + Site.icon('github', 17) + Site.esc(r.name) + '</span>' +
        Site.icon('arrow-up-right', 17) +
      '</div>' +
      '<p class="repo-desc">' + Site.esc(desc) + '</p>' +
      (opts.large && r.topics && r.topics.length ? '<div class="repo-topics">' + r.topics.slice(0, 4).map(function (t) { return '<span class="repo-topic">' + Site.esc(t) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="repo-meta">' +
        (r.language ? '<span><i class="lang-dot" style="background:' + color + '"></i>' + Site.esc(r.language) + '</span>' : '') +
        '<span>' + Site.icon('star', 14) + r.stargazers_count + '</span>' +
        '<span>' + Site.icon('fork', 14) + r.forks_count + '</span>' +
        (r.pushed_at ? '<span>' + Site.icon('clock', 14) + '更新于 ' + timeAgo(r.pushed_at) + '</span>' : '') +
      '</div>' +
    '</a>';
  }

  window.GH = {
    LANG_COLORS: LANG_COLORS,
    normalize: normalize,
    timeAgo: timeAgo,
    fetchRepos: fetchRepos,
    repoCard: repoCard
  };
})();
