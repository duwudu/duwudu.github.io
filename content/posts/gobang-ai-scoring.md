---
title: "五子棋AI：八方向权重计算、HashMap连子评分与空位处理"
slug: gobang-ai-scoring
date: 2026-09-29
tags: ["CSDN", "人工智能", "算法"]
cover: assets/img/covers/csdn-gobang-ai-scoring.svg
excerpt: "给五子棋装上对手：AI 用 HashMap 给空位打分，沿八个方向统计同色连子并按权重挑出最优落点；还专门处理了「中间空一格」的连子，避免把 101110 误判成普通二连。"
pinned: false
draft: false
---

为了实现人机对战，我们在软件包中新建一个AI类，AI类承担计算八个方向的棋子连子权重，并找到权重最大（最优）位置，返回棋子的功能。

## 数据结构

- 键值对存储连子和权重
- 初始化代码块，设置权重

```java
`int arr[][]=new int[16][16];
    HashMap<String, Integer> map=new HashMap<>();
    {
        map.put("010",10);
        map.put("0110",100);
        map.put("01110",1000);
        map.put("011110",10000);
        map.put("020", 10);
        map.put("0220", 100);
        map.put("02220", 1000);
        map.put("022220", 10000);
        map.put("01", 7);
        map.put("011", 70);
        map.put("0111", 700);
        map.put("01111", 10000);
        map.put("02", 7);
        map.put("022", 70);
        map.put("0222", 700);
        map.put("02222", 10000);
    }
```

## 八个方向的权重计算

### 基本逻辑

- 当该位置上有棋子–不计算
- 当空位旁边无棋子–不计算
- 当持续遇到相同颜色的棋子–记录
- 当空位向一个方向遇到不同颜色的棋子时–打破循环
- 当空位向一个方向遇到了空位时–记录并打破循环
- 数组越界检查

### 代码实现

> 以向左为例

```java
public void toLeft(int chessArr[][],int r,int c)
    {
        //如果第一位是0，退出循环
        if(c-1<0||chessArr[r][c-1]==0)
            return ;
        int myFlag=chessArr[r][c-1];
        StringBuilder sb= new StringBuilder("0");
        //向左遍历，判断棋子数符合哪种情况，加上对应权重
        for (int i = c-1; i>=0 ; i--) {
            if(chessArr[r][i]==myFlag){
                sb.append(myFlag);
            } else {
                if (chessArr[r][i]==0) {
                    sb.append(0);
                }
                break;
            }
            //存储进字符串，拿来取出哈希表中对应权重

        }
        int score=map.get(sb.toString());
        arr[r][c]+=score;
        }
```

由于八个方向的基本逻辑一样，只是方向不同，因此我们可以提炼出buildLine方法：

```java
 private String buildLine(int[][] arr,int r,int c,int dr,int dc,int myFlag){
        StringBuilder sb= new StringBuilder("0");
        //从该位置的下一步长开始
        int i=r+dr;
        int j=c+dc;
        while(i>=0 && i<16 && j>=0 && j<16){
            if(arr[i][j]==myFlag){
                sb.append(myFlag);
            }else{
            //如果遇到0，记录后打破循坏
                if(arr[i][j]==0){
                    sb.append("0");
                }break;//如果遇到其他颜色的棋子，直接打破循环
            }
            i+=dr;
            j+=dc;
            //下一步
        }
        return sb.toString();
    }
```

优化后的toLeft:

```java
public void toLeft(int[][] chessArr,int r,int c)
    {
        //如果第一位是0，退出循环
        if(c-1<0||chessArr[r][c-1]==0)
            return ;
        int myFlag=chessArr[r][c-1];
        String lStr=buildLine(chessArr,r,c,0,-1,myFlag);
        int score=map.get(lStr);
        arr[r][c]+=score;
        }
```

其余几个方向：

```java
    public  String toRight(int chessArr[][],int r,int c){
        if(c+1>=16||chessArr[r][c+1]==0) {
            return null;
        }
        int myFlag=chessArr[r][c+1];
        String rStr=buildLine(chessArr,r,c,0,1,myFlag);
        int score=map.get(rStr);
        arr[r][c]+=score;
        return  rStr;
    }
    public void toUp(int[][] chessArr,int r,int c){
        if(r-1<0||chessArr[r-1][c]==0){
            return;
        }
        int myFlag=chessArr[r-1][c];
        String uStr=buildLine(chessArr,r,c,-1,0,myFlag);
        int score=map.get(uStr);
        arr[r][c]+=score;
    }
    public String toDown(int[][] chessArr,int r,int c){
        if(r+1>=16||chessArr[r+1][c]==0){
            return null;
        }
        int myFlag=chessArr[r+1][c];
        String dStr=buildLine(chessArr,r,c,1,0,myFlag);
        int score=map.get(dStr);
        arr[r][c]+=score;
        return  dStr;
    }
    public void toLeftUp(int[][] chessArr,int r,int c){
        if(r-1<0||c-1<0||chessArr[r-1][c-1]==0){
            return;
        }
        int myFlag=chessArr[r-1][c-1];
        String luStr=buildLine(chessArr,r,c,-1,-1,myFlag);
        int score=map.get(luStr);
        arr[r][c]+=score;
    }
    public String toLeftDown(int[][] chessArr,int r,int c){
        if(r+1>=16||c+1>=16||chessArr[r+1][c+1]==0){
            return null;
        }
        int myFlag=chessArr[r+1][c+1];
        String ldStr=buildLine(chessArr,r,c,1,1,myFlag);
        int score=map.get(ldStr);
        arr[r][c]+=score;
        return  ldStr;
    }
    public void toRightUp(int[][] chessArr,int r,int c){
        if(r-1<0||c+1>=16||chessArr[r-1][c+1]==0){
            return;
        }
        int myFlag=chessArr[r-1][c+1];
        String ruStr=buildLine(chessArr,r,c,-1,1,myFlag);
        int score=map.get(ruStr);
        arr[r][c]+=score;
    }
    public String toRightDown(int[][] chessArr,int r,int c){
        if(r+1>=16||c-1<0||chessArr[r+1][c-1]==0){
            return null;
        }
        int myFlag=chessArr[r+1][c-1];
        String rdStr=buildLine(chessArr,r,c,1,-1,myFlag);
        int score=map.get(rdStr);
        arr[r][c]+=score;
        return  rdStr;
    }
```

### 空位两边连子处理

现在计算机可以处理形如此表中的连子情况：

> ```
>  map.put("010",10);
> ```

```
    map.put("0110",100);
    map.put("01110",1000);
    map.put("011110",10000);
    map.put("020", 10);
    map.put("0220", 100);
    map.put("02220", 1000);
    map.put("022220", 10000);
    map.put("01", 7);
    map.put("011", 70);
    map.put("0111", 700);
    map.put("01111", 10000);
    map.put("02", 7);
    map.put("022", 70);
    map.put("0222", 700);
    map.put("02222", 10000);
```

但是若遇到“101110”或“01101”，计算机则会把它们当作简单的二连三连和一连相加，从而导致误判输局。<br> 为此，我们采用在一个方向方法中调用一次反向，取出同一条线上的连子情况再做判断。

调整反向返回类型为String

```java
String rStr=toRight(chessArr,r,c);
        int rFlag=chessArr[r][c+1];
        //如果两个方向棋子颜色不一样，结束方法
        if(rFlag!=myFlag){return;}
        if(rStr!=null){
        //计算两边的有效棋子数
            int lc=countChess(lStr);
            int rc=countChess(rStr);
            //中间有空位的情况分别当作活二 活三 活四处理
            if(lc+rc==2) arr[r][c]+=100;
            else if(lc+rc==3) arr[r][c]+=1000;
            else if(lc+rc>=4) arr[r][c]+=10000;
            }
```

计算除空位外的连子方法：

```java
private Integer countChess(String str){
        int count=0;
        //如果不为0，增加计数
        for(char c : str.toCharArray()){
        //toCharArray()将字符串转为char类型数组，便于遍历
            if(c!='0') count++;
        }
        return count;
    }
```

---

> 本文原载于我的 CSDN 专栏：[《五子棋AI：八方向权重计算、HashMap连子评分与空位处理》](https://blog.csdn.net/2601_96565402/article/details/166642510)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
