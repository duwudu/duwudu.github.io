---
title: "五子棋落子：鼠标监听、坐标矫正、重复判定、重绘与悔棋"
slug: gobang-mouse-place-piece
date: 2026-09-10
tags: ["CSDN", "java"]
cover: assets/img/covers/csdn-gobang-mouse-place-piece.svg
excerpt: "让棋盘真正「能下棋」的一步：用 MouseListener 捕获点击，把像素坐标矫正到最近的交叉点，再加上黑白轮流、越界与重复落子判定，并实现重绘和右键悔棋。"
pinned: false
draft: false
---

## 下棋功能的实现

- 在之前的学习中我们已经掌握了棋盘界面的绘制方法

1. 下棋<br>1.1 鼠标点击的位置下棋：
  1. 鼠标点击的位置下棋
    - 需要实现MouseListener接口，在点击处获取坐标画下棋子
  2. 位置矫正到交叉点
    - 取整：将坐标调零后除以单位格长度
  3. 黑白轮流
    - 设置数字1表示黑色，2表示白色
  4. 范围不能超出棋盘
    - 判断行列值有没有超出给定列数

```java
package UI.Graphics;

import java.awt.*;

public class DrawPad {
    GoListener gol=new GoListener();
    static void main() {
        DrawPad dp=new DrawPad();
        dp.showUI();
    }
    public void showUI(){
        MyFrame jf=new MyFrame();
        //用set方法设置窗体
        jf.setTitle("Draw Pad");
        jf.setSize(800,700);
        jf.setDefaultCloseOperation(3);
        jf.setLocation(400,200);
        jf.setVisible(true);

        Graphics g=jf.getGraphics();

        jf.addMouseListener(gol);
        gol.g=g;
        }
```

```java
public class GoListener implements MouseListener {
    Graphics g;
        @Override
    public void mouseClicked(MouseEvent e) {
            int x = e.getX();
            int y = e.getY();
            //鼠标点击时，绘制
            g.fillOval(x, y, SIZE, SIZE);
}
}
```

> 此时鼠标点哪，棋子就画在哪里

1.2. 位置矫正到交叉点<br>
1.3. 黑白轮流

```java
public class GoListener implements MouseListener {
    Graphics g;
        @Override
    public void mouseClicked(MouseEvent e) {
            int x = e.getX();
            int y = e.getY();
            //矫正位置：取整
            //计算行列值
            int c = (x - X + SIZE / 2) / SIZE;
            int r = (y - Y + SIZE / 2) / SIZE;
            //还原坐标值
            int cx = X + c * SIZE - SIZE / 2;
            int rx = Y + r * SIZE - SIZE / 2;
            //鼠标点击时，绘制
            g.fillOval(cx, rx, SIZE, SIZE);
}
}
```

```java
    int chessFlag =1;//1表示黑色
    ...
                //黑白棋子轮流绘制
            if (chessFlag == 1) {
                g.setColor(Color.black);
                chessFlag = 2;//2表示白色
            } else if (chessFlag == 2) {
                g.setColor(Color.white);
                chessFlag = 1;
            }
```

> 可以看到现在棋子只能下在交叉点的位置<br>
> ![在这里插入图片描述](assets/media/csdn/164810382/01.png)

1.4. 范围不能超出棋盘

```java
            //限定落子范围
            if (c > ROW || r > COL) {
                //弹窗消息提醒
                JOptionPane.showMessageDialog(null, "请在棋盘区域内落子");
                return;
            }
```

![在这里插入图片描述](assets/media/csdn/164810382/02.png)

## 重复落子、重绘与悔棋

2. 重复落子判定
  - 先用数组保存棋子数据
  - 落子时判断数组中有无相同行列值的棋子，若有，则为重复落子

```java
package UI.Graphics;

public class chess {
    int r,c,flag;
    public chess(int r,int c, int flag){
        this.r=r;
        this.c=c;
        this.flag=flag;
    }
}
```

```java
    chess[] chessList =new chess[16*16];
    int chessSize=0;
    ...
                //检测相同行列值，来排除重复落子的情况
            for (int i = 0; i < chessSize; i++) {
                if (chessList[i].c == c && chessList[i].r == r) {
                    JOptionPane.showMessageDialog(null, "请勿重复落子");
                    return;
                }
            }
            //保存棋子
            chess chess = new chess(r, c, chessFlag);
            chessList[chessSize] = chess;
            chessSize++;
```

4. 重绘
  - 在MyFrame里调用监听器里的chessList
  - 用循环遍历数组，取出chessList中的数据

```java
        //重绘棋子：调用监听器里的chessList,用循环遍历数组，取出chessList中的数据
        int c,r,flag;
        for (int i = 0; i < gol.chessSize; i++) {
            c=gol.chessList[i].c;
            r=gol.chessList[i].r;
            flag=gol.chessList[i].flag;

            //根据行列值 还原坐标 设置颜色 绘制
            if(flag ==1){
                g.setColor(Color.black);
                flag =2;//2表示白色
            }else if(flag ==2){
                g.setColor(Color.white);
                flag =1;
            }
            int cx=X+c*SIZE-SIZE/2;
            int rx=Y+r*SIZE-SIZE/2;
            g.fillOval(cx,rx,SIZE,SIZE);
```

> 这样一来，即使拉动窗口，棋子也不会消失

6. 悔棋
  - 判断鼠标右键点击
  - 删除刚刚保存在chessList中的数据
  - 调用重绘
  - 颜色仍为上个棋子的颜色

```java
        if(SwingUtilities.isRightMouseButton(e)){
            //还原颜色
            if (chessFlag == 1) {
                chessFlag = 2;
            } else if (chessFlag == 2) {
                chessFlag = 1;
            }
                   deleteChess(chessList,chessSize);
                   chessSize--;
                   jf.repaint();
        }
    }
    public void deleteChess(chess[] chessList,int size){
        chess[] newArr=new chess[size-1];//
        for (int j = 0; j < size-1; j++) {
            newArr[j]=chessList[j];
        }

        for (int j = 0; j < size-1; j++) {
            chessList[j]=newArr[j];
        }
    }
```

> 此处切记要将showUI中的窗体传入GoListenner类，否则GoListener中调用的是空指针，不能完成重绘

---

> 本文原载于我的 CSDN 专栏：[《五子棋落子：鼠标监听、坐标矫正、重复判定、重绘与悔棋》](https://blog.csdn.net/2601_96565402/article/details/164810382)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
