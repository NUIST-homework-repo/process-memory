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

    /** 进程进入系统的模拟时刻，单位为 tick。 */
    private final int arrivalTime;

    /** 正常执行完毕的模拟时刻，未完成或被手动终止时为 null。 */
    private final Integer finishTime;

    /** 实时进程的绝对截止时刻，普通进程为 null。 */
    private final Integer deadline;

    /** 创建一个尚未执行的就绪进程，指定到达时刻及可选的截止时刻。 */
    public ProcessControlBlock(int pid, String name, int priority, int totalTime, int memoryMb,
                               int arrivalTime, Integer deadline) {
        this(pid, name, ProcessState.READY, priority, totalTime, 0, memoryMb, arrivalTime, null, deadline);
    }

    /** 创建状态快照，运行时间和完成时刻只能由模拟执行过程更新。 */
    private ProcessControlBlock(int pid, String name, ProcessState state, int priority,
                                int totalTime, int runTime, int memoryMb, int arrivalTime,
                                Integer finishTime, Integer deadline) {
        if (pid <= 0 || totalTime <= 0 || memoryMb <= 0 || arrivalTime < 0
                || (deadline != null && deadline < arrivalTime)) {
            throw new IllegalArgumentException("进程编号、执行时间、内存大小或时间范围无效");
        }
        this.arrivalTime = arrivalTime;
        this.finishTime = finishTime;
        this.deadline = deadline;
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

    /** 获取到达时刻。 */
    public int getArrivalTime() {
        return arrivalTime;
    }

    /** 获取正常完成时刻。 */
    public Integer getFinishTime() {
        return finishTime;
    }

    /** 获取绝对截止时刻。 */
    public Integer getDeadline() {
        return deadline;
    }

    /** 获取下一条指令的下标。每成功执行一个 tick，程序计数器前进一位。 */
    public int getProgramCounter() {
        return runTime;
    }

    /** 获取剩余 CPU 时间。 */
    public int getRemainingTime() {
        return totalTime - runTime;
    }

    /** 计算实时进程在给定时刻的松弛度，负值表示剩余时间不足。 */
    public Integer laxityAt(int clock) {
        return deadline == null ? null : deadline - clock - getRemainingTime();
    }

    /** 获取正常完成进程的周转时间，包含等待和阻塞时间。 */
    public Integer getTurnaroundTime() {
        return finishTime == null ? null : finishTime - arrivalTime;
    }

    /** 计算周转时间与所需 CPU 总时间的比值。 */
    public Double getWeightedTurnaroundTime() {
        return finishTime == null ? null : (double) getTurnaroundTime() / totalTime;
    }

    /** 切换活动进程的状态，完成状态只能通过执行最后一条指令获得。 */
    ProcessControlBlock withState(ProcessState next) {
        if (state == ProcessState.COMPLETED || state == ProcessState.TERMINATED || next == ProcessState.COMPLETED) {
            throw new IllegalStateException("不允许的进程状态转换");
        }
        return new ProcessControlBlock(pid, name, next, priority, totalTime, runTime, memoryMb,
                arrivalTime, null, deadline);
    }

    /** 从指定时刻开始执行一个周期，最后一条指令结束时记录完成时刻。 */
    ProcessControlBlock executeTick(int clock) {
        if (state != ProcessState.RUNNING || clock < arrivalTime + runTime) {
            throw new IllegalStateException("当前时刻无法执行该进程");
        }
        int elapsed = runTime + 1;
        boolean complete = elapsed == totalTime;
        return new ProcessControlBlock(pid, name, complete ? ProcessState.COMPLETED : state,
                priority, totalTime, elapsed, memoryMb, arrivalTime, complete ? clock + 1 : null, deadline);
    }

    /** 从指定时刻重新开始，保留原先从到达到截止的时间跨度。 */
    ProcessControlBlock reset(int arrival) {
        Integer newDeadline = deadline == null ? null : arrival + (deadline - arrivalTime);
        return new ProcessControlBlock(pid, name, priority, totalTime, memoryMb, arrival, newDeadline);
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
                && runTime == pcb.runTime && memoryMb == pcb.memoryMb
                && arrivalTime == pcb.arrivalTime && Objects.equals(finishTime, pcb.finishTime)
                && Objects.equals(deadline, pcb.deadline);
    }

    /** 根据快照的全部字段计算哈希值，与相等判断保持一致。 */
    @Override
    public int hashCode() {
        return Objects.hash(pid, name, state, priority, totalTime, runTime, memoryMb, arrivalTime, finishTime, deadline);
    }
}
