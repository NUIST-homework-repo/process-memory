package com.oslab.process.dto;

import com.oslab.process.entity.ExecutionSlice;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.enums.SchedulingAlgorithm;
import java.util.List;

/** 单一调度算法的完整执行结果，前端可在任意时刻回放。 */
public record ScheduleResult(
        /** 当前调度算法。 */
        SchedulingAlgorithm algorithm,
        /** 顺序执行区间，空闲时 PID 为 null。 */
        List<ExecutionSlice> timeline,
        /** 按输入顺序排列的完成快照，含各进程周转时间与带权周转时间。 */
        List<Completion> processes,
        /** 所有进程的平均周转时间，单位为 tick。 */
        double averageTurnaroundTime,
        /** 所有进程的平均带权周转时间。 */
        double averageWeightedTurnaroundTime,
        /** 完成时刻晚于截止时刻的进程数。 */
        long missedDeadlines
) {
    /** 单个进程的调度结果，仅返回本次调度实验需要的指标。 */
    public record Completion(
            /** 进程编号。 */
            int pid,
            /** 完成时刻。 */
            int finishTime,
            /** 周转时间。 */
            int turnaroundTime,
            /** 周转时间与 CPU 总时间的比值。 */
            double weightedTurnaroundTime
    ) {
        /** 从执行结束后的 PCB 提取结果。 */
        public static Completion from(ProcessControlBlock pcb) {
            return new Completion(pcb.getPid(), pcb.getFinishTime(), pcb.getTurnaroundTime(),
                    pcb.getWeightedTurnaroundTime());
        }
    }
}
