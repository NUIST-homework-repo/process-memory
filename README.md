# OS Lab · 进程模拟

当前可在浏览器中操作进程模拟。后端已建立课题一四个模块的对象模型。进程调度、内存管理和集成模拟的独立页面及其操作接口尚未开放。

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

## JSON 进程配置

在进程控制块表格上方点击「导出配置」，浏览器会下载 `processes.json`。文件包含当前列表中的全部进程，筛选条件不会影响导出。运行进度、状态、PID、时钟和日志不写入文件。服务器只在会话内存中维护模拟数据。

点击「导入配置」会暂停模拟。选择 [示例配置](examples/processes.json) 或此前导出的文件，先核对预览，再点击「确认导入」。导入后按文件顺序从 1 开始分配 PID，时钟和进度归零，第一个进程获得 CPU。取消或校验失败会保留原列表与进度。需要继续自动运行时点击「开始模拟」。

文件最大 1 MB，根对象的 `processes` 数组需包含 1–100 个进程。每项只包含以下四个必填字段，数值使用 JSON 整数。

| 字段 | 含义 | 范围 |
| --- | --- | --- |
| `name` | 进程名称 | 非空，最多 24 个字符 |
| `priority` | 优先级 | 1–10 |
| `totalTime` | 所需 CPU 时间 | 1–9999 ticks |
| `memoryMb` | 内存需求 | 1–65536 MB |

预览使用 `POST /api/processes/config/preview`，确认使用 `PUT /api/processes/config`。两个接口均完整校验 JSON。导出使用 `GET /api/processes/config`。

## 模拟规则

- 后端每次推进只执行一个进程的一个 tick。前端按所选速度连续请求单步，前一次返回后才安排下一次。暂停时，运行中的 PCB 仍占有模拟 CPU。
- 采用单 CPU、固定 3 ticks 时间片。就绪进程按入队顺序获得 CPU。所需时间耗尽时优先完成，即使恰好到达时间片边界也不会再次排队。
- 只有运行中的进程可以阻塞，阻塞后需要手动唤醒。如果 CPU 空闲且就绪队列为空，时钟停止推进。创建或唤醒进程时，空闲 CPU 会立即分派。
- 优先级为 1–10，数值越小优先级越高。所需时间为 1–9999 ticks，内存需求为 1–65536 MB。当前模块仅记录优先级和内存需求。
- 终止和正常完成均保留 PCB，移除会删除 PCB。每个会话最多保留 100 个 PCB 和最近 100 条事件。

## 课题一的对象关系

```mermaid
classDiagram
    Process "1" *-- "1" ProcessControlBlock : 当前控制块
    Process "1" *-- "1..*" Instruction : 程序
    Process "1" *-- "1" PageTable : 独立页表
    PageTable "1" *-- "0..*" PageTableEntry : 页号索引
    PhysicalMemory "1" *-- "1..*" MemoryFrame : 物理页框
    MemoryFrame "0..1" --> "0..1" PageTableEntry : 当前驻留页
    IntegratedSimulation "1" --> "1" SimulationConfig : 实验参数
    IntegratedSimulation "1" *-- "*" Process : 进程副本
    IntegratedSimulation "1" *-- "1" PhysicalMemory : 共享内存
    IntegratedSimulation "1" *-- "*" ExecutionSlice : 调度时序
    IntegratedSimulation "1" *-- "*" MemoryAccess : 访存历史
    IntegratedSimulation ..> SimulationMetrics : 计算指标
```

### 进程与调度

进程表按 PID 保存 `Process`。进程切换状态或执行指令时会生成新的 PCB，已经发给前端的快照保持不变。调度器只读取 PCB。现有 JSON 中的 `totalTime` 会生成相同数量的计算指令，每成功执行一条，程序计数器和已运行时间各增加 1。阻塞、等待和访存失败都不推进程序计数器。

- 在模拟中途创建进程时，到达时刻为当前时钟。重置和导入进程列表时，所有进程从时刻 0 到达。
- 正常完成时，周转时间等于完成时刻减去到达时刻。带权周转时间等于周转时间除以所需 CPU 总时间。两项平均值只统计正常完成的进程。
- 实时进程的松弛度等于绝对截止时刻减去当前时刻，再减去剩余 CPU 时间。普通进程没有截止时刻。
- `ExecutionSlice` 使用左闭右开区间记录连续执行时段，空闲区间的 PID 为 null。

### 分页与集成

`Instruction` 支持计算、读和写。虚拟地址按字节计，模拟中 1 MB 按 1,048,576 字节换算。每个进程维护稀疏页表，首次访问时才建立页表项。页号和偏移分别是虚拟地址除以页大小的商和余数。物理地址等于页框号乘以页大小再加偏移。

`IntegratedSimulation` 复制输入进程，让不同实验的页表、物理内存和时钟相互独立。每次由外部策略指定运行 PID。缺页时优先使用空闲页框，内存已满时需要策略提供换出的页框号。当前模型将缺页处理计入本次访存，不单独模拟磁盘 I/O 延迟。换出时记录原进程、页号与写回标记。进程完成时释放其驻留页。缺页率为缺页次数除以读写次数，纯计算指令不计入访存次数。

调度算法枚举覆盖 FCFS、SJF、RR、EDF、LLF，置换算法枚举覆盖 OPT、LRU、Clock。当前自动调度仅接入 RR。其余策略、实时输入、访存指令输入和跨算法比较界面留给对应模块。现有四字段 JSON 格式保持不变。

## 代码入口

| 文件 | 职责 |
| --- | --- |
| [Process.java](backend/src/main/java/com/oslab/process/entity/Process.java) | 管理程序、PCB、页表和指令执行 |
| [PhysicalMemory.java](backend/src/main/java/com/oslab/process/entity/PhysicalMemory.java) | 地址转换、页框分配、换出和释放 |
| [IntegratedSimulation.java](backend/src/main/java/com/oslab/process/entity/IntegratedSimulation.java) | 根据外部调度决定统一推进时钟、访存和统计 |
| [ProcessControlBlock.java](backend/src/main/java/com/oslab/process/entity/ProcessControlBlock.java) | PCB 字段、状态更新与运行时间计算 |
| [ProcessService.java](backend/src/main/java/com/oslab/process/service/ProcessService.java) | 进程操作接口与方法说明 |
| [ProcessServiceImpl.java](backend/src/main/java/com/oslab/process/service/impl/ProcessServiceImpl.java) | 会话内进程表、就绪队列、时钟、分派与事件日志 |
| [SchedulingStrategy.java](backend/src/main/java/com/oslab/process/algorithm/scheduling/SchedulingStrategy.java) | 调度策略接口，决定选取哪个进程以及何时让出 CPU |
| [RoundRobinStrategy.java](backend/src/main/java/com/oslab/process/algorithm/scheduling/RoundRobinStrategy.java) | 固定 3 ticks 时间片的轮转策略 |
| [ProcessConfigReader.java](backend/src/main/java/com/oslab/process/tools/ProcessConfigReader.java) | 配置解析与逐项校验 |
| [ProcessConfig.tsx](fronted/src/ProcessConfig.tsx) | 文件下载、上传预览与覆盖确认 |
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

[配置与调度策略测试](backend/src/test/java/com/oslab/process/ProcessConfigTests.java)覆盖配置往返、预览无副作用、错误输入不覆盖、进程数上限和调度策略替换。

[对象模型测试](backend/src/test/java/com/oslab/process/ProcessModelTests.java)演示进程到达、指令边界、同一虚拟地址的进程隔离、跨进程换页、统计计算和实时任务的空闲区间。
