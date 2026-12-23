# OS Lab · 进程模拟、调度与内存管理

四个模块可独立操作。集成模拟把 CPU 调度和多进程请求分页放在同一条时间线上，展示每一步的执行和内存变化。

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

打开 [进程模拟](http://127.0.0.1:3000/)、[进程调度](http://127.0.0.1:3000/#scheduling)、[内存管理](http://127.0.0.1:3000/#memory) 或 [集成模拟](http://127.0.0.1:3000/#integrated)。Rsbuild 将同源的 `/api` 请求转发到 `127.0.0.1:8080`。后端使用 Spring Boot 3.5.16，前端使用 React、TypeScript、Rsbuild 和 Tailwind CSS。

如果 8080 已被占用，可在后端目录使用 `mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8081`，在前端目录使用 `BACKEND_API=http://127.0.0.1:8081 npm run dev`。

四个模块都无需数据库。进程模拟的数据只保存在 Spring 的 HTTP 会话内存里。刷新页面会重新获取当前会话的快照，自动推进会暂停。会话过期或后端重启后会重新载入示例。同一个浏览器会话的标签页共享进程，请在一个标签页开启自动运行，避免重复推进。

## 进程模拟演示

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

## 进程模拟规则

- 后端每次推进只执行一个进程的一个 tick。前端按所选速度连续请求单步，前一次返回后才安排下一次。暂停时，运行中的 PCB 仍占有模拟 CPU。
- 采用单 CPU、固定 3 ticks 时间片。就绪进程按入队顺序获得 CPU。所需时间耗尽时优先完成，即使恰好到达时间片边界也不会再次排队。
- 只有运行中的进程可以阻塞，阻塞后需要手动唤醒。如果 CPU 空闲且就绪队列为空，时钟停止推进。创建或唤醒进程时，空闲 CPU 会立即分派。
- 优先级为 1–10，数值越小优先级越高。所需时间为 1–9999 ticks，内存需求为 1–65536 MB。当前模块仅记录优先级和内存需求。
- 终止和正常完成均保留 PCB，移除会删除 PCB。每个会话最多保留 100 个 PCB 和最近 100 条事件。

## 进程调度实验

1. 在「进程调度」中点击「配置实验」，编辑进程或从进程模拟复制列表。复制时使用进程原始的 CPU 总时间和到达时刻，按列表顺序重新分配 PID。缺少截止时刻时，默认取到达时刻加上所有进程所需 CPU 时间之和。
2. 点击「应用并比较」。后端在独立时钟上依次运行五种算法，一次返回全部时序和最终指标。切换算法时保持当前回放时刻，方便观察同一时刻 CPU 分配给了哪个进程。
3. 选择 RR，使用默认示例单步三次。时钟到达 3 时，P01 已用完时间片，P02 开始运行。切换到 SJF，此时 P01 仍在运行。点击时序图色块定位到该段起点，或拖动滑块、倍速回放、跳过空闲区间。超过 120 ticks 的时序图每段显示至多 60 ticks。
4. 进程明细中的状态、已运行时间和 LLF 松弛度随回放更新。完成时刻、周转时间和对比表始终展示完整运行结果。切换模块会暂停回放并保留实验，刷新网页会恢复调度示例。调度实验不会改动进程模拟的会话。

| 算法 | 选择与抢占规则 |
| --- | --- |
| FCFS 先来先服务 | 按到达顺序运行到完成，同时到达按输入顺序 |
| SJF 短作业优先 | 在已到达的进程中选取所需时间最短者，非抢占，等长时按入队顺序 |
| RR 时间片轮转 | 时间片默认 3 ticks，边界处先接收新到达进程，再把未完成的当前进程放到队尾 |
| EDF 最早截止时间优先 | 优先执行绝对截止时刻最早的进程 |
| LLF 最低松弛度优先 | 每个 tick 根据截止时刻、当前时刻与剩余 CPU 时间重新比较松弛度 |

实时算法只在候选进程更紧急时抢占。CPU 空闲且紧迫程度相同时，优先选择到达更早、PID 更小的进程。五种算法都会统计超期数，只有 EDF 和 LLF 使用截止时刻作调度决策。恰好在截止时刻完成视为按期，超期任务仍执行到完成。

### 调度对比接口

在仓库根目录运行下列命令，向后端发送与页面默认值一致的[调度示例](examples/scheduling.json)。

```sh
curl -sS -H 'Content-Type: application/json' \
  --data-binary @examples/scheduling.json http://127.0.0.1:8080/api/scheduling/compare
```

`POST /api/scheduling/compare` 接收时间片 `quantum`（1–9999）和 `processes`（1–100 个进程）。每项包含非空名称 `name`（最多 24 个字符）、到达时刻 `arrivalTime`（0–999999）、所需时间 `totalTime`（1–9999）和绝对截止时刻 `deadline`（不早于到达时刻，最大 1999999）。所有时间参数均为整数。该请求与第一模块的四字段进程配置分开使用。

响应数组的每一项包含算法名称 `algorithm`、执行区间 `timeline`、各进程完成明细 `processes`、平均周转时间 `averageTurnaroundTime`、平均带权周转时间 `averageWeightedTurnaroundTime` 和超期数 `missedDeadlines`。

## 内存管理实验

[打开内存管理](http://127.0.0.1:3000/#memory)。一个进程依次读写虚拟地址，系统按需调入页面。左侧物理内存按页框号列出当前存放的页，右侧页表按虚拟页号列出映射。两张表中高亮的行对应同一次访问。

### 先观察一次置换

默认使用 LRU、3 个页框，每页 1024 字节。点击「下一步」依次执行，也可直接点击「读 3080」跳到第 5 步。

| 步骤 | 访存 | 结果 |
| --- | --- | --- |
| 1 | 读 12 | 页 0 首次访问，装入页框 0 |
| 2 | 写 1030 | 页 1 装入页框 1，写入后修改位为 1 |
| 3 | 读 2048 | 页 2 装入页框 2，内存已满 |
| 4 | 读 36 | 页 0 命中，更新上次访问时间 |
| 5 | 读 3080 | 页 3 缺页，页内偏移为 8 字节。LRU 先写回最久未用的页 1，再把页 3 装入页框 1，物理地址为 1 × 1024 + 8 = 1032 |

停在第 5 步切换算法。OPT 预知未来访问，页 2 要到第 10 步才会再次使用，因此换出页 2。Clock 从页框 0 开始，将三个访问位依次清零，再绕回到页框 0 换出页 0。第 6 步再次读页 1 时，只有 LRU 需要重新调入该页。

上方统计只计算已执行的读写，下方对比表计算全部 12 次访存。首次装入算缺页，只有内存已满时缺页才需要置换。默认示例中 OPT 缺页 7 次（58.33%），LRU 缺页 10 次（83.33%），Clock 缺页 8 次（66.67%）。这些数值取决于序列和页框数。

最后一次访存后点击「回收页框」，可看到进程退出、页表失效和全部页框释放。回收只作为独立的演示步骤，不计入访存、置换或写回次数。点击「上一步」可以查看回收前的状态。切换模块会暂停并保留实验，刷新页面恢复示例。

### 更换实验参数

在「配置实验」中可设置虚拟内存大小、页大小、页框数和指令序列。输入 `R12 W1030 2048 R36 R3080` 可以重现前五步，R 表示读，W 表示写，纯数字默认读，地址按十进制字节计。使用空格、逗号或换行分隔指令。

`POST /api/memory/compare` 使用[示例请求](examples/memory.json)。在仓库根目录执行以下命令，使用备用端口时将 8080 改为 8081。

```sh
curl -sS -H 'Content-Type: application/json' \
  --data-binary @examples/memory.json http://127.0.0.1:8080/api/memory/compare
```

- `memoryMb` 为进程虚拟内存大小，范围 1–65536 MB。合法地址从 0 到 `memoryMb × 1048576 − 1`。
- `pageSize` 为每页字节数，范围 1–65536。`frameCount` 为物理页框数，范围 1–32。
- `instructions` 包含 1–512 条指令。每条包含 `type`（`READ` 或 `WRITE`）和 `virtualAddress`。数值均为整数。
- 接口依次返回 OPT、LRU、CLOCK 的逐步快照 `steps`、缺页数与缺页率、置换与写回次数、退出回收的页框编号。每步记录访存结果 `access`、已占用页框 `frames` 和 Clock 指针 `hand`。接口内部时刻从 0 开始，页面步骤从 1 开始。

## 集成模拟

[打开集成模拟](http://127.0.0.1:3000/#integrated)，在页面上方选择进程调度和页面置换算法。点击「配置实验」设置时间片、页大小、共享页框数，添加或删除进程，修改各进程的名称、到达时刻、虚拟内存需求、截止时刻和指令序列。输入 `W12 R1030 R12 C R16` 表示写、读、读、计算、读，执行时间由指令条数决定。点击「应用并重置」从时钟 0 开始。

点击「下一步」执行一条指令，或点击「开始模拟」连续播放。时间线上每个格子对应一条指令或一段连续空闲时间，可以直接点击跳转。高亮行对应刚执行的进程和它访问或释放的页框。表格显示这一步结束后的状态。切换算法保留步数，重置保留配置，切换模块暂停模拟，刷新网页恢复示例。

### 观察两个进程如何共用页框

默认 RR 时间片为 2，LRU 管理 3 个共享页框，每页 1024 字节。P01 在时刻 0 到达，P02 在时刻 1 到达。

| 步骤 | CPU 与内存变化 |
| --- | --- |
| 1–2 | P01 写地址 12、读地址 1030，分别装入页框 0 和 1。页框 0 的修改位为 1 |
| 3 | 时间片用完，P02 也读地址 12。两个进程有不同的页表，P02 的页 0 装入页框 2 |
| 4 | P02 读地址 2048，内存已满。LRU 先写回并换出 P01 的页 0，再把 P02 的页 2 装入页框 0 |
| 5 | P01 再次读地址 12，需要重新调入页 0。切换到 OPT，同一步直接命中，因为第 4 步换出的是 P01 后续不再访问的页 1 |
| 9–10 | 切回 LRU。P01 完成后释放页框 1，P02 读地址 3080 时直接使用该空闲页框 |
| 11 | P02 完成，所有页框均已释放 |

同一批进程共执行 11 条指令，其中 9 条读写、2 条纯计算。调度顺序改变后，驻留页面之间的竞争也会改变。

| 调度 | 置换 | 缺页 | 置换次数 | 写回次数 |
| --- | --- | --- | --- | --- |
| RR | LRU | 6 | 2 | 1 |
| RR | OPT | 5 | 1 | 0 |
| FCFS | LRU | 5 | 0 | 0 |

每条指令耗时 1 tick，缺页和写回不增加额外磁盘等待时间。因此可以先计算 CPU 调度区间，再按区间逐条执行真实的读写和计算指令。OPT 按全局时序查找同一 PID 和虚拟页号的下一次访问。进程退出立即释放驻留页，回收不计入置换或写回。长时间无人就绪时，一步跳到下一次到达。

### 集成模拟接口

`POST /api/integrated/run` 接收[示例配置](examples/integrated.json)，请求之间互相独立。默认开发环境使用一个后端即可。若要保留旧后端会话，可通过前端环境变量 `INTEGRATED_API` 单独指定集成模拟后端地址。

```sh
curl -sS -H 'Content-Type: application/json' \
  --data-binary @examples/integrated.json http://127.0.0.1:8080/api/integrated/run
```

- `scheduling` 支持 FCFS、SJF、RR、EDF、LLF，`replacement` 支持 OPT、LRU、CLOCK。算法使用字符串。
- `quantum` 为 1–9999，仅 RR 使用。`pageSize` 为 1–65536 字节，`frameCount` 为 1–32。
- `processes` 按输入顺序分配 PID，支持 1–100 个进程。每个进程的 `name` 为 1–24 个字符，`arrivalTime` 为 0–999999，`memoryMb` 为 1–65536 MB。`deadline` 不早于到达时刻，最大为 1999999，EDF 和 LLF 必填。
- 每个进程至少有一条指令，所有进程合计最多 512 条。`instructions` 中的 `READ` 和 `WRITE` 必须提供范围内的 `virtualAddress`，`COMPUTE` 不带地址。
- 返回调度结果 `schedule`、逐步快照 `steps`、整轮统计 `metrics`、置换次数 `replacementCount` 和写回次数 `writeBackCount`。每步包含执行区间、PID、访存记录、回收后的已用页框、释放的页框编号和 Clock 指针。最后一条指令即使发生换页后立即退出，仍保留完整访存记录。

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

内存管理模块在单个进程上对比三种置换策略。集成模拟在同一轮实验中对全部进程执行全局页面置换。

## 代码入口

| 文件 | 职责 |
| --- | --- |
| [Process.java](backend/src/main/java/com/oslab/process/entity/Process.java) | 管理程序、PCB、页表和指令执行 |
| [PhysicalMemory.java](backend/src/main/java/com/oslab/process/entity/PhysicalMemory.java) | 地址转换、页框分配、换出和释放 |
| [PageReplacementStrategy.java](backend/src/main/java/com/oslab/process/algorithm/memory/PageReplacementStrategy.java) | OPT、LRU 和 Clock 的公共置换接口 |
| [MemoryServiceImpl.java](backend/src/main/java/com/oslab/process/service/impl/MemoryServiceImpl.java) | 执行独立访存实验、快照记录与页框回收 |
| [Memory.tsx](fronted/src/memory/Memory.tsx) | 逐步解释地址转换、页表变化与算法差异 |
| [IntegratedSimulation.java](backend/src/main/java/com/oslab/process/entity/IntegratedSimulation.java) | 根据外部调度决定统一推进时钟、访存和统计 |
| [IntegratedServiceImpl.java](backend/src/main/java/com/oslab/process/service/impl/IntegratedServiceImpl.java) | 复用调度器，按全局顺序执行各进程程序并记录页框快照 |
| [Integrated.tsx](fronted/src/integrated/Integrated.tsx) | 选择算法、配置进程并控制集成回放 |
| [Replay.tsx](fronted/src/integrated/Replay.tsx) | 展示每一步的 CPU 分派、访存、页框回收与统计 |
| [ProcessControlBlock.java](backend/src/main/java/com/oslab/process/entity/ProcessControlBlock.java) | PCB 字段、状态更新与运行时间计算 |
| [ProcessService.java](backend/src/main/java/com/oslab/process/service/ProcessService.java) | 进程操作接口与方法说明 |
| [ProcessServiceImpl.java](backend/src/main/java/com/oslab/process/service/impl/ProcessServiceImpl.java) | 会话内进程表、就绪队列、时钟、分派与事件日志 |
| [SchedulingStrategy.java](backend/src/main/java/com/oslab/process/algorithm/scheduling/SchedulingStrategy.java) | 调度策略接口，决定选取哪个进程以及何时让出 CPU |
| [RoundRobinStrategy.java](backend/src/main/java/com/oslab/process/algorithm/scheduling/RoundRobinStrategy.java) | 进程模拟固定 3 ticks，调度实验可配置时间片 |
| [SchedulingServiceImpl.java](backend/src/main/java/com/oslab/process/service/impl/SchedulingServiceImpl.java) | 模拟进程到达、分派、抢占与完成，生成五种算法的对比结果 |
| [Scheduling.tsx](fronted/src/scheduling/Scheduling.tsx) | 调度实验、时序回放与指标对比 |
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

[调度实验测试](backend/src/test/java/com/oslab/process/SchedulingTests.java)覆盖五种算法的调度顺序、时间片边界、抢占、超期、空闲区间、指标和接口校验，并通过随机进程组检查 CPU 用时与完成时刻。

[内存管理测试](backend/src/test/java/com/oslab/process/MemoryTests.java)覆盖三种置换策略、地址边界、脏页写回、Clock 指针绕回、页框回收、快照隔离和随机访存序列。

[集成模拟测试](backend/src/test/java/com/oslab/process/IntegratedTests.java)覆盖 15 种算法组合、跨进程同页号隔离、OPT 全局访问顺序、末条指令换页与回收、空闲快进、纯计算和输入边界。
