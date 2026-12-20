/* 荣誉页：按年度分组展示奖项与里程碑 */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  function fmtYm(d) {
    var s = String(d || '');
    var m = s.match(/^(\d{4})[-./]?(\d{1,2})?/);
    if (!m) return s;
    return m[2] ? m[1] + '.' + String(m[2]).padStart(2, '0') : m[1];
  }

  Site.ready.then(function () {
    var summary = document.getElementById('awardsSummary');
    var host = document.getElementById('awardsList');

    Site.fetchJSON('content/awards.json', []).then(function (list) {
      var awards = (list || []).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
      if (!awards.length) {
        summary.innerHTML = '';
        host.innerHTML = '<div class="empty-state"><b>还没有荣誉记录</b><p>打开本地编辑器（editor.html）的「荣誉」页面，添加竞赛奖项、奖学金、证书或项目里程碑，支持上传证书图片。</p></div>';
        return;
      }

      var years = [];
      awards.forEach(function (a) {
        var y = String(a.date || '').slice(0, 4) || '其他';
        if (years.indexOf(y) < 0) years.push(y);
      });

      summary.innerHTML =
        '<div class="as-card"><b>' + awards.length + '</b><span>项荣誉与里程碑</span></div>' +
        '<div class="as-card"><b>' + years.length + '</b><span>个年度</span></div>' +
        '<div class="as-card"><b>' + esc(fmtYm(awards[0].date)) + '</b><span>最近一项</span></div>';

      host.innerHTML = years.map(function (y) {
        var items = awards.filter(function (a) { return (String(a.date || '').slice(0, 4) || '其他') === y; });
        return '<section class="award-group">' +
          '<div class="award-group-title">' + esc(y) + ' · ' + items.length + ' 项</div>' +
          items.map(function (a) {
            return '<article class="award-item" data-reveal>' +
              '<div class="award-date">' + esc(fmtYm(a.date)) + '</div>' +
              '<div class="award-card">' +
                '<div>' +
                  '<h3>' + esc(a.title || '') +
                    (a.type ? '<span class="chip chip-accent">' + esc(a.type) + '</span>' : '') +
                    (a.level ? '<span class="chip chip-mono">' + esc(a.level) + '</span>' : '') +
                  '</h3>' +
                  (a.issuer ? '<div class="award-issuer">' + esc(a.issuer) + '</div>' : '') +
                  (a.desc ? '<p class="award-desc">' + esc(a.desc) + '</p>' : '') +
                  (a.tags && a.tags.length ? '<div class="award-tags">' + a.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
                '</div>' +
                (a.image ? '<a class="award-thumb lightbox-link" href="' + esc(a.image) + '" data-caption="' + esc(a.title || '') + '" aria-label="查看证书图片"><img src="' + esc(a.image) + '" alt="' + esc(a.title || '') + '" loading="lazy"></a>' : '') +
              '</div>' +
            '</article>';
          }).join('') +
        '</section>';
      }).join('');
      Site.observeReveal(host);
    });
  });
})();
