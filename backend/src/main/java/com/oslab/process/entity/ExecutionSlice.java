package com.oslab.process.entity;

/** 调度时序图中的一段连续 CPU 占用区间，包含起点、不包含终点。 */
public class ExecutionSlice {
    /** 运行进程的编号，CPU 空闲时为 null。 */
    private final Integer pid;

    /** 区间开始时刻。 */
    private final int startTime;

    /** 区间结束时刻。 */
    private final int endTime;

    /** 记录进程在一段模拟时间内对 CPU 的占用。 */
    public ExecutionSlice(Integer pid, int startTime, int endTime) {
        if (startTime < 0 || endTime <= startTime) {
            throw new IllegalArgumentException("执行区间必须具有正时长");
        }
        this.pid = pid;
        this.startTime = startTime;
        this.endTime = endTime;
    }

    /** 获取运行进程编号。 */
    public Integer getPid() {
        return pid;
    }

    /** 获取区间开始时刻。 */
    public int getStartTime() {
        return startTime;
    }

    /** 获取区间结束时刻。 */
    public int getEndTime() {
        return endTime;
    }
}
