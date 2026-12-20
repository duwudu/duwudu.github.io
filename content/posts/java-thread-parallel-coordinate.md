---
title: "多线程并行与协同：流水线分工、volatile可见性、标志位与join阻塞"
slug: java-thread-parallel-coordinate
date: 2026-10-30
tags: ["CSDN", "java", "jvm", "开发语言"]
cover: assets/img/covers/csdn-java-thread-parallel-coordinate.svg
excerpt: "把多线程从「会创建」推进到「会调度」：用流水线类比讲并行思想，用 volatile 解决线程间的可见性问题，再聊动态增减线程、数据切片分工，以及标志位、sleep / wait、join 等协同方式。"
pinned: false
draft: false
---

## 多线程并行

### 流水线思想

1.用福特造车举例：整车串下来要好几个小时；拆成流水线后，S1 在装第一辆时 S2/S3 已经在等第二、第三辆的工序，单位时间产出大幅提高。<br> 多线程的本质就是"让 CPU 在不同任务/工序间并发，缩短总耗时"。<br> 2.== 步骤：== 找出任务里可以独立、可并行的部分，交给不同线程。<br> 课堂上的例子是三个线程 A/B/C 分别对 500 个 Task 做 taskA / taskB / taskC 三道工序。<br> 3.==实战：== 比如射击游戏里，让输入，画板和逻辑计算三个线程并行，每个线程各司其职，该画画，该算算，在靶子数和子弹数量大的情况下就不会卡顿。

### 线程可见性

1.一个线程修改了共享变量，其他线程可能因为用了自己的工作内存副本而"看不见"这次修改。<br> 2.而 ==volatile== 关键词修饰的变量，写操作会立刻刷新到主内存，保证读操作从主内存取最新值，使得多线程间可见。<br> `public class Task { int num; volatile boolean f1; // volatile 保证跨线程可见 volatile boolean f2; volatile boolean f3; public void taskA() { if (!f1) { num += 20; f1 = true; } } public void taskB() { while(!f1){} if(!f2){ num *= 10; f2 = true; } } public void taskC() { while(!f2){} if(!f3){ num *= num; f3 = true; } } } `

> 比如：线程A修改了num并使f1=true ，<br> 如果f1不为volatile，<br> B线程就会一直读到旧值，<br> 从而卡在空循环里。

### 多线程分工

1.动态增减线程<br> 用一个 volatile 计数器记录当前线程数；数据量变大时new 新线程加入，变小再回收。

```java
volatile static int tcount = 0;        // 线程总数
volatile static int x = 0;             // 节流标志，避免重复加线程
// 每满 20 个球，新增一个线程
synchronized (this) {
    if (ballList.size()%20==0 && x==0) {
        new GameThread(tcount, g, ballList).start();
        x = 1;
    }
}
```

2.数据切片<br> 把一份大数据切成几段，每个线程只处理自己那段，整体并行。

```java
int s = ballList.size() / tcount;     // 每个线程分到的数量
int start = id * s;
int end = start + s;//划分管理范围
for (int i = id*s; i < s+s*id; i++) { ballList.get(i).moveBall(); ... }
```

> 按 id 把列表切片交给 N 条线程并行移动,消除单线程的卡顿。

## 多线程协同

由于多线程程序的并行性，线程运行的顺序不可控。

### 标志位

用一组 ==volatile boolean == 标志位表示"某道工序是否完成"，后道工序在前置标志为真时才动手。

```java
public void taskB() { while(!f1){} if(!f2){ num *= 10; f2 = true; } }
//线程 A 做 stage1，置 f1；线程 B 等 f1 做 stage2，置 f2；线程 C 等 f2 做 stage3
// Main 里等三个线程全部结束再汇总
ta.start(); tb.start(); tc.start();
ta.join(); tb.join(); tc.join();
```

### 阻塞

1.使用sleep()或wait()方法释放 CPU 给其他线程，等待前置线程完成数据处理。<br> 2.thread.join() 让当前线程（通常是主线程）阻塞，直到目标线程执行完毕。

```java
ta.start(); tb.start(); tc.start();
try { ta.join(); tb.join(); tc.join(); } catch (InterruptedException e) { e.printStackTrace(); }
// 到这里三个线程一定都结束了，再汇总
```

---

> 本文原载于我的 CSDN 专栏：[《多线程并行与协同：流水线分工、volatile可见性、标志位与join阻塞》](https://blog.csdn.net/2601_96565402/article/details/169561703)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
