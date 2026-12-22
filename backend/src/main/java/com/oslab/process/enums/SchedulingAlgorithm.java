package com.oslab.process.enums;

/** 课题一的调度算法选项，具体选择逻辑由调度策略实现。 */
public enum SchedulingAlgorithm {
    /** 先来先服务。 */
    FCFS,
    /** 短作业优先。 */
    SJF,
    /** 时间片轮转。 */
    RR,
    /** 最早截止时间优先。 */
    EDF,
    /** 最低松弛度优先。 */
    LLF
}
