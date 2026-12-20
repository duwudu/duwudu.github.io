/* 简历页：侧栏名片 + 技能条 + 各板块，支持打印 / 导出 PDF */
(function () {
  'use strict';
  var esc = Site.esc, icon = Site.icon;

  function skillRow(name, level) {
    var lv = Math.max(0, Math.min(100, Number(level) || 0));
    return '<div class="side-skill"><div class="side-skill-top"><b>' + esc(name) + '</b><span>' + lv + '%</span></div><div class="skill-bar"><i style="width:' + lv + '%"></i></div></div>';
  }

  function timelineItem(item) {
    return '<div class="resume-item">' +
      '<div class="resume-item-head"><h4>' + esc(item.title || '') + '</h4><span class="resume-period">' + esc(item.period || '') + '</span></div>' +
      (item.org ? '<div class="resume-org">' + esc(item.org) + (item.location ? ' · ' + esc(item.location) : '') + '</div>' : '') +
      (item.summary ? '<p style="margin-top:10px;color:var(--ink-2);font-size:14.6px;line-height:1.78">' + esc(item.summary) + '</p>' : '') +
      (item.points && item.points.length ? '<ul class="resume-points">' + item.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
    '</div>';
  }

  Site.ready.then(function (ctx) {
    var profile = ctx.profile || {};
    document.getElementById('printResume').addEventListener('click', function () { window.print(); });
    var mailBtn = document.getElementById('resumeMail');
    if (profile.email) mailBtn.href = 'mailto:' + profile.email;

    Promise.all([
      Site.fetchJSON('content/resume.json', {}),
      Site.fetchJSON('content/awards.json', []),
      Site.fetchJSON('content/projects/index.json', [])
    ]).then(function (arr) {
      var resume = arr[0] || {}, awards = arr[1] || [], projects = arr[2] || [];
      if (resume.note) document.getElementById('resumeNote').textContent = resume.note;

      var skills = (profile.skills || []).reduce(function (acc, g) {
        return acc.concat((g.items || []).map(function (it) { return typeof it === 'string' ? { name: it, level: 70 } : it; }));
      }, []).sort(function (a, b) { return (b.level || 0) - (a.level || 0); }).slice(0, 6);

      var langs = resume.languages || (profile.skills ? [] : []);
      var aside = document.getElementById('resumeAside');
      aside.innerHTML =
        '<div class="resume-card resume-id">' +
          '<div class="resume-avatar"><img src="' + esc(profile.avatar || 'assets/img/avatar.svg') + '" alt="' + esc(profile.name || '') + '"></div>' +
          '<h2>' + esc(profile.name || 'Ai Hao') + '</h2>' +
          '<div class="role">' + esc(profile.role || '') + '</div>' +
          '<div class="loc">' + icon('location', 14) + ' ' + esc(profile.location || '') + '</div>' +
          '<div class="contact-list">' +
            (profile.email ? '<a href="mailto:' + esc(profile.email) + '">' + icon('mail', 16) + esc(profile.email) + '</a>' : '') +
            (profile.github ? '<a href="' + esc(profile.github) + '" target="_blank" rel="noopener">' + icon('github', 16) + esc(String(profile.github).replace(/^https?:\/\//, '')) + '</a>' : '') +
            '<a href="projects.html">' + icon('folder', 16) + '项目作品集</a>' +
          '</div>' +
        '</div>' +
        (skills.length ? '<div class="resume-card resume-side-block"><h4>核心技能</h4>' + skills.map(function (s) { return skillRow(s.name, s.level); }).join('') + '</div>' : '') +
        (langs.length ? '<div class="resume-card resume-side-block"><h4>语言能力</h4><div class="resume-langs">' + langs.map(function (l) { return '<span>' + esc(l.name) + '<i>' + esc(l.level) + '</i></span>'; }).join('') + '</div></div>' : '');

      var exp = resume.experiences || [];
      var edu = resume.education || [];
      var awardsTop = awards.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); }).slice(0, 5);
      var featured = projects.filter(function (p) { return p.featured !== false; }).slice(0, 3);

      var main = document.getElementById('resumeMain');
      main.innerHTML =
        '<section class="resume-block" id="summary">' +
          '<h3>' + icon('spark', 15) + ' 个人简介</h3>' +
          '<p class="resume-summary">' + esc(resume.summary || '') + '</p>' +
        '</section>' +
        (exp.length ? '<section class="resume-block" id="experience">' +
          '<h3>' + icon('code', 15) + ' 经历</h3>' +
          exp.map(timelineItem).join('') +
        '</section>' : '') +
        (featured.length ? '<section class="resume-block" id="projects">' +
          '<h3>' + icon('folder', 15) + ' 项目经历</h3>' +
          featured.map(function (p) {
            var pts = [];
            if (p.subtitle) pts.push(p.subtitle);
            (p.metrics || []).forEach(function (m) { pts.push(m.label + '：' + m.value); });
            return '<div class="resume-item">' +
              '<div class="resume-item-head"><h4><a href="project.html?slug=' + encodeURIComponent(p.slug) + '">' + esc(p.title) + '</a></h4><span class="resume-period">' + esc(p.period || p.year || '') + '</span></div>' +
              '<div class="resume-org">' + esc(p.role || '') + '</div>' +
              (pts.length ? '<ul class="resume-points">' + pts.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
            '</div>';
          }).join('') +
        '</section>' : '') +
        (edu.length ? '<section class="resume-block" id="education">' +
          '<h3>' + icon('award', 15) + ' 教育背景</h3>' +
          edu.map(timelineItem).join('') +
        '</section>' : '') +
        (awardsTop.length ? '<section class="resume-block" id="awards">' +
          '<h3>' + icon('award', 15) + ' 荣誉与里程碑</h3>' +
          awardsTop.map(function (a) {
            return '<div class="resume-item">' +
              '<div class="resume-item-head"><h4>' + esc(a.title || '') + '</h4><span class="resume-period">' + esc(a.date || '') + '</span></div>' +
              (a.issuer ? '<div class="resume-org">' + esc(a.issuer) + '</div>' : '') +
              (a.desc ? '<p style="margin-top:8px;color:var(--ink-2);font-size:14.4px;line-height:1.75">' + esc(a.desc) + '</p>' : '') +
            '</div>';
          }).join('') +
        '</section>' : '') +
        ((profile.skills || []).length ? '<section class="resume-block" id="skills">' +
          '<h3>' + icon('spark', 15) + ' 专业技能</h3>' +
          '<div class="resume-skill-groups">' + profile.skills.map(function (g) {
            return '<div><h5>' + esc(g.group) + '</h5><div class="skill-items">' + (g.items || []).map(function (it) {
              var nm = typeof it === 'string' ? it : it.name;
              return '<span class="skill-pill"><i></i>' + esc(nm) + '</span>';
            }).join('') + '</div></div>';
          }).join('') + '</div>' +
        '</section>' : '');
    });
  });
})();
