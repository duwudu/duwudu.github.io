/*!
 * site.js — 全站共享：导航 / 页脚 / 主题 / 灯箱 / 代码复制 / 数据加载
 */
(function () {
  'use strict';

  var NAV = [
    { id: 'home', label: '首页', href: 'index.html' },
    { id: 'projects', label: '项目', href: 'projects.html' },
    { id: 'blog', label: '博客', href: 'blog.html' },
    { id: 'csdn', label: '专栏', href: 'csdn.html' },
    { id: 'awards', label: '荣誉', href: 'awards.html' },
    { id: 'repos', label: '仓库', href: 'repos.html' },
    { id: 'resume', label: '简历', href: 'resume.html' }
  ];

  var ICONS = {
    github: '<path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/>',
    mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    'arrow-up-right': '<path d="M7 17 17 7M9 7h8v8"/>',
    'arrow-right': '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    'arrow-left': '<path d="M20 12H5m6 6-6-6 6-6"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
    moon: '<path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7.5V12l3 2"/>',
    tag: '<path d="M3.5 11.2V4.5a1 1 0 0 1 1-1h6.7a1 1 0 0 1 .7.3l8.4 8.4a1.4 1.4 0 0 1 0 2l-6.4 6.4a1.4 1.4 0 0 1-2 0l-8.4-8.4a1 1 0 0 1-.3-.7z"/><circle cx="8" cy="8" r="1.4"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
    print: '<path d="M7 8V3.5h10V8M7 17.5H4.5a1.5 1.5 0 0 1-1.5-1.5v-6a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 10v6a1.5 1.5 0 0 1-1.5 1.5H17"/><rect x="7" y="14" width="10" height="6.5" rx="1"/>',
    download: '<path d="M12 3.5v11m0 0 4.2-4.2M12 14.5l-4.2-4.2M4.5 19.5h15"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.6 4.6"/>',
    code: '<path d="m8.5 7.5-5 4.5 5 4.5M15.5 7.5l5 4.5-5 4.5M13.5 5l-3 14"/>',
    star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>',
    fork: '<circle cx="6" cy="5" r="2.2"/><circle cx="18" cy="5" r="2.2"/><circle cx="12" cy="19" r="2.2"/><path d="M6 7.2v3.3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7.2M12 12.5v4.3"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5"/>',
    location: '<path d="M12 21s7-6.1 7-11.3A7 7 0 0 0 5 9.7C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.7" r="2.5"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.8 7 5.3-3 5.3 3-1.8-7"/>',
    spark: '<path d="M12 2.5 14 9l6.5 2-6.5 2-2 6.5-2-6.5L3.5 11 10 9z"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="m13.5 6.5 3 3"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'
  };

  function icon(name, size) {
    var body = ICONS[name] || ICONS.spark;
    var s = size || 18;
    return '<svg class="ico ico-' + name + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(input, style) {
    if (!input) return '';
    var d = new Date(String(input).length <= 10 ? input + 'T00:00:00' : input);
    if (isNaN(d.getTime())) return String(input);
    var y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate();
    if (style === 'dot') return y + '.' + String(m).padStart(2, '0') + '.' + String(dd).padStart(2, '0');
    if (style === 'cn') return y + ' 年 ' + m + ' 月 ' + dd + ' 日';
    if (style === 'ym') return y + '.' + String(m).padStart(2, '0');
    return y + '-' + String(m).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
  }

  function fetchJSON(url, fallback) {
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.json(); })
      .catch(function (err) {
        console.warn('[site] 加载失败:', url, err.message);
        return fallback !== undefined ? fallback : null;
      });
  }
  function fetchText(url, fallback) {
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.text(); })
      .catch(function (err) {
        console.warn('[site] 加载失败:', url, err.message);
        return fallback !== undefined ? fallback : '';
      });
  }

  /* ---------------------------- 主题 ---------------------------- */
  var THEME_KEY = 'ah-theme';
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'light';
  }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignore */ }
    var btn = document.getElementById('themeToggle');
    if (btn) {
      btn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon', 18);
      btn.setAttribute('aria-label', t === 'dark' ? '切换到浅色模式' : '切换到深色模式');
      btn.setAttribute('title', t === 'dark' ? '浅色模式' : '深色模式');
    }
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    if (!saved) {
      saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    applyTheme(saved);
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('#themeToggle');
      if (btn) applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  /* ---------------------------- 布局 ---------------------------- */
  var siteCache = null;
  function renderHeader(active, site) {
    var host = document.getElementById('siteHeader');
    if (!host) return;
    var name = site.name || 'Ai Hao';
    var logo = site.logoText || 'AH';
    var links = NAV.map(function (n) {
      return '<a class="nav-link' + (n.id === active ? ' is-active' : '') + '" href="' + n.href + '"' + (n.id === active ? ' aria-current="page"' : '') + '>' + n.label + '</a>';
    }).join('');
    host.className = 'site-header';
    host.innerHTML =
      '<div class="container header-inner">' +
        '<a class="brand" href="index.html" aria-label="' + esc(name) + ' 首页">' +
          '<span class="brand-mark">' + esc(logo) + '</span>' +
          '<span class="brand-text">' + esc(name) + '<i>.</i></span>' +
        '</a>' +
        '<nav class="site-nav" id="siteNav" aria-label="主导航">' + links + '</nav>' +
        '<div class="header-actions">' +
          '<button class="icon-btn" id="themeToggle" type="button" aria-label="切换主题"></button>' +
          '<a class="btn btn-sm btn-ink header-cta" href="resume.html">查看简历 ' + icon('arrow-up-right', 15) + '</a>' +
          '<button class="icon-btn menu-btn" id="menuToggle" type="button" aria-label="打开菜单" aria-expanded="false">' + icon('menu', 20) + '</button>' +
        '</div>' +
      '</div>';
    applyTheme(currentTheme());
    var toggle = document.getElementById('menuToggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = document.body.classList.toggle('nav-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.innerHTML = icon(open ? 'close' : 'menu', 20);
      });
      document.getElementById('siteNav').addEventListener('click', function (e) {
        if (e.target.closest('a')) {
          document.body.classList.remove('nav-open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.innerHTML = icon('menu', 20);
        }
      });
    }
  }

  function renderFooter(site, profile) {
    var host = document.getElementById('siteFooter');
    if (!host) return;
    var name = site.name || 'Ai Hao';
    var year = new Date().getFullYear();
    host.className = 'site-footer';
    host.innerHTML =
      '<div class="container">' +
        '<div class="footer-cta">' +
          '<div>' +
            '<span class="eyebrow">Let\'s talk</span>' +
            '<h2>有想法？<em>一起聊聊。</em></h2>' +
          '</div>' +
          '<div class="footer-cta-actions">' +
            '<a class="btn btn-accent" href="mailto:' + esc((profile && profile.email) || '') + '">' + icon('mail', 17) + ' 发一封邮件</a>' +
            '<a class="btn btn-line" href="' + esc((profile && profile.github) || 'https://github.com/duwudu') + '" target="_blank" rel="noopener">' + icon('github', 17) + ' GitHub</a>' +
          '</div>' +
        '</div>' +
        '<div class="footer-top">' +
          '<div class="footer-brand">' +
            '<a class="brand" href="index.html"><span class="brand-mark">' + esc(site.logoText || 'AH') + '</span><span class="brand-text">' + esc(name) + '<i>.</i></span></a>' +
            '<p class="footer-slogan">' + esc(site.slogan || '') + '</p>' +
            '<div class="footer-social">' +
              '<a class="icon-btn" href="' + esc((profile && profile.github) || 'https://github.com/duwudu') + '" target="_blank" rel="noopener" aria-label="GitHub">' + icon('github', 18) + '</a>' +
              '<a class="icon-btn" href="mailto:' + esc((profile && profile.email) || '') + '" aria-label="Email">' + icon('mail', 18) + '</a>' +
            '</div>' +
          '</div>' +
          '<div class="footer-cols">' +
            '<div class="footer-col"><h4>导航</h4>' + NAV.map(function (n) { return '<a href="' + n.href + '">' + n.label + '</a>'; }).join('') + '</div>' +
            '<div class="footer-col"><h4>内容</h4>' +
              '<a href="projects.html">项目案例</a><a href="blog.html">技术博客</a><a href="awards.html">荣誉里程碑</a><a href="repos.html">开源仓库</a>' +
            '</div>' +
            '<div class="footer-col"><h4>工具</h4>' +
              '<a href="editor.html">本地写作编辑器</a><a href="https://github.com/' + esc(site.githubUser || 'duwudu') + '/duwudu.github.io" target="_blank" rel="noopener">站点源码</a><a href="README.md" target="_blank" rel="noopener">使用文档</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="footer-bottom">' +
          '<span>© ' + year + ' ' + esc(name) + ' · ' + esc(site.footerNote || '用原生 HTML / CSS / JS 手工搭建') + '</span>' +
          '<span class="footer-meta">' + icon('location', 14) + ' ' + esc(site.location || '中国') + ' · Hosted on GitHub Pages</span>' +
        '</div>' +
      '</div>';
  }

  /* ---------------------------- 全局交互 ---------------------------- */
  function bindGlobalUI() {
    // 代码复制
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-copy-code]');
      if (btn) {
        var block = btn.closest('.code-block');
        var code = block && block.querySelector('code');
        if (!code) return;
        var text = code.textContent;
        var done = function () {
          btn.textContent = '已复制';
          btn.classList.add('is-done');
          setTimeout(function () { btn.textContent = '复制'; btn.classList.remove('is-done'); }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
        } else fallbackCopy(text, done);
      }
    });

    // 灯箱
    var lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.id = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = '<button class="lightbox-close" type="button" aria-label="关闭">' + icon('close', 22) + '</button>' +
      '<figure class="lightbox-figure"><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(lb);
    var lbImg = lb.querySelector('img');
    var lbCap = lb.querySelector('figcaption');

    function openLightbox(src, caption) {
      lbImg.src = src;
      lbImg.alt = caption || '';
      lbCap.textContent = caption || '';
      lbCap.style.display = caption ? '' : 'none';
      lb.classList.add('is-open');
      document.documentElement.style.overflow = 'hidden';
    }
    function closeLightbox() {
      lb.classList.remove('is-open');
      document.documentElement.style.overflow = '';
      setTimeout(function () { if (!lb.classList.contains('is-open')) lbImg.removeAttribute('src'); }, 250);
    }
    document.addEventListener('click', function (e) {
      var link = e.target.closest && e.target.closest('.lightbox-link');
      if (link) {
        // 页面内带 data-lightbox-off 的链接（如外链图片）不拦截
        e.preventDefault();
        openLightbox(link.getAttribute('href'), link.getAttribute('data-caption') || '');
        return;
      }
      var card = e.target.closest && e.target.closest('[data-open-media]');
      if (card) {
        openLightbox(card.getAttribute('data-open-media'), card.getAttribute('data-caption') || '');
        return;
      }
      if (e.target.closest && (e.target.closest('.lightbox-close') || e.target === lb)) closeLightbox();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLightbox();
    });

    // 滚动出现动画
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
      document.querySelectorAll('[data-reveal]').forEach(function (el) { io.observe(el); });
      window.Site._observeReveal = function (root) {
        (root || document).querySelectorAll('[data-reveal]:not(.is-in)').forEach(function (el) { io.observe(el); });
      };
    } else {
      document.querySelectorAll('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
      window.Site._observeReveal = function () {};
    }

    // 头部滚动状态
    var header = document.getElementById('siteHeader');
    if (header) {
      var onScroll = function () {
        header.classList.toggle('is-scrolled', window.scrollY > 8);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    // 回到顶部
    var top = document.createElement('button');
    top.className = 'to-top';
    top.type = 'button';
    top.setAttribute('aria-label', '回到顶部');
    top.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(top);
    window.addEventListener('scroll', function () { top.classList.toggle('is-show', window.scrollY > 600); }, { passive: true });
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done && done(); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  function observeReveal(root) { if (window.Site && window.Site._observeReveal) window.Site._observeReveal(root); }

  /* ---------------------------- 复用卡片 ---------------------------- */
  function postCard(post, opts) {
    opts = opts || {};
    var url = 'post.html?slug=' + encodeURIComponent(post.slug);
    var tags = (post.tags || []).slice(0, 2).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    return '<article class="post-card"' + (opts.reveal ? ' data-reveal' : '') + '>' +
      '<a class="post-cover" href="' + url + '" aria-label="' + esc(post.title) + '">' +
        '<img src="' + esc(post.cover || 'assets/img/covers/default.svg') + '" alt="' + esc(post.title) + '" loading="lazy">' +
        (post.pinned ? '<span class="pin">' + icon('star', 12) + ' 置顶</span>' : '') +
      '</a>' +
      '<div class="post-body">' +
        '<div class="post-meta">' +
          '<span>' + icon('calendar', 13) + fmtDate(post.date, 'dot') + '</span>' +
          '<span>' + icon('clock', 13) + (post.readingTime || 1) + ' 分钟阅读</span>' +
        '</div>' +
        '<h3 class="post-title"><a href="' + url + '">' + esc(post.title) + '</a></h3>' +
        '<p class="post-excerpt">' + esc(post.excerpt || '') + '</p>' +
        '<div class="post-foot">' +
          '<span class="post-tags-inline">' + tags + '</span>' +
          '<a class="read-more" href="' + url + '">阅读全文 ' + icon('arrow-right', 14) + '</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function awardMini(a, i) {
    return '<article class="award-mini" data-reveal>' +
      '<div class="am-icon">' + icon('award', 20) + '</div>' +
      '<div class="am-date">' + esc(a.date || '') + (a.type ? ' · ' + esc(a.type) : '') + '</div>' +
      '<h3>' + esc(a.title || '') + '</h3>' +
      '<p>' + esc(a.desc || '').slice(0, 96) + (String(a.desc || '').length > 96 ? '…' : '') + '</p>' +
    '</article>';
  }

  /* ---------------------------- 启动 ---------------------------- */
  var readyResolve;
  var ready = new Promise(function (res) { readyResolve = res; });

  function boot() {
    initTheme();
    var page = document.body.getAttribute('data-page') || '';
    var pSite = fetchJSON('content/site.json', {});
    var pProfile = fetchJSON('content/profile.json', {});
    Promise.all([pSite, pProfile]).then(function (arr) {
      siteCache = arr[0] || {};
      var profile = arr[1] || {};
      if (page === 'home' && siteCache.title) document.title = siteCache.title;
      renderHeader(page, siteCache, profile);
      renderFooter(siteCache, profile);
      bindGlobalUI();
      readyResolve({ site: siteCache, profile: profile });
      document.dispatchEvent(new CustomEvent('site:ready', { detail: { site: siteCache, profile: profile } }));
    });
  }

  window.Site = {
    NAV: NAV,
    icon: icon,
    esc: esc,
    fmtDate: fmtDate,
    fetchJSON: fetchJSON,
    fetchText: fetchText,
    observeReveal: observeReveal,
    postCard: postCard,
    awardMini: awardMini,
    get site() { return siteCache; },
    ready: ready,
    query: function (key) { return new URLSearchParams(location.search).get(key); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
