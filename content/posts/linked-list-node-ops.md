---
title: "链表：节点结构、增删插查与头尾指针操作"
slug: linked-list-node-ops
date: 2026-10-09
tags: ["CSDN", "数据结构", "链表"]
cover: assets/img/covers/csdn-linked-list-node-ops.svg
excerpt: "换一种存储结构再来一遍线性表：节点由「数据 + 指向下一个节点的指针」组成，依靠指向头尾的指针完成增删插查，也在代码里踩出了头节点、尾节点容易被漏掉的边界问题。"
pinned: false
draft: false
---

## 链表

链表是节点这种存储结构加上对节点的一套操作方法

### 节点

节点的结构包括存储的数据类型以及指向下一个节点的指针。

```java
public class MyLinkedList {
    //节点属性：节点 指向下一个的指针
    public class Node{
        Object value;
        Node next;

        public Node(Object value){
            this.value=value;
            this.next=null;
        }
    }
```

### 操作方法

```java
//链表属性：头节点、尾节点和链表长度
     Node head;
     int size;
     Node last;
    //操作方法：
    public MyLinkedList(){
        this.head=null;
        this.size=0;
        this.last=null;
    }
```

> 这里的head和last并不是指头节点和尾节点，而是指向头节点和尾节点的指针，可以说它们像一个标签，贴在头节点和尾节点上面，负责帮计算机一下子定位到头尾的位置。

#### add方法

```java
public void add(Object value){
        Node newNode=new Node(value);
        //如果链表为空
        if(head==null){
            head=newNode;//此时链表中只有一个节点，头尾都指向这个节点
        }else{
            //时间复杂度为n,当数据量大时，耗费时间长
//            Node temp=head;//从头节点往后找
//            while(temp.next!=null){
//                temp=temp.next;
//            }
//            temp.next=newNode;

		//时间复杂度为1
            last.next=newNode;//将原本的最后一个节点变成倒数第二个节点
        }
        last=newNode;//让尾部标签指向这个节点
        size++;
    }
```

#### remove方法

找到被删除元素的前驱节点，然后将前驱节点与被删除元素的后继节点连接

```java
public Node findFirstNode(Object key){
        Node temp=head;
        while(temp.next!=null){
            if(temp.next.value==key){
                return temp;//返回要删除元素的前驱节点
            }
            temp=temp.next;//继续移动遍历元素
        }
        return null;
    }
    //删除找到的第一个节点
    public void remove(Object key){
        if(head==null){
            return;
        }
        //如果头节点就是
        if(head.value==key){
            head=head.next;
            size--;
            return;
        }
        Node cur=findFirstNode(key);
        if(cur!=null) {
            Node del = cur.next;
            cur.next = del.next;
            size--;
        }
    }
```

#### insert方法

链表必须通过遍历才能到达索引位置

```java
//在任意位置插入节点
    public void insert(int index,Object value){
        if(head==null || isIndexOutBound(index)){
            return;
        }
        Node cur=head;
        for (int i = 0; i < index-1; i++) {
            cur=cur.next;
        }//找到要插入位置的前驱节点cur
        //新节点先与后一节点连接，再把cur的后驱连接到新节点上
        Node newNode=new Node(value);
        newNode.next=cur.next;
        cur.next=newNode;
        size++;
    }
```

#### contains方法

```java
//查找元素：找到返回true
    public boolean contains(Object key){
        if(head==null){
            return false;
        }
        Node temp=head;
        while(temp!=null){
            if(temp.value==key){
                return true;
            }
            temp=temp.next;
        }
        return false;
    }
```

> 如果在while循环里面将条件全部设为“temp.next”则会漏掉头节点——当链表中只有一个节点while的进入条件为假，直接退出程序返回false;当链表中有多个节点，if直接判断第二个节点是否是要找的元素。<br> 如果只将进入while循环的条件设为"temp.next"则又会漏掉尾节点——当循环遍历到尾节点，进入条件判断为假，返回false.而在倒数第二个节点处，if判断的是当前元素，不是尾节点元素。

#### 测试

```java
static void main() {
        MyLinkedList l1=new MyLinkedList();
        l1.add(1);
        l1.add(2);
        l1.insert(1,9);
        System.out.println(l1.contains(9));
        System.out.println(l1.contains(1));
        System.out.println(l1.contains(2));
        l1.remove(1);
        System.out.println(l1.contains(1));
    }
```

==运行结果==<br> ![在这里插入图片描述](assets/media/csdn/167174892/01.png)

---

> 本文原载于我的 CSDN 专栏：[《链表：节点结构、增删插查与头尾指针操作》](https://blog.csdn.net/2601_96565402/article/details/167174892)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
