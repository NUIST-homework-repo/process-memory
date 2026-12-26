package com.oslab.process.service;

import com.oslab.process.dto.CreateProcess;
import com.oslab.process.dto.ProcessConfig;
import com.oslab.process.dto.SimulationView;

/** 管理当前浏览器会话中的 PCB、就绪队列与模拟时钟。每次操作返回完整快照。 */
public interface ProcessService {
    /** 查看当前状态，不推进时钟。 */
    SimulationView snapshot();

    /** 按创建顺序导出全部进程的初始配置。 */
    ProcessConfig exportConfig();

    /** 用已校验的进程列表整体替换当前配置，并从零开始模拟。 */
    SimulationView importConfig(ProcessConfig config);

    /** 分配 PID 并创建进程，CPU 空闲时立即分派。 */
    SimulationView create(CreateProcess request);

    /** 仅让占用 CPU 的进程执行一个 tick，处理完成与时间片切换。 */
    SimulationView step();

    /** 回退到上一步操作前的状态。 */
    SimulationView stepBack();

    /** 模拟运行中进程发出 I/O 请求，释放 CPU。 */
    SimulationView block(int pid);

    /** 模拟 I/O 完成，将阻塞进程追加到就绪队尾。 */
    SimulationView wake(int pid);

    /** 提前终止活动进程，保留已运行时间。 */
    SimulationView terminate(int pid);

    /** 移除指定 PCB，并同步更新队列。 */
    SimulationView remove(int pid);

    /** 保留进程配置，按创建顺序从零开始。 */
    SimulationView reset();

    /** 清空全部进程与时钟。 */
    SimulationView clear();

    /** 载入可复现的示例，覆盖当前进程。 */
    SimulationView demo();
}
