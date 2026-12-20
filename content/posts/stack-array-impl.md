---
title: "栈入门：后进先出、常用方法、数组扩容与括号匹配"
slug: stack-array-impl
date: 2026-11-28
tags: ["CSDN", "数据结构", "java"]
cover: assets/img/covers/csdn-stack-array-impl.svg
excerpt: "用数组实现一个后进先出的栈：构造函数与 push、pop、peek、isEmpty 逐个补齐，重点拆解扩容的「新建—复制—替换引用」，最后用括号匹配验证它的实际用途。"
pinned: false
draft: false
---

## 栈

### 主要特点

LIFO:后进先出（Last In First Out）<br> 后面压入栈的最先弹出来。

### 常用方法

- push () : 入栈
- pop () : 出栈，删除并弹出栈顶元素，栈内元素个数减一。
- peek () : 返回栈顶元素
- isempty () : 判空

#### 示例

以数组实现为例

> 栈的属性：数组，数组长度（最大容量），元素个数

#### 构造函数

```java
public MyStack(int length) {
        if(length<2){
            length=10;//如果输入长度不合法或太小，设置为10.
        }
        this.length=length;
        array=new Object[length];
    }
```

#### push（）

判断数组长度是否足够，压入栈内。

```java
public void push(Object e){
        //考虑扩容
        if(size<length){
            array[++size]=e;
        }else{
            grow();
        }
    }
    public void grow(){
        int newlength=length+(length>>1);//1.5倍扩容
        Object[] newArr=new Object[newlength];
        for (int i = 0; i < length; i++) {
            newArr[i]=array[i];
        }
        //替换引用
        array=newArr;
        length=newlength;
    }
```

> 扩容操作：<br> **新建**一个目标扩容容量数组，把原数组里面的元素**复制**进去，最后**替换引用**。

#### pop（）

栈不为空，返回栈顶元素并删除。

```java
public Object pop(){
        if(size<0){
            throw new RuntimeException("栈为空");
        }
        return array[size--];
    }
```

#### peek（）

栈不为空，返回栈顶元素。

```java
public Object peek(){
        if(size<0){
            throw new RuntimeException("栈为空");
        }
        return array[size];
    }
```

#### isEmpty（）

```java
public boolean isEmpty(){
        return size==-1;
    }
```

### 实际应用

- 括号匹配：{()}✔ {(})✖
- 越靠后的括号越先括完

```java
}

class BracketMatch {
    public static boolean isValid(String s){
        //构造一个栈，用来装字符串中的括号
        MyStack<Character> stack=new MyStack<>(s.length());
        for(char c:s.toCharArray()){
            if(c=='('||c=='{'||c=='['){//左括号入栈
                stack.push(c);
            }else{
                //右括号，看栈顶是否匹配
                //栈空直接报错
                if(stack.isEmpty()) return false;
                char ch=stack.pop();
                if(c==')'&& ch!='(') return false;
                if(c=='}'&& ch!='{') return false;
                if(c==']'&& ch!='[') return false;
            }
        }
        return stack.isEmpty();//遍历完栈必须为空
    }

    static void main() {
        System.out.println(isValid("{()}"));
        System.out.println(isValid("{(})"));
    }
```

> 输出结果<br> ![在这里插入图片描述](assets/media/csdn/171552709/01.png)

---

> 本文原载于我的 CSDN 专栏：[《栈入门：后进先出、常用方法、数组扩容与括号匹配》](https://blog.csdn.net/2601_96565402/article/details/171552709)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
