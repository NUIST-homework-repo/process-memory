package com.oslab.process.entity;

import java.util.Collection;
import java.util.List;

/** 同一时刻的调度与访存统计，便于比较不同算法的实验结果。 */
public class SimulationMetrics {
    /** 正常执行完成的进程数量，提前终止的进程不参与平均值计算。 */
    private final int completedCount;

    /** 平均周转时间，单位为 tick，未完成任何进程时为 null。 */
    private final Double averageTurnaroundTime;

    /** 平均带权周转时间，未完成任何进程时为 null。 */
    private final Double averageWeightedTurnaroundTime;

    /** 读写指令的累计访存次数。 */
    private final int accessCount;

    /** 访问时页面未驻留的次数，包含首次调入。 */
    private final long faultCount;

    /** 根据本轮实验的控制块和访存记录计算统计量。 */
    public SimulationMetrics(Collection<ProcessControlBlock> pcbs, List<MemoryAccess> accesses) {
        var completed = pcbs.stream().filter(pcb -> pcb.getFinishTime() != null).toList();
        completedCount = completed.size();
        averageTurnaroundTime = completedCount == 0 ? null : completed.stream()
                .mapToDouble(ProcessControlBlock::getTurnaroundTime).average().orElseThrow();
        averageWeightedTurnaroundTime = completedCount == 0 ? null : completed.stream()
                .mapToDouble(ProcessControlBlock::getWeightedTurnaroundTime).average().orElseThrow();
        accessCount = accesses.size();
        faultCount = accesses.stream().filter(MemoryAccess::isPageFault).count();
    }

    /** 获取已完成进程数。 */
    public int getCompletedCount() {
        return completedCount;
    }

    /** 获取平均周转时间。 */
    public Double getAverageTurnaroundTime() {
        return averageTurnaroundTime;
    }

    /** 获取平均带权周转时间。 */
    public Double getAverageWeightedTurnaroundTime() {
        return averageWeightedTurnaroundTime;
    }

    /** 获取访存总次数。 */
    public int getAccessCount() {
        return accessCount;
    }

    /** 获取缺页次数。 */
    public long getFaultCount() {
        return faultCount;
    }

    /** 获取缺页率，范围为 0 至 1，尚未访存时为 0。 */
    public double getFaultRate() {
        return accessCount == 0 ? 0 : (double) faultCount / accessCount;
    }
}
