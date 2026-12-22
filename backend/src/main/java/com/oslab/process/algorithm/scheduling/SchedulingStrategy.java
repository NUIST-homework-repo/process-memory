package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import java.util.List;

/** 调度策略只负责选取进程和决定何时让出 CPU。候选列表按入队顺序排列。 */
public interface SchedulingStrategy {
    /** 从非空的候选列表中选取下一个进程。 */
    ProcessControlBlock selectNext(List<ProcessControlBlock> ready);

    /** 到达时间片边界时让出 CPU，无时间片的算法默认运行到完成。 */
    default boolean shouldYield(int sliceUsed) {
        return false;
    }

    /** 实时策略在时钟边界选择抢占者，无需抢占时返回 null。 */
    default ProcessControlBlock preemptingProcess(ProcessControlBlock running, List<ProcessControlBlock> ready) {
        return null;
    }

    /** 获取时间片长度，零表示算法不使用时间片。 */
    default int quantum() {
        return 0;
    }
}
