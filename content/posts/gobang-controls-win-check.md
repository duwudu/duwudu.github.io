---
title: "五子棋对局优化：按钮控制、对局设置与四方向胜负判断"
slug: gobang-controls-win-check
date: 2026-09-12
tags: ["CSDN", "java"]
cover: assets/img/covers/csdn-gobang-controls-win-check.svg
excerpt: "给五子棋补上「对局感」：用按钮控制悔棋与开始新对局、用单选按钮设置执子颜色，并在最后一手落点处沿横、竖、两条斜线双向计数来判断胜负。"
pinned: false
draft: false
---

## 悔棋和对局功能的优化

- 增加按钮控制悔棋
  - 在界面中设置、添加悔棋按钮
  - 重写actionPerformed方法，实现ActionListener接口
- 增加按钮优化对局设置
  - 在界面中设置、添加开始对局按钮
  - 在界面中添加单选按钮，放进按钮组
  - 重写actionPerformed方法，实现ActionListener接口
  1. 悔棋

```java
String ac=e.getActionCommand();
        if(ac.equals("悔棋")){
            if(chessSize==0) {
                JOptionPane.showMessageDialog(null,"棋盘上没有棋子");
                return;
            }
            //删除数据最后一个数据
           chessFlag=chessList[chessSize-1].flag;
            //deleteChess(chessList,chessSize);
            chessList[chessSize-1]=null;
            chessSize--;
            jf.repaint();
            }
```

3. 对局设置
  - 判断选择的颜色
  -

```java
else if(ac.equals("开始对局")){
            chessSize=0;
            jf.repaint();
            if(jrb.isSelected()){
                chessFlag=1;
            }else if(jrbw.isSelected()){
                chessFlag=2;
            }else {
                chessFlag=3;
            }
            JButton btn=(JButton)e.getSource();
            btn.setText("结束对局");
        }else if(ac.equals("结束对局")){
            chessFlag=0;
            JButton btn=(JButton) e.getSource();
            btn.setText("开始对局");
        }
```

> getSource()可以获取触发事件的对象，返回Object类型，必须配合强制转化类型使用，在 JButton btn=(JButton)e.getSource() 中，转化成JButton后就可以达到操作按钮对象的目的。

## 判断输赢：

- 从最后一颗棋子的落子处：<br><br><br>横向查找： 向左 + 向右<br><br><br>纵向查找： 向上 + 向下<br><br><br>左斜查找： 向左上 + 向右下<br><br><br>右斜查找： 向右上 + 向左下

```java
package UI.Go.v20911;

public class win {

    //判断获胜条件：
    public boolean isWin(int[][] chessArr,int r,int c){
        if(row(chessArr,r,c)||col(chessArr,r,c)||left(chessArr,r,c)||right(chessArr,r,c)){
            return true;
        }else{
            return false;
        }
    }
    //从最后一颗棋子的落子处开始查找
    //横向：向左+向右
    public boolean row(int[][] arr,int r,int c){
        int flag=arr[r][c];
        int count=1;
        for (int i = c+1; i < 16 && arr[r][i]==flag; i++) count++;
        for (int i = c-1; i > 0 && arr[r][i]==flag; i--) count++;
        return count>=5;
    }
    //纵向：向上+向下
    public boolean col(int[][] arr,int r,int c){
        int flag=arr[r][c];
        int count=1;
        for (int i=r+1; i<16 && arr[i][c]==flag; i++) count++;
        for (int i=r-1; i> 0 && arr[i][c]==flag; i--) count++;
        return count>=5;
    }

    //左斜：向左上+向右下
    public boolean left(int[][] arr,int r,int c){
        int flag=arr[r][c];
        int count=1;
        for (int i=r-1,j=c-1; i>0 && j>0 && arr[i][j]==flag; i--,j--) count++;
        for (int i=r+1,j=c+1; i<16 && j<16 && arr[i][j]==flag; i++,j++) count++;
        return count>=5;
    }
    //右斜：向右上+向左下
    public boolean right(int[][] arr,int r,int c){
        int flag=arr[r][c];
        int count=1;
        for (int i=r-1,j=c+1; i>0 && j<16 && arr[i][j]==flag; i--,j++) count++;
        for (int i=r+1,j=c-1; i<16 && j>0 && arr[i][j]==flag; i++,j--) count++;
        return count>=5;
    }
}
```

> 在GoListener中创建二维数组，用来在对应行列保存flag标记<br>
> 在保存棋子时添加数据

```java
win w=new win();
int[][] newArr=new int[16][16];
...
            //保存棋子
            chess chess = new chess(r, c, chessFlag);
            chessList[chessSize] = chess;
            chessSize++;
            newArr[r][c]=chessFlag;
            //调用方法
            if(w.isWin(newArr,r,c)){
                String color;
                if(chessFlag==1){
                    color="黑棋";
                }else{
                    color="白棋";
                }
                JOptionPane.showMessageDialog(null,color+"获胜了！");
                newArr=new int[16][16];
            }
```

---

> 本文原载于我的 CSDN 专栏：[《五子棋对局优化：按钮控制、对局设置与四方向胜负判断》](https://blog.csdn.net/2601_96565402/article/details/165120507)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
