---
title: "顺序表：数组实现线性表的增删改查、扩容与泛型"
slug: seq-list-array-list
date: 2026-10-04
tags: ["CSDN", "数据结构"]
cover: assets/img/covers/csdn-seq-list-array-list.svg
excerpt: "用数组手写一个线性表：定义属性与构造函数，逐个实现增删改查和扩容，并理解 Java 泛型如何让这个「自己写的数组」装得下任意类型的数据。"
pinned: false
draft: false
---

## 数据结构类型

- 基础结构：数组、链表、队列、栈、图、树
- 复合结构：线性表、集合、哈希表、LWZ字典、哈夫曼树

## 顺序表

### 是什么

顺序表是用数组实现的线性表，数据存储在数组中，并配套增、删、查、改等等操作方法。

### 如何实现

#### 属性

元素个数、元素、数组长度<br> 定义一个自己的数组类

```java
public class MyList {
	int size = 0;
	int length = 0;
	Object[] objects;
	}
```

#### 操作方法

1. 构造函数<br><br><br>初始化数组长度，定义一个该长度的Object类数组

```java
 public MyList(int len) {
        //如果长度过小或不合法，设置为10
        if (len < 2) {
            len = 10;
        }
        length = len;
        objects = new Object[len];
    }
```

2. 增加<br><br><br>在表尾添加指定元素<br><br><br>考虑到数组长度的临界情况，定义扩容方法

```java
public void grow(){
        int newlen = length + (length >> 1);//1.5倍扩容
        Object[] newObj = new Object[newlen];
        for (int i = 0; i < length; i++) {
            newObj[i] = objects[i];
        }
        //替换引用
        objects = newObj;
        length = newlen;
        System.out.println("扩容了,现在的长度为"+length);
    }
```

```java
public void add(Object e) {
        //如果长度达到临界，扩容
        if (size == length) {
            grow();
        }
        objects[size] = e;
        size++;
    }
```

```java
 public void addAll(MyList<E> list) {
        int addSize=list.size;
        int total=length+addSize;
        int len=length+(length>>1);
        //长度不够，扩容
        if(total>length) {
            if (len < total) len = total;//1.5倍不够，直接扩容到指定长度
            Object[] newObj = new Object[len];
            for (int i = 0; i < size; i++) {
                newObj[i] = objects[i];
            }
            objects = newObj;
            length = len;
        }
        //将数组中的元素添加
        for (int i = 0; i < addSize; i++) {
            objects[size++]=list.objects[i];
        }
    }
```

3. 删除<br><br><br>删除元素，并前移后置元素

```java
public void remove(int index) {
        //如果个数为0，返回
        if (size == 0) {
            return;
        }
        //下标合法性检查
        if(index < 0 || index >= size){return;}
        //对应下标，前移后置元素
        for (int i = index; i < size - 1; i++) {
            objects[i] = objects[i + 1];
        }
        objects[size - 1] = null;
        size--;
    }
```

```
按下标删除
```

```java
public void removeOE(Object e) {
//把元素分为两类：要保留的和要删除的-3121123
        int k=0;
        for (int i = 0; i < size; i++) {
            if(objects[i].equals(e)) {
                k+=1;
            }else{
                objects[i-k]=objects[i];//原地覆盖，元素个数并未减少
            }
        }
        size-=k;
    }
```

```
按元素删除，可能有相同元素
```

```java
public void removeRange(int from,int to){
        //下标检查
        if(from>to || isIndexOutBounds(from) || isIndexOutBounds(to) ){
            return;
        }
        int range=to-from;
        for (int i = to; i < size; i++) {
            objects[i-range]=objects[i];
        }
        size-=range;
    }
```

```
按范围删除
从toIndex开始遍历到末尾，不会越界
```

4. 替换<br><br><br>遍历找到对应元素，直接用新元素替换

```java
 public void set(int index, Object e) {
        if (index < 0 || index >= size) {
            System.out.println("索引不合法！");
            return;
        }
        Object temp = objects[index];
        objects[index] = e;
        System.out.println("原索引处 " + temp + " 已被替换为 " + e);
    }
public void set(Object olde, Object e) {
        if (size == 0) {
            return;
        }
        for (int i = 0; i < size; i++) {
            if (Objects.equals(objects[i], olde)) {
                objects[i] = e;
            }
        }
    }
```

5. 查找

```java
public Object get(int index) {
        //如果输入下标不合法
        if (isIndexOutBounds(index)) {
            return null;
        }
        return objects[index];
    }

    //按元素查找-返回下标
    public int indexOf(Object obj) {
        //遍历数组，如果等于对应元素，返回索引
        for (int i = 0; i < size; i++) {
            if (Objects.equals(objects[i], obj)) {
                return i; // 找到第一个，立刻返回索引
            }
        }
        return -1;//如果数组中不存在
    }
```

8. 插入<br><br><br>把元素添加到顺序表任意位置，同样考虑数组长度进行扩容<br><br><br>找到指定下标，后移元素

```java
public void insert(int index, Object e) {
        if(isIndexOutBounds(index)){
            return;
        }
        if(size==length){
            grow();
        }
        for (int i = size; i < index; i--) {
            objects[i]=objects[i-1];
        }
        objects[index] = e;
        size++;
    }
```

## 泛型

### 是什么

是一种预设的数据类型，泛型名可以自己取

### 怎么用

- 定义类时，在类名右边加上尖括号+泛型名，如 public class MyList < E >
- 定义方法时，声明传参类型、返回值类型、属性类型、转型类型：泛型名+参数名，如 public void add(E e) {}<br><br><br>public E remove(int index) {}

> 带有泛型设定的类型，在创建对象时需要指定一个具体的数据类型，否则默认为Object。如 MyList < Integer > list=new MyList<>(10);

> 泛型名不可用来实例化对象。

---

> 本文原载于我的 CSDN 专栏：[《顺序表：数组实现线性表的增删改查、扩容与泛型》](https://blog.csdn.net/2601_96565402/article/details/167032801)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
