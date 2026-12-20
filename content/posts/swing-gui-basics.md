---
title: "Swing GUI入门：UI组成、常用组件、布局与按钮监听"
slug: swing-gui-basics
date: 2026-08-31
tags: ["CSDN", "java", "开发语言"]
cover: assets/img/covers/csdn-swing-gui-basics.svg
excerpt: "Swing 桌面开发的起步笔记：先拆清一个界面由「可视化组件、元素规则、内容」三部分组成，再沿着创建窗体、添加组件、注册按钮监听的标准步骤跑通第一个可交互窗口。"
pinned: false
draft: false
---

## 一、UI界面的 组成

要完成界面开发，首先要了解开发规则。通常一个界面由这三个部分组成：

- 可视化组件：如窗体，按钮，文字框，密码框，标签
- 元素规则：如大小，颜色，字体，布局
- 内容：如文字，图片

## 二、怎样开发

### 1.认识包

#### 1.1 引用包

软件包即代码功能的作用域，当我们需要用到其他类中的功能，可以通过以下的方式引入：

> - import 包名.类名; //导入单个类
> - import 包名.\*; //导入整个包

#### 1.2 常用包

java.awt

这是较早的界面开发包，其中组件功能缺失，保存了元素类：

- Dimension 尺寸类
- Color 颜色类
- Font 字体类
- FlowLayout 流式布局类，可从上到下，从左到右布局

javax.swing

这个包内可视化组件功能齐全，有：

- JFrame 窗体类，组件的容器
- JButton 按钮类
- JLabel 标签类（是透明的，只会显示上面的内容，如文字和图片；不显示组件。）
- JTextField 文本框类
- JPasswordField 密码框类
- ImageIcon 图片类（注意：图片是内容，不是组件，需要放在组件上使用。）

### 2.开发步骤

1.创建LoginUI类，定义showUI方法，创建一个窗体。

2.在程序入口中创建LoginUI的一个对象，调用showUI方法。

```java
package UI;

public class LoginUI {
public void showUI(){
}
static void main() {
LoginUI ui = new LoginUI();
ui.showUI();
}
}
```

3.调用set系列方法，设置窗体属性：标题、尺寸、位置、关闭、可视化，布局

```java
        JFrame jf=new JFrame("登录界面");
        jf.setSize(400,500);
        jf.setLocationRelativeTo(null);
        jf.setDefaultCloseOperation(3);

        //创建流式布局，并设置给窗体
        FlowLayout fl=new FlowLayout();
        jf.setLayout(fl);
```

4.创建组件，如标签、按钮、文本框、图片、布局；设置其属性

```java
        JLabel namelb=new JLabel("账户：");
        JLabel pwdlb=new JLabel("密码：");
        JTextField namein=new JTextField(35);
        JPasswordField pwdin=new JPasswordField(35);
        JButton btn=new JButton("登录");
        ImageIcon im=new ImageIcon(/*图片地址*/);
        JLabel jl=new JLabel(im);
```

5.用add()添加到窗体上

```java
        jf.add(namelb);
        jf.add(namein);
        jf.add(pwdlb);
        jf.add(pwdin);
        jf.add(btn);
        jf.add(jl);
        jf.setVisible(true);
```

6.按钮注册监听，鼠标点击，执行方法

```java
btn.addActionListener(e -> login(namein,pwdin));
```

7.定义其他方法。

运行效果：

![](assets/media/csdn/164229887/01.png)

#### 其他实战——喝水记录

```java
package UI;

import javax.swing.*;
import java.awt.*;

public class WaterIntakeLog {
    //创建一个showUI方法
    public void showUI(){
        //创建一个窗体，用set系列方法设置属性：标题、位置、尺寸、关闭方式、可视化
        JFrame jf=new JFrame();
        jf.setTitle("喝水记录");
        jf.setSize(400,500);
        jf.setLocationRelativeTo(null);
        jf.setDefaultCloseOperation(3);

        //创建布局，设置给窗体
        FlowLayout fl=new FlowLayout();
        jf.setLayout(fl);
        //创建图片
        ImageIcon im=new ImageIcon("C:\\Users\\爱好\\Pictures\\联想截图\\联想截图_20260830223424.png");
        int w=300;
        int h=400;
        Image smallImg = im.getImage().getScaledInstance(w, h, java.awt.Image.SCALE_SMOOTH);
        ImageIcon smallIcon = new ImageIcon(smallImg);
        JLabel jl = new JLabel(smallIcon);
        //创建组件,设置属性
        JButton btn1500=new JButton("1500ml");
        JButton btnin=new JButton("自定义");
        JTextField jtf=new JTextField(10);
        //用add()添加
        jf.add(jl);
        jf.add(btn1500);
        jf.add(btnin);
        jf.add(jtf);

        jf.setVisible(true);
        //按钮注册监听
       btn1500.addActionListener(e->record(1500));
        btnin.addActionListener(e -> record(jtf));
    }

    public  void record(int water){
        System.out.println("今日喝水"+water+"ml");
    }
    public void record(JTextField jt){
        String water=jt.getText();
        System.out.println("今日喝水"+water+"ml");
    }
    //程序入口创建Log对象，调用showUI()
    static void main() {
        WaterIntakeLog wil=new WaterIntakeLog();
        wil.showUI();
    }
}
```

- 解决图片尺寸过大的问题：

> 创建ImageIcon类的图片后，
>
> 使用getImage()获取Image对象，
>
> 调用getScaledInstance()方法进行缩放
>
> 最后再创建新的ImageIcon对象
>
> -格式：
>
> Image image=im.getImage();
>
> image.getScaledInstance(宽度，高度，缩放方法）
>
> ImageIcon smallIcon=new ImageIcon(image);

运行截图：

![](assets/media/csdn/164229887/02.png)

---

## 总结

这些步骤有助于我们完成一个简单的可视化界面，但是没有固定的尺寸位置，界面不够美观；函数功能不够多样。

```java
package UI;

import javax.swing.*;
import java.awt.*;

public class LoginUI {
    //新建方法showUI
    public void showUI(){
        //创建一个窗体对象，调用set系列方法
        JFrame jf=new JFrame("登录界面");
        //设置窗体属性：标题、尺寸、位置、关闭、可视化
        jf.setSize(400,500);
        jf.setLocationRelativeTo(null);
        jf.setDefaultCloseOperation(3);

        //创建流式布局，并设置给窗体
        FlowLayout fl=new FlowLayout();
        jf.setLayout(fl);
        //创建组件，如标签、按钮、文本框、图片、布局；设置其属性
        JLabel namelb=new JLabel("账户：");
        JLabel pwdlb=new JLabel("密码：");
        JTextField namein=new JTextField(35);
        JPasswordField pwdin=new JPasswordField(35);
        JButton btn=new JButton("登录");

        ImageIcon im=new ImageIcon(/*图片地址*/);
        JLabel jl=new JLabel(im);
        //用add()添加
        jf.add(namelb);
        jf.add(namein);
        jf.add(pwdlb);
        jf.add(pwdin);
        jf.add(btn);
        jf.add(jl);
        jf.setVisible(true);
        //按钮注册监听，鼠标点击，执行方法
        btn.addActionListener(e -> login(namein,pwdin));
    }
    //定义login方法
    public void login(JTextField namein,JPasswordField pwdin){
        String name=namein.getText();
        String pwd=pwdin.getText();
        System.out.println("账户："+name+"密码："+pwd);
    }

    //在程序入口创建对象 调用showUI方法
    static void main() {
        LoginUI ui=new LoginUI();
        ui.showUI();
    }
}
```

---

> 本文原载于我的 CSDN 专栏：[《Swing GUI入门：UI组成、常用组件、布局与按钮监听》](https://blog.csdn.net/2601_96565402/article/details/164229887)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
