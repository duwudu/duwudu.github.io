/* 生成站点视觉素材（SVG 封面 / 头像 / 图标）。运行：node tools/gen-art.mjs */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(root, 'assets/img');
mkdirSync(resolve(OUT, 'covers'), { recursive: true });

const SANS = "'Inter','PingFang SC','Microsoft YaHei','Noto Sans SC','Helvetica Neue',Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman','Songti SC','SimSun',serif";
const MONO = "'JetBrains Mono','Cascadia Code',Consolas,'Courier New',monospace";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function write(rel, svg) {
  writeFileSync(resolve(OUT, rel), svg.trim() + '\n', 'utf8');
  console.log('wrote assets/img/' + rel);
}

/* 点阵 */
function dots(x, y, cols, rows, gap, r, fill, opacity = 1) {
  let out = `<g fill="${fill}" opacity="${opacity}">`;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    out += `<circle cx="${x + i * gap}" cy="${y + j * gap}" r="${r}"/>`;
  }
  return out + '</g>';
}

/* 斜线装饰 */
function hatch(x, y, w, h, gap, stroke, opacity = 0.35, width = 2) {
  let out = `<g stroke="${stroke}" stroke-width="${width}" opacity="${opacity}">`;
  for (let i = -h; i < w; i += gap) out += `<line x1="${x + i}" y1="${y + h}" x2="${x + i + h}" y2="${y}"/>`;
  return out + '</g>';
}

function coverFrame(inner, bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750" role="img">
  <defs>${bg.defs || ''}</defs>
  ${bg.rect}
  ${inner}
</svg>`;
}

/* ============================ Project covers ============================ */

// 01 解馋罐头 — 暖橙海报
{
  const svg = coverFrame(`
    ${dots(860, 70, 9, 4, 26, 3, '#16181d', 0.35)}
    <circle cx="1010" cy="420" r="318" fill="#16181d"/>
    <circle cx="1010" cy="420" r="280" fill="none" stroke="#ff7a45" stroke-width="2" stroke-dasharray="4 12" opacity="0.7"/>
    <circle cx="1010" cy="420" r="196" fill="none" stroke="#ff7a45" stroke-width="26" opacity="0.95"/>
    <text x="1010" y="490" text-anchor="middle" font-family="${SANS}" font-size="200" font-weight="900" fill="#ffb38a">罐</text>
    <g font-family="${MONO}" font-size="21" letter-spacing="5" fill="#16181d">
      <text x="76" y="98">PROJECT / 01 — WECHAT MINI PROGRAM</text>
    </g>
    <rect x="76" y="128" width="44" height="4" fill="#16181d"/>
    <text x="72" y="420" font-family="${SANS}" font-size="142" font-weight="900" letter-spacing="-4" fill="#16181d">解馋罐头</text>
    <text x="76" y="472" font-family="${MONO}" font-size="25" letter-spacing="6" fill="#16181d" opacity="0.82">TAKEOUT CRAVING BLOCKER</text>
    <text x="76" y="552" font-family="${SANS}" font-size="34" font-weight="600" fill="#16181d" opacity="0.86">用沉浸式「假下单」化解点外卖冲动</text>
    <g font-family="${MONO}" font-size="22" fill="#16181d">
      <rect x="76" y="628" width="196" height="54" rx="27" fill="none" stroke="#16181d" stroke-width="2"/>
      <text x="174" y="663" text-anchor="middle">16 道菜品</text>
      <rect x="290" y="628" width="196" height="54" rx="27" fill="none" stroke="#16181d" stroke-width="2"/>
      <text x="388" y="663" text-anchor="middle">12 枚徽章</text>
      <rect x="504" y="628" width="160" height="54" rx="27" fill="#16181d"/>
      <text x="584" y="663" text-anchor="middle" fill="#ff9a62">v6 · 6 轮迭代</text>
    </g>
  `, {
    defs: `<linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a33"/><stop offset="0.55" stop-color="#ff5a1f"/><stop offset="1" stop-color="#e23f05"/></linearGradient>`,
    rect: `<rect width="1200" height="750" fill="url(#g1)"/><circle cx="1010" cy="420" r="420" fill="#fff" opacity="0.04"/>`
  });
  write('covers/takeout.svg', svg);
}

// 02 Studio 编辑器 — 终端窗口
{
  const lines = [
    ['$', 'npm start', 'cmd'],
    ['', '→  本地编辑器  http://localhost:4173/editor', 'out'],
    ['', '', 'gap'],
    ['✓', '已保存  content/posts/hello-world.md', 'ok'],
    ['✓', '已上传  assets/media/demo.mp4  (2.4 MB)', 'ok'],
    ['✓', '已生成  content/posts/index.json', 'ok'],
    ['', '', 'gap'],
    ['$', 'git add -A && git commit -m "post: hello world"', 'cmd'],
    ['$', 'git push origin main', 'cmd'],
    ['', '→  pushed to github.com/duwudu/duwudu.github.io  ↑', 'push'],
    ['', '→  GitHub Pages 正在发布…  done in 24s', 'push']
  ];
  let y = 246;
  let code = '';
  for (const [pre, text, kind] of lines) {
    if (kind === 'gap') { y += 26; continue; }
    const preColor = kind === 'ok' ? '#3ddc97' : kind === 'push' ? '#ff8a5c' : '#ffb057';
    const txColor = kind === 'cmd' ? '#eef1f7' : kind === 'ok' ? '#a9e8cd' : '#b9c2d6';
    code += `<text x="136" y="${y}" font-family="${MONO}" font-size="25" fill="${preColor}" font-weight="700">${esc(pre)}</text>`;
    if (text) code += `<text x="${pre ? 180 : 136}" y="${y}" font-family="${MONO}" font-size="25" fill="${txColor}" xml:space="preserve">${esc(text)}</text>`;
    y += 46;
  }
  const svg = coverFrame(`
    ${hatch(0, 0, 1200, 750, 46, '#ffffff', 0.028, 1.5)}
    <rect x="0" y="0" width="1200" height="750" fill="url(#glow)"/>
    <text x="76" y="96" font-family="${MONO}" font-size="21" letter-spacing="5" fill="#8f9ab0">PROJECT / 02 — OPEN SOURCE TOOL</text>
    <text x="1124" y="96" text-anchor="end" font-family="${MONO}" font-size="21" letter-spacing="3" fill="#ff8a5c">STUDIO</text>
    <rect x="72" y="134" width="1056" height="560" rx="26" fill="#11151d" stroke="#2c3445" stroke-width="2"/>
    <rect x="72" y="134" width="1056" height="62" rx="26" fill="#181d28"/>
    <rect x="72" y="170" width="1056" height="26" fill="#181d28"/>
    <circle cx="112" cy="166" r="8" fill="#ff5f57"/><circle cx="140" cy="166" r="8" fill="#febc2e"/><circle cx="168" cy="166" r="8" fill="#28c840"/>
    <text x="600" y="173" text-anchor="middle" font-family="${MONO}" font-size="19" fill="#7c869b">studio — 本地写作与一键发布</text>
    ${code}
    <rect x="133" y="279" width="13" height="28" fill="#ff8a5c"><animate attributeName="opacity" values="1;0;1" dur="1.1s" repeatCount="indefinite"/></rect>
  `, {
    defs: `<radialGradient id="glow" cx="0.85" cy="0.1" r="0.8"><stop offset="0" stop-color="#ff5a1f" stop-opacity="0.34"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient>
           <radialGradient id="glow2" cx="0.05" cy="1" r="0.7"><stop offset="0" stop-color="#1f4fff" stop-opacity="0.36"/><stop offset="1" stop-color="#1f4fff" stop-opacity="0"/></radialGradient>`,
    rect: `<rect width="1200" height="750" fill="#0c0f15"/><rect width="1200" height="750" fill="url(#glow)"/><rect width="1200" height="750" fill="url(#glow2)"/>`
  });
  write('covers/studio.svg', svg);
}

// 03 个人站点 — 纸张网格
{
  const tiles = [
    [742, 150, 180, 130, '#16181d', '#f3efe6'],
    [946, 150, 190, 130, '#ff5a1f', '#fff'],
    [742, 304, 394, 96, '#1f4fff', '#fff'],
    [742, 424, 188, 186, '#16181d', '#ffb38a'],
    [954, 424, 182, 186, '#e8e2d4', '#16181d']
  ];
  const tileSvg = tiles.map(([x, y, w, h, fill, fg], i) => {
    const label = ['', '', '精选项目 · 01', 'v6', 'CASE'][i] || '';
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${fill}" stroke="#16181d" stroke-width="${fill === '#e8e2d4' ? 2 : 0}"/>` +
      (label ? `<text x="${x + 22}" y="${y + h - 24}" font-family="${MONO}" font-size="${i === 3 ? 46 : 21}" font-weight="700" fill="${fg}">${label}</text>` : '');
  }).join('');
  const svg = coverFrame(`
    ${dots(76, 96, 14, 2, 24, 2.5, '#16181d', 0.25)}
    ${tileSvg}
    <circle cx="1010" cy="588" r="58" fill="#ff5a1f"/>
    <path d="M988 588h44m-16-16 16 16-16 16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="76" y="170" font-family="${MONO}" font-size="21" letter-spacing="5" fill="#16181d" opacity="0.7">PROJECT / 03 — PERSONAL SITE</text>
    <text x="72" y="330" font-family="${SANS}" font-size="118" font-weight="900" letter-spacing="-5" fill="#16181d">duwudu</text>
    <text x="76" y="404" font-family="${SERIF}" font-style="italic" font-size="64" fill="#ff5a1f">.github.io</text>
    <text x="76" y="500" font-family="${SANS}" font-size="36" font-weight="700" fill="#16181d">个人主页 · 博客 · 项目展示</text>
    <text x="76" y="552" font-family="${MONO}" font-size="22" fill="#16181d" opacity="0.65">STATIC SITE + LOCAL EDITOR + ONE-CLICK PUBLISH</text>
    <rect x="76" y="624" width="220" height="54" rx="27" fill="#16181d"/>
    <text x="186" y="659" text-anchor="middle" font-family="${MONO}" font-size="21" fill="#f3efe6">原生三件套</text>
    <rect x="312" y="624" width="180" height="54" rx="27" fill="none" stroke="#16181d" stroke-width="2"/>
    <text x="402" y="659" text-anchor="middle" font-family="${MONO}" font-size="21" fill="#16181d">零依赖</text>
  `, {
    rect: `<rect width="1200" height="750" fill="#f3efe6"/>
           <g stroke="#16181d" stroke-width="1" opacity="0.06"><line x1="620" y1="0" x2="620" y2="750"/><line x1="0" y1="640" x2="1200" y2="640"/></g>`
  });
  write('covers/site.svg', svg);
}

/* ============================ Post covers ============================ */
function postLabel(text, fg) {
  return `<text x="76" y="96" font-family="${MONO}" font-size="21" letter-spacing="5" fill="${fg}" opacity="0.78">${esc(text)}</text>`;
}

// 01 为什么做「不能下单」的外卖小程序
write('covers/post-why.svg', coverFrame(`
  <circle cx="1006" cy="470" r="268" fill="#ff5a1f"/>
  <circle cx="1006" cy="470" r="268" fill="none" stroke="#fff" stroke-width="2" opacity="0.18"/>
  <circle cx="1006" cy="470" r="206" fill="none" stroke="#16181d" stroke-width="2" stroke-dasharray="3 12" stroke-linecap="round"/>
  <text x="1006" y="540" text-anchor="middle" font-family="${SANS}" font-size="170" font-weight="900" fill="#16181d">忍住</text>
  ${dots(76, 150, 10, 3, 24, 2.5, '#ffffff', 0.28)}
  ${postLabel('PRODUCT THINKING — 2026', '#ffb999')}
  <text x="72" y="300" font-family="${SANS}" font-size="78" font-weight="800" fill="#f3efe6">为什么我要做一个</text>
  <text x="72" y="420" font-family="${SANS}" font-size="104" font-weight="900" letter-spacing="-3" fill="#ffb38a">「不能下单」的</text>
  <text x="72" y="534" font-family="${SANS}" font-size="104" font-weight="900" letter-spacing="-3" fill="#f3efe6">外卖小程序</text>
  <text x="76" y="668" font-family="${MONO}" font-size="24" fill="#8f96a8">零真实支付 · 零真实下单 · 只化解冲动</text>
`, {
  defs: `<linearGradient id="bgp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1f29"/><stop offset="1" stop-color="#0e1015"/></linearGradient>`,
  rect: `<rect width="1200" height="750" fill="url(#bgp)"/>`
}));

// 02 半屏弹窗滚不动
write('covers/post-wxss.svg', coverFrame(`
  <g transform="translate(760 120) rotate(6 180 260)">
    <rect x="0" y="0" width="340" height="520" rx="42" fill="#0f1626" stroke="#fff" stroke-width="3" opacity="0.95"/>
    <rect x="130" y="18" width="80" height="12" rx="6" fill="#fff" opacity="0.35"/>
    <rect x="26" y="66" width="120" height="18" rx="9" fill="#fff" opacity="0.5"/>
    <rect x="26" y="102" width="180" height="12" rx="6" fill="#fff" opacity="0.25"/>
    <rect x="0" y="250" width="340" height="270" rx="36" fill="#ffffff"/>
    <rect x="26" y="284" width="150" height="16" rx="8" fill="#1f4fff"/>
    <rect x="26" y="322" width="286" height="12" rx="6" fill="#c9d2ee"/>
    <rect x="26" y="350" width="240" height="12" rx="6" fill="#c9d2ee"/>
    <rect x="26" y="378" width="266" height="12" rx="6" fill="#c9d2ee"/>
    <rect x="26" y="406" width="200" height="12" rx="6" fill="#c9d2ee"/>
    <rect x="26" y="434" width="250" height="12" rx="6" fill="#c9d2ee"/>
    <text x="282" y="482" text-anchor="end" font-family="${MONO}" font-size="17" fill="#ff5a1f">被裁掉了 ↓</text>
  </g>
  <g transform="translate(690 420) rotate(-8)">
    <rect x="0" y="0" width="210" height="64" rx="18" fill="#ff5a1f"/>
    <text x="105" y="41" text-anchor="middle" font-family="${MONO}" font-size="25" font-weight="700" fill="#fff">height: 0</text>
  </g>
  ${postLabel('WXSS — DEBUG NOTES', '#d6e0ff')}
  <text x="72" y="316" font-family="${SANS}" font-size="128" font-weight="900" letter-spacing="-5" fill="#ffffff">滚不动？</text>
  <text x="74" y="424" font-family="${SANS}" font-size="66" font-weight="800" letter-spacing="-2" fill="#d9e2ff">半屏弹窗的</text>
  <text x="74" y="508" font-family="${SANS}" font-size="66" font-weight="800" letter-spacing="-2" fill="#ffffff">高度基准排查</text>
  <text x="76" y="662" font-family="${MONO}" font-size="23" fill="#b9c8ff">max-height 没有基准 · flex: 1 需要 height: 0</text>
`, {
  defs: `<linearGradient id="bgb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b3fe0"/><stop offset="1" stop-color="#3f66ff"/></linearGradient>`,
  rect: `<rect width="1200" height="750" fill="url(#bgb)"/><circle cx="120" cy="700" r="300" fill="#fff" opacity="0.05"/>`
}));

// 03 138 条断言
write('covers/post-138.svg', coverFrame(`
  ${dots(880, 76, 11, 3, 24, 2.5, '#16181d', 0.22)}
  <text x="64" y="470" font-family="${SERIF}" font-size="360" font-weight="700" fill="#16181d" letter-spacing="-14">138</text>
  <path d="M78 560 C 260 520, 470 610, 720 548" fill="none" stroke="#ff5a1f" stroke-width="14" stroke-linecap="round"/>
  <text x="800" y="300" font-family="${SANS}" font-size="66" font-weight="900" fill="#16181d">条断言</text>
  <text x="802" y="356" font-family="${SANS}" font-size="30" font-weight="600" fill="#4c5260">12 组冒烟测试 · 全部通过</text>
  <g font-family="${MONO}" font-size="22" fill="#16181d">
    <circle cx="818" cy="428" r="17" fill="#0e9f6e"/><path d="m810 428 6 6 10-12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="850" y="436">容量联动 · 44 条</text>
    <circle cx="818" cy="484" r="17" fill="#0e9f6e"/><path d="m810 484 6 6 10-12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="850" y="492">券与积分 · 32 条</text>
    <circle cx="818" cy="540" r="17" fill="#0e9f6e"/><path d="m810 540 6 6 10-12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="850" y="548">静态规则 · 20 个 JS 语法</text>
    <circle cx="818" cy="596" r="17" fill="#ff5a1f"/><path d="m810 596 6 6 10-12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="850" y="604">零依赖 · 一个 node 命令</text>
  </g>
  ${postLabel('TESTING — ZERO DEPENDENCY SMOKE TEST', '#4c5260')}
  <text x="76" y="706" font-family="${MONO}" font-size="22" fill="#4c5260">node tools/smoke-test.js — 138 assertions passed</text>
`, {
  rect: `<rect width="1200" height="750" fill="#f1ece1"/>
         <g stroke="#16181d" stroke-width="1" opacity="0.07"><line x1="0" y1="628" x2="1200" y2="628"/></g>`
}));

// 04 零依赖静态博客编辑器
write('covers/post-editor.svg', coverFrame(`
  <circle cx="1010" cy="130" r="230" fill="#ff5a1f" opacity="0.9"/>
  <circle cx="1010" cy="130" r="300" fill="none" stroke="#ff5a1f" stroke-width="2" opacity="0.35"/>
  ${hatch(0, 520, 1200, 230, 36, '#ffffff', 0.04, 1.5)}
  ${postLabel('BUILD IN PUBLIC — NODE.JS', '#9aa3b8')}
  <text x="70" y="318" font-family="${SANS}" font-size="150" font-weight="900" letter-spacing="-6" fill="#f3efe6">零依赖</text>
  <text x="74" y="430" font-family="${SANS}" font-size="88" font-weight="850" letter-spacing="-3" fill="#ffb38a">静态博客编辑器</text>
  <text x="76" y="498" font-family="${MONO}" font-size="25" fill="#a9b2c6">NO BUILD · NO FRAMEWORK · ONE COMMAND TO PUSH</text>
  <g transform="translate(76 560)">
    <rect x="0" y="0" width="430" height="96" rx="20" fill="#171c26" stroke="#2c3445" stroke-width="2"/>
    <text x="28" y="40" font-family="${MONO}" font-size="19" fill="#7c869b">终端 · 一键发布</text>
    <text x="28" y="74" font-family="${MONO}" font-size="23" fill="#eef1f7">$ <tspan fill="#3ddc97">npm start</tspan> → git push</text>
  </g>
  <g transform="translate(540 560)">
    <rect x="0" y="0" width="586" height="96" rx="20" fill="#171c26" stroke="#2c3445" stroke-width="2"/>
    <text x="28" y="40" font-family="${MONO}" font-size="19" fill="#7c869b">API · 本地服务（仅监听 127.0.0.1）</text>
    <text x="28" y="74" font-family="${MONO}" font-size="21" fill="#eef1f7">/api/save  /api/upload  /api/publish</text>
  </g>
`, {
  defs: `<linearGradient id="bge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12151c"/><stop offset="1" stop-color="#0a0c11"/></linearGradient>
         <radialGradient id="ge" cx="0.1" cy="0.95" r="0.7"><stop offset="0" stop-color="#1f4fff" stop-opacity="0.4"/><stop offset="1" stop-color="#1f4fff" stop-opacity="0"/></radialGradient>`,
  rect: `<rect width="1200" height="750" fill="url(#bge)"/><rect width="1200" height="750" fill="url(#ge)"/>`
}));

// 05 v6 复盘
write('covers/post-v6.svg', coverFrame(`
  ${dots(880, 560, 12, 4, 24, 3, '#16181d', 0.3)}
  <text x="600" y="560" text-anchor="middle" font-family="${SERIF}" font-style="italic" font-size="420" font-weight="700" fill="#16181d" letter-spacing="-12">v6</text>
  <text x="76" y="96" font-family="${MONO}" font-size="21" letter-spacing="5" fill="#16181d">ITERATION NOTES — 2026.11</text>
  <text x="76" y="196" font-family="${SANS}" font-size="70" font-weight="900" fill="#16181d">第四轮优化复盘</text>
  <text x="76" y="252" font-family="${SANS}" font-size="30" font-weight="600" fill="#16181d" opacity="0.78">四个细节，把体验拉回正轨</text>
  <g font-family="${MONO}" font-size="21" fill="#16181d">
    <rect x="76" y="652" width="238" height="52" rx="26" fill="#16181d"/><text x="195" y="686" text-anchor="middle" fill="#ffb38a">01 口味联动</text>
    <rect x="330" y="652" width="238" height="52" rx="26" fill="#16181d"/><text x="449" y="686" text-anchor="middle" fill="#ffb38a">02 奖牌弹窗</text>
    <rect x="584" y="652" width="238" height="52" rx="26" fill="#16181d"/><text x="703" y="686" text-anchor="middle" fill="#ffb38a">03 侧栏选餐</text>
    <rect x="838" y="652" width="238" height="52" rx="26" fill="#f3efe6"/><text x="957" y="686" text-anchor="middle" fill="#16181d">04 滚动修复</text>
  </g>
`, {
  defs: `<linearGradient id="bgv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a33"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient>`,
  rect: `<rect width="1200" height="750" fill="url(#bgv)"/>`
}));

// 默认封面
write('covers/default.svg', coverFrame(`
  ${dots(860, 80, 10, 4, 24, 3, '#ffffff', 0.16)}
  ${postLabel('AI HAO — PORTFOLIO', '#ffb38a')}
  <text x="70" y="380" font-family="${SANS}" font-size="138" font-weight="900" letter-spacing="-5" fill="#f3efe6">把想法做成</text>
  <text x="72" y="500" font-family="${SERIF}" font-style="italic" font-size="112" fill="#ff8a5c">能被使用的东西。</text>
`, {
  defs: `<linearGradient id="bgd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1f29"/><stop offset="1" stop-color="#0e1015"/></linearGradient>`,
  rect: `<rect width="1200" height="750" fill="url(#bgd)"/>`
}));

/* ============================ Avatar / Favicon ============================ */
write('avatar.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 940" width="800" height="940" role="img" aria-label="Ai Hao 的头像">
  <defs>
    <linearGradient id="abg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c212c"/><stop offset="0.55" stop-color="#12151d"/><stop offset="1" stop-color="#0a0c11"/></linearGradient>
    <radialGradient id="aorange" cx="0.78" cy="0.2" r="0.62"><stop offset="0" stop-color="#ff6a2b"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient>
    <radialGradient id="ablue" cx="0.1" cy="0.92" r="0.6"><stop offset="0" stop-color="#2a55ff" stop-opacity="0.62"/><stop offset="1" stop-color="#2a55ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="aring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient>
  </defs>
  <rect width="800" height="940" fill="url(#abg)"/>
  <rect width="800" height="940" fill="url(#aorange)"/>
  <rect width="800" height="940" fill="url(#ablue)"/>
  <g stroke="#ffffff" stroke-width="1" opacity="0.06">
    <line x1="0" y1="235" x2="800" y2="235"/><line x1="0" y1="470" x2="800" y2="470"/><line x1="0" y1="705" x2="800" y2="705"/>
    <line x1="200" y1="0" x2="200" y2="940"/><line x1="400" y1="0" x2="400" y2="940"/><line x1="600" y1="0" x2="600" y2="940"/>
  </g>
  <circle cx="560" cy="250" r="268" fill="none" stroke="url(#aring)" stroke-width="46" opacity="0.95"/>
  <circle cx="560" cy="250" r="312" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="2 14" stroke-linecap="round" opacity="0.45"/>
  <text x="86" y="560" font-family="${SERIF}" font-style="italic" font-weight="700" font-size="330" fill="#f3efe6" letter-spacing="-14">AH</text>
  <text x="96" y="640" font-family="${MONO}" font-size="26" letter-spacing="8" fill="#ffb38a">AI HAO</text>
  <text x="96" y="684" font-family="${MONO}" font-size="21" letter-spacing="4" fill="#8f96a8">INDEPENDENT DEVELOPER</text>
  <g transform="translate(96 760)">
    <rect x="0" y="0" width="336" height="62" rx="31" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.18)"/>
    <circle cx="34" cy="31" r="7" fill="#3ddc97"/>
    <text x="54" y="39" font-family="${MONO}" font-size="20" fill="#e9e6df">OPEN TO WORK · 2026</text>
  </g>
  <g transform="translate(620 812)" font-family="${MONO}" font-size="19" fill="#8f96a8" text-anchor="end">
    <text x="0" y="0">github.com/duwudu</text>
  </g>
</svg>`);

write('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="16" fill="#ff5a1f"/>
  <path d="M14 46 26.5 17h5L44 46h-7.4l-2.5-6.4H23.6L21.1 46zm11.2-12.2h6l-3-7.8z" fill="#fff"/>
  <circle cx="47" cy="18" r="4" fill="#16181d"/>
</svg>`);

console.log('done.');
