---
title: "【头歌】栈求中缀表达式：双栈算符优先与小数解析（C++实现）"
slug: infix-expression-two-stacks
date: 2026-12-02
tags: ["CSDN", "数据结构"]
cover: assets/img/covers/csdn-infix-expression-two-stacks.svg
excerpt: "头歌平台一道 C++ 数据结构题的完整解题记录：不把中缀表达式转成后缀，直接用「操作数栈 + 运算符栈」边扫描边计算，支持 double 小数与运算符优先级比较。"
pinned: false
draft: false
---

## 题目描述

**任务描述**<br>
本关任务：输入一个中缀算术表达式，求解表达式的值。运算符包括+、-、\*、/、(、)、=，参加运算的数为double类型且为正数。（要求：直接针对中缀算术表达式进行计算，不能转换为后缀或前缀表达式再进行计算，只考虑二元运算即可。）

**编程要求**<br>
输入<br>
多组数据，每组数据一行，对应一个算术表达式，每个表达式均以“=”结尾。当表达式只有一个“=”时，输入结束。参加运算的数为double类型。

输出<br>
对于每组数据输出一行，为表达式的运算结果。输出保留两位小数。

**测试说明**<br>
平台会对你编写的代码进行测试：

测试输入：<br>
2+2=<br>
20\*(4.5-3)=<br>
=

预期输出：<br>
4.00<br>
30.00

## 思路分析

1. 扫描中缀表达式，逐个解析

2.遇到数字——读完整个浮点数，压入操作数栈

遇到运算符——与栈顶运算符比较优先级大小，栈顶优先级大则立即弹出进行计算，并将结果压入操作数栈；栈顶优先级小：当前运算符入栈；相等：仅当栈顶为“（”且当前运算符为“）”时相等，弹出栈顶括号。

3.扫描到末尾“=”结束，操作栈栈顶及最终结果。

4.统一格式保留两位小数点输出。

## 代码实现

栈的初始化、出栈、入栈和计算、比较运算符的方法题目已经给出：

```cpp
#include <iostream>
#include<iomanip>
#define MAXSIZE 100
#define OK 1
#define ERROR 0
#define OVERFLOW -2
using namespace std;
typedef struct
{//运算符栈
    char *base;
	char *top;
	int stacksize;
}SqStack1;
int InitStack1(SqStack1 &S)
{//运算符栈初始化
	S.base=new char[MAXSIZE];
	if(!S.base) return OVERFLOW;
	S.top=S.base;
	S.stacksize=MAXSIZE;
	return OK;
}
int Push1(SqStack1 &S, char e)
{//运算符栈入栈
	if(S.top-S.base==S.stacksize)  //栈满
		return ERROR;
	*S.top=e;
	S.top++;
	return OK;
}
int Pop1(SqStack1 &S)
{//运算符栈出栈
	if(S.top==S.base)      //栈空
		return ERROR;
	S.top--;
	return OK;
}
char GetTop1(SqStack1 S)
{//运算符栈取栈顶元素
	if(S.top!=S.base)
		return *(S.top-1);
  	return ERROR;
}
typedef struct
{//操作数栈
	double *base;
	double *top;
	int  stacksize;
}SqStack2;
int InitStack2(SqStack2 &S)
{//操作数栈初始化
	S.base=new double[MAXSIZE];
	if(!S.base) return OVERFLOW;
	S.top=S.base;
	S.stacksize=MAXSIZE;
	return OK;
}
int Push2(SqStack2 &S,double e)
{//操作数栈入栈
	if(S.top-S.base==S.stacksize)     //栈满
        return ERROR;
	*S.top=e;
	S.top++;
	return OK;
}
int Pop2(SqStack2 &S)
{//操作数栈出栈
	if(S.top==S.base)           //栈空
		return ERROR;
	S.top--;
	return OK;
}
double GetTop2(SqStack2 S)
{//操作数栈取栈顶元素
	if(S.top!=S.base)
		return *(S.top-1);
  	return ERROR;
}
double Calculate(double a,char op,double b)
{//计算表达式“a op b”的值
    switch(op)
    {
        case '+':return a+b;
        case '-':return a-b;
        case '*':return a*b;
        case '/':return a/b;
    }
}

char Precede(char a,char b)
{//比较运算符a和b的优先级
	if((a=='('&&b==')')||(a=='='&&b=='='))
		return '=';
	else if(a=='('||a=='='||b=='('||(a=='+'||a=='-')&&(b=='*'||b=='/'))
		return '<';
	else
		return '>';
}
```

```cpp
double EvaluateExpression(SqStack1 &OPTR,SqStack2 &OPND,char s[])
{//算术表达式求值的算符优先算法
	/**************begin************/
    int i = 0;//扫描字符串下标
    char ch = s[i];//当前字符
    while(ch != '=' || GetTop1(OPTR) != '=')
    {
        if((ch >= '0' && ch <= '9') || ch == '.')//解析字符串-是数字
        {
            double num = 0;//存操作数
            while(ch >= '0' && ch <= '9')//按字符录入一个数字
            {
                num = num * 10 + (ch - '0');
                i++;
                ch = s[i];
            }
            if(ch == '.')
            {
                i++;
                ch = s[i];
                double frac = 0.1;
                while(ch >= '0' && ch <= '9')
                {
                    num += (ch - '0') * frac;
                    frac *= 0.1;
                    i++;
                    ch = s[i];
                }
            }
            Push2(OPND, num);//操作数入栈
        }
        else//解析字符串-是运算符
        {
            char op1 = GetTop1(OPTR);//栈顶运算符
            char cmp = Precede(op1, ch);
            if(cmp == '<')
            {
                Push1(OPTR, ch);//栈顶优先级更低 → 新运算符压栈，继续往后读，看看有没有优先级低的
                i++;
                ch = s[i];
            }
            else if(cmp == '=')//只有（）一种情况，括号匹配
            {
                Pop1(OPTR);//括号内的运算已经在之前完成，直接消除括号
                i++;
                ch = s[i];
                if(OPTR.top == OPTR.base) break;
            }
            else if(cmp == '>')
            {
                char op = GetTop1(OPTR);
                Pop1(OPTR);
                double b = GetTop2(OPND); Pop2(OPND);//操作数2
                double a = GetTop2(OPND); Pop2(OPND);//操作数1
                double res = Calculate(a, op, b);
                Push2(OPND, res);
            }
        }
    }
    return GetTop2(OPND);
		/**************end************/
}

int main()
{//设OPTR和OPND分别为运算符栈和操作数栈
	SqStack1 OPTR;
	InitStack1(OPTR);    //初始化OPND栈
	SqStack2 OPND;
	InitStack2(OPND);    //初始化OPTR栈
	Push1(OPTR,'=');     //将表达式起始符“=”压入OPTR栈
	char s[100];
	while(cin>>s)
	{//循环读入多组数据
		if(s[0]=='=')
		   break;    //当表达式只有一个“=”时，输入结束
        InitStack1(OPTR);
        InitStack2(OPND);
        Push1(OPTR,'=');
		//输出中缀算术表达式的值
		cout<<fixed<<setprecision(2)<<EvaluateExpression(OPTR,OPND,s)<<fixed<<setprecision(2)<<endl;
		//fixed设置定位输出，此时setprecision()设置的是小数位数，若无fixed，设置有效数字位数
        //两个函数需包含<iomanip>库-输入输出格式设置库
        //包含 setw(2) ：设置文本宽度为2；setfill(0)：用0补位......
	}
	return 0;
}
```

## 测试与输出

测试用例：

![](assets/media/csdn/171767995/01.png)

## 总结

通过本题学习了如何用栈求中缀表达式；

巩固了栈的操作和输入格式设置。

---

> 本文原载于我的 CSDN 专栏：[《【头歌】栈求中缀表达式：双栈算符优先与小数解析（C++实现）》](https://blog.csdn.net/2601_96565402/article/details/171767995)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
