---
title: "集合：去重无序、主要方法、HashSet/TreeSet与手写哈希集合实现"
slug: set-hash-set-impl
date: 2026-11-28
tags: ["CSDN", "数据结构"]
cover: assets/img/covers/csdn-set-hash-set-impl.svg
excerpt: "先用一句话记住集合「元素唯一、无序」，再对比 HashSet（哈希表）与 TreeSet（二叉树，可排序、可范围查找），最后动手写一个哈希集合：动态数组加取模定位桶。"
pinned: false
draft: false
---

## 集合

### 核心特点

元素唯一（去重），无序

### 主要方法

- add () : 添加元素，重复元素添加失败
- remove () ：移除元素
- contains () ：判断是否存在
- isEmpty ()、getSize ()、clear ()
- 交、并集运算

### 常见集合

1. 哈希集合（HashSet / unordered\_set）

- 底层：哈希表
- 无序

2. 有序集合（TreeSet / set）

- 底层：二叉树
- 自动排序，支持范围查找

### 示例

集合元素：动态数组，哈希算法模长<br> 每一个数组元素都指向一个动态数组，因为取模出来的数可能相同。

#### 构造函数

集合Sets嵌套len个数的set。

```java
public MySet(int len){
        if(len<10) {
            len = 10;
        }
        this.MOD =len;
        //创建的数组中每个元素又都指向一个数组
        sets =new List[MOD];
        for(int i=0;i<len;i++){
            sets[i]=new ArrayList<>();//动态数组，初始不用分配长度，自动扩容
        }
    }
```

#### add（）

去除重复项

```java
public int getHash(int e){
        //算法-取模
        int hash=e%MOD;
        return hash;
    }
    public void add(int e){
       int index=getHash(e);
        if(contains(e)){
            return;//在索引下遍历挂着的，来排除重复项
        }
        sets[index].add(e);
    }
```

#### contains（）

```java
public boolean contains(int e){
        int index=getHash(e);
        for(int v:sets[index]){
            if(e==v){
                return true;
            }
        }
        return false;
    }
```

#### remove（）

```java
 public void remove(int e){
        //查找到对应元素，由哈希算出的下标在对应数组中查找删掉
        if(contains(e)){
            int index=getHash(e);
            sets[index].remove(Integer.valueOf(e));
        }else{
            throw new RuntimeException("要删除元素不存在");
        }
    }
```

#### getSize（）

```java
 public int getSize(){
        int count=0;
        //遍历数组
        for (List<Integer> set:sets) {
            count+=set.size();
        }
        return count;
    }
```

### 常见应用

- 去重
- 判断元素是否存在
- 求交集、并集
- 查重

---

> 本文原载于我的 CSDN 专栏：[《集合：去重无序、主要方法、HashSet/TreeSet与手写哈希集合实现》](https://blog.csdn.net/2601_96565402/article/details/171554192)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
