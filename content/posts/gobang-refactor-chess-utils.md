---
title: "五子棋重构：ChessUtils抽离棋盘逻辑与职责分离"
slug: gobang-refactor-chess-utils
date: 2026-09-29
tags: ["CSDN", "重构"]
cover: assets/img/covers/csdn-gobang-refactor-chess-utils.svg
excerpt: "五子棋做完后的第一次「收拾屋子」：把散落在监听器里的棋盘状态、落子、悔棋、胜负判断与 AI 调用抽进 ChessUtils，让监听器只管监听、窗体只管绘制、AI 只管计算。"
pinned: false
draft: false
---

当前的棋盘和棋子功能大部分挤压在监听器类中，为了便于之后的管理，我们将棋盘和棋子的用法都抽离出来，放在ChessUtils类中，其他类中只用调用ChessUtils对象的方法即可，大大增强了代码的可读性。

## 重构前

之前的GoListener类：

- 鼠标事件监听：mouseClicked 里直接处理落子
- 坐标换算：把鼠标坐标转成棋盘行列
- 落子合法性判断：重复落子、越界检查
- 棋盘数据维护：newArr、chessList
- 绘制棋子：调用 g.fillOval
- 胜负判断：调用 win.isWin
- AI 调用：isAIMode 判断后调 aiplay()
- 按钮事件：开始、结束、悔棋
- MyFrame里也要反过来读取 gol.chessSize、gol.chessList，重绘逻辑和监听器的内部状态绑定在一起，眼花缭乱。

## 重构后

### 状态

- ChessUtils类：监管棋盘状态 、 落子 、 悔棋 、胜负判断 、调用 AI 、绘制入口
- GoListener和MyFrame：调用ChessUtils里的方法。管理设置。
- GoBangUI：绘制UI界面，调用监听器的设置方法

### 优势

1. 调用方便：调用者只用管传什么参数，不用关心方法怎么实现。
2. 职责区分：监听器只负责监听，AI 只计算，窗体只绘制，工具类只管棋盘，后续要该也能第一时间根据职责区块知道去哪改。
3. 整理结构的时候，自己打代码的逻辑也更加清晰也方便自己发现当前的漏洞。

### 代码实现

> ChessUtils类

```java
package UI.Go.v20917;

import javax.swing.*;
import java.awt.*;

public class ChessUtils {
    //棋盘数据，数组，标记
    int X= 50, Y = 75, SIZE = 35, ROW = 15, COL = 15;
    int chessFlag;
    //棋子数组：保存已经下过的棋子，用于悔棋 重绘棋子
    Chess[] chessList=new Chess[(ROW+1)*(COL+1)];
    int chessSize=0;//棋盘下标变量，用于保存已经下过的棋子，下一颗棋子的位置
    //棋盘数组： 二维数组，用于判断输赢
    int[][] chessArr=new int[ROW+1][COL+1];
    Chess chess;
    int mode=2;//切换人人对战 人机对战
    //开始对局
    public void start(Graphics g){
        //数组清零
        chessList=new Chess[(ROW+1)*(COL+1)];
        chessArr=new int[ROW+1][COL+1];
        chessSize=0;
        chessFlag=1;
        //重绘棋盘
        drawPad(g);
    }
    //结束对局
    public void end(){
        //状态变量置为0
        chessFlag=0;
    }
    public boolean win(int r,int c){
        win win=new win();
        if (win.isWin(chessArr, r, c)) {
            String color;
            if (chessFlag == 1) {
                color = "黑棋";
            } else {
                color = "白棋";
            }
            JOptionPane.showMessageDialog(null, color + "获胜了！");
            return true;
        }
        return false;
    }
    //绘制：棋盘 单颗棋子 全部棋子
    public void drawPad(Graphics g){
        //绘制填充底色的矩形
        g.setColor(Color.PINK);
        g.fillRect(X-SIZE/2,Y-SIZE/2,ROW*SIZE+SIZE,COL*SIZE+SIZE);
        //绘制棋盘格
        g.setColor(Color.BLACK);
        for (int i = 0; i <=ROW ; i++) {
            g.drawLine(X,Y+i*SIZE,X+ROW*SIZE,Y+i*SIZE);
            g.drawLine(X+i*SIZE,Y,X+i*SIZE,Y+COL*SIZE);
        }
    }
    public void drawChess(Graphics g,int r,int c){
        //黑白轮流
        if(chessFlag==1){
            g.setColor(Color.black );
            chessFlag=2;
        }else if(chessFlag==2){
            g.setColor(Color.white);
            chessFlag=1;
        }
        //还原坐标
        int cx= c * SIZE + X - SIZE / 2;
        int cy= r *SIZE + Y -SIZE/2;
        g.fillOval(cx,cy,SIZE,SIZE);
    }
    public void drawAllChess(Graphics g){
        //取出棋子数组中的数据，还原坐标，重绘
        for(int i=0; i<chessSize; i++){
            int cx= chess.c * SIZE + X - SIZE / 2;
            int cy= chess.r *SIZE + Y -SIZE/2;
            g.setColor(chessFlag==1 ? Color.black : Color.white);
            g.fillOval(cx,cy,SIZE,SIZE);
        }
    }
    //落子： 检查落子条件，调用和绘制，保存棋子数据
    public boolean checkPlay(int x,int y){
        //计算行列值
        int c=(x-X+SIZE/2)/SIZE;
        int r=(y-Y+SIZE/2)/SIZE;
        //判断结束和开始游戏
        if(chessFlag==0){
            JOptionPane.showMessageDialog(null,"请先开始对局");
            return false;
        }
        //判断重复落子
        //如果棋盘数组中已保存该位置的数据，即重复落子
        /*for (int i = 0; i < chessSize; i++) {
            if(chessList[i].c==c&&chessList[i].r==r){
                JOptionPane.showMessageDialog(null,"请勿重复落子");
                return false;
            }
        }*/
        if(chessArr[r][c]!=0){
            JOptionPane.showMessageDialog(null,"请勿重复落子");
            return false;
        }
        //判断在有效范围内落子
        if(r>ROW||c>COL){
            JOptionPane.showMessageDialog(null,"请在棋盘区域内落子");
            return false;
        }
        return true;
    }

    public void saveData(int r,int c){
        chessList[chessSize]=new Chess(r,c,chessFlag);
        chessSize++;
        chessArr[r][c]=chessFlag;
    }
    public void playChess(Graphics g,int x,int y){
        //检查条件
        if(!checkPlay(x,y)){
            return;
        }
        int c=(x-X+SIZE/2)/SIZE;
        int r=(y-Y+SIZE/2)/SIZE;
        //保存数据
        saveData(r,c);
        //绘制棋子
        drawChess(g,r,c);
        //判断输赢
        if(win(r,c)){
            end();
        }
        //人机对局
        if(mode==1){
            aiPlay(g);
        }
    }
    //权重一直叠加
    public void aiPlay(Graphics g){
        //ai选定落子地方
        AI ai=new AI();
        Chess chess=ai.AIplay(chessArr);
        //保存数据
        saveData(chess.r,chess.c);
        //绘制
        drawChess(g,chess.r,chess.c);
        //判断输赢
        if(win(chess.r,chess.c)){
            end();
        }
    }
    //悔棋：更换颜色，删除上一颗棋子数据，重绘
    public void rebackChess(Graphics g){
        if(chessSize!=0) {
            chessFlag = chessList[chessSize].flag;
            Chess chess = chessList[chessSize];
            chessList[chessSize - 1] = null;
            chessSize--;
            chessArr[chess.r][chess.c] = 0;
            //刷新
            drawPad(g);
            drawAllChess(g);
        }
        else{
            JOptionPane.showMessageDialog(null,"棋盘上没有棋子可悔");
            return;
        }
    }
    public void setMode(int mode){this.mode=mode;}
}
```

> GoListener

```java
package UI.Go.v20917;

import javax.swing.*;
import java.awt.*;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.awt.event.MouseEvent;
import java.awt.event.MouseListener;

public class GoListener implements ActionListener, MouseListener {
    Graphics g;
    JRadioButton jrb;

    ChessUtils chessUtils;
    public void setChessUtils(ChessUtils chessUtils){
        this.chessUtils = chessUtils;
    }

    public void setJRB(JRadioButton jrb) {
        this.jrb = jrb;
    }

    public void setGraphics(Graphics g){
        this.g = g;
    }

    @Override
    public void actionPerformed(ActionEvent e) {
        String ac=e.getActionCommand();
        JButton btn = (JButton) e.getSource();
        if(ac.equals("开始对局")){
            if(jrb.isSelected()){
                chessUtils.setMode(1);
            }else{
                chessUtils.setMode(2);
            }
            chessUtils.start(g);
            btn.setText("结束对局");
            btn.setBackground(Color.red);
            jrb.setEnabled(false);
        }else if(ac.equals("结束对局")){
            chessUtils.end();
            jrb.setEnabled(true);
            btn.setText("开始对局");
            btn.setBackground(Color.green);
        }else if(ac.equals("悔棋")){
            chessUtils.rebackChess(g);
        }
    }

    @Override
    public void mouseClicked(MouseEvent e) {
        int x=e.getX();
        int y=e.getY();
        chessUtils.playChess(g,x,y);

    }

    @Override
    public void mousePressed(MouseEvent e) {

    }

    @Override
    public void mouseReleased(MouseEvent e) {

    }

    @Override
    public void mouseEntered(MouseEvent e) {

    }

    @Override
    public void mouseExited(MouseEvent e) {

    }
}
```

> MyFrame

```java
package UI.Go.v20917;

import javax.swing.*;
import java.awt.*;

public class MyFrame extends JFrame {
    ChessUtils chessUtils;
    public void setChessUtils(ChessUtils chessUtils){
        this.chessUtils = chessUtils;
    }

    // 窗体刷新时自动调用
    @Override// 检查注解 检查这个方法是否是重写的
    public void paint(Graphics g) {
        super.paint(g);// 调用原本父类的刷新方法 绘制窗体本身 super 指代父类
        chessUtils.drawPad(g);
        chessUtils.drawAllChess(g);

    }
}
```

> GoBangUI

```java
package UI.Go.v20917;

import javax.swing.*;
import java.awt.*;

public class GoBangUI {
    ChessUtils chessUtils = new ChessUtils();
    GoListener gol = new GoListener();
    MyFrame jf = new MyFrame();// 使用自己的窗体类 替换 JFrame

    public void showUI() {

        jf.setTitle("五子棋3.0");
        jf.setSize(800, 700);
        jf.setLocation(400, 200);
        jf.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        jf.setLayout(null);
        String[] strs = {"开始对局", "悔棋"};

        Font font = new Font("宋体", Font.BOLD, 16);

        for (int i = 0; i < strs.length; i++) {
            JButton btn = new JButton(strs[i]);
            btn.setBounds(660, 150 + i * 50, 100, 30);
            jf.add(btn);
            btn.setFont(font);
            btn.addActionListener(gol);
            btn.setBackground(Color.WHITE);
        }

        JRadioButton jrb = new JRadioButton("人机对战");
        JRadioButton jrb2 = new JRadioButton("人人对战");
        ButtonGroup bg = new ButtonGroup();
        bg.add(jrb);
        bg.add(jrb2);
        jrb.setBounds(660, 260, 100, 20);
        jrb2.setBounds(660, 300, 100, 20);
        jrb2.setSelected(true);
        jf.add(jrb);
        jf.add(jrb2);

        jf.setVisible(true);// 可视化 显示窗体

        // 获取窗体的图形渲染器
        Graphics g = jf.getGraphics();

        jf.addMouseListener(gol);
        gol.setJRB(jrb);
        gol.setGraphics(g);
        gol.setChessUtils(chessUtils);
        jf.setChessUtils(chessUtils);

    }
}
```

> GameStart

```java
package UI.Go.v20917;

public class GameStart {
    static void main() {
        GoBangUI goBangUI = new GoBangUI();
        goBangUI.showUI();
    }
}
```

---

> 本文原载于我的 CSDN 专栏：[《五子棋重构：ChessUtils抽离棋盘逻辑与职责分离》](https://blog.csdn.net/2601_96565402/article/details/166844613)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
