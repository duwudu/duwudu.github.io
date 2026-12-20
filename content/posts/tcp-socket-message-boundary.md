---
title: "从单向到群聊：TCP Socket 消息边界与并发编程"
slug: tcp-socket-message-boundary
date: 2026-12-16
tags: ["CSDN", "网络"]
cover: assets/img/covers/csdn-tcp-socket-message-boundary.svg
excerpt: "从计算机网络分层和「TCP 是字节流，不是消息流」讲起，用 v0 单向发送、v1 双向收发、v2 多客户端群聊三版代码迭代，把 Socket 编程里最绕的消息边界、读不满、并发写与断线清理一次讲清。"
pinned: false
draft: false
---

## 计算机网络

网络是机器之间数据传输的载体

IP地址给计算机一个临时的网络编号身份，相当于人的身份证ID，但是是暂时的。

### 互联网协议：负责为设备分配ip地址并实现数据包的路由转发

**IPv4**：32bit地址

**IPv6:**128bit地址，是IPv4的升级版，解决了其地址枯竭问题。

广域网连接各城市，城域网覆盖进城市内部，再由运营商的主光纤分入各户。

**端口号**相当于你计算机需要用到的网络程序编码，标识一台主机上的具体应用进程。

### 传输层协议：定义并使用独立的端口空间

**TCP**:确保通信双方都可以收发消息，三次握手协议。

A->B B确认A可以发消息

B->A A确认B可以收到并发送消息

A->B B确认A可以收到消息

**运用场景**：收发邮件、网页浏览、即时通讯、文件下载和上传......

**关键认知**：TCP 是字节流，不是消息流。它只保证字节按序到达，不保留应用消息的边界，不保证一次 read 就能读到一条完整消息。

**UDP**：只负责向一个固定地址发送消息，不确保数据一定到达

**运用场景**：视频直播、游戏、语音通话、DNS解析......

从技术实现的角度来看，计算机网络的传输功能通常按 **OSI 七层参考模型** 或 **TCP/IP 四层模型** 来划分

**TCP/IP 四层模型：**

1. **网络接口层**（对应物理层+数据链路层）
2. **网际层**（对应网络层，核心是 IP）
3. **传输层**（TCP/UDP）
4. **应用层**（对应会话层+表示层+应用层）

### 应用层协议：

它直接面向用户应用程序，本身不负责底层的数据传输细节，而是通过**套接字（Socket）** 接口，调用传输层（TCP 或 UDP）提供的服务来完成通信。

常见的如：

| 应用场景 | 典型应用层协议 | 底层传输协议 |
| --- | --- | --- |
| 网页浏览 | HTTP / HTTPS | TCP |
| 文件传输 | FTP、TFTP | TCP / UDP |
| 电子邮件 | SMTP（发送）、POP3/IMAP（接收） | TCP |
| 远程登录 | Telnet、SSH | TCP |
| 域名解析 | DNS | 通常 UDP |
| 流媒体 | RTP、RTSP | TCP 或 UDP |

## 服务端与客户端

### v0：客户端可以向服务端单向发送消息

**思路流程**<br>
**服务端**：开机监听 → accept 等连接 → 循环读消息 → 打印<br>
**客户端**：连接服务端 → 循环从键盘读一行 → 发给服务端<br>

服务端代码块

```java
ServerSocket serverSocket = new ServerSocket(9999);   // 开机，服务端在 9999 端口"开机监听"
Socket socket = serverSocket.accept();                // 阻塞等待客户端连接，连上后返回一个 `Socket`
InputStream in = socket.getInputStream();             // 拿字节流
while (true) {
    int len = in.read();              // 先读"长度"
    byte[] msgBytes = new byte[len];  // 按长度开数组
    in.read(msgBytes);                // 再读"内容"
    System.out.println("客户端发来消息：" + new String(msgBytes));
}
```

客户端代码块

```java
Socket socket = new Socket("127.0.0.1", 9999);  // 连接
OutputStream out = socket.getOutputStream();
while (true) {
    String msg = sc.nextLine();                 // 键盘输入一行
    int len = msg.getBytes().length;
    out.write(len);                             // 先写长度
    out.write(msg.getBytes());                  // 再写内容
    out.flush();
}
```

**重点解释**

> 1. **"长度前缀"协议**：TCP 不知道一条消息到哪结束，所以约定"先发 1 个字节的长度，再发内容"。接收方先读长度，就知道要读多少字节。这就是\*\*应用层自己定义的协议格式\*\*。<br>
> 2.**in.read()**返回的是**int**，读 1 个字节；这里长度只用了 1 个字节，消息长度不能超过 255 字节<br>
> 3.**in.read(msgBytes)**不保证读满：TCP 字节流可能分多次到达，一次 \`read\` 可能只读到一部分，导致收到的消息显示不全。<br>
> 4. 这个版本是**单向**的：客户端发，服务端收，服务端和客户端之间不能会话。

**总结与回顾**

- 最小驱动：连接——>客户端向服务端发送消息——>服务端收到客户端消息
- 遗留问题：① 单向；② 长度只有 1 字节，容量小；③ read可能读不满。

### v1：双向同时收发

v0 里服务端只会读、客户端只会写。想做成双方都能收发，如果在一个线程里"读一行、写一行"交替，会互相阻塞。

**解决思路**

**多线程协作**：一个线程专门读（收消息），另一个线程专门写（发消息），互不阻塞。

服务端代码块（核心变化）

```java
InputStream in = socket.getInputStream();
OutputStream out = socket.getOutputStream();
Scanner sc = new Scanner(System.in);

// 写线程：从键盘读，发给客户端
new Thread(() -> {
    while (true) {
        String msg = sc.nextLine();
        int len = msg.getBytes().length;
        out.write(len);
        out.write(msg.getBytes());
        out.flush();
    }
}).start();

// 主线程：一直读客户端发来的消息
while (true) {
    int len = in.read();
    byte[] msgBytes = new byte[len];
    in.read(msgBytes);
    System.out.println("客户端发来消息：" + new String(msgBytes));
}
```

客户端代码块（核心变化）

```java
// 读线程：一直收服务端消息
new Thread(() -> {
    while (true) {
        int len = in.read();
        byte[] msgBytes = new byte[len];
        in.read(msgBytes);
        System.out.println("服务器发来消息：" + new String(msgBytes));
    }
}).start();

// 主线程：从键盘读，发给服务端
while (true) {
    String msg = sc.nextLine();
    int len = msg.getBytes().length;
    out.write(len);
    out.write(msg.getBytes());
    out.flush();
}
```

**重点解释**

> **多线程**：收发分离成两个线程，因为read和sc.nextLine()都是阻塞的，放在同一线程里，一旦一个阻塞住，另外一个也随之不能进行。

**总结与回顾**

- 新驱动：双向同时收发
- 遗留问题：① 长度 1 字节上限 255；② \`read\` 读不满的隐患；③ 服务端只能服务一个客户端。

### v2：多客户端群聊

**新问题**

经过前面两轮，我们的代码已经初具聊天雏形，但仍然存在一些问题：

1. 长度只有 1 字节，消息稍长就溢出。<br>
2.in.read(msgBytes)可能读不满，TCP 分包到达时，一条消息可能分两次到，造成歧义。<br>
3.accept()只调了一次， 服务端只能连一个客户端。

**解决思路**

1. 用 **DataInputStream / DataOutputStream**：writeInt / readInt 固定 4 字节长度，容量增加；readFully 保证读满指定字节数。<br>
2. 服务端用List<Socket> 保存所有客户端，每来一个连接就开一个线程专门处理它。<br>
3. 群发时遍历客户端列表，给每个客户端写消息；用 \`synchronized\` 锁住列表，防止边遍历边增删；发失败就移除并关闭该客户端。

服务端代码块（核心）

```java
public static final List<Socket> clients =
        Collections.synchronizedList(new ArrayList<>());   // 存所有客户端

ServerSocket serverSocket = new ServerSocket(9999);

// 群发线程：从键盘读一行，发给所有客户端
new Thread(() -> {
    Scanner sc = new Scanner(System.in);
    while (true) {
        String line = sc.nextLine();
        synchronized (clients) {                 // 锁列表，防止遍历时被改
            Iterator<Socket> it = clients.iterator();
            while (it.hasNext()) {
                Socket socket = it.next();
                try {
                    DataOutputStream dout =
                        new DataOutputStream(socket.getOutputStream());
                    dout.writeInt(line.getBytes().length);  // 4字节长度
                    dout.write(line.getBytes());
                    dout.flush();
                } catch (IOException e) {
                    it.remove();                 // 发不出去 = 已断开
                    try { socket.close(); } catch (IOException ignored) {}
                }
            }
        }
    }
}).start();

// 主循环：每来一个客户端，就开线程处理它
while (true) {
    Socket socket = serverSocket.accept();
    clients.add(socket);
    new Thread(() -> {
        try { handClient(socket); } catch (IOException e) { throw new RuntimeException(e); }
    }).start();
}

// 处理单个客户端：一直读它发来的消息
public static void handClient(Socket s) throws IOException {
    DataInputStream in = new DataInputStream(s.getInputStream());
    while (true) {
        int len = in.readInt();                  // 读4字节长度
        byte[] msgBytes = new byte[len];
        in.readFully(msgBytes);                  // 保证读满
        String msg = new String(msgBytes);
        System.out.println("收到" + s.getRemoteSocketAddress() + ":" + msg);
    }
}
```

客户端代码块（核心）

```java
DataInputStream in = new DataInputStream(socket.getInputStream());
DataOutputStream out = new DataOutputStream(socket.getOutputStream());

// 读线程
new Thread(() -> {
    while (true) {
        int len = in.readInt();                  // 读4字节长度
        byte[] msgBytes = new byte[len];
        in.readFully(msgBytes);                  // 读满
        System.out.println("服务器发来消息：" + new String(msgBytes));
    }
}).start();

// 写线程（主线程）
while (true) {
    String msg = sc.nextLine();
    out.writeInt(msg.getBytes().length);         // 4字节长度
    out.write(msg.getBytes());
    out.flush();
}
```

重点解释

> 1. DataInputStream.readInt() / readFully()：解决长度容量和读不满两个问题。readInt 固定读 4 字节，readFully 循环读到指定字节数才返回。
> 2. 群发逻辑：服务端键盘输入 → 遍历所有客户端 → 每人写一份。
> 3. 断线处理：写异常说明对方断了，从列表移除并关闭，避免给无效连接一直写。

## 总结

TCP 是字节流 → 应用层必须自己定"消息边界"（长度前缀）→ 边界要够大且读得满（DataStream）→ 多连接要并发管理（列表+线程+锁+断线清理）。

---

> 本文原载于我的 CSDN 专栏：[《从单向到群聊：TCP Socket 消息边界与并发编程》](https://blog.csdn.net/2601_96565402/article/details/172060386)，同步归档在本站。文中若有疏漏，欢迎在原文下交流指正。
