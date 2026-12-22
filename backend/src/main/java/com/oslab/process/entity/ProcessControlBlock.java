package com.oslab.process.entity;

import com.oslab.process.enums.ProcessState;

import java.util.Objects;

/** 进程控制块（PCB），保存进程在某一模拟时刻的配置和运行状态。 */
public class ProcessControlBlock {

    /** 当前会话内分配的进程编号。 */
    private final int pid;

    /** 进程的显示名称。 */
    private final String name;

    /** 当前生命周期状态。 */
    private final ProcessState state;

    /** 进程优先级，数值越小优先级越高。 */
    private final int priority;

    /** 完成进程所需的 CPU 总时间，单位为 tick。 */
    private final int totalTime;

    /** 已实际占用的 CPU 时间，单位为 tick。 */
    private final int runTime;

    /** 进程申请的内存大小，单位为 MB。 */
    private final int memoryMb;

    /** 根据进程配置和当前运行进度创建 PCB 快照。 */
    public ProcessControlBlock(int pid, String name, ProcessState state, int priority,
                               int totalTime, int runTime, int memoryMb) {
        this.pid = pid;
        this.name = name;
        this.state = state;
        this.priority = priority;
        this.totalTime = totalTime;
        this.runTime = runTime;
        this.memoryMb = memoryMb;
    }

    /** 获取进程编号。 */
    public int getPid() {
        return pid;
    }

    /** 获取进程名称。 */
    public String getName() {
        return name;
    }

    /** 获取当前进程状态。 */
    public ProcessState getState() {
        return state;
    }

    /** 获取进程优先级。 */
    public int getPriority() {
        return priority;
    }

    /** 获取所需的 CPU 总时间，单位为 tick。 */
    public int getTotalTime() {
        return totalTime;
    }

    /** 获取已运行时间，单位为 tick。 */
    public int getRunTime() {
        return runTime;
    }

    /** 获取所需内存大小，单位为 MB。 */
    public int getMemoryMb() {
        return memoryMb;
    }

    /** 只改变状态，保留进程运行进度及全部配置。 */
    public ProcessControlBlock withState(ProcessState next) {
        return new ProcessControlBlock(pid, name, next, priority, totalTime, runTime, memoryMb);
    }

    /** 消耗一个 CPU 周期，达到所需时间时立即转为完成状态。 */
    public ProcessControlBlock executeTick() {
        if (state != ProcessState.RUNNING || runTime >= totalTime) {
            throw new IllegalStateException("只有运行中的进程可以执行");
        }
        int elapsed = runTime + 1;
        ProcessState next = elapsed == totalTime ? ProcessState.COMPLETED : state;
        return new ProcessControlBlock(pid, name, next, priority, totalTime, elapsed, memoryMb);
    }

    /** 清零运行时间，恢复为初始就绪状态。 */
    public ProcessControlBlock reset() {
        return new ProcessControlBlock(pid, name, ProcessState.READY, priority, totalTime, 0, memoryMb);
    }

    /** 比较两个 PCB 快照的全部字段。 */
    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof ProcessControlBlock pcb)) {
            return false;
        }
        return pid == pcb.pid && Objects.equals(name, pcb.name) && state == pcb.state
                && priority == pcb.priority && totalTime == pcb.totalTime
                && runTime == pcb.runTime && memoryMb == pcb.memoryMb;
    }

    /** 根据快照的全部字段计算哈希值，与相等判断保持一致。 */
    @Override
    public int hashCode() {
        return Objects.hash(pid, name, state, priority, totalTime, runTime, memoryMb);
    }
}
