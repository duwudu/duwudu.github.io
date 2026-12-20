---
title: "Swing绘图：Graphics绘制、paint重绘与五子棋/象棋棋盘"
slug: swing-graphics-board
date: 2026-09-07
tags: ["CSDN", "java"]
cover: assets/img/covers/csdn-swing-graphics-board.svg
excerpt: "从 Graphics 图形类与继承讲起，动手在窗体上画五子棋棋盘；顺手踩了一个经典坑——为什么拖动窗口图形就消失，以及如何继承 Frame 重写刷新方法把棋盘留住。"
pinned: false
draft: false
---

## 绘图

- GPU
  - 是图形处理器，具有渲染屏幕和矩形计算的功能
- 显卡
  - 游戏：需要实时计算和画面渲染，显卡要求高
  - AI大模型：底层计算使用显卡
- CPU
  - 中央处理器，线性计算

### Graphics 图形类

- 使用方法：

> Graphics g=jf.getGraphics();

- 必须在窗体可视化后才可获取
- 调用绘制方法时传入起始坐标 尺寸
  - 包含直线 矩形 多边形 圆 文字 图片等基础图形的绘制

### 继承

- 类与类之间的关系：<br>格式：public class 类名 extends 父类名{}
  - 一个类可以通过继承另一个类，从而获得该类的所有属性和方法
  - 叫做 子类 继承 父类；比如 老虎类 继承 动物类
  - 子类可以代替父类
  - 子类可以重写父类的方法，对其进行扩展，升级，重构改造
    - 子类重写方法时需要和父类方法结构一致，内容可以改变

### 实战演练——绘制五子棋棋盘

1. 创建一个窗体，设置好标题、尺寸、位置、退出方式、可视化

```java
package Graphics;

import javax.swing.*;
import java.awt.*;

public class DrawPad {
    static void main() {
        DrawPad dp=new DrawPad();
        dp.showUI();
    }
    public void showUI(){
        JFrame jf=new JFrame();
        //用set方法设置窗体
        jf.setTitle("Draw Pad");
        jf.setSize(800,700);
        jf.setDefaultCloseOperation(3);
        jf.setLocation(400,200);
        jf.setVisible(true);
        }
```

2. 创建图形类<br><br><br>`Graphics g=jf.getGraphics();`

- 若此时直接在窗体上绘制，我们发现，当我们拉动窗体时，图形消失
  - 原因：窗体在改变尺寸、状态时会刷新一次，刷新只会刷新窗体本身，不会刷新绘制的图形
  - 解决方案：1.自己创建一个窗体类，继承Frame类<br><br><br>2.重写刷新方法，在方法中添加上图形界面绘制代码

```java
MyFrame jf=new MyFrame();//用MyFrame替换JFrame
...
package Graphics;

import javax.swing.*;
import java.awt.*;

public class MyFrame extends JFrame {
//调用父类，绘制窗体本身
        super.paint(g);
        //设置一组窗体数据,左上角坐标，间距，行列数
        int X=50,Y=75,SIZE=35,ROW=15,COL=15;
        //绘制填充底色的矩形
        g.setColor(Color.PINK);
        g.fillRect(X-SIZE/2,Y-SIZE/2,ROW*SIZE+SIZE,COL*SIZE+SIZE);
        //绘制棋盘格
        g.setColor(Color.BLACK);
        for (int i = 0; i <=ROW ; i++) {
            g.drawLine(X,Y+i*SIZE,X+ROW*SIZE,Y+i*SIZE);
            g.drawLine(X+i*SIZE,Y,X+i*SIZE,Y+COL*SIZE);
        }
        //绘制黑白棋子
        g.fillOval(X-SIZE/2,Y-SIZE/2,SIZE,SIZE);
        g.setColor(Color.WHITE);
        g.fillOval(X+SIZE/2,Y+SIZE/2,SIZE,SIZE);
}
```

运行效果截图：<br>
![在这里插入图片描述](assets/media/csdn/164481603/01.png)

3. 还可以添加背景图片

```java
ImageIcon img=new ImageIcon("C:\\Users\\爱好\\Pictures\\联想截图\\联想截图_20260907111513.png");
g.drawImage(img.getImage(),0,0,getWidth()/10*8,getHeight(),null);
```

最终效果截图：<br>
![在这里插入图片描述](assets/media/csdn/164481603/02.png)

### 其他实战

- 依据此方法，我们还可以绘制象棋棋盘

```java
package Graphics01;

import javax.swing.*;
import java.awt.*;

public class MyFrame01 extends JFrame {
    //重写paint方法
    public void paint(Graphics g){
        super.paint(g);
        //设置一组窗体数据，左上角坐标，间距，行列数
        int X=50,Y=90,SIZE=40,ROW=9,SIZED=45,COL=8;
        //填充底部矩形
        g.setColor(Color.ORANGE);
        g.fillRect(X-SIZE/2,Y-SIZE/2,ROW*SIZE+SIZE,COL*SIZED+SIZED);
        //绘制棋盘格
        g.setColor(Color.black);
        for (int i = 0; i <=ROW ; i++) {
            g.drawLine(X,Y+i*SIZE,X+SIZE*ROW,Y+i*SIZE);
        }
        for (int i = 0; i <= COL ; i++) {
            g.drawLine(X+i*SIZED,Y,X+i*SIZED,Y+SIZED*COL);
        }
        //绘制米字线
        g.drawLine(X+3*SIZED,Y,X+5*SIZED,Y+2*SIZE);
        g.drawLine(X+3*SIZED,Y+2*SIZE,X+5*SIZED,Y);

        g.drawLine(X+3*SIZED,Y+(ROW-2)*SIZE,X+5*SIZED,Y+ROW*SIZE);
        g.drawLine(X+3*SIZED,Y+ROW*SIZE,X+5*SIZED,Y+(ROW-2)*SIZE);
        //绘制遮挡矩形
        g.setColor(Color.ORANGE);
        g.fillRect(X,Y+4*SIZE,COL*SIZED,SIZE);
        //绘制汉字
        g.setColor(Color.black);
        String str1="楚    河";
        String str2="汉    界";
        Font font =new Font("宋体",Font.BOLD,22);
        g.getFont();
        g.drawString(str1,X+50,Y+SIZE*4+25);
        g.drawString(str2,X+5*SIZED+50,Y+SIZE*4+25);
    }
}
```

象棋棋盘运行界面：<br>
![在这里插入图片描述](assets/media/csdn/164481603/03.png)

---

> 本文原载于我的 CSDN 专栏：[《Swing绘图：Graphics绘制、paint重绘与五子棋/象棋棋盘》](https://blog.csdn.net/2601_96565402/article/details/164481603)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
