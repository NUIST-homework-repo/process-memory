package com.oslab.process.enums;

/** 单处理器模拟中 PCB 的生命周期状态。 */
public enum ProcessState {
    /** 已具备运行条件，等待获得 CPU。 */
    READY,
    /** 已获得 CPU，下一个时钟周期将执行该进程。 */
    RUNNING,
    /** 等待外部事件，唤醒前不参与分派。 */
    BLOCKED,
    /** 已用完所需 CPU 时间，保留 PCB 供观察。 */
    COMPLETED,
    /** 被用户提前终止，不再进入就绪队列。 */
    TERMINATED
}
