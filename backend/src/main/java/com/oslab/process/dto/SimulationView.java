package com.oslab.process.dto;

import com.oslab.process.entity.ProcessControlBlock;

import java.util.List;

/**
 * 查询或操作模拟后返回的状态快照，供前端同步更新时钟、状态流转图、PCB 表格和事件日志。
 */
public record SimulationView(
        /** 当前模拟时钟，每执行一个 CPU 周期增加 1 tick。 */
        int clock,

        /** 调度策略为进程每次分配的时间片长度，单位为 tick。 */
        int quantum,

        /** 当前进程在本次时间片内已使用的 tick 数，释放 CPU 时归零。 */
        int sliceUsed,

        /** 按创建顺序排列的全部 PCB，包括尚未移除的已完成和已终止进程。 */
        List<ProcessControlBlock> processes,

        /** 从队首到队尾排列的就绪进程 PID，前端据此从进程表中查找对应的 PCB。 */
        List<Integer> ready,

        /** 最近的模拟事件，按记录顺序倒序排列，最新事件在最前面。 */
        List<Event> events,

        /** 是否存在可回退的历史状态。 */
        boolean canStepBack
) {
    /** 事件日志中的一条记录，用于追踪进程状态变化和模拟操作。 */
    public record Event(
            /** 事件发生时的模拟时钟值，单位为 tick。 */
            int clock,

            /** 展示给用户的事件描述，例如进程获得 CPU 或进入阻塞队列。 */
            String message
    ) {
    }
}
