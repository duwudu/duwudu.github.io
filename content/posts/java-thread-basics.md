---
title: "Java多线程基础：Thread/Runnable实现、synchronized线程安全与join等待"
slug: java-thread-basics
date: 2026-10-21
tags: ["CSDN", "java", "jvm", "开发语言"]
cover: assets/img/covers/csdn-java-thread-basics.svg
excerpt: "多线程第一课：先分清进程与线程，再分别用继承 Thread 和实现 Runnable 两种方式启动线程；随后用「多个线程改同一份数据」引出竞态问题，并用 synchronized 与 join 给出解法。"
pinned: false
draft: false
---

## 线程是什么

- 是CPU执行调用的最小单位
- 是进程的一部分

> 进程：指正在运行中的程序，是操作系统分配资源的最小单位，占用CPU,占用IO和内存。

一个进程至少有一个线程。<br> 当一个进程有多个线程，就可以同时处理多个任务，这就是**多线程**。

## 多线程的实现

### 方法

==Thread类==

- 创建一个自己的类，继承thread类，重写run方法。
- 使用该类创建对象，调用start启动线程。

==Runnable类==

- 创建一个自己的类，实现Runnable接口，重写run方法。
- 使用该类创建对象，将对象封装到Thread类中，使用Thread类对象调用start启动线程。

### 具体代码

```java
package Ah1021;
class ThreadDemo extends Thread{
    public void run(){
        System.out.println("Thread线程启动");
        for (int i = 0; i < 100; i++) {
            System.out.println("Thread"+i );
        }
        System.out.println("Thread线程结束");
    }
}
class RunDemo implements Runnable{
    public void run(){
        System.out.println("Run线程启动");
        for (int i = 0; i < 100; i++) {
            System.out.println("Run"+i );
        }
        System.out.println("Run线程结束");
    }
}
public class Work {
    static void main() {
        ThreadDemo td = new ThreadDemo();
        td.start();
        RunDemo rd = new RunDemo();
        Thread t1=new Thread(rd);
        t1.start();
    }
}
```

==运行结果==

> Thread线程启动<br> Run线程启动<br> Thread0<br> Thread1<br> Thread2<br> Thread3<br> Thread4<br> Thread5<br> Thread6<br> Thread7<br> Run0<br> Run1<br> Run2<br> Run3<br> Run4<br> Run5<br> Thread8<br> Run6<br> Thread9<br> Run7<br> Thread10<br> Run8<br> Run9<br> Run10<br> Run11<br> Thread11<br> Run12<br> Run13<br> Run14<br> Run15<br> Run16<br> Run17<br> Run18<br> Run19<br> Thread12<br> Run线程结束<br> Thread13<br> Thread14<br> Thread15<br> Thread16<br> Thread17<br> Thread18<br> Thread19<br> Thread线程结束<br> 进程已结束，退出代码为 0

> //为方便演示结果，将i的范围更改至0-20.

可以看到计算机同时执行两个线程，没有说等到一个run方法完成之后再调用另一个。

## 线程安全

如果我们用Runnable创建多个Thread对象，并启动线程，那么他们会同时操作同一份共享数据，特别是“读-改-写”类型的操作，两个线程会读到旧值，数据就错了。

### 使用synchronized

- 是Java内置锁。
- 参数必须为需要同步操作的多个线程 都可以看见的同一个对象。

```java
class RunDemo implements Runnable{
    static Object lock = new Object();
    int count;
    public void run(){
        System.out.println("Run线程启动");
        for (int i = 0; i < 20; i++) {
            //System.out.println("Run"+i );
            //            count++;
            synchronized(lock){
                count++;
            }
        }
        System.out.println("Run线程结束");
    }
}
```

```
此关键字能锁住代码块，不让多个线程同时运行。
但此时在主程序中输出count，还不是目标值。
```

### 使用join()

```java
public class Work {
    static void main() {
        ThreadDemo td = new ThreadDemo();
        td.start();
        RunDemo rd = new RunDemo();
        Thread t1=new Thread(rd);
        Thread t2=new Thread(rd);
        Thread t3=new Thread(rd);
        t1.start();
        t2.start();
        t3.start();

        // 等待线程执行完成
        try {
//效果等同于 延迟主线程运行时间
//Thread.sleep(1000);
            t3.join();
            t1.join();// 提交线程去执行 ，然后等待线下执行完成 在此期间 程序会阻塞于此
            t2.join();// 等待线程执行完成 再执行后面的代码
        } catch (InterruptedException e) {
            throw new RuntimeException(e);
        }

        System.out.println("count:"+rd.count);
    }
}
```

```
join()负责令主线程在子线程运行完后再执行，等待过程
中程序会阻塞于此，这样最后拿到的数据就是更新的数据。
```

---

> 本文原载于我的 CSDN 专栏：[《Java多线程基础：Thread/Runnable实现、synchronized线程安全与join等待》](https://blog.csdn.net/2601_96565402/article/details/168644632)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
