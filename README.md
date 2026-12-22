# OS Lab · 进程模拟

当前实现课题一的第一个模块。进程调度、内存管理和集成模拟仅预留导航入口。

## 本地运行

准备 JDK 17、Maven 和 Node.js。开发时使用 Node.js 24 和 npm。请在项目根目录打开两个终端，分别运行以下命令。

**后端**

```sh
cd backend
mvn spring-boot:run
```

**前端**

```sh
cd fronted
npm ci
npm run dev
```

打开 [进程模拟](http://127.0.0.1:3000/)。Rsbuild 将同源的 `/api` 请求转发到 `127.0.0.1:8080`。后端使用 Spring Boot 3.5.16，前端使用 React、TypeScript、Rsbuild 和 Tailwind CSS。

数据只保存在 Spring 的 HTTP 会话内存里，无需数据库。刷新页面会重新获取当前会话的快照，自动推进会暂停。会话过期或后端重启后会重新载入示例。同一个浏览器会话的标签页共享进程，请在一个标签页开启自动运行，避免重复推进。

## 演示步骤

1. 新会话展示第 15 个 tick 的示例。P01 已执行 4 个 tick，P02、P04、P05 就绪，P03 等待 I/O。下方事件日志可以展开。
2. 连续单步两次。P01 当前时间片用尽，回到队尾，P02 获得 CPU。此时模拟时钟为 17。
3. 阻塞 P02，观察 P04 获得 CPU。再唤醒 P02，观察它进入就绪队尾。这两个操作都不消耗 CPU 时间。
4. 唤醒 P03，选择 4× 并开始模拟。未进行其他操作时，时钟最终停在 52，5 个进程均完成。
5. 点击重置，所有进程按创建顺序重新开始。点击清空进程后，可以自行创建进程。点击进程名称可查看详情、终止或移除进程。

## 模拟规则

- 后端每次推进只执行一个进程的一个 tick。前端按所选速度连续请求单步，前一次返回后才安排下一次。暂停时，运行中的 PCB 仍占有模拟 CPU。
- 采用单 CPU、固定 3 ticks 时间片。就绪进程按入队顺序获得 CPU。所需时间耗尽时优先完成，即使恰好到达时间片边界也不会再次排队。
- 只有运行中的进程可以阻塞，阻塞后需要手动唤醒。如果 CPU 空闲且就绪队列为空，时钟停止推进。创建或唤醒进程时，空闲 CPU 会立即分派。
- 优先级为 1–10，数值越小优先级越高。所需时间为 1–9999 ticks，内存需求为 1–65536 MB。当前模块仅记录优先级和内存需求。
- 终止和正常完成均保留 PCB，移除会删除 PCB。每个会话最多保留 100 个 PCB 和最近 100 条事件。

## 代码入口

| 文件 | 职责 |
| --- | --- |
| [ProcessControlBlock.java](backend/src/main/java/com/oslab/process/entity/ProcessControlBlock.java) | PCB 字段、状态更新与运行时间计算 |
| [ProcessService.java](backend/src/main/java/com/oslab/process/service/ProcessService.java) | 进程操作接口与方法说明 |
| [ProcessServiceImpl.java](backend/src/main/java/com/oslab/process/service/impl/ProcessServiceImpl.java) | 会话内进程表、就绪队列、时钟、分派与事件日志 |
| [ProcessController.java](backend/src/main/java/com/oslab/process/controller/ProcessController.java) | HTTP 接口 |
| [simulation.ts](fronted/src/simulation.ts) | 快照类型、请求、播放控制 |
| [Flow.tsx](fronted/src/Flow.tsx) | 进程状态流转图 |
| [ProcessTable.tsx](fronted/src/ProcessTable.tsx) | PCB 列表、筛选与操作 |

## 验证

在项目根目录执行后端测试和打包、前端类型检查和构建。

```sh
(cd backend && mvn clean package)
(cd fronted && npm run build)
```

[自动化测试](backend/src/test/java/com/oslab/process/ProcessTests.java)覆盖时间片轮转、快照隔离、时间片边界完成、阻塞和唤醒、队列维护、示例运行、会话隔离与非法输入。
