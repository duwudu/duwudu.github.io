---
title: 半屏弹窗滚不动：一次 WXSS 高度基准的排查笔记
slug: wxss-half-screen-scroll-fix
date: 2026-11-12
updated: 2026-11-12
tags: ["微信小程序", "WXSS", "踩坑"]
cover: assets/img/covers/post-wxss.svg
excerpt: 五个半屏面板同时出现「内容被裁掉、手势滚不动」，根因却只有一句话：只写了 max-height，没有给 flex 子项一个确定的高度基准。
pinned: false
draft: false
---

v6 的最后一个 bug 很不起眼：小票、规格弹窗、图鉴、兑换、选券——**五个半屏面板的内容一旦变长，就无法上滑看完整**。手指在屏幕上划，列表纹丝不动，像被谁按住了。

更迷惑的是：它们之前都好好的。这一轮只是往小票里加了几行明细，问题就集中爆发了。

## 现象与第一反应

打开 `receipt-sheet` 的 WXSS，最初的面板结构大概是这样的：

```html
<view class="mask" catchtouchmove="noop">
  <view class="panel">
    <view class="sheet-head">忍住凭证</view>
    <scroll-view scroll-y class="sheet-scroll">
      <!-- 小票明细 -->
    </scroll-view>
  </view>
</view>
```

```css
.mask {
  position: fixed; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, .6);
}
.panel {
  max-height: 78vh;        /* 注意：只是 max-height */
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 32rpx 32rpx 0 0;
  background: #fff;
}
.sheet-scroll {
  flex: 1;                 /* 注意：没有 height 基准 */
  min-height: 0;
}
```

第一反应是 `scroll-view` 没写 `height`。于是加上 `height: 100%`，无效；改成固定 `height: 600rpx`，能滚了，但内容短时底部一大片空白，内容长时又被截断。

## 根因：`max-height` 不是高度

把布局拆开看就清楚了。在小程序的渲染里，`scroll-view` 要成为可滚动容器，需要一个**确定的高度**；而 flex 子项的 `flex: 1` 在父容器高度不确定时，只会被内容撑开。

`.panel` 只写了 `max-height: 78vh`，它的高度是「内容有多高就多高，但不超过 78vh」。对 `.sheet-scroll` 来说：

- 父容器没有确定高度 → `flex: 1` 没有可分配的空间；
- 没有 `height: 0` / `min-height: 0` 基准 → 子项按内容撑开，撑出 `.panel` 后被 `overflow: hidden` 一刀裁掉；
- 被裁掉的部分既不在滚动容器里，也不可滚动 —— 于是「滚不动」。

| 写法 | 父高度类型 | `flex: 1` 子项 | 结果 |
| --- | --- | --- | --- |
| `.panel { max-height: 78vh }` | 不确定（上限而已） | 按内容撑开 | 超出被 `overflow: hidden` 裁掉，滚不动 |
| `.panel { height: 78vh }` | 确定 | 分配到剩余空间 | 可滚动，但短内容底部留白 |
| `.panel { height: 78vh }` + 内容自适应 | 确定 | 分配到剩余空间 | 推荐，面板固定占 78vh，内部滚动 |

## 统一修复

既然半屏面板本身就应该占据固定的屏幕比例，那不如直接给一个**明确的高度**，再把滚动区的高度基准钉死：

```css
.mask {
  position: fixed; left: 0; right: 0; bottom: 0;
  height: 78vh;                 /* 明确高度，而不是 max-height */
  overflow: hidden;
}
.panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 32rpx 32rpx 0 0;
  background: #fff;
}
.sheet-scroll {
  flex: 1 1 auto;
  height: 0;                    /* 关键：给 flex 子项一个零基准 */
  min-height: 0;
}
```

这次一次性修了 5 处半屏面板：

- `components/receipt-sheet`（小票）
- `components/spec-sheet`（规格选择，麻辣烫有 5 组选项，最长的列表）
- `pages/mine` 的图鉴面板、兑换面板
- `pages/checkout` 的选券面板

> [!TIP]
> 规则可以浓缩成一句话：**凡是内部有 `scroll-view` 的半屏面板，面板本身要有一个 `vh` 高度，滚动区必须带 `height: 0`。**

## 把规则写进自检脚本

这类问题的麻烦之处在于「改别的地方时又悄悄回来」。所以我把这条规则加进了 `tools/self-check.js` 的第 6 组静态检查：

```js
// 6. 半屏面板滚动高度基准
// ① 所有带 scroll-y 的 class，必须在 WXSS 里有明确的 height 声明
// ② 所有含 .mask 的 WXSS，必须出现 vh 高度，且滚动区含 height: 0
const scrollClasses = collectScrollViewClasses();
for (const cls of scrollClasses) {
  assertHasRule(cls, /(^|[;{\s])height\s*:\s*[^;]+;/, `${cls} 缺少明确 height`);
}
for (const file of listWxssFilesWithMask()) {
  const css = read(file);
  assert(/\.mask\s*\{[^}]*height\s*:\s*\d+(\.\d+)?vh/.test(css), `${file}: .mask 缺少 vh 高度`);
  assert(/height\s*:\s*0\b/.test(css), `${file}: 滚动区缺少 height: 0 基准`);
}
```

脚本不依赖任何包，`node tools/self-check.js` 几秒钟就能跑完：20 个 JS 语法、13 个 JSON、16 张菜品图、6 个 tabBar 图标、3 个组件四件套、usingComponents 路径、WXML 事件绑定，再加上这组滚动规则。

## 一点经验

- `max-height` 只能限制「最多多高」，**不能** 作为子元素百分比高度或 `flex: 1` 的计算基准；
- 在 `overflow: hidden` 的 flex 容器里，滚动区最好显式写 `height: 0; min-height: 0; flex: 1`，让它从零开始被拉伸；
- 修完一个面板别急着关工单——同一套写法往往复制粘贴了好几处，这次就是 5 个地方一起中招；
- 把踩过的坑写成**可执行的规则**，比写在文档里更可靠。

半屏面板最终没有新增任何组件或页面，只是把高度基准补齐，五个面板就都恢复了正常滚动。有时候 bug 的解法不是加代码，而是把 CSS 里的「模糊」换成「确定」。
