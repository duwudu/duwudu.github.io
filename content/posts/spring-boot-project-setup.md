---
title: "Spring Boot项目搭建：依赖选择、MySQL数据源配置与建表注册演示"
slug: spring-boot-project-setup
date: 2026-11-30
tags: ["CSDN", "前端", "spring boot", "后端"]
cover: assets/img/covers/csdn-spring-boot-project-setup.svg
excerpt: "一次从零跑通 Spring Boot 的图文记录：在 IDEA 里新建项目，勾选 Spring Web、MySQL Driver、Lombok、DevTools 四个依赖，配好 MySQL 数据源，建一张自增 id 的用户表，最后把前端页面放进 static 演示注册入库。"
pinned: false
draft: false
---

## 1. 新建项目

![](assets/media/csdn/171668496/01.png)

## 2.新建Spring Boot项目

- Spring Boot：Java网站后端框架，内置服务器，简化原始配置。
- Maven：是依赖管理工具，能自动下载jar包。
- Jar：打包后的项目压缩包，可直接运行。
- JDK17：Java的运行环境，支持不同版本的Java。
- 组、工件：包名。

![](assets/media/csdn/171668496/02.png)

## 3. 依赖项勾选

- Spring Web：提供网站接口、内置 Tomcat 服务器
- MySQL Driver：MySQL 数据库驱动，让 Java 连数据库
- Lombok：用 @Data 简化实体类 get/set 代码
- DevTools：热更新，改代码不用反复重启项目

![](assets/media/csdn/171668496/03.png)

## 4. 数据库配置

- 数据源：IDEA 里连接数据库的配置

![](assets/media/csdn/171668496/04.png)

## 5.数据源配置

- 主机：本地电脑，端口3306是MySQL默认端口
- 连接类型 default：常规 TCP 本地连接
- 数据库 mydb1：指定要操作的库
- URL：Java 连接数据库的地址字符串

![](assets/media/csdn/171668496/05.png)

## 6. 建表

- 数据类型：bigint-长整型数字；varchar（100）：字符串。
- 主键（primary key）：每行数据唯一标识，这里 id 自增，自动生成不重复编号。

![](assets/media/csdn/171668496/06.png)

## 7. 项目目录

- 前端的html/css文件放在【resources】的static软件包内。
- application.properties：项目配置文件（数据库地址、账号密码写在这里）
- src/main/java：写后端代码（Controller、Mapper、实体类）
- test：单元测试代码

![](assets/media/csdn/171668496/07.png)

## 8.  成果演示

> 我们把一个简易前端代码放进static 中，运行项目；在浏览器中打开 localhost:8080/index.html 即可访问网站。

![](assets/media/csdn/171668496/08.png)

注册后数据源表中添加一行用户信息。

---

> 本文原载于我的 CSDN 专栏：[《Spring Boot项目搭建：依赖选择、MySQL数据源配置与建表注册演示》](https://blog.csdn.net/2601_96565402/article/details/171668496)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
