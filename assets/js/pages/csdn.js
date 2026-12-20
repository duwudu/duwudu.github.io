/* CSDN 专栏入口页：按系列展示全部文章，每篇附内容概括与要点 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }
  function pad(n) { return String(n).padStart(2, '0'); }

  function renderStats(data) {
    var st = data.stats || {};
    var items = [
      { num: st.articles || 0, unit: '篇', label: 'CSDN 文章' },
      { num: st.series || 0, unit: '个', label: '主题系列' },
      { num: fmt(st.views), unit: '', label: 'CSDN 阅读' },
      { num: st.minutes || 0, unit: '分钟', label: '全部读完' }
    ];
    document.getElementById('csdnStats').innerHTML = items.map(function (it, i) {
      return '<div class="csdn-stat' + (i === 0 ? ' is-accent' : '') + '" data-reveal>' +
        '<b>' + esc(it.num) + (it.unit ? '<i>' + esc(it.unit) + '</i>' : '') + '</b>' +
        '<span>' + esc(it.label) + '</span>' +
      '</div>';
    }).join('');
  }

  function renderNav(data) {
    document.getElementById('csdnNav').innerHTML = data.series.map(function (s, i) {
      return '<a class="csdn-jump" href="#series-' + esc(s.id) + '">' +
        '<span class="csdn-jump-no">' + pad(i + 1) + '</span>' +
        '<span class="csdn-jump-name">' + esc(s.name) + '</span>' +
        '<span class="csdn-jump-count">' + s.count + ' 篇</span>' +
      '</a>';
    }).join('');
  }

  function itemHtml(a) {
    var url = 'post.html?slug=' + encodeURIComponent(a.slug);
    var points = (a.points || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    var tags = (a.tags || []).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
    return '<article class="csdn-item" data-reveal>' +
      '<div class="csdn-item-top">' +
        '<span class="csdn-no">NO.' + esc(a.no) + '</span>' +
        '<span>' + icon('calendar', 13) + Site.fmtDate(a.date, 'dot') + '</span>' +
        '<span>' + icon('clock', 13) + a.readMinutes + ' 分钟阅读</span>' +
        '<span>' + fmt(a.views) + ' 次阅读</span>' +
      '</div>' +
      '<h3><a href="' + url + '">' + esc(a.title) + '</a></h3>' +
      '<p class="csdn-summary">' + esc(a.summary) + '</p>' +
      (points ? '<div class="csdn-points-box"><span class="csdn-points-label">内容要点</span><ul class="csdn-points">' + points + '</ul></div>' : '') +
      '<div class="csdn-item-foot">' +
        '<div class="csdn-tags">' + tags + '</div>' +
        '<div class="csdn-actions">' +
          '<a class="btn btn-sm btn-ink" href="' + url + '">站内读全文 ' + icon('arrow-right', 14) + '</a>' +
          '<a class="csdn-origin" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">CSDN 原文 ' + icon('external', 14) + '</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function seriesHtml(s, i) {
    return '<section class="csdn-series" id="series-' + esc(s.id) + '" data-series="' + esc(s.id) + '">' +
      '<aside class="csdn-rail">' +
        '<span class="csdn-rail-no">SERIES ' + pad(i + 1) + ' / ' + pad((window.__csdnTotalSeries || 0)) + '</span>' +
        '<h2>' + esc(s.name) + '</h2>' +
        '<span class="csdn-en">' + esc(s.en) + '</span>' +
        '<p>' + esc(s.desc) + '</p>' +
        '<div class="csdn-rail-meta">' +
          '<span><b>' + s.count + '</b> 篇</span>' +
          '<span><b>' + s.minutes + '</b> 分钟</span>' +
          '<span><b>' + fmt(s.views) + '</b> 阅读</span>' +
        '</div>' +
      '</aside>' +
      '<div class="csdn-list">' + s.articles.map(itemHtml).join('') + '</div>' +
    '</section>';
  }

  function paint(data) {
    var host = document.getElementById('csdnSeries');
    if (!data || !data.series || !data.series.length) {
      host.innerHTML = '<div class="empty-state"><b>专栏内容还在整理中</b><p>稍后再来看看，或者先去 <a href="blog.html">博客列表</a> 逛逛。</p></div>';
      return;
    }
    window.__csdnTotalSeries = data.series.length;
    renderStats(data);
    renderNav(data);
    host.innerHTML = data.series.map(function (s, i) { return seriesHtml(s, i); }).join('');
    if (Site.observeReveal) Site.observeReveal(host);
    // 让顶部统计也参与入场动效
    if (Site.observeReveal) Site.observeReveal(document.getElementById('csdnStats'));
    // 锚点跳转后短暂高亮对应系列
    function flash() {
      var id = (location.hash || '').replace('#', '');
      if (!id) return;
      var el = document.getElementById(id);
      if (!el) return;
      el.classList.add('is-flash');
      setTimeout(function () { el.classList.remove('is-flash'); }, 1600);
    }
    window.addEventListener('hashchange', flash);
    setTimeout(flash, 150);
  }

  Site.ready.then(function () {
    Site.fetchJSON('content/csdn.json', null).then(function (data) {
      if (!data) {
        document.getElementById('csdnStats').innerHTML = '';
        paint(null);
        return;
      }
      paint(data);
    }).catch(function () {
      document.getElementById('csdnStats').innerHTML = '';
      paint(null);
    });
  });
})();
