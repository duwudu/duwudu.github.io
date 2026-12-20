---
title: 零依赖冒烟测试：用 138 条断言守住一个小程序
slug: 138-assertions-smoke-test
date: 2026-11-08
updated: 2026-11-12
tags: ["测试", "工程化", "Node.js"]
cover: assets/img/covers/post-138.svg
excerpt: 没有 Jest，没有构建链，只有 Node 和一个三百多行的脚本——它 mock 了 wx / App / Component，把券、积分、成就、规格联动的核心逻辑全部跑了一遍。
pinned: false
draft: false
---

「解馋罐头」是一个原生微信小程序：没有 npm 依赖、没有 TypeScript、没有构建步骤。好处是简单，坏处是——**没有任何现成的测试工具能直接用**。

每轮迭代我都会改到计价、优惠券、成就这些核心逻辑。改完在微信开发者工具里手点一遍？v6 一次改了四个模块，手点根本覆盖不过来。于是我用一个周末写了 `tools/smoke-test.js`：一个纯 Node 脚本，12 组测试、138 条断言，零依赖。

## 为什么不用 Jest

不是 Jest 不好，而是对这个项目来说成本不划算：

- 小程序代码大量使用 `wx.*`、`App()`、`Component()`、`getApp()` 这些全局运行时，测试框架也要 mock 一遍；
- 引入 npm 就意味着 `node_modules`、配置文件和「怎么跑测试」的说明；
- 我需要的不是覆盖率报告，而是**每次改完核心逻辑，30 秒内知道有没有把旧的规则改坏**。

所以脚本只做三件事：造一个假的运行时、把真实业务模块加载进来、跑断言。

## 第一步：给小程序造一个假运行时

核心思路是「在 `require` 之前，把模块会碰到的全局对象放到 `global` 上」。需要 mock 的东西并不多：

```js
// tools/smoke-test.js（节选）
const store = new Map();
global.wx = {
  getStorageSync: (k) => (store.has(k) ? JSON.parse(store.get(k)) : ''),
  setStorageSync: (k, v) => store.set(k, JSON.stringify(v)),
  removeStorageSync: (k) => store.delete(k),
  showToast: () => {},
  cloud: { init: () => {}, callFunction: () => Promise.resolve({ result: null }) },
};
global.App = (config) => { global.__app = Object.assign({}, config, { globalData: config.globalData || {} }); };
global.getApp = () => global.__app;
global.Component = (config) => { global.__components.push(config); };
```

服务层的模块大多只依赖 `wx.getStorageSync / setStorageSync`，所以一个 `Map` 就能跑起来。云函数部分（`services/craving.js`）在拿不到 `wx.cloud` 结果时会自动降级到本地记录——这本来就是线上的兜底逻辑，测试时刚好复用。

## 第二步：写一个最小断言器

不需要 `expect` 的几十种匹配器，够用就行：

```js
let passed = 0, failed = 0;
const failures = [];
function assert(cond, msg) {
  if (cond) { passed++; return; }
  failed++;
  failures.push(msg);
}
function eq(actual, expected, msg) {
  assert(JSON.stringify(actual) === JSON.stringify(expected),
    `${msg}（期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}）`);
}
```

每组的写法就是「准备状态 → 调真实函数 → 断言结果」：

```js
// 第 12 组：容量联动（节选）
const { buildCartItem } = require('../services/data.js');
const item = buildCartItem({
  dishId: 'icecream',
  spec: { 规格: '双球', 口味: ['香草', '巧克力'] },
});
eq(item.specText, '双球 / 香草 + 巧克力', '双球双口味规格文案');
assert(item.cartKey.includes('双球'), 'cartKey 需包含规格，避免不同组合合并');
```

## 12 组测试都测了什么

到 v6 结束，脚本里一共 12 组、138 条断言，全部通过：

| 组别 | 关注点 | 代表断言 |
| --- | --- | --- |
| 1–2 | 菜品数据与计价 | 16 道菜 `minPrice` 正确；全量断言不存在 `-¥` 文案 |
| 3–4 | 规格单选 / 多选 | `gm` 多选加料叠加价格与热量；`maxKey` 容量联动 |
| 5–6 | 券实例制 | 同一模板可持有多张；`calcDiscount` 按门槛计算 |
| 7 | 积分规则 | 每单 +10、每省 ¥10 再 +1、连续每天 +2（上限 7 天） |
| 8–9 | 成就与图鉴 | 12 枚徽章判定口径；里程碑徽章解锁只发一次券 |
| 10 | 小票与合并 | `mergeRecords` 优先本地小票，字段完整 |
| 11 | 滚动 CSS 回归 | 5 处半屏面板具备 `height` 与 `height: 0` 基准 |
| 12 | v6 容量联动全链路 | 44 条：单/双/三球切换裁剪、上限替换、至少保留 1 项 |

其中第 12 组是 v6 新增的，也是单组断言最多的：冰激凌的「球数 ↔ 口味数」联动涉及切换球数时自动裁剪、达到上限再选时替换最早选中项、至少保留一个口味三种分支，每一种都要求计价、热量和 `cartKey` 同时正确。手点一遍至少要十分钟，脚本跑完不到一秒。

## 与静态自检组成两道闸门

除了逻辑冒烟，还有 `tools/self-check.js` 负责静态检查，两者分工明确：

```bash
node tools/self-check.js   # 静态：JS 语法、JSON、资源存在性、事件绑定、滚动 CSS 规则
node tools/smoke-test.js   # 动态：12 组 138 条断言的逻辑冒烟
```

- **self-check** 防「改坏了但跑不起来」：20 个 JS 文件的语法、13 个 JSON 可解析、16 张菜品图与 6 个 tabBar 图标存在、组件四件套齐全、`usingComponents` 路径有效、WXML 里绑定的事件在 JS 中存在；
- **smoke-test** 防「能跑但算错了」：价格、券、积分、成就、规格、滚动样式。

两道闸门加起来不到两秒，却覆盖了前六轮迭代里踩过的绝大多数回归点。

## 局限与下一步

诚实地说，这套测试覆盖的是**纯逻辑与静态规则**，覆盖不到：

- 真实渲染效果：`scroll-into-view` 的定位、奖牌弹窗动画、长列表滚动的真机表现；
- 云函数在真实环境下的执行与安全规则；
- 视觉回归（截图对比）。

这些仍然需要在微信开发者工具和真机上验证。但对一个个人项目来说，「逻辑回归交给脚本，真机只做体验验收」已经让迭代节奏稳了很多——v6 改完四个模块，脚本一次通过，我才敢把代码推上 GitHub。

> [!NOTE]
> 本文提到的脚本都在仓库 `tools/` 目录下，欢迎直接运行或改造：`github.com/duwudu/takeout-craving-blocker`。
